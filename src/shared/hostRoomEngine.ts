import {
  addPlayerToRoom, advanceShowcaseOrFinishRound, appendChatMessage, beginDrawingPhase,
  castVote, createPlayer, createRoom, finalizeMatch, generateRoomCode, removePlayerFromRoom,
  resetRoomForRematch, startMatchOrNextRound, startVotingPhase, submitDrawing,
  togglePlayerReady, toPublicRoomSummary, updateDraftProgress, updateRoomSettings,
} from './gameLogic';
import { REACTION_STAMPS, type AvatarId, type ReactionStampEvent, type RoomSettings, type RoomState } from './types';

export const DRAWING_TIMEUP_GRACE_MS = 8000;

export interface RoomProfile {
  playerId: string;
  name: string;
  avatar: AvatarId;
}

export interface RoomActions {
  'room:create': RoomProfile & { settings?: Partial<RoomSettings>; autoStartSolo?: boolean };
  'room:join': RoomProfile & { roomCode: string };
  'room:leave': undefined;
  'room:ready': undefined;
  'room:settings': Partial<RoomSettings>;
  'room:chat': string;
  'game:start': undefined;
  'game:draftSync': { dataUrl?: string; strokeCount: number };
  'game:submitDrawing': { dataUrl: string; strokeCount: number };
  'game:proceedToVoting': undefined;
  'game:vote': { targetPlayerId: string; stars: number };
  'game:reaction': string;
  'game:nextRound': undefined;
  'game:rematch': undefined;
}

export const ROOM_ACTIONS = [
  'room:create', 'room:join', 'room:leave', 'room:ready', 'room:settings', 'room:chat',
  'game:start', 'game:draftSync', 'game:submitDrawing', 'game:proceedToVoting',
  'game:vote', 'game:reaction', 'game:nextRound', 'game:rematch',
] as const satisfies readonly (keyof RoomActions)[];

export type RoomAction = keyof RoomActions;
export type RoomRequest = {
  [K in RoomAction]: { event: K; payload: RoomActions[K] }
}[RoomAction];
export interface RoomReply { ok: boolean; room?: RoomState; error?: string }
type RoomNotice =
  | { event: 'room:state'; payload: RoomState }
  | { event: 'game:reaction'; payload: ReactionStampEvent }
  | { event: 'rooms:list' };

const OK = { ok: true };
const fail = (error: string): RoomReply => ({ ok: false, error });
type Binding = { roomCode: string; playerId: string };
type Snapshot = { dataUrl: string; strokeCount: number };
type Match = {
  room: RoomState;
  drafts: Map<string, Snapshot>;
  graceEndsAt?: number;
  advanceAt?: number;
  purgeAt?: number;
};

export class HostRoomEngine {
  private readonly matches = new Map<string, Match>();
  private readonly bindings = new Map<string, Binding>();

  constructor(
    private readonly notify: (notice: RoomNotice) => void,
    private readonly now: () => number = Date.now,
  ) {}

  get size() { return this.matches.size; }

  roomCode(peer: string) { return this.bindings.get(peer)?.roomCode; }

  publicRooms() {
    return Array.from(this.matches.values(), ({ room }) => room)
      .filter(room => room.settings.isPublic && room.phase === 'LOBBY' && room.players.some(p => p.connected))
      .map(toPublicRoomSummary)
      .sort((a, b) => b.playerCount - a.playerCount);
  }

  closeRoom(code: string) {
    if (!this.matches.delete(code)) return;
    for (const [peer, binding] of this.bindings) {
      if (binding.roomCode === code) this.bindings.delete(peer);
    }
    this.notify({ event: 'rooms:list' });
  }

  private publish(match: Match, room: RoomState, list = false): RoomReply {
    match.room = room;
    this.notify({ event: 'room:state', payload: room });
    if (list) this.notify({ event: 'rooms:list' });
    return OK;
  }

  private bind(peer: string, roomCode: string, playerId: string) {
    const previous = this.bindings.get(peer);
    if (previous && (previous.roomCode !== roomCode || previous.playerId !== playerId)) {
      this.disconnect(peer, true);
    }
    for (const [oldPeer, binding] of this.bindings) {
      if (oldPeer !== peer && binding.roomCode === roomCode && binding.playerId === playerId) {
        this.bindings.delete(oldPeer);
      }
    }
    this.bindings.set(peer, { roomCode, playerId });
  }

  disconnect(peer: string, explicit = false) {
    const binding = this.bindings.get(peer);
    if (!binding) return;
    this.bindings.delete(peer);
    const match = this.matches.get(binding.roomCode);
    if (!match) return;

    const room = removePlayerFromRoom(match.room, binding.playerId, explicit);
    if (explicit && !room.players.some(p => p.connected)) {
      this.closeRoom(room.code);
      return;
    }
    if (!room.players.some(p => p.connected)) match.purgeAt = this.now() + 15000;
    if (explicit && room.phase === 'LOBBY') match.drafts.delete(binding.playerId);
    this.publish(match, room, true);
  }

