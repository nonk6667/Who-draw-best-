import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Copy,
  Check,
  Crown,
  LogOut,
  Play,
  Send,
  Volume2,
  VolumeX,
  Lock,
  Globe,
  Link2,
} from 'lucide-react';
import { StudioDeskBackdrop } from './StudioDeskBackdrop';
import { ChatStickerIcon } from './ChatStickerIcon';
import { PlayerAvatar } from '../game/avatars';
import {
  getPackPromptCount,
  getTotalBuiltInPromptCount,
  PROMPT_PACKS,
} from '../shared/prompts';
import {
  LOBBY_CHAT_STICKERS,
  formatStickerToken,
  parseChatMessageContent,
  type LobbyChatStickerId,
} from '../shared/chatStickers';
import {
  MAX_PLAYERS_PER_ROOM,
  type PromptPackId,
  type RoomSettings,
  type RoomState,
} from '../shared/types';
import { soundFx } from '../game/soundFx';

interface LobbyScreenProps {
  room: RoomState;
  playerId: string;
  muted: boolean;
  errorMessage: string | null;
  onToggleMute: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onSendChat: (text: string) => void;
  onStartGame: () => void;
  onInviteFriends?: () => Promise<void>;
}

const DURATION_OPTIONS = [45, 60, 90, 120];
const ROUND_OPTIONS = [1, 2, 3, 5];

