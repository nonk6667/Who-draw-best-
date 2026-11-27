import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import {
  addPlayerToRoom,
  advanceShowcaseOrFinishRound,
  appendChatMessage,
  beginDrawingPhase,
  castVote,
  createPlayer,
  createRoom,
  finalizeMatch,
  generateRoomCode,
  removePlayerFromRoom,
  resetRoomForRematch,
  startMatchOrNextRound,
  startVotingPhase,
  submitDrawing,
  togglePlayerReady,
  toPublicRoomSummary,
  updateDraftProgress,
  updateRoomSettings,
} from './src/shared/gameLogic';
import {
  REACTION_STAMPS,
  type AvatarId,
  type ReactionStampEvent,
  type RoomSettings,
  type RoomState,
} from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Authoritative in-memory room registry
const rooms = new Map<string, RoomState>();
// Latest autosaved canvas snapshot per room+player so timeout never loses work
const draftSnapshots = new Map<string, { dataUrl: string; strokeCount: number }>();
// Track post-countdown trophy-save grace window per room before entering VOTING
const timeUpGraceEndsAt = new Map<string, number>();
const DRAWING_TIMEUP_GRACE_MS = 8000;
// Track which room & playerId each socket represents
const socketBindings = new Map<string, { roomCode: string; playerId: string }>();

function draftKey(roomCode: string, playerId: string): string {
  return `${roomCode}:${playerId}`;
}

