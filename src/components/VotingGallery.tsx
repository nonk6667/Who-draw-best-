import { artworkFileExtension } from '../game/artworkExport';
import { useEffect, useState } from 'react';
import { Download, Star, Volume2, VolumeX } from 'lucide-react';
import { StudioDeskBackdrop } from './StudioDeskBackdrop';
import { getEligibleVotersForShowcase } from '../shared/gameLogic';
import {
  REACTION_STAMPS,
  STAR_LABELS,
  type ReactionStampEvent,
  type RoomState,
} from '../shared/types';
import { soundFx } from '../game/soundFx';

interface VotingGalleryProps {
  room: RoomState;
  playerId: string;
  reactions: ReactionStampEvent[];
  muted: boolean;
  onToggleMute: () => void;
  onCastVote: (targetPlayerId: string, stars: number) => void;
  onSendReaction: (stampId: string) => void;
}

export function VotingGallery({
  room,
  playerId,
  reactions,
  muted,
  onToggleMute,
  onCastVote,
  onSendReaction,
}: VotingGalleryProps) {
  const [secondsLeft, setSecondsLeft] = useState(room.settings.voteDurationSec);

  const currentTargetId = room.showcaseOrder[room.showcaseIndex];
  const currentDrawing = currentTargetId ? room.drawings[currentTargetId] : null;
  const eligibleVoters = currentTargetId
    ? getEligibleVotersForShowcase(room, currentTargetId)
    : [];
  const canVote = eligibleVoters.some((p) => p.id === playerId);
  const votesForCurrent = currentTargetId ? room.votes[currentTargetId] ?? {} : {};
  const myVote = votesForCurrent[playerId];
  const receivedVoteCount = Object.keys(votesForCurrent).length;
  const isMyOwnArt =
    currentTargetId === playerId && room.players.filter((p) => p.connected).length > 1;

  useEffect(() => {
    const tick = () => {
      if (!room.phaseEndsAt) return;
      setSecondsLeft(Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [room.phaseEndsAt, room.showcaseIndex]);

  const handleDownload = () => {
    if (!currentDrawing?.dataUrl) return;
    soundFx.playClick();
    const link = document.createElement('a');
    link.href = currentDrawing.dataUrl;
    link.download = `灵魂画作-第${room.currentRound}轮-${room.showcaseIndex + 1}.${artworkFileExtension(currentDrawing.dataUrl)}`;
    link.click();
  };

  return (
    <div className="relative min-h-screen w-full text-[#37322D] flex flex-col overflow-hidden">
      <StudioDeskBackdrop showProps />

      {/* Top Bright Exhibition Strip */}
      <header className="relative z-10 px-4 md:px-8 pt-4 pb-2 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="bg-[#2EB5FF] text-white rounded-xl px-4 py-1.5 shadow-md text-sm font-extrabold">
            匿名画展{' '}
            <span className="font-mono-num ml-1">
              {room.showcaseIndex + 1}/{room.showcaseOrder.length}
            </span>
          </div>
          <div className="paper-sheet rounded-xl px-4 py-1.5 text-sm font-bold text-[#6E6254]">
            题目：<span className="text-[#37322D]">{room.currentPrompt?.text}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {currentDrawing?.dataUrl && (
            <button
              type="button"
              onClick={handleDownload}
              className="playful-btn bg-[#4E86E4] hover:bg-[#3F78D8] text-white px-3.5 py-2 rounded-xl shadow-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#FFE066]" />
              <span>保存画作</span>
            </button>
          )}
          <div className="bg-[#FFD43B] border-2 border-[#EAB308] text-[#37322D] rounded-xl px-4 py-1.5 shadow-md font-mono-num text-xl font-extrabold">
            {secondsLeft}s
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '开启音效' : '静音音效'}
            className="playful-btn bg-white hover:bg-[#FFF9E6] text-[#4E86E4] w-10 h-10 rounded-xl shadow-md flex items-center justify-center"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#F0656C]" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Center Pinned Drawing Sheet with 4 Translucent Masking Tape Corners */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 md:px-8 py-3 gap-5">
        <div className="relative w-full max-w-[700px]">
          {/* Masking tape corners holding the exhibition paper */}
          <div
            aria-hidden="true"
            className="masking-tape absolute -top-2.5 -left-2 w-14 h-5 -rotate-30 z-20"
          />
          <div
            aria-hidden="true"
            className="masking-tape absolute -top-2.5 -right-2 w-14 h-5 rotate-30 z-20"
          />

          <div className="paper-sheet rounded-2xl p-3 sm:p-4 border-2 border-[#E2D6BE]">
            <div className="bg-[#FCFBF7] rounded-xl overflow-hidden border-2 border-[#EAE1CE] aspect-[3/2] flex items-center justify-center relative">
              {currentDrawing?.dataUrl ? (
                <img
                  src={currentDrawing.dataUrl}
                  alt={`第 ${room.showcaseIndex + 1} 号匿名参展作品`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-8 text-[#7A6F62]">
                  <div className="font-display text-3xl text-[#37322D]">《极简主义 · 空白》</div>
                  <p className="text-sm mt-2">
                    这位画师交了一张白卷，或许这就是最高级的留白艺术
                  </p>
                </div>
              )}

              <div className="absolute bottom-2.5 right-3 bg-[#37322D]/90 text-white text-xs font-bold px-3 py-1 rounded-lg">
                匿名展品 #{room.showcaseIndex + 1} · {currentDrawing?.strokeCount ?? 0} 笔
              </div>
            </div>
          </div>

          {/* Live Floating Reaction Stamps Layer */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
            {reactions.map((rx) => {
              const stampMeta = REACTION_STAMPS.find((s) => s.id === rx.stampId);
              const isYellow = stampMeta?.id === 'haha';
              return (
                <div
                  key={rx.id}
                  className={`animate-reaction absolute bottom-10 px-3.5 py-1.5 rounded-xl border-2 border-white font-display text-lg whitespace-nowrap shadow-lg ${
                    isYellow ? 'text-[#37322D]' : 'text-white'
                  }`}
                  style={{
                    left: `${rx.xPercent}%`,
                    backgroundColor: stampMeta?.color ?? '#2EB5FF',
                  }}
                >
                  {rx.label}
                  <span className="text-[11px] font-sans font-bold ml-1.5 opacity-90">
                    —{rx.senderName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bright Cream Voting & Reaction Deck */}
        <section
          aria-label="作品打分与互动区"
          className="paper-sheet rounded-2xl max-w-[780px] w-full p-4 md:p-5 flex flex-col gap-4 border-2 border-[#E2D6BE]"
        >
          {isMyOwnArt ? (
            <div className="text-center py-2">
              <div className="font-display text-2xl text-[#1D8AD6]">
                这是你的大作！坐等评审团点评...
              </div>
              <p className="text-xs font-bold text-[#7A6F62] mt-1 font-mono-num">
                当前评分进度：{receivedVoteCount} / {eligibleVoters.length} 位评审已亮分
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-[#37322D]">
                  {myVote
                    ? `你已给出 ${myVote} 星（${STAR_LABELS[myVote]?.title}）· 可在倒计时结束前改分`
                    : '请为这幅灵魂作品亮分（1~5星）'}
                </span>
                <span className="font-mono-num font-bold text-[#1D8AD6]">
                  已评 {receivedVoteCount}/{eligibleVoters.length}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((stars) => {
                  const selected = myVote === stars;
                  const meta = STAR_LABELS[stars];
                  return (
                    <button
                      key={stars}
                      type="button"
                      disabled={!canVote || !currentTargetId}
                      onClick={() => currentTargetId && onCastVote(currentTargetId, stars)}
                      aria-label={`给当前作品打 ${stars} 星 ${meta.title}`}
                      aria-pressed={selected}
                      className={`playful-btn py-2.5 px-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-colors ${
                        selected
                          ? 'bg-[#FFD43B] border-[#EAB308] text-[#37322D] shadow-md'
                          : 'bg-white border-[#E5DCC7] hover:border-[#2EB5FF] text-[#37322D]'
                      }`}
                    >
                      <div className="flex items-center gap-0.5">
                        <span className="font-mono-num text-lg font-extrabold">{stars}</span>
                        <Star
                          className={`w-4 h-4 ${
                            selected
                              ? 'fill-[#37322D] text-[#37322D]'
                              : 'fill-[#FFD43B] text-[#F59E0B]'
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-bold leading-tight text-center">
                        {meta.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Colorful Live Reaction Stamps Bar */}
          <div className="pt-2.5 border-t-2 border-[#EFE7D6] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#7A6F62]">现场弹幕喝彩：</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {REACTION_STAMPS.map((stamp) => {
                const isYellow = stamp.id === 'haha';
                return (
                  <button
                    key={stamp.id}
                    type="button"
                    onClick={() => onSendReaction(stamp.id)}
                    className={`playful-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shadow-sm ${
                      isYellow ? 'text-[#37322D]' : 'text-white'
                    }`}
                    style={{ backgroundColor: stamp.color }}
                  >
                    {stamp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
