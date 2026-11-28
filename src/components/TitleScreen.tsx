import { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Users,
  ArrowRight,
  DoorOpen,
  BookOpen,
  X,
  Sparkles,
} from 'lucide-react';
import { StudioDeskBackdrop } from './StudioDeskBackdrop';
import {
  AVATAR_LIST,
  CreateRoomMascot,
  GameTitleEmblem,
  JoinRoomMascot,
  PlayerAvatar,
  PromptBookMascot,
  StudioNotebookMascot,
} from '../game/avatars';
import {
  getBuiltInPackIds,
  getPackPromptCount,
  getPromptPool,
  getTotalBuiltInPromptCount,
  PROMPT_PACKS,
} from '../shared/prompts';
import type { AvatarId, PromptPackId, PublicRoomSummary } from '../shared/types';
import { soundFx } from '../game/soundFx';

interface TitleScreenProps {
  initialName: string;
  initialAvatar: AvatarId;
  initialRoomCode: string;
  connected: boolean;
  steamMode?: boolean;
  publicRooms: PublicRoomSummary[];
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onCreateRoom: (name: string, avatar: AvatarId) => Promise<void>;
  onJoinRoom: (roomCode: string, name: string, avatar: AvatarId) => Promise<void>;
  onClearError: () => void;
}

