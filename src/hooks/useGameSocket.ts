import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AvatarId,
  PublicRoomSummary,
  ReactionStampEvent,
  RoomSettings,
  RoomState,
} from '../shared/types';
import { soundFx } from '../game/soundFx';
import { getDesktopBridge, resolveSocketServerUrl } from '../game/desktopBridge';

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return 'player-ssr';
  const existing = window.sessionStorage.getItem('niubi_player_id');
  if (existing) return existing;
  const fresh = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  window.sessionStorage.setItem('niubi_player_id', fresh);
  return fresh;
}

export function useGameSocket() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reactions, setReactions] = useState<ReactionStampEvent[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const serverUrl = resolveSocketServerUrl({
      runtimeUrl: getDesktopBridge()?.serverUrl,
      envUrl: import.meta.env.VITE_SERVER_URL,
    });
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 600,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('rooms:list', (list: PublicRoomSummary[]) => {
      setPublicRooms(list);
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      setRoom(nextRoom);
    });

    socket.on('game:reaction', (evt: ReactionStampEvent) => {
      soundFx.playReactionPop();
      setReactions((prev) => [...prev.slice(-14), evt]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== evt.id));
      }, 2500);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const createRoom = useCallback(
    (
      params: {
        name: string;
        avatar: AvatarId;
        settings?: Partial<RoomSettings>;
        autoStartSolo?: boolean;
      }
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          setErrorMessage('正在连接服务器，请稍候...');
          resolve(false);
          return;
        }
        setErrorMessage(null);
        socket.emit(
          'room:create',
          {
            playerId,
            name: params.name,
            avatar: params.avatar,
            settings: params.settings,
            autoStartSolo: params.autoStartSolo,
          },
          (res: { ok: boolean; room?: RoomState; error?: string }) => {
            if (!res?.ok) {
              setErrorMessage(res?.error || '创建房间失败');
              resolve(false);
              return;
            }
            if (res.room) setRoom(res.room);
            resolve(true);
          }
        );
      });
    },
    [playerId]
  );

  const joinRoom = useCallback(
    (params: { roomCode: string; name: string; avatar: AvatarId }): Promise<boolean> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          setErrorMessage('正在连接服务器，请稍候...');
          resolve(false);
          return;
        }
        setErrorMessage(null);
        socket.emit(
          'room:join',
          {
            roomCode: params.roomCode,
            playerId,
            name: params.name,
            avatar: params.avatar,
          },
          (res: { ok: boolean; room?: RoomState; error?: string }) => {
            if (!res?.ok) {
              setErrorMessage(res?.error || '加入房间失败');
              resolve(false);
              return;
            }
            if (res.room) setRoom(res.room);
            resolve(true);
          }
        );
      });
    },
    [playerId]
  );

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    setRoom(null);
    setReactions([]);
  }, []);

  const toggleReady = useCallback(() => {
    soundFx.playClick();
    socketRef.current?.emit('room:ready');
  }, []);

  const updateSettings = useCallback((patch: Partial<RoomSettings>) => {
    socketRef.current?.emit('room:settings', patch, (res?: { ok: boolean; error?: string }) => {
      if (res && !res.ok && res.error) {
        setErrorMessage(res.error);
      }
    });
  }, []);

  const sendChat = useCallback((text: string) => {
    if (!text.trim()) return;
    socketRef.current?.emit('room:chat', text);
  }, []);

  const startGame = useCallback(() => {
    setErrorMessage(null);
    socketRef.current?.emit('game:start', (res?: { ok: boolean; error?: string }) => {
      if (res && !res.ok && res.error) {
        setErrorMessage(res.error);
      }
    });
  }, []);

  const syncDraft = useCallback((dataUrl: string | undefined, strokeCount: number) => {
    socketRef.current?.emit('game:draftSync', { dataUrl, strokeCount });
  }, []);

  const submitDrawing = useCallback((dataUrl: string, strokeCount: number) => {
    soundFx.playSubmitStamp();
    socketRef.current?.emit('game:submitDrawing', { dataUrl, strokeCount });
  }, []);

  const proceedToVoting = useCallback(() => {
    soundFx.playClick();
    socketRef.current?.emit('game:proceedToVoting');
  }, []);

  const castVote = useCallback((targetPlayerId: string, stars: number) => {
    soundFx.playVoteStar(stars);
    socketRef.current?.emit(
      'game:vote',
      { targetPlayerId, stars },
      (res?: { ok: boolean; error?: string }) => {
        if (res && !res.ok && res.error) {
          setErrorMessage(res.error);
        }
      }
    );
  }, []);

  const sendReaction = useCallback((stampId: string) => {
    socketRef.current?.emit('game:reaction', stampId);
  }, []);

  const nextRound = useCallback(() => {
    soundFx.playClick();
    socketRef.current?.emit('game:nextRound');
  }, []);

  const rematch = useCallback(() => {
    soundFx.playClick();
    socketRef.current?.emit('game:rematch');
  }, []);

  return {
    playerId,
    connected,
    room,
    publicRooms,
    reactions,
    errorMessage,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    toggleReady,
    updateSettings,
    sendChat,
    startGame,
    syncDraft,
    submitDrawing,
    proceedToVoting,
    castVote,
    sendReaction,
    nextRound,
    rematch,
  };
}