export function LobbyScreen({
  room,
  playerId,
  muted,
  errorMessage,
  onToggleMute,
  onLeaveRoom,
  onToggleReady,
  onUpdateSettings,
  onSendChat,
  onStartGame,
  onInviteFriends,
}: LobbyScreenProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [customText, setCustomText] = useState(room.settings.customPrompts.join('\n'));
  const chatListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatListRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [room.chat.length]);

  const me = room.players.find((p) => p.id === playerId);
  const isHost = Boolean(me?.isHost);
  const connectedPlayers = room.players.filter((p) => p.connected);
  const allGuestsReady = connectedPlayers
    .filter((p) => !p.isHost)
    .every((p) => p.isReady);

  const copyRoomCode = async () => {
    soundFx.playClick();
    try {
      await navigator.clipboard.writeText(room.code);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = async () => {
    soundFx.playClick();
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const handleSendSticker = (stickerId: LobbyChatStickerId) => {
    soundFx.playReactionPop();
    onSendChat(formatStickerToken(stickerId));
  };

  const handleCustomPromptsBlur = () => {
    const lines = customText
      .split(/\n|[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateSettings({ customPrompts: lines });
  };

  return (
    <div className="relative min-h-screen w-full text-[#37322D] flex flex-col overflow-x-hidden">
      <StudioDeskBackdrop showProps />

      {/* Bright Wooden Desk Top Header */}
      <div className="relative z-10 px-4 md:px-8 pt-4 pb-2">
        <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onLeaveRoom();
              }}
              className="playful-btn bg-[#F0656C] hover:bg-[#DF5259] text-white px-4 py-2 rounded-xl shadow-md text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>离开房间</span>
            </button>
            <h1 className="hidden sm:block font-display text-2xl md:text-3xl text-white drop-shadow-sm">
              看谁画的牛逼!!!
            </h1>
          </div>

          {/* Room Code Sticky Slip + Invite Link */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="paper-sheet rounded-xl px-4 py-1.5 flex items-center gap-3 border-2 border-[#E4D9C1]">
              <span className="text-xs font-bold text-[#7A6F62]">房间号</span>
              <span
                data-testid="room-code"
                className="font-mono-num text-2xl font-extrabold tracking-[0.22em] text-[#1D8AD6]"
              >
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => void copyRoomCode()}
                aria-label="复制房间号"
                className="text-xs font-bold text-[#4E86E4] hover:text-[#1D8AD6] flex items-center gap-1 whitespace-nowrap"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-[#16A34A]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedCode ? '已复制' : '复制'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void (onInviteFriends ? onInviteFriends() : copyInviteLink())}
              className="playful-btn bg-[#4E86E4] hover:bg-[#3F78D8] text-white px-4 py-2.5 rounded-xl shadow-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-[#FFE066]" />
              ) : (
                <Link2 className="w-4 h-4 text-[#CBEFFF]" />
              )}
              <span>{onInviteFriends ? '邀请 Steam 好友' : copiedLink ? '邀请链接已复制' : '复制好友邀请链接'}</span>
            </button>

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
        </div>
      </div>

      {/* Main Content Split */}
      <main className="relative z-10 flex-1 max-w-[1320px] w-full mx-auto px-4 md:px-8 py-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Cream Paper Players Sheet + Notebook Chat */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <section className="paper-sheet rounded-2xl p-5 sm:p-6 relative">
            <div
              aria-hidden="true"
              className="masking-tape absolute -top-3 left-10 w-16 h-6 -rotate-2"
            />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#37322D]">画室席位</h2>
                <p className="text-xs text-[#7A6F62] mt-0.5">
                  把房间号发给好友即可实时同房竞技 · 当前 {connectedPlayers.length} /{' '}
                  {MAX_PLAYERS_PER_ROOM} 人在线
                </p>
              </div>
              <span className="font-mono-num text-base font-extrabold text-[#1D8AD6] bg-[#CBEFFF] px-3 py-1 rounded-xl">
                {connectedPlayers.length}/{MAX_PLAYERS_PER_ROOM}
              </span>
            </div>

            <div
              data-testid="lobby-player-list"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {room.players.map((p) => {
                const isSelf = p.id === playerId;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border-2 p-3 flex items-center justify-between gap-3 transition-colors ${
                      isSelf
                        ? 'bg-[#EAF7FF] border-[#2EB5FF]'
                        : 'bg-white border-[#E5DCC7]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar avatar={p.avatar} size={46} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {p.isHost && (
                            <Crown
                              className="w-4 h-4 text-[#F59E0B] fill-[#FFD43B] shrink-0"
                              aria-label="房主"
                            />
                          )}
                          <span className="font-bold text-sm text-[#37322D] truncate">
                            {p.name}
                          </span>
                          {isSelf && (
                            <span className="text-xs font-bold text-[#1D8AD6] shrink-0">
                              (你)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7A6F62] mt-0.5">
                          {!p.connected
                            ? '掉线重连中...'
                            : p.isHost
                            ? '房主 · 随时可开局'
                            : p.isReady
                            ? '已准备就绪'
                            : '摸鱼热身中'}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-extrabold shrink-0">
                      {p.isHost ? (
                        <span className="text-[#D97706]">房主</span>
                      ) : p.isReady ? (
                        <span className="text-[#16A34A]">已准备</span>
                      ) : (
                        <span className="text-[#9E9384]">等待中</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Empty Invite Slots */}
              {Array.from({ length: Math.max(0, 4 - room.players.length) }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="rounded-2xl border-2 border-dashed border-[#D8CCB5] bg-[#F5EFE2]/70 p-3 flex items-center justify-center text-xs font-bold text-[#9A8E7D] min-h-[72px]"
                >
                  空画位 · 等待好友输入 {room.code} 加入
                </div>
              ))}
            </div>
          </section>

          {/* Real-Time Lobby Chat */}
          <section className="paper-sheet rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-[#37322D]">画室赛前放狠话</h2>
              <span className="text-xs font-bold text-[#1D8AD6]">实时同步</span>
            </div>
            <div
              ref={chatListRef}
              data-testid="lobby-chat-list"
              className="bg-white border-2 border-[#E6DEC9] rounded-xl p-3.5 h-44 overflow-y-auto flex flex-col gap-2"
            >
              {room.chat.length === 0 ? (
                <p className="text-xs text-[#9E9384] my-auto text-center">
                  还没人说话，点个表情包或发句宣言震慑全场吧！
                </p>
              ) : (
                room.chat.map((msg) => {
                  const parsed = parseChatMessageContent(msg.text);
                  if (parsed.kind === 'sticker') {
                    return (
                      <div
                        key={msg.id}
                        data-testid="chat-sticker-item"
                        data-sticker-id={parsed.sticker.id}
                        className="flex items-center gap-2 text-sm leading-snug"
                      >
                        <span className="font-bold text-[#1D8AD6] shrink-0">
                          {msg.playerName}:
                        </span>
                        <span
                          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border-2 shadow-xs"
                          style={{
                            backgroundColor: parsed.sticker.bg,
                            borderColor: parsed.sticker.border,
                            color: parsed.sticker.textColor,
                          }}
                        >
                          <ChatStickerIcon stickerId={parsed.sticker.id} size={30} />
                          <span className="font-extrabold text-xs tracking-wide whitespace-nowrap">
                            {parsed.sticker.caption}
                          </span>
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div key={msg.id} className="text-sm leading-snug break-words">
                      <span className="font-bold text-[#1D8AD6] mr-1.5">{msg.playerName}:</span>
                      <span className="text-[#37322D]">{parsed.text}</span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Preset Fun Sticker Toolbar */}
            <div
              data-testid="lobby-sticker-bar"
              role="group"
              aria-label="快捷表情包"
              className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
            >
              {LOBBY_CHAT_STICKERS.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  data-testid={`sticker-btn-${sticker.id}`}
                  aria-label={`发送表情：${sticker.shortLabel}`}
                  title={sticker.caption}
                  onClick={() => handleSendSticker(sticker.id)}
                  className="playful-btn flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl border-2 border-[#E6DEC9] bg-[#FDFBF5] hover:border-[#2EB5FF] hover:bg-[#EAF7FF] text-[#37322D] transition-colors whitespace-nowrap"
                >
                  <ChatStickerIcon stickerId={sticker.id} size={22} />
                  <span className="text-xs font-extrabold">{sticker.shortLabel}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleChatSubmit} className="flex gap-2">
              <label htmlFor="lobby-chat-input" className="sr-only">
                发送聊天消息
              </label>
              <input
                id="lobby-chat-input"
                type="text"
                maxLength={120}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="放句狠话，比如：这把必进卢浮宫..."
                className="flex-1 bg-white text-[#37322D] placeholder:text-[#A3988A] border-2 border-[#DDD3BD] rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-[#2EB5FF]"
              />
              <button
                type="submit"
                aria-label="发送消息"
                className="playful-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white px-4 py-2 rounded-xl shadow-sm text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>发送</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right 5 Cols: Bright Paper Rulebook + Vibrant Start CTA */}
        <section className="lg:col-span-5 paper-sheet rounded-2xl p-5 sm:p-6 flex flex-col gap-5 relative">
          <div
            aria-hidden="true"
            className="masking-tape absolute -top-3 right-10 w-16 h-6 rotate-2"
          />
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl sm:text-3xl text-[#37322D]">赛制规则</h2>
            <span className="text-xs font-bold text-[#7A6F62]">
              {isHost ? '你是房主，可自由调整' : '由房主统一配置'}
            </span>
          </div>

          {/* Prompt Pack Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#6E6254]">题库风格</span>
              <span className="font-mono-num text-[11px] font-bold text-[#1D8AD6]">
                共 {getTotalBuiltInPromptCount()} 道创意题
              </span>
            </div>
            <div
              data-testid="lobby-pack-grid"
              className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
            >
              {PROMPT_PACKS.map((pack) => {
                const active = room.settings.packId === pack.id;
                const count = getPackPromptCount(pack.id, room.settings.customPrompts);
                const countLabel =
                  pack.id === 'custom'
                    ? count > 0
                      ? `${count}题`
                      : '自定'
                    : `${count}题`;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    data-testid={`pack-btn-${pack.id}`}
                    disabled={!isHost}
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({ packId: pack.id as PromptPackId });
                    }}
                    className={`text-left px-2.5 py-2 rounded-xl border-2 transition-colors disabled:cursor-default ${
                      active
                        ? 'bg-[#2EB5FF] border-[#1A9BE3] text-white shadow-sm'
                        : 'bg-white border-[#E5DCC7] text-[#37322D] hover:border-[#2EB5FF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs sm:text-sm truncate">{pack.name}</span>
                      <span
                        className={`font-mono-num text-[10px] font-extrabold shrink-0 ${
                          active ? 'text-white/90' : 'text-[#8C8072]'
                        }`}
                      >
                        {countLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p
              data-testid="selected-pack-tagline"
              className="text-xs font-bold text-[#7A6F62] bg-[#F3EEE1] border border-[#E6DEC9] rounded-lg px-3 py-1.5 mt-2"
            >
              当前题库：
              <span className="text-[#1D8AD6]">
                {PROMPT_PACKS.find((p) => p.id === room.settings.packId)?.name ?? '脑洞大开'}
              </span>
              {' · '}
              {PROMPT_PACKS.find((p) => p.id === room.settings.packId)?.tagline}
            </p>
          </div>

          {/* Custom Prompts Input */}
          {room.settings.packId === 'custom' && (
            <div>
              <label
                htmlFor="custom-prompts-area"
                className="block text-xs font-bold text-[#1D8AD6] mb-1.5"
              >
                自定义题目（每行一题，支持逗号分隔）
              </label>
              <textarea
                id="custom-prompts-area"
                rows={3}
                disabled={!isHost}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                onBlur={handleCustomPromptsBlur}
                placeholder={'例如：\n骑着二哈上班的老板\n在月球上涮羊肉的熊猫'}
                className="w-full bg-white text-[#37322D] placeholder:text-[#A3988A] border-2 border-[#7CD4FF] rounded-xl p-3 text-sm focus:outline-none focus:border-[#2EB5FF]"
              />
            </div>
          )}

          {/* Draw Duration */}
          <div>
            <span className="block text-xs font-bold text-[#6E6254] mb-2">每轮作画限时</span>
            <div className="grid grid-cols-4 gap-2">
              {DURATION_OPTIONS.map((sec) => {
                const active = room.settings.drawDurationSec === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({ drawDurationSec: sec });
                    }}
                    className={`py-2 rounded-xl border-2 font-mono-num text-sm font-extrabold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#FFD43B] border-[#EAB308] text-[#37322D] shadow-sm'
                        : 'bg-white border-[#E5DCC7] text-[#6E6254] hover:border-[#FFD43B]'
                    }`}
                  >
                    {sec}秒
                  </button>
                );
              })}
            </div>
          </div>

          {/* Round Count */}
          <div>
            <span className="block text-xs font-bold text-[#6E6254] mb-2">对决回合数</span>
            <div className="grid grid-cols-4 gap-2">
              {ROUND_OPTIONS.map((count) => {
                const active = room.settings.totalRounds === count;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({ totalRounds: count });
                    }}
                    className={`py-2 rounded-xl border-2 font-mono-num text-sm font-extrabold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#FFD43B] border-[#EAB308] text-[#37322D] shadow-sm'
                        : 'bg-white border-[#E5DCC7] text-[#6E6254] hover:border-[#FFD43B]'
                    }`}
                  >
                    {count} 轮
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visibility */}
          <div className="flex items-center justify-between bg-[#F3EEE1] border-2 border-[#E6DEC9] rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#37322D]">
              {room.settings.isPublic ? (
                <Globe className="w-4 h-4 text-[#16A34A]" />
              ) : (
                <Lock className="w-4 h-4 text-[#D97706]" />
              )}
              <span>{room.settings.isPublic ? '公开大厅可见' : '私密房间（仅房间号）'}</span>
            </div>
            {isHost && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onUpdateSettings({ isPublic: !room.settings.isPublic });
                }}
                className="text-xs font-extrabold text-[#1D8AD6] hover:underline whitespace-nowrap"
              >
                切换
              </button>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-[#FFF1F0] border-2 border-[#F0656C] text-[#C92A32] rounded-xl px-3.5 py-2.5 text-sm font-bold"
            >
              {errorMessage}
            </div>
          )}

          {/* Primary Action Button */}
          {isHost ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  soundFx.playTopicSlam();
                  onStartGame();
                }}
                className="sticky-btn w-full bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-display text-2xl sm:text-3xl tracking-wider py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2.5 whitespace-nowrap"
              >
                <Play className="w-6 h-6 fill-current" />
                <span>
                  {connectedPlayers.length === 1 ? '单人热身试画' : '开始画画对决！'}
                </span>
              </button>
              {connectedPlayers.length > 1 && !allGuestsReady && (
                <p className="text-xs font-bold text-[#D97706] text-center">
                  有好友尚未点击准备，房主仍可直接开局
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleReady}
              className={`sticky-btn w-full font-display text-2xl sm:text-3xl tracking-wider py-3.5 px-6 rounded-2xl whitespace-nowrap ${
                me?.isReady
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-[#FFD43B] text-[#37322D]'
              }`}
            >
              {me?.isReady ? '已准备 · 等待房主开局' : '点击准备就绪'}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
