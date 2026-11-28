const path = require('node:path');

const APP_TAG = 'niubidraw-v1';
const MAX_PACKET_BYTES = 48_000;
const MAX_PLAYERS = 8;
const MAX_ID = (1n << 64n) - 1n;
const STEAM_CHANNEL = 'steam:p2p-event';

function validSteamId(value) {
  return typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value) && BigInt(value) <= MAX_ID;
}

function launchLobby(args) {
  const index = args.indexOf('+connect_lobby');
  if (index < 0) return undefined;
  const id = args[index + 1];
  return validSteamId(id) ? id : undefined;
}

function byteId(steamId) {
  return steamId?.steamId64?.toString();
}

// steamworks.js 0.4 wraps RequestLobbyList but does not expose its filter calls.
// Configure the same Steam matchmaking interface immediately before that request.
function createSteamBindings() {
  const koffi = require('koffi');
  const steamworks = path.dirname(require.resolve('steamworks.js'));
  const platforms = {
    win32: 'win64/steam_api64.dll',
    darwin: 'osx/libsteam_api.dylib',
    linux: 'linux64/libsteam_api.so',
  };
  const modulePath = path.join(steamworks, 'dist', platforms[process.platform])
    .replace(/app\.asar(?=[/\\])/g, 'app.asar.unpacked');
  const library = koffi.load(modulePath);
  const matchmaking = library.func('void *SteamAPI_SteamMatchmaking_v009()')();
  if (!matchmaking) throw new Error('Steam matchmaking interface not available');
  const addString = library.func('void SteamAPI_ISteamMatchmaking_AddRequestLobbyListStringFilter(void *, const char *, const char *, int)');
  const addDistance = library.func('void SteamAPI_ISteamMatchmaking_AddRequestLobbyListDistanceFilter(void *, int)');
  const addCount = library.func('void SteamAPI_ISteamMatchmaking_AddRequestLobbyListResultCountFilter(void *, int)');
  const apps = library.func('void *SteamAPI_SteamApps_v008()')();
  const utils = library.func('void *SteamAPI_SteamUtils_v010()')();
  const networking = library.func('void *SteamAPI_SteamNetworking_v006()')();
  const closeSession = library.func('bool SteamAPI_ISteamNetworking_CloseP2PSessionWithUser(void *, uint64_t)');
  const getCommandLine = library.func('int SteamAPI_ISteamApps_GetLaunchCommandLine(void *, void *, int)');
  const overlayEnabled = library.func('bool SteamAPI_ISteamUtils_IsOverlayEnabled(void *)');
  return {
    setFilters(code) {
      addString(matchmaking, 'app_tag', APP_TAG, 0); // k_ELobbyComparisonEqual
      addString(matchmaking, code ? 'room_code' : 'is_public', code || '1', 0);
      addDistance(matchmaking, 3); // Worldwide, including friends in different countries.
      addCount(matchmaking, 50);
    },
    getLaunchLobby() {
      if (!apps) return undefined;
      const buffer = Buffer.alloc(4096);
      const size = getCommandLine(apps, buffer, buffer.length);
      if (size <= 0 || size >= buffer.length) return undefined;
      const argv = buffer.toString('utf8', 0, size).replace(/\0.*$/, '').trim().split(/\s+/);
      return launchLobby(argv);
    },
    overlayEnabled: () => Boolean(utils && overlayEnabled(utils)),
    closePeer(id) {
      if (networking) closeSession(networking, BigInt(id));
    },
  };
}

function lobbyInfo(lobby) {
  const data = lobby.getFullData();
  return { lobbyId: lobby.id.toString(), data };
}

function roomSummary(data) {
  const playerCount = Number(data.player_count);
  const maxPlayers = Number(data.max_players);
  if (!/^[A-Z0-9]{4}$/.test(data.room_code ?? '') || !validSteamId(data.host_steam_id)
    || !Number.isInteger(playerCount) || playerCount < 1 || playerCount > MAX_PLAYERS
    || maxPlayers !== MAX_PLAYERS || data.phase !== 'LOBBY') return null;
  return {
    code: data.room_code, hostName: String(data.host_name ?? '').slice(0, 14), playerCount,
    maxPlayers, phase: data.phase, packId: data.theme, totalRounds: Number(data.total_rounds) || 3,
    drawDurationSec: Number(data.draw_duration_sec) || 60,
  };
}