function getPublicRooms() {
  const list = [];
  for (const room of rooms.values()) {
    const activeCount = room.players.filter((p) => p.connected).length;
    if (room.settings.isPublic && activeCount > 0 && room.phase === 'LOBBY') {
      list.push(toPublicRoomSummary(room));
    }
  }
  return list.sort((a, b) => b.playerCount - a.playerCount);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRooms() });
  });

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    maxHttpBufferSize: 5e6, // allow crisp high-res canvas DataURLs
  });

  function broadcastRoom(roomCode: string) {
    const room = rooms.get(roomCode);
    if (!room) return;
    io.to(roomCode).emit('room:state', room);
  }

  function broadcastPublicRooms() {
    io.emit('rooms:list', getPublicRooms());
  }

  function cleanupRoomIfEmpty(roomCode: string) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected) {
      rooms.delete(roomCode);
      timeUpGraceEndsAt.delete(roomCode);
      for (const key of draftSnapshots.keys()) {
        if (key.startsWith(`${roomCode}:`)) {
          draftSnapshots.delete(key);
        }
      }
      broadcastPublicRooms();
    }
  }

  // Authoritative server phase timer (runs every 400ms)
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (!room.phaseEndsAt || now < room.phaseEndsAt) continue;

      if (room.phase === 'PROMPT_REVEAL') {
        const next = beginDrawingPhase(room, now);
        rooms.set(code, next);
        broadcastRoom(code);
      } else if (room.phase === 'DRAWING') {
        // Auto-submit any connected players who didn't click submit yet using their latest autosaved draft
        let updated = room;
        let autoSubmittedAny = false;
        for (const p of room.players) {
          if (p.connected && !updated.drawings[p.id]) {
            const snap = draftSnapshots.get(draftKey(code, p.id));
            const res = submitDrawing(
              updated,
              {
                playerId: p.id,
                dataUrl: snap?.dataUrl ?? '',
                strokeCount: snap?.strokeCount ?? updated.draftProgress[p.id] ?? 0,
                isAutoSubmitted: true,
              },
              now
            );
            updated = res.room;
            autoSubmittedAny = true;
          }
        }

        const graceEnd = timeUpGraceEndsAt.get(code);
        if (!graceEnd) {
          timeUpGraceEndsAt.set(code, now + DRAWING_TIMEUP_GRACE_MS);
          rooms.set(code, updated);
          broadcastRoom(code);
        } else if (now >= graceEnd) {
          timeUpGraceEndsAt.delete(code);
          updated = startVotingPhase(updated, now);
          rooms.set(code, updated);
          broadcastRoom(code);
        } else if (autoSubmittedAny) {
          rooms.set(code, updated);
          broadcastRoom(code);
        }
      } else if (room.phase === 'VOTING') {
        const next = advanceShowcaseOrFinishRound(room, now);
        rooms.set(code, next);
        broadcastRoom(code);
      } else if (room.phase === 'ROUND_RESULTS') {
        if (room.currentRound >= room.settings.totalRounds) {
          const next = finalizeMatch(room, now);
          rooms.set(code, next);
          broadcastRoom(code);
        } else {
          const nextRes = startMatchOrNextRound(room, now);
          if (nextRes.ok) {
            rooms.set(code, nextRes.room);
            broadcastRoom(code);
          }
        }
      }
    }
  }, 400);

  io.on('connection', (socket) => {
    // Send public room list immediately upon connecting
    socket.emit('rooms:list', getPublicRooms());

    socket.on(
      'room:create',
      (
        payload: {
          playerId: string;
          name: string;
          avatar: AvatarId;
          settings?: Partial<RoomSettings>;
          autoStartSolo?: boolean;
        },
        ack?: (res: { ok: boolean; room?: RoomState; error?: string }) => void
      ) => {
        const name = (payload?.name ?? '').trim();
        if (!name) {
          ack?.({ ok: false, error: '请先输入你的画师昵称' });
          return;
        }

        const code = generateRoomCode(new Set(rooms.keys()));
        const host = createPlayer({
          id: payload.playerId,
          name,
          avatar: payload.avatar || 'ink-cat',
          isHost: true,
        });

        let room = createRoom({
          code,
          host,
          settings: payload.settings,
        });

        // Support ?autostart=1 quick jump straight into active drawing session
        if (payload.autoStartSolo) {
          const requestedSec = payload.settings?.drawDurationSec;
          const soloDurationSec =
            typeof requestedSec === 'number' && requestedSec >= 3 && requestedSec <= 120
              ? Math.floor(requestedSec)
              : 60;
          room = {
            ...room,
            settings: {
              ...room.settings,
              isPublic: false,
              totalRounds: 1,
              drawDurationSec: soloDurationSec,
            },
          };
          const started = startMatchOrNextRound(room, Date.now());
          if (started.ok) {
            room = beginDrawingPhase(started.room, Date.now());
          }
        }

        rooms.set(code, room);
        socketBindings.set(socket.id, { roomCode: code, playerId: host.id });
        socket.join(code);

        ack?.({ ok: true, room });
        broadcastRoom(code);
        broadcastPublicRooms();
      }
    );

    socket.on(
      'room:join',
      (
        payload: { roomCode: string; playerId: string; name: string; avatar: AvatarId },
        ack?: (res: { ok: boolean; room?: RoomState; error?: string }) => void
      ) => {
        const code = (payload?.roomCode ?? '').trim().toUpperCase();
        if (!code || code.length !== 4) {
          ack?.({ ok: false, error: '请输入正确的 4 位房间号' });
          return;
        }

        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: `找不到房间 ${code}，请检查房间号是否正确` });
          return;
        }

        const joined = addPlayerToRoom(room, {
          id: payload.playerId,
          name: payload.name,
          avatar: payload.avatar || 'angry-pencil',
        });

        if (!joined.ok) {
          ack?.({ ok: false, error: joined.error });
          return;
        }

        rooms.set(code, joined.room);
        socketBindings.set(socket.id, { roomCode: code, playerId: payload.playerId });
        socket.join(code);

        ack?.({ ok: true, room: joined.room });
        broadcastRoom(code);
        broadcastPublicRooms();
      }
    );

    socket.on('room:leave', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (room) {
        const updated = removePlayerFromRoom(room, binding.playerId, true);
        rooms.set(binding.roomCode, updated);
        broadcastRoom(binding.roomCode);
        cleanupRoomIfEmpty(binding.roomCode);
      }
      socket.leave(binding.roomCode);
      socketBindings.delete(socket.id);
      broadcastPublicRooms();
    });

    socket.on('room:ready', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room) return;
      rooms.set(binding.roomCode, togglePlayerReady(room, binding.playerId));
      broadcastRoom(binding.roomCode);
    });

    socket.on(
      'room:settings',
      (patch: Partial<RoomSettings>, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const binding = socketBindings.get(socket.id);
        if (!binding) return;
        const room = rooms.get(binding.roomCode);
        if (!room) return;
        const res = updateRoomSettings(room, binding.playerId, patch);
        if (!res.ok) {
          ack?.({ ok: false, error: res.error });
          return;
        }
        rooms.set(binding.roomCode, res.room);
        ack?.({ ok: true });
        broadcastRoom(binding.roomCode);
        broadcastPublicRooms();
      }
    );

    socket.on('room:chat', (text: string) => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room) return;
      const updated = appendChatMessage(room, binding.playerId, String(text ?? ''));
      rooms.set(binding.roomCode, updated);
      broadcastRoom(binding.roomCode);
    });

    socket.on('game:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room) return;

      const actor = room.players.find((p) => p.id === binding.playerId);
      if (!actor?.isHost) {
        ack?.({ ok: false, error: '只有房主可以开始游戏' });
        return;
      }

      const started = startMatchOrNextRound(room, Date.now());
      if (!started.ok) {
        ack?.({ ok: false, error: started.error });
        return;
      }

      // Clear old draft snapshots & grace timers for this room
      timeUpGraceEndsAt.delete(binding.roomCode);
      for (const key of draftSnapshots.keys()) {
        if (key.startsWith(`${binding.roomCode}:`)) {
          draftSnapshots.delete(key);
        }
      }

      rooms.set(binding.roomCode, started.room);
      ack?.({ ok: true });
      broadcastRoom(binding.roomCode);
      broadcastPublicRooms();
    });

    socket.on(
      'game:draftSync',
      (payload: { dataUrl?: string; strokeCount: number }) => {
        const binding = socketBindings.get(socket.id);
        if (!binding) return;
        const room = rooms.get(binding.roomCode);
        if (!room || room.phase !== 'DRAWING') return;

        if (typeof payload.dataUrl === 'string' && payload.dataUrl.startsWith('data:image/')) {
          draftSnapshots.set(draftKey(binding.roomCode, binding.playerId), {
            dataUrl: payload.dataUrl,
            strokeCount: payload.strokeCount,
          });
        }
        const updated = updateDraftProgress(room, binding.playerId, payload.strokeCount);
        rooms.set(binding.roomCode, updated);
        broadcastRoom(binding.roomCode);
      }
    );

    socket.on(
      'game:submitDrawing',
      (
        payload: { dataUrl: string; strokeCount: number },
        ack?: (res: { ok: boolean }) => void
      ) => {
        const binding = socketBindings.get(socket.id);
        if (!binding) return;
        const room = rooms.get(binding.roomCode);
        if (!room || room.phase !== 'DRAWING') return;

        const now = Date.now();
        const safeUrl =
          typeof payload.dataUrl === 'string' && payload.dataUrl.startsWith('data:image/')
            ? payload.dataUrl
            : '';

        const result = submitDrawing(
          room,
          {
            playerId: binding.playerId,
            dataUrl: safeUrl,
            strokeCount: payload.strokeCount ?? 0,
            isAutoSubmitted: false,
          },
          now
        );

        let nextRoom = result.room;
        if (result.allSubmitted && !timeUpGraceEndsAt.has(binding.roomCode)) {
          nextRoom = startVotingPhase(nextRoom, now);
        }

        rooms.set(binding.roomCode, nextRoom);
        ack?.({ ok: true });
        broadcastRoom(binding.roomCode);
      }
    );

    socket.on('game:proceedToVoting', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room || room.phase !== 'DRAWING') return;
      const actor = room.players.find((p) => p.id === binding.playerId);
      if (!actor?.isHost) return;
      if (!timeUpGraceEndsAt.has(binding.roomCode)) return;

      timeUpGraceEndsAt.delete(binding.roomCode);
      const nextRoom = startVotingPhase(room, Date.now());
      rooms.set(binding.roomCode, nextRoom);
      broadcastRoom(binding.roomCode);
    });

    socket.on(
      'game:vote',
      (
        payload: { targetPlayerId: string; stars: number },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const binding = socketBindings.get(socket.id);
        if (!binding) return;
        const room = rooms.get(binding.roomCode);
        if (!room || room.phase !== 'VOTING') return;

        const voted = castVote(room, binding.playerId, payload.targetPlayerId, payload.stars);
        if (!voted.ok) {
          ack?.({ ok: false, error: voted.error });
          return;
        }

        let nextRoom = voted.room;
        rooms.set(binding.roomCode, nextRoom);
        ack?.({ ok: true });
        broadcastRoom(binding.roomCode);

        // If everyone eligible has voted on the current painting, advance after a crisp 900ms beat so players see their vote lock in
        if (voted.allVotedForCurrent) {
          const expectedShowcaseIdx = nextRoom.showcaseIndex;
          const expectedRound = nextRoom.currentRound;
          setTimeout(() => {
            const latest = rooms.get(binding.roomCode);
            if (
              latest &&
              latest.phase === 'VOTING' &&
              latest.currentRound === expectedRound &&
              latest.showcaseIndex === expectedShowcaseIdx
            ) {
              const advanced = advanceShowcaseOrFinishRound(latest, Date.now());
              rooms.set(binding.roomCode, advanced);
              broadcastRoom(binding.roomCode);
            }
          }, 900);
        }
      }
    );

    socket.on('game:reaction', (stampId: string) => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room) return;
      const player = room.players.find((p) => p.id === binding.playerId);
      const stamp = REACTION_STAMPS.find((s) => s.id === stampId);
      if (!player || !stamp) return;

      const evt: ReactionStampEvent = {
        id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomCode: binding.roomCode,
        senderId: player.id,
        senderName: player.name,
        stampId: stamp.id,
        label: stamp.label,
        xPercent: 14 + Math.random() * 72,
      };
      io.to(binding.roomCode).emit('game:reaction', evt);
    });

    socket.on('game:nextRound', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room || room.phase !== 'ROUND_RESULTS') return;

      const actor = room.players.find((p) => p.id === binding.playerId);
      if (!actor?.isHost) return;

      const now = Date.now();
      if (room.currentRound >= room.settings.totalRounds) {
        rooms.set(binding.roomCode, finalizeMatch(room, now));
      } else {
        const res = startMatchOrNextRound(room, now);
        if (res.ok) {
          rooms.set(binding.roomCode, res.room);
        }
      }
      broadcastRoom(binding.roomCode);
    });

    socket.on('game:rematch', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      const room = rooms.get(binding.roomCode);
      if (!room) return;

      const actor = room.players.find((p) => p.id === binding.playerId);
      if (!actor?.isHost) return;

      timeUpGraceEndsAt.delete(binding.roomCode);
      rooms.set(binding.roomCode, resetRoomForRematch(room, Date.now()));
      broadcastRoom(binding.roomCode);
      broadcastPublicRooms();
    });

    socket.on('disconnect', () => {
      const binding = socketBindings.get(socket.id);
      if (!binding) return;
      socketBindings.delete(socket.id);

      const room = rooms.get(binding.roomCode);
      if (!room) return;

      const updated = removePlayerFromRoom(room, binding.playerId, false);
      rooms.set(binding.roomCode, updated);
      broadcastRoom(binding.roomCode);
      broadcastPublicRooms();

      // Grace period before purging an entirely empty room
      setTimeout(() => {
        cleanupRoomIfEmpty(binding.roomCode);
      }, 15000);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
