import {
  HostRoomEngine, ROOM_ACTIONS, type RoomAction, type RoomActions,
  type RoomProfile, type RoomReply, type RoomRequest,
} from '../shared/hostRoomEngine';
import {
  encodeP2PMessage, MAX_ARTWORK_DATA_URL_BYTES, P2PReassembler, type P2PMessage,
} from '../shared/p2pProtocol';
import {
  MAX_PLAYERS_PER_ROOM, type DrawingSubmission, type PublicRoomSummary,
  type ReactionStampEvent, type RoomState,
} from '../shared/types';
import type { SteamMembership, SteamNotice, SteamP2PBridge } from './desktopBridge';
import { compressSteamArtwork } from './steamArtwork';

interface SteamEvents {
  connected(online: boolean): void;
  rooms(rooms: PublicRoomSummary[]): void;
  room(room: RoomState | null): void;
  reaction(reaction: ReactionStampEvent): void;
  error(message: string): void;
}

type RoomWire = { room: RoomState; artwork: Record<string, string>; time: number };
type Session = {
  lobbyId: string;
  host: string;
  code: string;
  members: Set<string>;
  lastHostMessage: number;
};
type Pending = {
  event: RoomAction;
  resolve(reply: RoomReply): void;
  timer: ReturnType<typeof setTimeout>;
  retry?: ReturnType<typeof setInterval>;
};

const HOST_TIMEOUT = 16_000;
const ACTION_TIMEOUT = 10_000;
const HEARTBEAT_INTERVAL = 2500;
const actionSet = new Set<string>(ROOM_ACTIONS);
const failure = (error: string): RoomReply => ({ ok: false, error });
const messageOf = (error: unknown, fallback: string) => error instanceof Error && error.message ? error.message : fallback;

function visitArtwork(room: RoomState, transform: (drawing: DrawingSubmission) => DrawingSubmission): RoomState {
  return {
    ...room,
    drawings: Object.fromEntries(Object.entries(room.drawings).map(([id, drawing]) => [id, transform(drawing)])),
    roundHistory: room.roundHistory.map(round => ({
      ...round, results: round.results.map(result => ({ ...result, drawing: transform(result.drawing) })),
    })),
  };
}

function anonymousRoom(room: RoomState, viewer: string): RoomState {
  return {
    ...room,
    votes: Object.fromEntries(Object.entries(room.votes).map(([drawing, votes]) => [drawing,
      Object.fromEntries(Object.entries(votes).map(([voter, stars], index) =>
        voter === viewer ? [viewer, stars] : [`anonymous-${index}`, 0],
      )),
    ])),
  };
}

export class SteamP2PTransport {
  private readonly engine: HostRoomEngine;
  private readonly reassembler = new P2PReassembler();
  private readonly pending = new Map<string, Pending>();
  private readonly peerQueues = new Map<string, Promise<boolean>>();
  private readonly requestBudget = new Map<string, { until: number; actions: number; uploads: number }>();
  private readonly sentArtwork = new Map<string, Map<string, string>>();
  private readonly artwork = new Map<string, string>();
  private session: Session | null = null;
  private unsubscribe?: () => void;
  private tickTimer?: ReturnType<typeof setInterval>;
  private searchTimer?: ReturnType<typeof setInterval>;
  private lastHeartbeat = 0;
  private online = false;
  private disposed = false;
  private changingRoom = false;
  private refreshing = false;
  private queuedInvite?: string;
  private room: RoomState | null = null;
  private sequence = 0;
  private sessionKey = '';
  private lastDraftAt = 0;
  private drafting = false;
  private submitting = false;

  constructor(
    private readonly bridge: SteamP2PBridge,
    private readonly playerId: string,
    private readonly events: SteamEvents,
    private readonly profile: () => RoomProfile,
  ) {
    this.engine = new HostRoomEngine(notice => {
      if (!this.session || this.session.host !== this.playerId) return;
      if (notice.event === 'room:state') this.publishRoom(notice.payload);
      if (notice.event === 'game:reaction') {
        this.events.reaction(notice.payload);
        for (const peer of this.connectedPeers()) {
          void this.send(peer, { kind: 'event', event: notice.event, payload: notice.payload });
        }
      }
    });
  }

  start() {
    this.unsubscribe = this.bridge.subscribe(notice => this.receive(notice));
    this.online = true;
    this.events.connected(true);
    this.tickTimer = setInterval(() => this.tick(), 250);
    this.searchTimer = setInterval(() => { void this.refreshRooms(); }, 5000);
    void this.refreshRooms();
    void this.bridge.takeInvite().then(id => {
      if (id) this.acceptInvite(id);
    }).catch(() => {});
  }