  dispatch(peer: string, request: RoomRequest): RoomReply {
    const now = this.now();
    if (request.event === 'room:create') {
      const input = request.payload;
      if (typeof input?.name !== 'string' || !input.name.trim()) return fail('请先输入你的画师昵称');
      if (!validId(input.playerId)) return fail('玩家身份无效');
      const code = generateRoomCode(new Set(this.matches.keys()));
      const host = createPlayer({ id: input.playerId, name: input.name, avatar: avatar(input.avatar, 'ink-cat'), isHost: true, nowMs: now });
      let room = createRoom({ code, host, nowMs: now });
      const settings = updateRoomSettings(room, host.id, cleanSettings(input.settings));
      if (settings.ok) room = settings.room;

      if (input.autoStartSolo === true) {
        const requested = input.settings?.drawDurationSec;
        const duration = typeof requested === 'number' && requested >= 3 && requested <= 120 ? Math.floor(requested) : 60;
        room = { ...room, settings: { ...room.settings, isPublic: false, totalRounds: 1, drawDurationSec: duration } };
        const started = startMatchOrNextRound(room, now);
        if (started.ok) room = beginDrawingPhase(started.room, now);
      }

      const match = { room, drafts: new Map<string, Snapshot>() };
      this.matches.set(code, match);
      this.bind(peer, code, host.id);
      this.publish(match, room, true);
      return { ok: true, room };
    }

    if (request.event === 'room:join') {
      const input = request.payload;
      const code = typeof input?.roomCode === 'string' ? input.roomCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4}$/.test(code)) return fail('请输入正确的 4 位房间号');
      const match = this.matches.get(code);
      if (!match) return fail(`找不到房间 ${code}，请检查房间号是否正确`);
      if (!validId(input.playerId) || typeof input.name !== 'string') return fail('玩家身份无效');
      const joined = addPlayerToRoom(match.room, { id: input.playerId, name: input.name, avatar: avatar(input.avatar, 'angry-pencil') }, now);
      if (!joined.ok) return fail(joined.error);
      this.bind(peer, code, input.playerId);
      match.purgeAt = undefined;
      this.publish(match, joined.room, true);
      return { ok: true, room: joined.room };
    }

    const binding = this.bindings.get(peer);
    const match = binding && this.matches.get(binding.roomCode);
    if (!binding || !match) return fail('你已离开房间');
    const { playerId } = binding;
    const { room } = match;
    const actor = room.players.find(player => player.id === playerId && player.connected);
    if (!actor) return fail('你已离开房间');

    switch (request.event) {
      case 'room:leave':
        this.disconnect(peer, true);
        return OK;
      case 'room:ready':
        return this.publish(match, togglePlayerReady(room, playerId));
      case 'room:settings': {
        const result = updateRoomSettings(room, playerId, cleanSettings(request.payload));
        return result.ok ? this.publish(match, result.room, true) : fail(result.error);
      }
      case 'room:chat':
        return this.publish(match, appendChatMessage(room, playerId, typeof request.payload === 'string' ? request.payload : '', now));
      case 'game:start': {
        if (!actor.isHost) return fail('只有房主可以开始游戏');
        const started = startMatchOrNextRound(room, now);
        if (!started.ok) return fail(started.error);
        this.resetRound(match);
        return this.publish(match, started.room, true);
      }
      case 'game:draftSync': {
        if (room.phase !== 'DRAWING' || !request.payload) return fail('当前不在画画环节');
        const { dataUrl, strokeCount } = request.payload;
        const count = safeCount(strokeCount);
        if (isArtwork(dataUrl)) {
          match.drafts.set(playerId, { dataUrl, strokeCount: count });
          if (match.graceEndsAt && room.drawings[playerId]?.isAutoSubmitted) {
            const previous = room.drawings[playerId];
            return this.publish(match, { ...room, drawings: {
              ...room.drawings, [playerId]: { ...previous, dataUrl, strokeCount: count },
            } });
          }
        }
        if (room.draftProgress[playerId] === count) return OK;
        return this.publish(match, updateDraftProgress(room, playerId, count));
      }
      case 'game:submitDrawing': {
        if (room.phase !== 'DRAWING' || !request.payload) return fail('当前不在画画环节');
        if (room.drawings[playerId] && !room.drawings[playerId].isAutoSubmitted) return OK;
        const { dataUrl, strokeCount } = request.payload;
        const result = submitDrawing(room, {
          playerId, dataUrl: isArtwork(dataUrl) ? dataUrl : '', strokeCount: safeCount(strokeCount),
        }, now);
        const next = result.allSubmitted && !match.graceEndsAt ? startVotingPhase(result.room, now) : result.room;
        return this.publish(match, next);
      }
      case 'game:proceedToVoting':
        if (!actor.isHost || room.phase !== 'DRAWING' || !match.graceEndsAt) return fail('暂时无法进入投票');
        match.graceEndsAt = undefined;
        return this.publish(match, startVotingPhase(room, now));
      case 'game:vote': {
        if (!request.payload || !Number.isFinite(request.payload.stars)) return fail('评分无效');
        const { targetPlayerId, stars } = request.payload;
        const voted = castVote(room, playerId, targetPlayerId, stars);
        if (!voted.ok) return fail(voted.error);
        if (voted.allVotedForCurrent) match.advanceAt ??= now + 900;
        return this.publish(match, voted.room);
      }
      case 'game:reaction': {
        const stamp = REACTION_STAMPS.find(item => item.id === request.payload);
        if (!stamp) return fail('表情不存在');
        this.notify({ event: 'game:reaction', payload: {
          id: `rx-${now}-${Math.random().toString(36).slice(2, 6)}`, roomCode: room.code,
          senderId: playerId, senderName: actor.name, stampId: stamp.id, label: stamp.label,
          xPercent: 14 + Math.random() * 72,
        } });
        return OK;
      }
      case 'game:nextRound':
        if (!actor.isHost || room.phase !== 'ROUND_RESULTS') return fail('暂时无法进入下一轮');
        return this.nextRound(match, now);
      case 'game:rematch':
        if (!actor.isHost) return fail('只有房主可以发起重赛');
        this.resetRound(match);
        return this.publish(match, resetRoomForRematch(room, now), true);
    }
  }

  private resetRound(match: Match) {
    match.drafts.clear();
    match.graceEndsAt = undefined;
    match.advanceAt = undefined;
  }

  private nextRound(match: Match, now: number) {
    const { room } = match;
    if (room.currentRound >= room.settings.totalRounds) return this.publish(match, finalizeMatch(room, now));
    const next = startMatchOrNextRound(room, now);
    if (!next.ok) return fail(next.error);
    this.resetRound(match);
    return this.publish(match, next.room);
  }

  tick(now = this.now()) {
    for (const match of this.matches.values()) {
      const { room } = match;
      if (match.purgeAt !== undefined && now >= match.purgeAt) {
        this.closeRoom(room.code);
        continue;
      }
      const ended = room.phaseEndsAt !== null && now >= room.phaseEndsAt;
      if (room.phase === 'VOTING' && (ended || (match.advanceAt !== undefined && now >= match.advanceAt))) {
        match.advanceAt = undefined;
        this.publish(match, advanceShowcaseOrFinishRound(room, now));
      } else if (ended && room.phase === 'PROMPT_REVEAL') {
        this.publish(match, beginDrawingPhase(room, now));
      } else if (ended && room.phase === 'ROUND_RESULTS') {
        this.nextRound(match, now);
      } else if (ended && room.phase === 'DRAWING') {
        if (match.graceEndsAt === undefined) {
          let updated = room;
          for (const player of room.players) {
            if (!player.connected || updated.drawings[player.id]) continue;
            const draft = match.drafts.get(player.id);
            updated = submitDrawing(updated, {
              playerId: player.id, dataUrl: draft?.dataUrl ?? '',
              strokeCount: draft?.strokeCount ?? updated.draftProgress[player.id] ?? 0,
              isAutoSubmitted: true,
            }, now).room;
          }
          match.graceEndsAt = now + DRAWING_TIMEUP_GRACE_MS;
          this.publish(match, updated);
        } else if (now >= match.graceEndsAt) {
          match.graceEndsAt = undefined;
          this.publish(match, startVotingPhase(room, now));
        }
      }
    }
  }
}

