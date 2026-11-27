import { useEffect, useState } from 'react';
import { StudioDeskBackdrop } from './StudioDeskBackdrop';
import type { RoomState } from '../shared/types';
import { soundFx } from '../game/soundFx';

interface PromptRevealOverlayProps {
  room: RoomState;
}

export function PromptRevealOverlay({ room }: PromptRevealOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    soundFx.playTopicSlam();
  }, [room.currentRound]);

  useEffect(() => {
    const tick = () => {
      if (!room.phaseEndsAt) return;
      const rem = Math.max(1, Math.ceil((room.phaseEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [room.phaseEndsAt]);

  return (
    <main className="relative min-h-screen w-full flex items-center justify-center p-6 overflow-hidden">
      <StudioDeskBackdrop showProps />
      <div className="relative z-10 animate-stamp paper-sheet rounded-2xl max-w-2xl w-full p-8 md:p-12 text-center flex flex-col items-center gap-6">
        <div
          aria-hidden="true"
          className="masking-tape absolute -top-3.5 left-1/2 -translate-x-1/2 w-24 h-7 -rotate-1"
        />
        <div className="text-sm font-extrabold tracking-[0.2em] text-[#1D8AD6]">
          第 {room.currentRound} / {room.settings.totalRounds} 回合 · 本轮命题
        </div>

        <h1 className="font-display text-4xl md:text-6xl text-[#37322D] leading-tight text-balance">
          {room.currentPrompt?.text ?? '自由发挥'}
        </h1>

        {room.currentPrompt?.twist && (
          <p className="text-base font-bold text-[#1D8AD6] bg-[#CBEFFF] rounded-xl px-5 py-2.5 -rotate-1 shadow-sm">
            {room.currentPrompt.twist}
          </p>
        )}

        <div className="pt-2 flex flex-col items-center gap-1">
          <span className="text-xs font-bold text-[#7A6F62]">
            限时 {room.settings.drawDurationSec} 秒 · 准备提笔
          </span>
          <span className="font-mono-num text-5xl font-extrabold text-[#F0656C]">
            {secondsLeft}
          </span>
        </div>
      </div>
    </main>
  );
}