  dispose() {
    this.disposed = true;
    this.unsubscribe?.();
    clearInterval(this.tickTimer);
    clearInterval(this.searchTimer);
    if (this.session) this.resetSession();
  }

  private connectedPeers() {
    const session = this.session;
    return (this.room?.players ?? []).filter(player =>
      player.connected && player.id !== this.playerId && session?.members.has(player.id),
    ).map(player => player.id);
  }

  private async refreshRooms() {
    if (this.disposed || !this.online || this.session || this.refreshing) return;
    this.refreshing = true;
    try {
      const rooms = await this.bridge.searchLobbies();
      if (!this.disposed && this.online && !this.session) this.events.rooms(rooms);
    } catch {
      // A failed list refresh leaves the previous lobby list visible.
    } finally {
      this.refreshing = false;
    }
  }

  async request<K extends RoomAction>(event: K, payload: RoomActions[K]): Promise<RoomReply> {
    if (!this.online || this.disposed) return failure('Steam 尚未连接');
    if (event === 'room:create') return this.createRoom(payload as RoomActions['room:create']);
    if (event === 'room:join') return this.joinByCode(payload as RoomActions['room:join']);
    if (event === 'room:leave') {
      this.resetSession();
      return { ok: true };
    }
    if (event === 'game:submitDrawing') {
      return this.submitArtwork(payload as RoomActions['game:submitDrawing']);
    }
    return this.dispatch({ event, payload } as RoomRequest);
  }

  async inviteFriends() {
    if (!this.session) return false;
    return this.bridge.inviteFriends(this.session.lobbyId);
  }

  async syncDraft(dataUrl: string | undefined, strokeCount: number, final = false) {
    if (!this.session || this.room?.phase !== 'DRAWING') return;
    const now = Date.now();
    if (!final && (this.drafting || now - this.lastDraftAt < 2500)) return;
    this.lastDraftAt = now;
    const session = this.session;
    const round = this.room.currentRound;
    if (!final) this.drafting = true;
    try {
      const image = dataUrl ? await compressSteamArtwork(dataUrl, !final) : undefined;
      if (session === this.session && this.room?.currentRound === round && this.room.phase === 'DRAWING') {
        const result = await this.dispatch({ event: 'game:draftSync', payload: { dataUrl: image, strokeCount } }, final);
        if (final && !result.ok && session === this.session && this.room?.phase === 'DRAWING') {
          this.events.error(result.error ?? '上传最终画稿失败');
        }
      }
    } catch (error) {
      if (final && session === this.session) this.events.error(messageOf(error, '上传最终画稿失败'));
    } finally {
      if (!final && session === this.session) this.drafting = false;
    }
  }

  private async submitArtwork(payload: RoomActions['game:submitDrawing']) {
    if (this.submitting) return { ok: true };
    const session = this.session;
    const round = this.room?.currentRound;
    this.submitting = true;
    try {
      const dataUrl = await compressSteamArtwork(payload.dataUrl);
      if (session !== this.session || this.room?.currentRound !== round) return failure('当前回合已结束');
      return await this.dispatch({ event: 'game:submitDrawing', payload: { ...payload, dataUrl } });
    } catch (error) {
      return failure(messageOf(error, '画作压缩失败'));
    } finally {
      if (session === this.session) this.submitting = false;
    }
  }

  private profileForJoin() {
    return { ...this.profile(), playerId: this.playerId };
  }

  private acceptInvite(id: string) {
    if (this.disposed || !this.online || id === this.session?.lobbyId) return;
    if (this.changingRoom) {
      this.queuedInvite = id;
      return;
    }
    void this.changeRoom(() => this.joinLobby(id, this.profileForJoin())).then(result => {
      if (!result.ok && !this.disposed) this.events.error(result.error ?? 'Steam 邀请加入失败');
    });
  }

  private async changeRoom(operation: () => Promise<RoomReply>) {
    if (this.changingRoom) return failure('正在切换 Steam 房间，请稍候');
    this.changingRoom = true;
    try {
      return await operation();
    } catch (error) {
      this.resetSession();
      return failure(messageOf(error, '无法连接 Steam 房间'));
    } finally {
      this.changingRoom = false;
      const next = this.queuedInvite;
      this.queuedInvite = undefined;
      if (next) this.acceptInvite(next);
    }
  }