export function TitleScreen({
  initialName,
  initialAvatar,
  initialRoomCode,
  connected,
  steamMode,
  publicRooms,
  errorMessage,
  muted,
  onToggleMute,
  onCreateRoom,
  onJoinRoom,
  onClearError,
}: TitleScreenProps) {
  const [nickname, setNickname] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarId>(initialAvatar);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [showJoinInput, setShowJoinInput] = useState(Boolean(initialRoomCode));
  const [activeModal, setActiveModal] = useState<'rooms' | 'packs' | null>(null);
  const [previewPack, setPreviewPack] = useState<PromptPackId>('wild');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const displayedError = localError || errorMessage;

  const handlePrimaryCreate = async () => {
    const clean = nickname.trim();
    if (!clean) {
      setLocalError('请先在纸上写下你的画师昵称哦！');
      return;
    }
    setLocalError(null);
    onClearError();
    soundFx.playClick();
    setSubmitting(true);
    await onCreateRoom(clean, avatar);
    setSubmitting(false);
  };

  const handleJoinSubmit = async (targetCode?: string) => {
    const cleanName = nickname.trim();
    const cleanCode = (targetCode ?? roomCode).trim().toUpperCase();
    if (!cleanName) {
      setLocalError('请先写下你的画师昵称再进房间！');
      return;
    }
    if (cleanCode.length !== 4) {
      setLocalError('请输入 4 位联机房间号（例如 K7M2）');
      return;
    }
    setLocalError(null);
    onClearError();
    soundFx.playClick();
    setSubmitting(true);
    await onJoinRoom(cleanCode, cleanName, avatar);
    setSubmitting(false);
  };

  // Enter / Space triggers primary CTA when not focused inside an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal) {
        if (e.key === 'Escape') setActiveModal(null);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (showJoinInput && roomCode.trim().length === 4) {
          void handleJoinSubmit();
        } else {
          void handlePrimaryCreate();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const builtInPackCount = getBuiltInPackIds().length;
  const totalBuiltInPrompts = getTotalBuiltInPromptCount();
  const activePreviewMeta = PROMPT_PACKS.find((p) => p.id === previewPack) ?? PROMPT_PACKS[0];
  const samplePrompts = getPromptPool(previewPack);

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden text-[#37322D] flex flex-col justify-between">
      <StudioDeskBackdrop showProps />

      {/* Top Studio Desk Utility Strip (matches reference top-left profile badge & top-right action buttons) */}
      <div className="relative z-10 flex items-center justify-between px-4 md:px-8 pt-4">
        <div className="flex items-center gap-2.5">
          <div className="w-11 h-11 rounded-full bg-white p-0.5 shadow-md border-2 border-[#4E86E4] flex items-center justify-center overflow-hidden">
            <PlayerAvatar avatar={avatar} size={38} className="rounded-full border-0" />
          </div>
          <div className="bg-[#4E86E4] text-white px-4 py-1.5 shadow-md -rotate-1 text-sm font-bold flex items-center gap-2">
            <span>{nickname.trim() || '新晋灵魂画手'}</span>
            <span className="opacity-75">·</span>
            <span className="text-xs font-normal opacity-95">
              {connected ? '联机在线' : '连接中...'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              soundFx.playClick();
              setActiveModal('rooms');
            }}
            aria-label="查看大厅公开房间"
            className="playful-btn bg-[#4E86E4] hover:bg-[#3F78D8] text-white h-10 px-3.5 rounded-xl shadow-md font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">公开大厅</span>
            <span className="font-mono-num bg-white/20 px-1.5 py-0.5 rounded-md">
              {publicRooms.length}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? '开启音效' : '静音音效'}
            className="playful-btn bg-white hover:bg-[#FFF9E6] text-[#4E86E4] w-10 h-10 rounded-xl shadow-md border-2 border-[#4E86E4]/25 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#2EB5FF]"
          >
            {muted ? <VolumeX className="w-5 h-5 text-[#F0656C]" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main Tabletop Stage: Left Hardcover Book + Center Curled Drawing Paper + Right Hardcover Book */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 md:px-8 py-4">
        <div className="w-full max-w-[1260px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left Cobalt Hardcover Book: 公开大厅 (Desktop left wing, matching reference "画廊" blue book) */}
          <div className="hidden lg:flex lg:col-span-3 justify-end">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveModal('rooms');
              }}
              className="notebook-card w-52 h-72 rounded-r-2xl rounded-l-md p-5 flex flex-col items-center justify-between text-center -rotate-2 relative border-l-[10px] border-l-[#3465BD] border-b-[10px] border-b-[#F2ECE0]"
            >
              <div className="text-xs font-bold tracking-widest text-white/85">
                {publicRooms.length > 0 ? `${publicRooms.length} 间房等你加入` : '随时联机开黑'}
              </div>
              <StudioNotebookMascot />
              <div>
                <div className="font-display text-2xl tracking-wider text-white">公开大厅</div>
                <div className="text-[11px] text-white/80 mt-0.5">浏览正在组队的画室</div>
              </div>
            </button>
          </div>

          {/* Center Stacked Cream Drawing Paper Sheet (Hero Focal Anchor!) */}
          <div className="lg:col-span-6 relative mx-auto w-full max-w-[640px]">
            {/* Underlying slightly rotated backing sketch sheet */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#F3ECD9] rounded-sm -rotate-1 translate-y-1.5 shadow-lg pointer-events-none"
            />

            {/* Main Foreground Drawing Paper with Curled Top-Right Corner */}
            <section
              aria-label="画师身份与联机入口"
              className="paper-sheet relative rounded-sm px-6 sm:px-9 pt-6 pb-7 flex flex-col gap-5"
              style={{
                clipPath:
                  'polygon(0 0, calc(100% - 34px) 0, 100% 34px, 100% 100%, 0 100%)',
              }}
            >
              {/* Curled top-right paper fold triangle */}
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 w-[34px] h-[34px] pointer-events-none"
                style={{
                  background:
                    'linear-gradient(225deg, transparent 48%, #E7DFC8 50%, #FBF8F0 100%)',
                  boxShadow: '-2px 2px 5px rgba(90, 58, 22, 0.14)',
                }}
              />

              {/* Cheerful Hand-Drawn Title Emblem */}
              <div className="pt-1">
                <GameTitleEmblem />
                <p className="text-center text-xs sm:text-sm font-bold text-[#7A6F62] -mt-1">
                  2–8 人在线联机画画对抗 · 限时灵魂创作 · 匿名投票打分
                </p>
              </div>

              {/* Nickname & 8 Colorful Avatars Strip */}
              <div className="bg-[#F3EEE1] rounded-2xl p-3.5 sm:p-4 border-2 border-[#E6DEC8] flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <PlayerAvatar avatar={avatar} size={50} />
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="player-nickname"
                      className="block text-xs font-bold text-[#6E6254] mb-1"
                    >
                      你的画师名号
                    </label>
                    <input
                      id="player-nickname"
                      type="text"
                      maxLength={14}
                      value={nickname}
                      onChange={(e) => {
                        setNickname(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      placeholder="写下你的大名，例如：灵魂毕加索"
                      className="w-full bg-white text-[#352E28] placeholder:text-[#A99F92] border-2 border-[#DDD3BD] rounded-xl px-3.5 py-2 text-sm sm:text-base font-bold focus:outline-none focus:border-[#2EB5FF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-8 gap-1.5">
                  {AVATAR_LIST.map((item) => {
                    const selected = avatar === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setAvatar(item.id);
                        }}
                        aria-label={`选择头像 ${item.label}`}
                        aria-pressed={selected}
                        className={`p-1 rounded-xl transition-transform focus-visible:outline-2 focus-visible:outline-[#2EB5FF] ${
                          selected
                            ? 'bg-[#2EB5FF] scale-108 shadow-sm'
                            : 'bg-white/80 hover:bg-white'
                        }`}
                      >
                        <PlayerAvatar avatar={item.id} size={34} className="w-full h-auto border-[1.5px]" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Validation / Server Error Banner */}
              {displayedError && (
                <div
                  role="alert"
                  className="bg-[#FFF1F0] border-2 border-[#F0656C] text-[#C92A32] rounded-xl px-4 py-2.5 text-sm font-bold text-center"
                >
                  {displayedError}
                </div>
              )}

              {/* Iconic Twin Sky-Blue Taped Sticky Notes: 创建房间 & 加入游戏 */}
              <div className="grid grid-cols-2 gap-4 sm:gap-6 pt-2">
                {/* Sticky Note 1: 创建房间 */}
                <div className="relative pt-2.5">
                  <div
                    aria-hidden="true"
                    className="masking-tape absolute top-0 left-1/2 -translate-x-1/2 w-9 h-7 z-10 -rotate-2"
                  />
                  <button
                    type="button"
                    data-start={showJoinInput ? undefined : 'true'}
                    disabled={submitting || !connected}
                    onClick={() => void handlePrimaryCreate()}
                    className="sticky-btn w-full bg-[#2EB5FF] hover:bg-[#1CA3EE] disabled:opacity-60 text-white rounded-xs pt-5 pb-4 px-3 flex flex-col items-center justify-center gap-2 -rotate-1"
                  >
                    <CreateRoomMascot />
                    <span className="font-display text-2xl sm:text-3xl tracking-wider whitespace-nowrap">
                      {submitting && !showJoinInput ? '建房中...' : '创建房间'}
                    </span>
                  </button>
                </div>

                {/* Sticky Note 2: 加入游戏 */}
                <div className="relative pt-2.5">
                  <div
                    aria-hidden="true"
                    className="masking-tape absolute top-0 left-1/2 -translate-x-1/2 w-9 h-7 z-10 rotate-2"
                  />
                  <button
                    type="button"
                    disabled={submitting || !connected}
                    onClick={() => {
                      soundFx.playClick();
                      setShowJoinInput(true);
                      setLocalError(null);
                    }}
                    className={`sticky-btn w-full text-white rounded-xs pt-5 pb-4 px-3 flex flex-col items-center justify-center gap-2 rotate-1 ${
                      showJoinInput
                        ? 'bg-[#1D9CE8] ring-4 ring-[#FFD43B]'
                        : 'bg-[#2EB5FF] hover:bg-[#1CA3EE]'
                    }`}
                  >
                    <JoinRoomMascot />
                    <span className="font-display text-2xl sm:text-3xl tracking-wider whitespace-nowrap">
                      加入游戏
                    </span>
                  </button>
                </div>
              </div>

              {/* Expandable Room Code Entry Slip (auto-open when ?room=XXXX or clicking 加入游戏) */}
              {showJoinInput && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleJoinSubmit();
                  }}
                  className="bg-[#EAF7FF] border-2 border-[#7CD4FF] rounded-2xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                >
                  <label htmlFor="room-code-input" className="sr-only">
                    4 位联机房间号
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={4}
                    autoFocus
                    value={roomCode}
                    onChange={(e) => {
                      setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                      if (localError) setLocalError(null);
                    }}
                    placeholder="输入 4 位房间号 如 K7M2"
                    className="flex-1 bg-white text-[#1E4E79] placeholder:text-[#8CB7D4] border-2 border-[#7CD4FF] rounded-xl px-4 py-2.5 font-mono-num text-xl font-extrabold tracking-[0.22em] uppercase text-center focus:outline-none focus:border-[#2EB5FF]"
                  />
                  <button
                    type="submit"
                    data-start="true"
                    disabled={submitting || !connected}
                    className="playful-btn bg-[#F0656C] hover:bg-[#E1525A] disabled:opacity-60 text-white font-display text-xl px-6 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <DoorOpen className="w-5 h-5" />
                    <span>进房开画</span>
                  </button>
                </form>
              )}

              {/* Bottom Twin Soft Sky-Cyan Paper Strips (matches reference "佳作簿" & "词库列表") */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setActiveModal('rooms');
                  }}
                  className="playful-btn bg-[#CBEFFF] hover:bg-[#B4E7FF] text-[#1D8AD6] font-display text-lg py-2.5 px-4 flex items-center justify-center gap-2 whitespace-nowrap -rotate-[0.6deg]"
                >
                  <span>公开大厅</span>
                  <Users className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setActiveModal('packs');
                  }}
                  className="playful-btn bg-[#CBEFFF] hover:bg-[#B4E7FF] text-[#1D8AD6] font-display text-lg py-2.5 px-4 flex items-center justify-center gap-2 whitespace-nowrap rotate-[0.6deg]"
                >
                  <span>题库列表</span>
                  <BookOpen className="w-4 h-4" />
                </button>
              </div>
            </section>
          </div>

          {/* Right Cobalt Blue Card Stack: 题库收藏簿 (Desktop right wing, matching reference "收藏簿") */}
          <div className="hidden lg:flex lg:col-span-3 justify-start">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveModal('packs');
              }}
              className="notebook-card w-52 h-72 rounded-xl p-5 flex flex-col items-center justify-between text-center rotate-2 relative border-2 border-[#396BC5]"
            >
              <div className="text-xs font-bold tracking-widest text-white/85 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#FFE066]" />
                <span>{builtInPackCount} 大题库 · {totalBuiltInPrompts} 题</span>
              </div>
              <PromptBookMascot />
              <div>
                <div className="font-display text-2xl tracking-wider text-white">题库收藏簿</div>
                <div className="text-[11px] text-white/80 mt-0.5">支持房主自定义出题</div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Safe Margin Keyboard Hint */}
      <footer className="relative z-10 px-6 pb-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-[#5C3A16]">
        <p>Enter 快速创建房间 · M 静音切换 · 好友输入 4 位房间号即可同屏开画</p>
        <p className="font-mono-num">
          {steamMode
            ? (connected ? 'Steam 联机已就绪' : '正在连接 Steam…')
            : (connected ? '联机服务器已就绪' : '正在连接联机服务器...')}
        </p>
      </footer>

      {/* Bright Sketchbook Modal: Public Rooms Directory */}
      {activeModal === 'rooms' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-rooms-title"
          className="fixed inset-0 z-50 bg-[#3B240E]/55 flex items-center justify-center p-4"
        >
          <div className="paper-sheet rounded-2xl max-w-lg w-full p-6 flex flex-col gap-4 relative">
            <div className="flex items-center justify-between border-b-2 border-[#EAE1CE] pb-3">
              <div>
                <h2 id="public-rooms-title" className="font-display text-2xl text-[#37322D]">
                  公开联机大厅
                </h2>
                <p className="text-xs text-[#7A6F62]">点击任意等待中的房间即可直接加入开画</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="关闭公开大厅窗口"
                className="w-9 h-9 rounded-xl bg-[#F0656C] hover:bg-[#DF5259] text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {publicRooms.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center gap-3">
                <p className="text-sm font-bold text-[#7A6F62]">
                  目前还没有等待中的公开房间，快来当第一位房主吧！
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    void handlePrimaryCreate();
                  }}
                  className="playful-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-display text-xl px-6 py-2.5 rounded-xl shadow-md"
                >
                  立即创建公开房间
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
                {publicRooms.map((rm) => {
                  const packName =
                    PROMPT_PACKS.find((p) => p.id === rm.packId)?.name ?? '脑洞大开';
                  return (
                    <button
                      key={rm.code}
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        void handleJoinSubmit(rm.code);
                      }}
                      className="w-full text-left bg-white hover:bg-[#EAF7FF] border-2 border-[#E3DAC6] hover:border-[#2EB5FF] rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-extrabold text-[#1D8AD6] bg-[#CBEFFF] px-2 py-0.5 rounded-md text-xs">
                            {rm.code}
                          </span>
                          <span className="font-bold text-sm text-[#37322D] truncate">
                            {rm.hostName} 的画室
                          </span>
                        </div>
                        <div className="text-xs text-[#7A6F62] mt-1">
                          {packName} · {rm.totalRounds} 回合 · 每轮 {rm.drawDurationSec} 秒
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-xs font-bold text-[#37322D]">
                          {rm.playerCount}/{rm.maxPlayers}
                        </span>
                        <ArrowRight className="w-4 h-4 text-[#2EB5FF]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bright Sketchbook Modal: Prompt Pack Preview */}
      {activeModal === 'packs' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="prompt-packs-title"
          className="fixed inset-0 z-50 bg-[#3B240E]/55 flex items-center justify-center p-4"
        >
          <div className="paper-sheet rounded-2xl max-w-2xl w-full p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b-2 border-[#EAE1CE] pb-3">
              <div>
                <h2 id="prompt-packs-title" className="font-display text-2xl text-[#37322D]">
                  题库收藏簿
                </h2>
                <p className="text-xs text-[#7A6F62]">
                  {builtInPackCount} 大主题共 {totalBuiltInPrompts} 道创意画题 · 进房后房主可随时切换或自定义出题
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="关闭题库预览窗口"
                className="w-9 h-9 rounded-xl bg-[#F0656C] hover:bg-[#DF5259] text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div data-testid="prompt-modal-tabs" className="flex flex-wrap gap-1.5">
              {PROMPT_PACKS.filter((p) => p.id !== 'custom').map((pack) => {
                const count = getPackPromptCount(pack.id);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setPreviewPack(pack.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                      previewPack === pack.id
                        ? 'bg-[#2EB5FF] text-white shadow-sm'
                        : 'bg-[#F0E9D8] text-[#5F5448] hover:bg-[#E5DCC7]'
                    }`}
                  >
                    <span>{pack.name}</span>
                    <span
                      className={`font-mono-num text-[11px] ${
                        previewPack === pack.id ? 'text-white/90' : 'text-[#8C8072]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-[#EAF7FF] border-2 border-[#BCE6FF] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[#14659E]">
              <span>{activePreviewMeta.name} · {activePreviewMeta.tagline}</span>
              <span className="font-mono-num shrink-0">共 {samplePrompts.length} 题</span>
            </div>

            <div
              data-testid="prompt-modal-list"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1"
            >
              {samplePrompts.map((item, index) => (
                <div
                  key={item.id}
                  className="bg-white border-2 border-[#E6DEC9] rounded-xl px-3 py-2 text-sm font-bold text-[#37322D] flex items-start gap-2"
                >
                  <span className="font-mono-num text-xs text-[#9E9384] pt-0.5 shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
