import {
  MAX_PLAYERS_PER_ROOM,
  STAR_LABELS,
  type AvatarId,
  type ChatMessage,
  type DrawingSubmission,
  type PodiumAward,
  type Player,
  type PublicRoomSummary,
  type RoomSettings,
  type RoomState,
  type RoundArtworkResult,
  type RoundSummary,
} from './types';
import { isValidPromptPackId, pickNextPrompt } from './prompts';

export const PROMPT_REVEAL_MS = 3200;
export const DEFAULT_VOTE_DURATION_SEC = 18;
export const ROUND_RESULTS_AUTO_MS = 16000;

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  packId: 'wild',
  drawDurationSec: 60,
  totalRounds: 3,
  isPublic: true,
  customPrompts: [],
  voteDurationSec: DEFAULT_VOTE_DURATION_SEC,
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // omits confusing 0/O/1/I

export function generateRoomCode(
  existingCodes: Set<string> = new Set(),
  randomFn: () => number = Math.random
): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(randomFn() * CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

export function sanitizeNickname(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed.slice(0, 14);
}

export function createPlayer(params: {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  nowMs?: number;
}): Player {
  return {
    id: params.id,
    name: sanitizeNickname(params.name) || '灵魂画手',
    avatar: params.avatar,
    isHost: params.isHost,
    isReady: params.isHost, // host is implicitly ready
    connected: true,
    totalScore: 0,
    totalVotesReceived: 0,
    fiveStarCount: 0,
    totalStrokes: 0,
    fastSubmitCount: 0,
    joinedAt: params.nowMs ?? Date.now(),
  };
}

export function createRoom(params: {
  code: string;
  host: Player;
  settings?: Partial<RoomSettings>;
  nowMs?: number;
}): RoomState {
  const now = params.nowMs ?? Date.now();
  return {
    code: params.code.toUpperCase(),
    createdAt: now,
    phase: 'LOBBY',
    settings: {
      ...DEFAULT_ROOM_SETTINGS,
      ...params.settings,
    },
    players: [{ ...params.host, isHost: true, isReady: true, connected: true }],
    currentRound: 0,
    usedPromptIds: [],
    currentPrompt: null,
    phaseStartedAt: now,
    phaseEndsAt: null,
    drawings: {},
    draftProgress: {},
    showcaseOrder: [],
    showcaseIndex: 0,
    votes: {},
    roundHistory: [],
    awards: [],
    chat: [],
  };
}

export function addPlayerToRoom(
  room: RoomState,
  incoming: { id: string; name: string; avatar: AvatarId },
  nowMs: number = Date.now()
): { ok: true; room: RoomState; rejoined: boolean } | { ok: false; error: string } {
  const existingIndex = room.players.findIndex((p) => p.id === incoming.id);
  if (existingIndex !== -1) {
    // Idempotent rejoin: reconnect and refresh nickname/avatar if in lobby
    const updatedPlayers = room.players.map((p, idx) =>
      idx === existingIndex
        ? {
            ...p,
            connected: true,
            name: sanitizeNickname(incoming.name) || p.name,
            avatar: incoming.avatar || p.avatar,
          }
        : p
    );
    return {
      ok: true,
      rejoined: true,
      room: { ...room, players: updatedPlayers },
    };
  }

  if (room.phase !== 'LOBBY') {
    return { ok: false, error: '该房间对局已经开始，请等本局结束或加入其他房间' };
  }

  if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
    return { ok: false, error: `房间已满（最多 ${MAX_PLAYERS_PER_ROOM} 人）` };
  }

  const cleanName = sanitizeNickname(incoming.name);
  if (!cleanName) {
    return { ok: false, error: '请先输入你的画师昵称' };
  }

  const newPlayer = createPlayer({
    id: incoming.id,
    name: cleanName,
    avatar: incoming.avatar,
    isHost: room.players.length === 0,
    nowMs,
  });

  return {
    ok: true,
    rejoined: false,
    room: {
      ...room,
      players: [...room.players, newPlayer],
    },
  };
}