  private createRoom(input: RoomActions['room:create']) {
    return this.changeRoom(async () => {
      this.resetSession();
      const lobby = await this.bridge.createLobby();
      if (this.disposed || !this.online) {
        await this.bridge.leaveLobby();
        return failure('Steam 尚未连接');
      }
      this.openSession(lobby, this.playerId, '');
      const result = this.engine.dispatch(this.playerId, { event: 'room:create', payload: { ...input, playerId: this.playerId } });
      if (!result.room || !this.session) {
        this.resetSession();
        return result;
      }
      this.session.code = result.room.code;
      if (!await this.updateLobby(result.room)) {
        this.resetSession();
        return failure('Steam 房间发布失败，请重新创建');
      }
      return result;
    });
  }

  private joinByCode(input: RoomActions['room:join']) {
    const code = input.roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) return Promise.resolve(failure('请输入正确的 4 位房间号'));
    return this.changeRoom(async () => {
      const matches = await this.bridge.searchLobbies(code);
      if (matches.length === 0) return failure(`找不到 Steam 房间 ${code}，请检查房间号`);
      if (matches.length > 1) return failure('发现同号房间，请通过 Steam 好友邀请加入');
      return this.joinLobby(matches[0].lobbyId, input);
    });
  }

  private async joinLobby(id: string, profile: RoomProfile): Promise<RoomReply> {
    if (this.session?.lobbyId === id) return { ok: true };
    this.resetSession();
    const lobby = await this.bridge.joinLobby(id);
    if (this.disposed || !this.online) {
      await this.bridge.leaveLobby();
      return failure('Steam 尚未连接');
    }
    const host = lobby.data.host_steam_id;
    const code = lobby.data.room_code;
    if (!host || host !== lobby.ownerId || host === this.playerId || !/^[A-Z0-9]{4}$/.test(code ?? '')) {
      await this.bridge.leaveLobby();
      return failure('这个 Steam 房间已关闭');
    }
    this.openSession(lobby, host, code);
    const result = await this.dispatch({ event: 'room:join', payload: { ...profile, playerId: this.playerId, roomCode: code } });
    if (!result.ok) this.resetSession();
    return result;
  }

  private openSession(lobby: SteamMembership & { lobbyId: string }, host: string, code: string) {
    this.session = { lobbyId: lobby.lobbyId, host, code, members: new Set(lobby.members), lastHostMessage: Date.now() };
    this.sessionKey = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    this.lastDraftAt = 0;
    this.lastHeartbeat = 0;
  }

  private resetSession(error?: string) {
    const session = this.session;
    this.session = null;
    if (session?.host === this.playerId && session.code) this.engine.closeRoom(session.code);
    if (session) void this.bridge.leaveLobby().catch(() => {});
    this.room = null;
    this.artwork.clear();
    this.sentArtwork.clear();
    this.requestBudget.clear();
    this.peerQueues.clear();
    this.reassembler.clear();
    this.drafting = false;
    this.submitting = false;
    for (const [id, pending] of this.pending) this.resolve(id, pending, failure(error ?? '已离开 Steam 房间'));
    if (this.disposed) return;
    if (session) this.events.room(null);
    if (error) this.events.error(error);
    if (session && !this.changingRoom) void this.refreshRooms();
  }

  private updateLobby(room: RoomState) {
    const host = room.players.find(player => player.id === this.playerId);
    return this.bridge.updateLobbyData({
      room_code: room.code, host_name: host?.name ?? '', player_count: String(room.players.filter(player => player.connected).length),
      max_players: String(MAX_PLAYERS_PER_ROOM), is_public: room.settings.isPublic ? '1' : '0',
      theme: room.settings.packId, phase: room.phase, total_rounds: String(room.settings.totalRounds),
      draw_duration_sec: String(room.settings.drawDurationSec),
    });
  }

  private publishRoom(room: RoomState) {
    const previous = this.room;
    this.room = room;
    this.events.room(anonymousRoom(room, this.playerId));
    if (previous && (previous.phase !== room.phase || previous.settings !== room.settings || previous.players.length !== room.players.length
      || previous.players.some((player, i) => player.connected !== room.players[i]?.connected || player.name !== room.players[i]?.name))) {
      void this.updateLobby(room).catch(() => {});
    }
    for (const peer of this.connectedPeers()) {
      const sent = this.sentArtwork.get(peer) ?? new Map<string, string>();
      this.sentArtwork.set(peer, sent);
      const artwork: Record<string, string> = {};
      const live = new Set<string>();
      const snapshot = visitArtwork(anonymousRoom(room, peer), drawing => {
        live.add(drawing.id);
        if (drawing.dataUrl && sent.get(drawing.id) !== drawing.dataUrl) {
          artwork[drawing.id] = drawing.dataUrl;
          sent.set(drawing.id, drawing.dataUrl);
        }
        return { ...drawing, dataUrl: '' };
      });
      for (const id of sent.keys()) if (!live.has(id)) sent.delete(id);
      void this.send(peer, { kind: 'event', event: 'room:state', payload: { room: snapshot, artwork, time: Date.now() } satisfies RoomWire })
        .then(ok => { if (!ok && this.sentArtwork.get(peer) === sent) sent.clear(); });
    }
  }

  private applyRoom(payload: unknown) {
    if (!payload || typeof payload !== 'object' || !this.session) return;
    const { room, artwork, time } = payload as RoomWire;
    if (room?.code !== this.session.code || !Array.isArray(room.players) || !Array.isArray(room.roundHistory)
      || !room.drawings || !artwork || !Number.isFinite(time)) return;
    for (const [id, dataUrl] of Object.entries(artwork)) {
      if (this.artwork.size < MAX_PLAYERS_PER_ROOM * 6 && typeof dataUrl === 'string'
        && dataUrl.length <= MAX_ARTWORK_DATA_URL_BYTES && /^data:image\/(webp|jpeg);base64,/.test(dataUrl)) {
        this.artwork.set(id, dataUrl);
      }
    }
    const live = new Set<string>();
    const state = visitArtwork(room, drawing => {
      live.add(drawing.id);
      return { ...drawing, dataUrl: this.artwork.get(drawing.id) ?? '' };
    });
    for (const id of this.artwork.keys()) if (!live.has(id)) this.artwork.delete(id);
    const shift = Date.now() - time;
    state.phaseStartedAt += shift;
    if (state.phaseEndsAt !== null) state.phaseEndsAt += shift;
    this.room = state;
    this.events.room(state);
  }

  private send(peer: string, message: P2PMessage) {
    const session = this.session;
    const before = this.peerQueues.get(peer) ?? Promise.resolve(true);
    const result = before.then(async () => {
      if (!session || this.session !== session || !session.members.has(peer)) return false;
      for (const bytes of encodeP2PMessage({ ...message, lobbyId: session.lobbyId }, `${this.sessionKey}-m${++this.sequence}`)) {
        if (this.session !== session || !await this.bridge.sendP2PPacket(peer, bytes, true)) return false;
      }
      return true;
    }).catch(() => false);
    this.peerQueues.set(peer, result);
    void result.then(() => { if (this.peerQueues.get(peer) === result) this.peerQueues.delete(peer); });
    return result;
  }

  private dispatch(request: RoomRequest, response = true): Promise<RoomReply> {
    const session = this.session;
    if (!session) return Promise.resolve(failure('你已离开 Steam 房间'));
    if (session.host === this.playerId) {
      return Promise.resolve(this.engine.dispatch(this.playerId, request));
    }
    // Progress packets are throttled and do not need an acknowledgement.
    if (!response) {
      return this.send(session.host, { kind: 'event', ...request }).then(ok =>
        ok ? { ok: true } : failure('无法发送 Steam 联机消息'));
    }
    const reqId = `${this.sessionKey}-r${++this.sequence}`;
    const outbound: P2PMessage = { kind: 'req', reqId, ...request };
    return new Promise(resolve => {
      const pending: Pending = { event: request.event, resolve, timer: setTimeout(() => {
        this.resolve(reqId, pending, failure('Steam 房主响应超时'));
      }, ACTION_TIMEOUT) };
      this.pending.set(reqId, pending);
      const send = () => { void this.send(session.host, outbound); };
      if (request.event === 'room:join') pending.retry = setInterval(send, 1500);
      send();
    });
  }

  private resolve(id: string, pending: Pending, reply: RoomReply) {
    if (this.pending.get(id) !== pending) return;
    clearTimeout(pending.timer);
    clearInterval(pending.retry);
    this.pending.delete(id);
    pending.resolve(reply);
  }

  private receive(notice: SteamNotice) {
    if (this.disposed) return;
    if (notice.kind === 'invite') {
      void this.bridge.takeInvite().catch(() => {});
      this.acceptInvite(notice.lobbyId);
      return;
    }
    if (notice.kind === 'status') {
      this.online = notice.online;
      this.events.connected(this.online);
      if (!notice.online && this.session) this.resetSession('Steam 已断开，已返回主菜单');
      if (notice.online) void this.refreshRooms();
      return;
    }
    const session = this.session;
    if (!session || notice.lobbyId !== session.lobbyId) return;

    if (notice.kind === 'membership') {
      if (notice.ownerId !== session.host || !notice.members.includes(session.host)) {
        this.resetSession('房主已离开，已返回主菜单');
        return;
      }
      for (const peer of session.members) {
        if (!notice.members.includes(peer)) this.dropPeer(peer);
      }
      session.members = new Set(notice.members);
      return;
    }

    if (notice.kind === 'peerFailed') {
      if (notice.steamId === session.host) this.resetSession('与房主的 Steam 连接已断开');
      else if (session.host === this.playerId) this.dropPeer(notice.steamId);
      return;
    }

    const peer = notice.steamId;
    if (!session.members.has(peer)) return;
    if (session.host !== this.playerId && peer !== session.host) return;
    const received = this.reassembler.receive(peer, notice.bytes);
    if (!received || received.lobbyId !== session.lobbyId) return;
    if (session.host === this.playerId) this.receiveGuest(peer, received);
    else this.receiveHost(received);
  }

  private receiveGuest(peer: string, message: P2PMessage) {
    if (message.kind !== 'req' && (message.kind !== 'event' || message.event !== 'game:draftSync')) return;
    if (!actionSet.has(message.event) || message.event === 'room:create') return;
    const now = Date.now();
    const previous = this.requestBudget.get(peer);
    const budget = previous && previous.until > now ? previous : { until: now + 1000, actions: 0, uploads: 0 };
    this.requestBudget.set(peer, budget);
    const isUpload = message.event === 'game:submitDrawing' || message.event === 'game:draftSync';
    if (++budget.actions > 24 || (isUpload && ++budget.uploads > 3)) return;
    const session = this.session;
    if (!session) return;
    const request = { event: message.event, payload: message.payload } as RoomRequest;
    if (request.event === 'room:join') {
      request.payload = { ...request.payload, playerId: peer, roomCode: session.code };
    }
    let result: RoomReply;
    if ((request.event === 'game:submitDrawing' || request.event === 'game:draftSync') &&
      request.payload?.dataUrl !== undefined && (
        typeof request.payload.dataUrl !== 'string' || request.payload.dataUrl.length > MAX_ARTWORK_DATA_URL_BYTES
        || (request.payload.dataUrl !== '' && !/^data:image\/(webp|jpeg);base64,/.test(request.payload.dataUrl))
      )) {
      result = failure('Steam 画作格式或大小无效');
    } else {
      result = this.engine.dispatch(peer, request);
    }
    if (message.kind === 'req') {
      void this.send(peer, { kind: 'res', reqId: message.reqId, event: message.event,
        payload: { ok: result.ok, error: result.error } satisfies RoomReply });
    }
  }

  private receiveHost(message: P2PMessage) {
    const session = this.session;
    if (!session) return;
    session.lastHostMessage = Date.now();
    if (message.kind === 'res' && message.reqId) {
      const pending = this.pending.get(message.reqId);
      const reply = message.payload as RoomReply;
      if (pending && pending.event === message.event && typeof reply?.ok === 'boolean') this.resolve(message.reqId, pending, reply);
    } else if (message.kind === 'event') {
      if (message.event === 'room:state') this.applyRoom(message.payload);
      else if (message.event === 'game:reaction') this.events.reaction(message.payload as ReactionStampEvent);
    }
  }

  private dropPeer(peer: string) {
    this.reassembler.clear(peer);
    this.sentArtwork.delete(peer);
    this.requestBudget.delete(peer);
    this.engine.disconnect(peer, true);
  }

  private tick() {
    const now = Date.now();
    this.reassembler.expire(now);
    const session = this.session;
    if (!session) return;
    if (session.host === this.playerId) {
      this.engine.tick(now);
      if (now - this.lastHeartbeat >= HEARTBEAT_INTERVAL) {
        this.lastHeartbeat = now;
        for (const peer of this.connectedPeers()) {
          void this.send(peer, { kind: 'event', event: 'room:heartbeat' });
        }
      }
    } else if (now - session.lastHostMessage >= HOST_TIMEOUT) {
      this.resetSession('房主长时间未响应，已返回主菜单');
    }
  }
}