const AVATARS: ReadonlySet<string> = new Set([
  'ink-cat', 'angry-pencil', 'paint-bucket', 'abstract-sage',
  'night-owl', 'palette-spirit', 'salty-fish', 'pixel-goose',
]);
function avatar(value: AvatarId, fallback: AvatarId) { return AVATARS.has(value) ? value : fallback; }
function validId(value: unknown): value is string { return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value); }
function safeCount(value: number) { return Number.isFinite(value) ? Math.max(0, Math.min(1000000, Math.floor(value))) : 0; }
function isArtwork(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/(?:png|webp|jpeg);base64,/.test(value);
}

function cleanSettings(input?: Partial<RoomSettings>): Partial<RoomSettings> {
  return {
    ...(typeof input?.packId === 'string' ? { packId: input.packId } : {}),
    ...(typeof input?.drawDurationSec === 'number' ? { drawDurationSec: input.drawDurationSec } : {}),
    ...(typeof input?.totalRounds === 'number' ? { totalRounds: input.totalRounds } : {}),
    ...(typeof input?.isPublic === 'boolean' ? { isPublic: input.isPublic } : {}),
    ...(Array.isArray(input?.customPrompts) ? {
      customPrompts: input.customPrompts.slice(0, 100).filter(item => typeof item === 'string'),
    } : {}),
    ...(typeof input?.voteDurationSec === 'number' && input.voteDurationSec >= 1 && input.voteDurationSec <= 120
      ? { voteDurationSec: input.voteDurationSec } : {}),
  };
}