function createSteamP2P(client, callbacks, send, bindings = createSteamBindings()) {
  const localId = byteId(client.localplayer.getSteamId());
  const handles = [];
  let lobby = null;
  let peers = new Set();
  let ownerId;
  let pendingInvite;
  let filters = Promise.resolve();
  let lastSnapshot = 0;
  let busy = false;
  const sessionRequests = new Map();
  const closed = () => ({ lobbyId: null, ownerId: null, members: [] });

  function membership() {
    if (!lobby) return closed();
    const members = lobby.getMembers().map(byteId).filter(validSteamId);
    const nextPeers = new Set(members);
    for (const id of peers) {
      if (id !== localId && !nextPeers.has(id)) bindings.closePeer(id);
    }
    peers = nextPeers;
    ownerId = byteId(lobby.getOwner());
    for (const [id, until] of sessionRequests) {
      if (peers.has(id) && allowedPeer(id)) {
        client.networking.acceptP2PSession(BigInt(id));
        sessionRequests.delete(id);
      } else if (until <= Date.now()) {
        sessionRequests.delete(id);
      }
    }
    return { lobbyId: lobby.id.toString(), ownerId, members };
  }

  function allowedPeer(id) {
    return lobby && id !== localId && peers.has(id) && (ownerId === localId || ownerId === id);
  }

  function publishMembership() {
    if (lobby) send({ kind: 'membership', ...membership() });
  }

  function rememberInvite(lobbyId) {
    if (!validSteamId(lobbyId)) return;
    pendingInvite = lobbyId;
    send({ kind: 'invite', lobbyId });
  }

  function subscribe(event, handler) {
    const key = callbacks[event];
    if (key !== undefined) handles.push(client.callback.register(key, handler));
  }
  subscribe('P2PSessionRequest', ({ remote }) => {
    const id = remote.toString();
    membership();
    if (allowedPeer(id)) client.networking.acceptP2PSession(remote);
    else if (lobby && sessionRequests.size < 16) sessionRequests.set(id, Date.now() + 2500);
  });
  subscribe('P2PSessionConnectFail', ({ remote }) => {
    const steamId = remote.toString();
    if (allowedPeer(steamId)) send({ kind: 'peerFailed', lobbyId: lobby.id.toString(), steamId });
  });
  subscribe('LobbyChatUpdate', data => {
    if (lobby?.id === data.lobby) publishMembership();
  });
  subscribe('LobbyDataUpdate', data => {
    if (lobby?.id === data.lobby && data.member === data.lobby) publishMembership();
  });
  subscribe('GameLobbyJoinRequested', data => rememberInvite(data.lobby_steam_id.toString()));
  subscribe('SteamServersDisconnected', () => send({ kind: 'status', online: false }));
  subscribe('SteamServersConnected', () => send({ kind: 'status', online: true }));

  const poll = setInterval(() => {
    if (!lobby) return;
    if (Date.now() - lastSnapshot >= 750) {
      publishMembership();
      lastSnapshot = Date.now();
    }
    for (let count = 0; count < 48; count++) {
      const size = client.networking.isP2PPacketAvailable();
      if (!size) break;
      const packet = client.networking.readP2PPacket(size);
      if (!packet?.data || packet.size !== size || size > MAX_PACKET_BYTES) continue;
      const steamId = byteId(packet.steamId);
      if (allowedPeer(steamId)) {
        send({ kind: 'packet', lobbyId: lobby.id.toString(), steamId, bytes: packet.data });
      }
    }
  }, 25);
  poll.unref();

  function leaveLobby() {
    if (!lobby) return;
    lobby.leave();
    lobby = null;
    for (const id of peers) {
      if (id !== localId) bindings.closePeer(id);
    }
    peers.clear();
    ownerId = undefined;
    sessionRequests.clear();
  }

  async function enter(kind, lobbyId) {
    if (busy) throw new Error('正在切换 Steam 房间，请稍候');
    busy = true;
    try {
      leaveLobby();
      // Steam's public lobby type permits lookup by room code. Private visibility is handled by metadata.
      lobby = kind === 'create'
        ? await client.matchmaking.createLobby(2, MAX_PLAYERS)
        : await client.matchmaking.joinLobby(BigInt(lobbyId));
      const info = lobbyInfo(lobby);
      membership();
      if (kind === 'join' && (info.data.app_tag !== APP_TAG || info.data.host_steam_id !== ownerId)) {
        leaveLobby();
        throw new Error('这个 Steam 房间已关闭或版本不兼容');
      }
      return { ...info, ...membership() };
    } finally {
      busy = false;
    }
  }

  function searchLobbies(code) {
    // Steam applies filters to the next RequestLobbyList call and permits one pending query.
    const result = filters.then(async () => {
      bindings.setFilters(code);
      const results = await client.matchmaking.getLobbies();
      return results.map(lobbyInfo).flatMap(({ lobbyId, data }) => {
        if (data.app_tag !== APP_TAG || (code ? data.room_code !== code : data.is_public !== '1')) return [];
        const summary = roomSummary(data);
        return summary ? [{ lobbyId, ...summary }] : [];
      }).sort((a, b) => b.playerCount - a.playerCount || a.lobbyId.localeCompare(b.lobbyId));
    });
    filters = result.then(() => undefined, () => undefined);
    return result;
  }

  function updateLobbyData(data) {
    if (!lobby || ownerId !== localId || !data || typeof data !== 'object') return false;
    const keys = ['room_code', 'host_name', 'player_count', 'max_players', 'is_public', 'theme',
      'phase', 'total_rounds', 'draw_duration_sec'];
    const values = { app_tag: APP_TAG, host_steam_id: localId };
    for (const key of keys) {
      if (typeof data[key] !== 'string' || data[key].length > 100) return false;
      values[key] = data[key];
    }
    let ok = true;
    for (const [key, value] of Object.entries(values)) {
      if (lobby.getData(key) !== value && !lobby.setData(key, value)) ok = false;
    }
    return lobby.setJoinable(data.phase === 'LOBBY') && ok;
  }

  const actions = {
    createLobby: () => enter('create'),
    joinLobby: id => {
      if (!validSteamId(id)) throw new Error('无效的 Steam 大厅编号');
      return enter('join', id);
    },
    leaveLobby,
    getLobbyMembers: membership,
    updateLobbyData,
    searchLobbies: code => {
      if (code !== undefined && (typeof code !== 'string' || !/^[A-Z0-9]{4}$/.test(code))) return [];
      return searchLobbies(code);
    },
    inviteFriends: id => {
      if (!lobby || id !== lobby.id.toString() || !bindings.overlayEnabled()) return false;
      lobby.openInviteDialog();
      return true;
    },
    takeInvite: () => {
      const invite = pendingInvite;
      pendingInvite = undefined;
      return invite;
    },
    sendP2PPacket: (id, bytes, reliable) => {
      if (!validSteamId(id) || !allowedPeer(id) || !ArrayBuffer.isView(bytes)
        || bytes.byteLength === 0 || bytes.byteLength > (reliable ? MAX_PACKET_BYTES : 1200)) return false;
      return client.networking.sendP2PPacket(BigInt(id), reliable ? 2 : 0, Buffer.from(bytes));
    },
  };

  return {
    localId,
    rememberInvite,
    getLaunchLobby: bindings.getLaunchLobby,
    invoke(action, ...args) {
      if (!Object.hasOwn(actions, action)) throw new Error('Unknown Steam P2P action');
      return actions[action](...args);
    },
    close() {
      clearInterval(poll);
      handles.forEach(handle => handle.disconnect());
      leaveLobby();
    },
  };
}

module.exports = { createSteamP2P, launchLobby, STEAM_CHANNEL };
