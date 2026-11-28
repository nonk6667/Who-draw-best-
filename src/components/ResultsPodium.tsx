import { artworkFileExtension } from '../game/artworkExport';
import { useEffect, useState } from 'react';
import { ArrowRight, Download, RotateCcw, Home, Trophy, Star } from 'lucide-react';
import { StudioDeskBackdrop } from './StudioDeskBackdrop';
import { VictoryConfetti } from './VictoryConfetti';
import { PlayerAvatar } from '../game/avatars';
import { getSortedLeaderboard } from '../shared/gameLogic';
import type { RoomState } from '../shared/types';
import { soundFx } from '../game/soundFx';

interface ResultsPodiumProps {
  room: RoomState;
  playerId: string;
  onNextRound: () => void;
  onRematch: () => void;
  onLeaveRoom: () => void;
}

export function ResultsPodium({
  room,
  playerId,
  onNextRound,
  onRematch,
  onLeaveRoom,
}: ResultsPodiumProps) {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [galleryFilter, setGalleryFilter] = useState<number>(0);

  const me = room.players.find((p) => p.id === playerId);
  const isHost = Boolean(me?.isHost);
  const isFinal = room.phase === 'FINAL_PODIUM';
  const latestRound = room.roundHistory[room.roundHistory.length - 1];
  const leaderboard = getSortedLeaderboard(room.players);

  useEffect(() => {
    if (isFinal) {
      soundFx.playPodiumFanfare();
    }
  }, [isFinal]);

  useEffect(() => {
    if (isFinal || !room.phaseEndsAt) return;
    const tick = () => {
      if (!room.phaseEndsAt) return;
      setSecondsLeft(Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isFinal, room.phaseEndsAt]);

  const downloadArt = (dataUrl: string, filename: string) => {
    if (!dataUrl) return;
    soundFx.playClick();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename.replace(/\.png$/, '.' + artworkFileExtension(dataUrl));
    a.click();
  };

  if (!isFinal && latestRound) {
    const isLastRound = room.currentRound >= room.settings.totalRounds;
    return (
      <div className="relative min-h-screen w-full text-[#37322D] px-4 md:px-8 py-6 flex flex-col overflow-x-hidden">
        <StudioDeskBackdrop showProps />
        <div className="relative z-10 max-w-[1280px] w-full mx-auto flex-1 flex flex-col gap-6">
          {/* Header Paper Banner */}
          <div className="paper-sheet rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-extrabold text-[#1D8AD6] tracking-wider">
                第 {latestRound.round} / {room.settings.totalRounds} 回合 · 揭晓真身
              </div>
              <h1 className="font-display text-3xl md:text-4xl text-[#37322D] mt-1">
                本轮题目：{latestRound.prompt.text}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-num text-sm font-bold text-[#7A6F62]">
                {secondsLeft}s 后自动继续
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={onNextRound}
                  className="sticky-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-display text-xl px-5 py-2.5 rounded-xl flex items-center gap-2 whitespace-nowrap"
                >
                  <span>{isLastRound ? '揭晓总冠军颁奖台' : '进入下一回合'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Ranked Round Artwork Gallery */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {latestRound.results.map((item) => {
              const isMvp = item.rank === 1;
              return (
                <article
                  key={item.drawing.id}
                  className={`paper-sheet rounded-2xl overflow-hidden flex flex-col border-2 ${
                    isMvp ? 'border-[#FFD43B] ring-4 ring-[#FFD43B]/45' : 'border-[#E5DCC7]'
                  }`}
                >
                  <div className="bg-[#FCFBF7] aspect-[3/2] border-b-2 border-[#EAE1CE] relative flex items-center justify-center">
                    {item.drawing.dataUrl ? (
                      <img
                        src={item.drawing.dataUrl}
                        alt={`${item.drawing.playerName} 的作品`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-sm text-[#8C8070] font-bold">（留白艺术）</span>
                    )}
                    <div
                      className={`absolute top-2.5 left-2.5 px-3 py-1 rounded-xl font-mono-num text-xs font-extrabold shadow-sm ${
                        isMvp
                          ? 'bg-[#FFD43B] text-[#37322D]'
                          : 'bg-[#4E86E4] text-white'
                      }`}
                    >
                      #{item.rank} {isMvp ? '本轮最牛逼' : ''}
                    </div>
                    {item.drawing.dataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadArt(
                            item.drawing.dataUrl,
                            `${item.drawing.playerName}-第${latestRound.round}轮.png`
                          )
                        }
                        aria-label={`下载 ${item.drawing.playerName} 的画作`}
                        className="absolute bottom-2.5 right-2.5 bg-[#4E86E4] hover:bg-[#2EB5FF] text-white p-2 rounded-xl shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar avatar={item.drawing.playerAvatar} size={42} />
                      <div className="min-w-0">
                        <div className="font-bold text-base text-[#37322D] truncate">
                          {item.drawing.playerName}
                        </div>
                        <div className="text-xs text-[#7A6F62] flex items-center gap-1.5 font-mono-num font-bold">
                          <Star className="w-3.5 h-3.5 fill-[#FFD43B] text-[#F59E0B]" />
                          <span>均分 {item.averageStars.toFixed(1)}</span>
                          <span>·</span>
                          <span>{item.voteCount} 票</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-2xl font-extrabold text-[#1D8AD6]">
                        +{item.pointsEarned}
                      </div>
                      <div className="text-[11px] font-bold text-[#7A6F62]">本轮得分</div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // FINAL PODIUM VIEW
  const top3 = leaderboard.slice(0, 3);
  const allArtworks = room.roundHistory.flatMap((r) =>
    r.results.map((res) => ({ ...res, roundNumber: r.round, promptText: r.prompt.text }))
  );
  const filteredArtworks =
    galleryFilter === 0
      ? allArtworks
      : allArtworks.filter((a) => a.roundNumber === galleryFilter);

  return (
    <div className="relative min-h-screen w-full text-[#37322D] px-4 md:px-8 py-8 overflow-x-hidden">
      <StudioDeskBackdrop showProps />
      <VictoryConfetti active={isFinal} />
      <div className="relative z-10 max-w-[1280px] mx-auto flex flex-col gap-7">
        {/* Hero Championship Paper Banner */}
        <section className="paper-sheet rounded-3xl p-6 md:p-8 flex flex-col lg:flex-row items-center justify-between gap-6 relative">
          <div
            aria-hidden="true"
            className="masking-tape absolute -top-3 left-14 w-24 h-6 -rotate-2"
          />
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-3xl bg-gradient-to-br from-[#FFD43B] to-[#F59E0B] border-4 border-white shadow-lg shrink-0 flex items-center justify-center">
              <Trophy className="w-12 h-12 md:w-14 md:h-14 text-white drop-shadow-sm" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-[0.2em] text-[#1D8AD6]">
                全员投票结算完毕 · 最终颁奖台
              </div>
              <h1 className="font-display text-4xl md:text-5xl text-[#37322D] mt-1">
                {top3[0] ? `全场最牛逼画神：${top3[0].name}` : '对局圆满结束！'}
              </h1>
              {top3[0] && (
                <p className="text-sm font-bold text-[#6E6254] mt-1.5 font-mono-num">
                  总积分 {top3[0].totalScore} 分 · 收获 {top3[0].fiveStarCount} 次五星神作评价 · 共挥毫 {top3[0].totalStrokes} 笔
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            {isHost ? (
              <button
                type="button"
                data-start="true"
                onClick={onRematch}
                className="sticky-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-display text-2xl px-6 py-3 rounded-2xl flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5" />
                <span>再来一局</span>
              </button>
            ) : (
              <div className="text-sm font-bold text-[#1D8AD6] px-4 py-2.5 bg-[#EAF7FF] border-2 border-[#7CD4FF] rounded-xl">
                等待房主开启下一局...
              </div>
            )}
            <button
              type="button"
              onClick={onLeaveRoom}
              className="playful-btn bg-[#F0656C] hover:bg-[#DF5259] text-white font-bold text-sm px-5 py-3.5 rounded-2xl shadow-md flex items-center gap-2 whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>返回主菜单</span>
            </button>
          </div>
        </section>

        {/* Podium Standings & Funny Studio Awards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 paper-sheet rounded-2xl p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="font-display text-2xl sm:text-3xl text-[#37322D]">总积分排行榜</h2>
            <div className="flex flex-col gap-2.5">
              {leaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 ${
                    idx === 0
                      ? 'bg-[#FFF9DB] border-[#FFD43B]'
                      : idx === 1
                      ? 'bg-[#EAF7FF] border-[#7CD4FF]'
                      : 'bg-white border-[#E5DCC7]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`font-mono-num text-xl font-extrabold w-8 text-center ${
                        idx === 0
                          ? 'text-[#D97706]'
                          : idx === 1
                          ? 'text-[#1D8AD6]'
                          : idx === 2
                          ? 'text-[#EA580C]'
                          : 'text-[#8C8070]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <PlayerAvatar avatar={p.avatar} size={44} />
                    <div className="min-w-0">
                      <div className="font-bold text-base text-[#37322D] truncate">
                        {p.name} {p.id === playerId ? '(你)' : ''}
                      </div>
                      <div className="text-xs font-bold text-[#7A6F62] font-mono-num">
                        五星评价 {p.fiveStarCount} 次 · 总笔数 {p.totalStrokes}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-2xl font-extrabold text-[#1D8AD6] shrink-0">
                    {p.totalScore} 分
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 paper-sheet rounded-2xl p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="font-display text-2xl sm:text-3xl text-[#37322D]">画室特别奖项</h2>
            {room.awards.length === 0 ? (
              <p className="text-sm text-[#7A6F62]">本局暂无特别奖项数据</p>
            ) : (
              <div className="flex flex-col gap-3">
                {room.awards.map((award) => (
                  <div
                    key={award.id}
                    className="rounded-2xl border-2 border-[#C5E3FA] bg-[#F2FAFF] p-3.5 flex items-center gap-3.5"
                  >
                    <PlayerAvatar avatar={award.playerAvatar} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xl text-[#1D8AD6]">
                          {award.title}
                        </span>
                        <span className="font-mono-num text-xs font-extrabold text-[#16A34A] shrink-0">
                          {award.metricLabel}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#37322D] truncate">
                        得主：{award.playerName}
                      </div>
                      <div className="text-xs text-[#6E6254] mt-0.5">{award.subtitle}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Full Match Art Museum Archive */}
        {allArtworks.length > 0 && (
          <section className="paper-sheet rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#37322D]">
                  本局佳作画廊回顾
                </h2>
                <p className="text-xs font-bold text-[#7A6F62]">
                  点击右下角下载按钮，把好友最离谱的大作永久存成表情包
                </p>
              </div>
              {room.roundHistory.length > 1 && (
                <div className="flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setGalleryFilter(0)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                      galleryFilter === 0 ? 'bg-[#2EB5FF] text-white' : 'text-[#6E6254]'
                    }`}
                  >
                    全部回合
                  </button>
                  {room.roundHistory.map((r) => (
                    <button
                      key={r.round}
                      type="button"
                      onClick={() => setGalleryFilter(r.round)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                        galleryFilter === r.round ? 'bg-[#2EB5FF] text-white' : 'text-[#6E6254]'
                      }`}
                    >
                      第{r.round}轮
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredArtworks.map((item) => (
                <article
                  key={`${item.roundNumber}-${item.drawing.id}`}
                  className="rounded-2xl border-2 border-[#E5DCC7] bg-white overflow-hidden flex flex-col shadow-sm"
                >
                  <div className="bg-[#FCFBF7] aspect-[3/2] border-b-2 border-[#EFE7D6] relative flex items-center justify-center">
                    {item.drawing.dataUrl ? (
                      <img
                        src={item.drawing.dataUrl}
                        alt={`${item.drawing.playerName} 画的 ${item.promptText}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[#8C8070]">空白交卷</span>
                    )}
                    {item.drawing.dataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadArt(
                            item.drawing.dataUrl,
                            `${item.drawing.playerName}-${item.promptText.slice(0, 8)}.png`
                          )
                        }
                        aria-label={`下载 ${item.drawing.playerName} 的画作`}
                        className="absolute bottom-2 right-2 bg-[#4E86E4] hover:bg-[#2EB5FF] text-white p-2 rounded-xl shadow-sm"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1D8AD6] truncate">
                        第{item.roundNumber}轮 · {item.promptText}
                      </div>
                      <div className="text-sm font-bold text-[#37322D] truncate mt-0.5">
                        画师：{item.drawing.playerName}
                      </div>
                    </div>
                    <div className="font-mono-num text-sm font-extrabold text-[#16A34A] shrink-0">
                      {item.pointsEarned}分
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
