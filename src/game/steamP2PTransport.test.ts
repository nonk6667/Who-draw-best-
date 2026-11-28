import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import type { SteamNotice, SteamP2PBridge } from './desktopBridge';
import { SteamP2PTransport } from './steamP2PTransport';
import type { ReactionStampEvent, RoomState } from '../shared/types';
import { REACTION_STAMPS } from '../shared/types';

const hostId = '76561198000000001';
const guestId = '76561198000000002';
const lobbyId = '109775240000000001';

function fakeSteamNetwork() {
  const listeners = new Map<string, (notice: SteamNotice) => void>();
  const members = new Set<string>();
  let ownerId: string | undefined;
  let data: Record<string, string> = {};
  let openedInvite: string | undefined;
  let fragmentedPackets = 0;

  const membership = () => ({ lobbyId, ownerId, members: Array.from(members) });
  const publish = () => {
    for (const member of members) listeners.get(member)?.({ kind: 'membership', ...membership() });
  };

  function leave(id: string) {
    members.delete(id);
    if (ownerId === id) ownerId = members.values().next().value;
    publish();
  }

  const bridge = (id: string): SteamP2PBridge => ({
    async createLobby() {
      ownerId = id;
      members.add(id);
      return { ...membership(), data };
    },
    async joinLobby(target) {
      assert.equal(target, lobbyId);
      members.add(id);
      publish();
      return { ...membership(), data };
    },
    async leaveLobby() { leave(id); },
    async getLobbyMembers() { return membership(); },
    async updateLobbyData(update) {
      data = { ...update, app_tag: 'niubidraw-v1', host_steam_id: id };
      return true;
    },
    async searchLobbies(code) {
      if (!data.room_code || (code ? data.room_code !== code : data.is_public !== '1')) return [];
      return [{ lobbyId, code: data.room_code, hostName: data.host_name,
        playerCount: Number(data.player_count), maxPlayers: 8, phase: 'LOBBY', packId: 'wild',
        totalRounds: Number(data.total_rounds), drawDurationSec: Number(data.draw_duration_sec) }];
    },
    async inviteFriends(target) { openedInvite = target; return true; },
    async takeInvite() { return undefined; },
    async sendP2PPacket(target, bytes, reliable) {
      assert.equal(reliable, true);
      if (!members.has(target)) return false;
      if (JSON.parse(new TextDecoder().decode(bytes)).msgId) fragmentedPackets++;
      queueMicrotask(() => listeners.get(target)?.({ kind: 'packet', lobbyId, steamId: id, bytes }));
      return true;
    },
    subscribe(listener) {
      listeners.set(id, listener);
      return () => { listeners.delete(id); };
    },
  });

  return { bridge, leave, get openedInvite() { return openedInvite; }, get fragmentedPackets() { return fragmentedPackets; },
    invite(id: string) { listeners.get(id)?.({ kind: 'invite', lobbyId }); } };
}

function peer(network: ReturnType<typeof fakeSteamNetwork>, id: string, name: string) {
  let room: RoomState | null = null;
  const errors: string[] = [];
  const reactions: ReactionStampEvent[] = [];
  const profile = { playerId: id, name, avatar: 'ink-cat' as const };
  const transport = new SteamP2PTransport(network.bridge(id), id, {
    connected() {}, rooms() {}, room(state) { room = state; },
    reaction(item) { reactions.push(item); }, error(message) { errors.push(message); },
  }, () => profile);
  transport.start();
  return { transport, profile, errors, reactions, get room() { return room; } };
}

async function until(predicate: () => boolean, detail: string) {
  const deadline = Date.now() + 5000;
  while (!predicate()) {
    if (Date.now() >= deadline) assert.fail(detail);
    await delay(15);
  }
}

test('Steam transport joins by code and invitation, relays large artwork, and returns on host loss', { timeout: 15000 }, async t => {
  const network = fakeSteamNetwork();
  const host = peer(network, hostId, '墨汁猫');
  const guest = peer(network, guestId, '铅笔汪');
  t.after(() => { host.transport.dispose(); guest.transport.dispose(); });

  assert.equal((await host.transport.request('room:create', { ...host.profile, settings: { totalRounds: 2 } })).ok, true);
  const code = host.room!.code;
  assert.equal(await host.transport.inviteFriends(), true);
  assert.equal(network.openedInvite, lobbyId);
  assert.equal((await guest.transport.request('room:join', {
    ...guest.profile, playerId: hostId, roomCode: code,
  })).ok, true);
  assert.deepEqual(host.room!.players.map(player => player.id), [hostId, guestId]);
  await guest.transport.request('room:leave', undefined);
  await until(() => host.room?.players.length === 1, 'guest leave removes their engine binding');
  network.invite(guestId);
  await until(() => guest.room?.players.length === 2, 'running-game invite joins the Steam lobby');
  assert.equal((await guest.transport.request('room:chat', '准备画画')).ok, true);
  assert.equal(host.room!.chat[0].text, '准备画画');
  assert.equal((await guest.transport.request('game:reaction', REACTION_STAMPS[0].id)).ok, true);
  assert.equal(host.reactions[0].senderId, guestId);
  assert.equal((await guest.transport.request('room:ready', undefined)).ok, true);
  assert.equal((await host.transport.request('game:start', undefined)).ok, true);
  await until(() => guest.room?.phase === 'DRAWING', 'host timer advances the invitee to drawing');

  const artwork = 'data:image/webp;base64,' + 'A'.repeat(160_000);
  assert.equal((await guest.transport.request('game:submitDrawing', { dataUrl: artwork, strokeCount: 3 })).ok, true);
  assert.equal((await host.transport.request('game:submitDrawing', { dataUrl: artwork, strokeCount: 4 })).ok, true);
  await until(() => guest.room?.phase === 'VOTING', 'voting begins after both submissions');
  assert.ok(network.fragmentedPackets > 6);
  assert.equal(guest.room!.drawings[hostId].dataUrl, artwork);
  assert.equal(host.room!.drawings[guestId].dataUrl, artwork);

  const target = host.room!.showcaseOrder[0];
  const voter = target === hostId ? guest : host;
  assert.equal((await voter.transport.request('game:vote', { targetPlayerId: target, stars: 5 })).ok, true);
  await until(() => Object.keys(guest.room!.votes[target] ?? {}).length === 1, 'vote acknowledgement reaches guest');
  const guestVotes = guest.room!.votes[target];
  assert.equal(guestVotes[hostId], undefined);
  if (voter === guest) assert.equal(guestVotes[guestId], 5);

  network.leave(hostId);
  assert.equal(guest.room, null);
  assert.match(guest.errors.at(-1) ?? '', /房主已离开/);
});