export function removePlayerFromRoom(
  room: RoomState,
  playerId: string,
  hardRemoveInLobby: boolean = true
): RoomState {
  const target = room.players.find((p) => p.id === playerId);
  if (!target) return room;

  if (room.phase === 'LOBBY' && hardRemoveInLobby) {
    const remaining = room.players.filter((p) => p.id !== playerId);
    if (remaining.length > 0 && target.isHost) {
      remaining[0] = { ...remaining[0], isHost: true, isReady: true };
    }
    return { ...room, players: remaining };
  }

  // During an active match, mark disconnected so artworks/scores stay intact; transfer host if needed
  let nextPlayers = room.players.map((p) =>
    p.id === playerId ? { ...p, connected: false } : p
  );

  if (target.isHost) {
    const nextHostIdx = nextPlayers.findIndex((p) => p.connected);
    if (nextHostIdx !== -1) {
      nextPlayers = nextPlayers.map((p, idx) => ({
        ...p,
        isHost: idx === nextHostIdx,
      }));
    }
  }

  return { ...room, players: nextPlayers };
}

export function togglePlayerReady(room: RoomState, playerId: string): RoomState {
  if (room.phase !== 'LOBBY') return room;
  return {
    ...room,
    players: room.players.map((p) =>
      p.id === playerId && !p.isHost ? { ...p, isReady: !p.isReady } : p
    ),
  };
}

export function updateRoomSettings(
  room: RoomState,
  actorId: string,
  patch: Partial<RoomSettings>
): { ok: true; room: RoomState } | { ok: false; error: string } {
  const actor = room.players.find((p) => p.id === actorId);
  if (!actor || !actor.isHost) {
    return { ok: false, error: '只有房主可以修改房间规则' };
  }
  if (room.phase !== 'LOBBY') {
    return { ok: false, error: '游戏进行中无法修改规则' };
  }

  const allowedDurations = [30, 45, 60, 90, 120];
  const allowedRounds = [1, 2, 3, 5];

  const nextSettings: RoomSettings = {
    ...room.settings,
    ...patch,
    packId:
      typeof patch.packId === 'string' && isValidPromptPackId(patch.packId)
        ? patch.packId
        : room.settings.packId,
    drawDurationSec:
      patch.drawDurationSec && allowedDurations.includes(patch.drawDurationSec)
        ? patch.drawDurationSec
        : room.settings.drawDurationSec,
    totalRounds:
      patch.totalRounds && allowedRounds.includes(patch.totalRounds)
        ? patch.totalRounds
        : room.settings.totalRounds,
    customPrompts: Array.isArray(patch.customPrompts)
      ? patch.customPrompts
          .map((s) => s.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 20)
      : room.settings.customPrompts,
  };

  return {
    ok: true,
    room: {
      ...room,
      settings: nextSettings,
    },
  };
}

