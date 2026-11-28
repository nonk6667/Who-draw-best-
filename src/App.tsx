import { useCallback, useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { PromptRevealOverlay } from './components/PromptRevealOverlay';
import { DrawingStudio } from './components/DrawingStudio';
import { VotingGallery } from './components/VotingGallery';
import { ResultsPodium } from './components/ResultsPodium';
import { PauseModal } from './components/PauseModal';
import { useGameSocket } from './hooks/useGameSocket';
import { soundFx } from './game/soundFx';
import { getDesktopBridge } from './game/desktopBridge';
import type { AvatarId } from './shared/types';

function readInitialProfile(): { name: string; avatar: AvatarId } {
  if (typeof window === 'undefined') return { name: '', avatar: 'ink-cat' };
  const savedName = window.localStorage.getItem('niubi_nickname') ?? '';
  const steamName = getDesktopBridge()?.steamName?.trim().slice(0, 14) ?? '';
  const savedAvatar =
    (window.localStorage.getItem('niubi_avatar') as AvatarId | null) ?? 'ink-cat';
  return { name: savedName || steamName, avatar: savedAvatar };
}

function readUrlParams(): { roomCode: string; autostart: boolean; drawSec?: number } {
  if (typeof window === 'undefined') return { roomCode: '', autostart: false };
  const params = new URLSearchParams(window.location.search);
  const rawSec = Number(params.get('drawSec'));
  const drawSec =
    Number.isFinite(rawSec) && rawSec >= 3 && rawSec <= 120 ? Math.floor(rawSec) : undefined;
  return {
    roomCode: (params.get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
    autostart: params.get('autostart') === '1',
    drawSec,
  };
}

export default function App() {
  const socket = useGameSocket();
  const [profile, setProfile] = useState(readInitialProfile);
  const [urlParams] = useState(readUrlParams);
  const [muted, setMuted] = useState(() => soundFx.isMuted());
  const [paused, setPaused] = useState(false);
  const autoStartTriggeredRef = useRef(false);
  const canvasDownloadRef = useRef<(() => void) | null>(null);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundFx.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) {
      soundFx.playClick();
    }
  }, []);

  const persistProfile = (name: string, avatar: AvatarId) => {
    setProfile({ name, avatar });
    try {
      window.localStorage.setItem('niubi_nickname', name);
      window.localStorage.setItem('niubi_avatar', avatar);
    } catch {
      // ignore storage quota errors
    }
  };

  const handleCreateRoom = useCallback(
    async (name: string, avatar: AvatarId) => {
      persistProfile(name, avatar);
      await socket.createRoom({ name, avatar });
    },
    [socket]
  );

  const handleJoinRoom = useCallback(
    async (roomCode: string, name: string, avatar: AvatarId) => {
      persistProfile(name, avatar);
      await socket.joinRoom({ roomCode, name, avatar });
    },
    [socket]
  );

  const handleLeaveRoom = useCallback(() => {
    setPaused(false);
    socket.leaveRoom();
  }, [socket]);

  // Support ?autostart=1 query parameter to jump straight into active drawing
  useEffect(() => {
    if (!urlParams.autostart || autoStartTriggeredRef.current || !socket.connected || socket.room) {
      return;
    }
    autoStartTriggeredRef.current = true;
    const defaultName = profile.name.trim() || '灵魂画师';
    void socket.createRoom({
      name: defaultName,
      avatar: profile.avatar,
      autoStartSolo: true,
      settings: urlParams.drawSec ? { drawDurationSec: urlParams.drawSec } : undefined,
    });
  }, [urlParams.autostart, urlParams.drawSec, socket, profile.name, profile.avatar]);

  // Mirror game state to document.body.dataset.state ('title' | 'playing' | 'paused' | 'gameover')
  useEffect(() => {
    if (paused && socket.room) {
      document.body.dataset.state = 'paused';
      return;
    }
    if (!socket.room) {
      document.body.dataset.state = 'title';
      return;
    }
    if (socket.room.phase === 'FINAL_PODIUM') {
      document.body.dataset.state = 'gameover';
      return;
    }
    document.body.dataset.state = 'playing';
  }, [socket.room, paused]);

  // Global keyboard shortcuts: M to toggle mute, Escape to toggle Pause modal while in active room
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'Escape' && socket.room) {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }

      if (!typing && e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [socket.room, handleToggleMute]);

  // Reset pause state whenever returning to title
  useEffect(() => {
    if (!socket.room && paused) {
      setPaused(false);
    }
  }, [socket.room, paused]);

  const activeRoom = socket.room;

  return (
    <>
      {!activeRoom && (
        <TitleScreen
          initialName={profile.name}
          initialAvatar={profile.avatar}
          initialRoomCode={urlParams.roomCode}
          connected={socket.connected}
          steamMode={socket.steamMode}
          publicRooms={socket.publicRooms}
          errorMessage={socket.errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onClearError={socket.clearError}
        />
      )}

      {activeRoom?.phase === 'LOBBY' && (
        <LobbyScreen
          room={activeRoom}
          playerId={socket.playerId}
          muted={muted}
          errorMessage={socket.errorMessage}
          onToggleMute={handleToggleMute}
          onLeaveRoom={handleLeaveRoom}
          onToggleReady={socket.toggleReady}
          onUpdateSettings={socket.updateSettings}
          onSendChat={socket.sendChat}
          onStartGame={socket.startGame}
          onInviteFriends={socket.steamMode ? socket.inviteFriends : undefined}
        />
      )}

      {activeRoom?.phase === 'PROMPT_REVEAL' && <PromptRevealOverlay room={activeRoom} />}

      {activeRoom?.phase === 'DRAWING' && (
        <DrawingStudio
          room={activeRoom}
          playerId={socket.playerId}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenPause={() => setPaused(true)}
          onSyncDraft={socket.syncDraft}
          onFinalizeDraft={socket.finalizeDraft}
          errorMessage={socket.errorMessage}
          onSubmitDrawing={socket.submitDrawing}
          onProceedToVoting={socket.proceedToVoting}
          registerDownloadHandler={(fn) => {
            canvasDownloadRef.current = fn;
          }}
        />
      )}

      {activeRoom?.phase === 'VOTING' && (
        <VotingGallery
          room={activeRoom}
          playerId={socket.playerId}
          reactions={socket.reactions}
          muted={muted}
          onToggleMute={handleToggleMute}
          onCastVote={socket.castVote}
          onSendReaction={socket.sendReaction}
        />
      )}

      {(activeRoom?.phase === 'ROUND_RESULTS' || activeRoom?.phase === 'FINAL_PODIUM') && (
        <ResultsPodium
          room={activeRoom}
          playerId={socket.playerId}
          onNextRound={socket.nextRound}
          onRematch={socket.rematch}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {paused && activeRoom && (
        <PauseModal
          isMultiplayer={activeRoom.players.filter((p) => p.connected).length > 1}
          muted={muted}
          canDownloadCanvas={activeRoom.phase === 'DRAWING'}
          onResume={() => setPaused(false)}
          onDownloadCanvas={() => canvasDownloadRef.current?.()}
          onToggleMute={handleToggleMute}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </>
  );
}
