import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { HostRoomEngine, ROOM_ACTIONS, type RoomReply, type RoomRequest } from './src/shared/hostRoomEngine';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const payloadless = new Set([
  'room:leave', 'room:ready', 'game:start', 'game:proceedToVoting', 'game:nextRound', 'game:rematch',
]);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    maxHttpBufferSize: 5e6,
  });
  const engine = new HostRoomEngine(notice => {
    if (notice.event === 'rooms:list') {
      io.emit(notice.event, engine.publicRooms());
    } else {
      const code = notice.event === 'room:state' ? notice.payload.code : notice.payload.roomCode;
      io.to(code).emit(notice.event, notice.payload);
    }
  });

  app.use(express.json({ limit: '4mb' }));
  app.get('/api/health', (_req, res) => res.json({ ok: true, activeRooms: engine.size }));
  app.get('/api/rooms', (_req, res) => res.json({ rooms: engine.publicRooms() }));
  const tick = setInterval(() => engine.tick(), 400);
  httpServer.on('close', () => clearInterval(tick));

  io.on('connection', socket => {
    socket.emit('rooms:list', engine.publicRooms());
    for (const event of ROOM_ACTIONS) {
      socket.on(event, (...args: unknown[]) => {
        const previous = engine.roomCode(socket.id);
        const payload = payloadless.has(event) ? undefined : args[0];
        const ack = args.at(-1);
        const result = engine.dispatch(socket.id, { event, payload } as RoomRequest);
        const current = engine.roomCode(socket.id);
        if (previous && previous !== current) void socket.leave(previous);
        if (current && previous !== current) void socket.join(current);
        if (typeof ack === 'function') {
          const respond = ack as (reply: RoomReply) => void;
          respond(result);
        }
      });
    }
    socket.on('disconnect', () => engine.disconnect(socket.id));
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(root, 'dist');
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  httpServer.listen(port, '0.0.0.0', () => console.log(`Server listening on http://0.0.0.0:${port}`));
}

void startServer();