export function appendChatMessage(
  room: RoomState,
  playerId: string,
  rawText: string,
  nowMs: number = Date.now()
): RoomState {
  const player = room.players.find((p) => p.id === playerId);
  const text = rawText.trim().slice(0, 120);
  if (!player || !text) return room;

  const msg: ChatMessage = {
    id: `msg-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    playerId: player.id,
    playerName: player.name,
    playerAvatar: player.avatar,
    text,
    timestamp: nowMs,
  };

  return {
    ...room,
    chat: [...room.chat.slice(-49), msg],
  };
}

export function startMatchOrNextRound(
  room: RoomState,
  nowMs: number = Date.now(),
  randomFn: () => number = Math.random
): { ok: true; room: RoomState } | { ok: false; error: string } {
  const connectedCount = room.players.filter((p) => p.connected).length;
  if (connectedCount === 0) {
    return { ok: false, error: '房间内没有在线玩家' };
  }

  const nextRound = room.phase === 'LOBBY' ? 1 : room.currentRound + 1;
  if (nextRound > room.settings.totalRounds) {
    return {
      ok: true,
      room: finalizeMatch(room, nowMs),
    };
  }

  const prompt = pickNextPrompt(
    room.settings.packId,
    room.usedPromptIds,
    room.settings.customPrompts,
    randomFn
  );

  return {
    ok: true,
    room: {
      ...room,
      phase: 'PROMPT_REVEAL',
      currentRound: nextRound,
      currentPrompt: prompt,
      usedPromptIds: [...room.usedPromptIds, prompt.id],
      phaseStartedAt: nowMs,
      phaseEndsAt: nowMs + PROMPT_REVEAL_MS,
      drawings: {},
      draftProgress: {},
      showcaseOrder: [],
      showcaseIndex: 0,
      votes: {},
    },
  };
}

export function beginDrawingPhase(room: RoomState, nowMs: number = Date.now()): RoomState {
  if (room.phase !== 'PROMPT_REVEAL') return room;
  return {
    ...room,
    phase: 'DRAWING',
    phaseStartedAt: nowMs,
    phaseEndsAt: nowMs + room.settings.drawDurationSec * 1000,
  };
}

export function updateDraftProgress(
  room: RoomState,
  playerId: string,
  strokeCount: number
): RoomState {
  if (room.phase !== 'DRAWING') return room;
  return {
    ...room,
    draftProgress: {
      ...room.draftProgress,
      [playerId]: Math.max(0, Math.floor(strokeCount)),
    },
  };
}

export function submitDrawing(
  room: RoomState,
  params: {
    playerId: string;
    dataUrl: string;
    strokeCount: number;
    isAutoSubmitted?: boolean;
  },
  nowMs: number = Date.now()
): { room: RoomState; allSubmitted: boolean } {
  if (room.phase !== 'DRAWING') {
    return { room, allSubmitted: false };
  }

  const player = room.players.find((p) => p.id === params.playerId);
  if (!player) {
    return { room, allSubmitted: false };
  }

  // Idempotent: if already manually submitted, keep it
  if (room.drawings[params.playerId] && params.isAutoSubmitted) {
    return { room, allSubmitted: haveAllConnectedSubmitted(room) };
  }

  const submission: DrawingSubmission = {
    id: `art-r${room.currentRound}-${params.playerId}`,
    round: room.currentRound,
    promptText: room.currentPrompt?.text ?? '自由发挥',
    playerId: player.id,
    playerName: player.name,
    playerAvatar: player.avatar,
    dataUrl: params.dataUrl,
    strokeCount: Math.max(0, Math.floor(params.strokeCount)),
    submittedAt: nowMs,
    isAutoSubmitted: Boolean(params.isAutoSubmitted),
  };

  const nextDrawings = {
    ...room.drawings,
    [params.playerId]: submission,
  };

  // Track fast-submit bonus stat (submitted with >= 30% time remaining and at least 3 strokes)
  const totalMs = room.settings.drawDurationSec * 1000;
  const elapsedMs = Math.max(0, nowMs - room.phaseStartedAt);
  const isFast = !params.isAutoSubmitted && params.strokeCount >= 3 && elapsedMs <= totalMs * 0.7;

  const alreadySubmitted = Boolean(room.drawings[params.playerId]);
  const nextPlayers = room.players.map((p) => {
    if (p.id !== params.playerId || alreadySubmitted) return p;
    return {
      ...p,
      totalStrokes: p.totalStrokes + submission.strokeCount,
      fastSubmitCount: p.fastSubmitCount + (isFast ? 1 : 0),
    };
  });

  const nextRoom: RoomState = {
    ...room,
    players: nextPlayers,
    drawings: nextDrawings,
  };

  return {
    room: nextRoom,
    allSubmitted: haveAllConnectedSubmitted(nextRoom),
  };
}

export function haveAllConnectedSubmitted(room: RoomState): boolean {
  const activePlayers = room.players.filter((p) => p.connected);
  if (activePlayers.length === 0) return false;
  return activePlayers.every((p) => Boolean(room.drawings[p.id]));
}

export function startVotingPhase(
  room: RoomState,
  nowMs: number = Date.now(),
  randomFn: () => number = Math.random
): RoomState {
  // Ensure every connected player has at least a blank fallback entry if somehow missing
  const drawings = { ...room.drawings };
  for (const p of room.players) {
    if (p.connected && !drawings[p.id]) {
      drawings[p.id] = {
        id: `art-r${room.currentRound}-${p.id}`,
        round: room.currentRound,
        promptText: room.currentPrompt?.text ?? '自由发挥',
        playerId: p.id,
        playerName: p.name,
        playerAvatar: p.avatar,
        dataUrl: '',
        strokeCount: 0,
        submittedAt: nowMs,
        isAutoSubmitted: true,
      };
    }
  }

  const order = Object.keys(drawings);
  // Fisher-Yates shuffle for fair anonymous showcase
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  if (order.length === 0) {
    return finishRoundVoting(room, nowMs);
  }

  return {
    ...room,
    phase: 'VOTING',
    drawings,
    showcaseOrder: order,
    showcaseIndex: 0,
    votes: {},
    phaseStartedAt: nowMs,
    phaseEndsAt: nowMs + room.settings.voteDurationSec * 1000,
  };
}

export function getEligibleVotersForShowcase(room: RoomState, targetPlayerId: string): Player[] {
  const active = room.players.filter((p) => p.connected);
  // In solo practice mode (1 player), allow self-rating so the user can experience the voting UI!
  if (active.length <= 1) {
    return active;
  }
  return active.filter((p) => p.id !== targetPlayerId);
}

export function castVote(
  room: RoomState,
  voterId: string,
  targetPlayerId: string,
  rawStars: number
): { ok: true; room: RoomState; allVotedForCurrent: boolean } | { ok: false; error: string } {
  if (room.phase !== 'VOTING') {
    return { ok: false, error: '当前不在投票环节' };
  }

  const currentTargetId = room.showcaseOrder[room.showcaseIndex];
  if (!currentTargetId || currentTargetId !== targetPlayerId) {
    return { ok: false, error: '只能给当前展示的作品打分' };
  }

  const eligible = getEligibleVotersForShowcase(room, targetPlayerId);
  if (!eligible.some((p) => p.id === voterId)) {
    return { ok: false, error: '不能给自己的作品打分哦' };
  }

  const stars = Math.min(5, Math.max(1, Math.round(rawStars)));
  const targetVotes = {
    ...(room.votes[targetPlayerId] ?? {}),
    [voterId]: stars,
  };

  const nextRoom: RoomState = {
    ...room,
    votes: {
      ...room.votes,
      [targetPlayerId]: targetVotes,
    },
  };

  const allVotedForCurrent = eligible.every((p) => typeof targetVotes[p.id] === 'number');

  return {
    ok: true,
    room: nextRoom,
    allVotedForCurrent,
  };
}

export function advanceShowcaseOrFinishRound(
  room: RoomState,
  nowMs: number = Date.now()
): RoomState {
  if (room.phase !== 'VOTING') return room;

  const nextIdx = room.showcaseIndex + 1;
  if (nextIdx < room.showcaseOrder.length) {
    return {
      ...room,
      showcaseIndex: nextIdx,
      phaseStartedAt: nowMs,
      phaseEndsAt: nowMs + room.settings.voteDurationSec * 1000,
    };
  }

  return finishRoundVoting(room, nowMs);
}

export function finishRoundVoting(room: RoomState, nowMs: number = Date.now()): RoomState {
  const artworkResults: RoundArtworkResult[] = Object.values(room.drawings).map((drawing) => {
    const voteMap = room.votes[drawing.playerId] ?? {};
    const starValues = Object.values(voteMap);
    const voteCount = starValues.length;
    const sumStars = starValues.reduce((acc, s) => acc + s, 0);
    const averageStars = voteCount > 0 ? Number((sumStars / voteCount).toFixed(2)) : 0;
    const fiveStarVotes = starValues.filter((s) => s === 5).length;

    // Points formula: base points from STAR_LABELS averaged + 80 bonus per 5-star vote + 50 participation if strokes > 0
    const rawVotePoints = starValues.reduce(
      (acc, s) => acc + (STAR_LABELS[s]?.points ?? s * 120),
      0
    );
    const avgVotePoints = voteCount > 0 ? Math.round(rawVotePoints / voteCount) : 0;
    const effortBonus = drawing.strokeCount > 0 ? 50 : 0;
    const pointsEarned = avgVotePoints + fiveStarVotes * 80 + effortBonus;

    return {
      drawing,
      averageStars,
      voteCount,
      fiveStarVotes,
      pointsEarned,
      rank: 1,
    };
  });

  // Sort highest points -> highest avg stars -> highest 5-star count -> earliest submit
  artworkResults.sort((a, b) => {
    if (b.pointsEarned !== a.pointsEarned) return b.pointsEarned - a.pointsEarned;
    if (b.averageStars !== a.averageStars) return b.averageStars - a.averageStars;
    if (b.fiveStarVotes !== a.fiveStarVotes) return b.fiveStarVotes - a.fiveStarVotes;
    return a.drawing.submittedAt - b.drawing.submittedAt;
  });

  // Assign dense competition ranks (1, 1, 3)
  artworkResults.forEach((res, idx) => {
    if (idx > 0 && res.pointsEarned === artworkResults[idx - 1].pointsEarned) {
      res.rank = artworkResults[idx - 1].rank;
    } else {
      res.rank = idx + 1;
    }
  });

  const pointsByPlayer = new Map<string, RoundArtworkResult>();
  for (const res of artworkResults) {
    pointsByPlayer.set(res.drawing.playerId, res);
  }

  const updatedPlayers = room.players.map((p) => {
    const res = pointsByPlayer.get(p.id);
    if (!res) return p;
    return {
      ...p,
      totalScore: p.totalScore + res.pointsEarned,
      totalVotesReceived: p.totalVotesReceived + res.voteCount,
      fiveStarCount: p.fiveStarCount + res.fiveStarVotes,
    };
  });

  const summary: RoundSummary = {
    round: room.currentRound,
    prompt: room.currentPrompt ?? {
      id: `round-${room.currentRound}`,
      text: '自由创作',
      packId: room.settings.packId,
    },
    results: artworkResults,
    mvpPlayerId: artworkResults[0]?.drawing.playerId ?? null,
  };

  const nextRoom: RoomState = {
    ...room,
    players: updatedPlayers,
    roundHistory: [...room.roundHistory, summary],
    phase: 'ROUND_RESULTS',
    phaseStartedAt: nowMs,
    phaseEndsAt: nowMs + ROUND_RESULTS_AUTO_MS,
  };

  // If this was the final round and solo or auto-check, keep ROUND_RESULTS first so players see the round reveal before podium
  return nextRoom;
}

export function computePodiumAwards(room: RoomState): PodiumAward[] {
  if (room.players.length === 0) return [];
  const awards: PodiumAward[] = [];

  // 1. 镇馆之宝奖 (Single highest-scoring artwork across all rounds)
  let bestArt: RoundArtworkResult | null = null;
  for (const round of room.roundHistory) {
    for (const res of round.results) {
      if (!bestArt || res.pointsEarned > bestArt.pointsEarned) {
        bestArt = res;
      }
    }
  }
  if (bestArt) {
    const shortPrompt =
      bestArt.drawing.promptText.length > 14
        ? `${bestArt.drawing.promptText.slice(0, 14)}…`
        : bestArt.drawing.promptText;
    awards.push({
      id: 'masterpiece',
      title: '镇馆之宝奖',
      subtitle: `单幅《${shortPrompt}》斩获全场最高分`,
      playerId: bestArt.drawing.playerId,
      playerName: bestArt.drawing.playerName,
      playerAvatar: bestArt.drawing.playerAvatar,
      metricLabel: `${bestArt.pointsEarned} 分`,
    });
  }

  // 2. 笔触狂魔奖 (Most total strokes)
  const strokeKing = [...room.players].sort((a, b) => b.totalStrokes - a.totalStrokes)[0];
  if (strokeKing && strokeKing.totalStrokes > 0) {
    awards.push({
      id: 'stroke-king',
      title: '细节狂魔奖',
      subtitle: '画笔几乎冒烟，每一笔都是对艺术的执念',
      playerId: strokeKing.id,
      playerName: strokeKing.name,
      playerAvatar: strokeKing.avatar,
      metricLabel: `${strokeKing.totalStrokes} 笔`,
    });
  }

  // 3. 闪电交卷王 or 卢浮宫常客 (Most 5-star votes or fastest submissions)
  const fiveStarKing = [...room.players].sort((a, b) => b.fiveStarCount - a.fiveStarCount)[0];
  if (fiveStarKing && fiveStarKing.fiveStarCount > 0) {
    awards.push({
      id: 'five-star',
      title: '卢浮宫认证大师',
      subtitle: '全场五星好评收割机，审美降维打击',
      playerId: fiveStarKing.id,
      playerName: fiveStarKing.name,
      playerAvatar: fiveStarKing.avatar,
      metricLabel: `${fiveStarKing.fiveStarCount} 次五星`,
    });
  } else {
    const speedster = [...room.players].sort((a, b) => b.fastSubmitCount - a.fastSubmitCount)[0];
    if (speedster && speedster.fastSubmitCount > 0) {
      awards.push({
        id: 'speedster',
        title: '秋名山神笔',
        subtitle: '交卷速度堪比闪电，绝不拖泥带水',
        playerId: speedster.id,
        playerName: speedster.name,
        playerAvatar: speedster.avatar,
        metricLabel: `${speedster.fastSubmitCount} 次极速交卷`,
      });
    }
  }

  return awards;
}

export function finalizeMatch(room: RoomState, nowMs: number = Date.now()): RoomState {
  const awards = computePodiumAwards(room);
  return {
    ...room,
    phase: 'FINAL_PODIUM',
    awards,
    phaseStartedAt: nowMs,
    phaseEndsAt: null,
  };
}

export function resetRoomForRematch(room: RoomState, nowMs: number = Date.now()): RoomState {
  const connectedPlayers = room.players.filter((p) => p.connected);
  const playersToKeep = connectedPlayers.length > 0 ? connectedPlayers : room.players;
  const resetPlayers = playersToKeep.map((p, idx) => ({
    ...p,
    isHost: idx === 0 ? true : p.isHost && idx === 0,
    isReady: idx === 0,
    totalScore: 0,
    totalVotesReceived: 0,
    fiveStarCount: 0,
    totalStrokes: 0,
    fastSubmitCount: 0,
  }));

  // Ensure existing host stays host if still connected
  const currentHostIdx = playersToKeep.findIndex((p) => p.isHost);
  if (currentHostIdx !== -1) {
    resetPlayers.forEach((p, idx) => {
      p.isHost = idx === currentHostIdx;
      p.isReady = idx === currentHostIdx;
    });
  }

  return {
    ...room,
    phase: 'LOBBY',
    players: resetPlayers,
    currentRound: 0,
    currentPrompt: null,
    phaseStartedAt: nowMs,
    phaseEndsAt: null,
    drawings: {},
    draftProgress: {},
    showcaseOrder: [],
    showcaseIndex: 0,
    votes: {},
    roundHistory: [],
    awards: [],
  };
}

export function toPublicRoomSummary(room: RoomState): PublicRoomSummary {
  const host = room.players.find((p) => p.isHost) ?? room.players[0];
  return {
    code: room.code,
    hostName: host?.name ?? '房主',
    playerCount: room.players.filter((p) => p.connected).length,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    phase: room.phase,
    packId: room.settings.packId,
    totalRounds: room.settings.totalRounds,
    drawDurationSec: room.settings.drawDurationSec,
  };
}

export function getSortedLeaderboard(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.fiveStarCount !== a.fiveStarCount) return b.fiveStarCount - a.fiveStarCount;
    return a.joinedAt - b.joinedAt;
  });
}
