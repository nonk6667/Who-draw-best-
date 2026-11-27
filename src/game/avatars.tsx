import type { AvatarId } from '../shared/types';

export interface AvatarMeta {
  id: AvatarId;
  label: string;
  bg: string;
}

export const AVATAR_LIST: AvatarMeta[] = [
  { id: 'ink-cat', label: '墨水猫', bg: '#FFE58F' },
  { id: 'angry-pencil', label: '暴躁铅笔', bg: '#FFCCC7' },
  { id: 'paint-bucket', label: '油漆桶侠', bg: '#BAE7FF' },
  { id: 'abstract-sage', label: '抽象宗师', bg: '#EFDBFF' },
  { id: 'night-owl', label: '熬夜画师', bg: '#B7EB8F' },
  { id: 'palette-spirit', label: '调色盘精', bg: '#FFD591' },
  { id: 'salty-fish', label: '咸鱼画家', bg: '#B5F5EC' },
  { id: 'pixel-goose', label: '大鹅画神', bg: '#FFD6E7' },
];

export function PlayerAvatar({
  avatar,
  size = 44,
  className = '',
}: {
  avatar: AvatarId;
  size?: number;
  className?: string;
}) {
  const meta = AVATAR_LIST.find((a) => a.id === avatar) ?? AVATAR_LIST[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 rounded-2xl border-2 border-[#3C352E] ${className}`}
      style={{ backgroundColor: meta.bg }}
      aria-hidden="true"
    >
      {avatar === 'ink-cat' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 46 C14 34 18 22 22 14 L28 22 H36 L42 14 C46 22 50 34 48 46 Z" fill="#37322D" />
          <circle cx="26" cy="33" r="3.4" fill="#FFFFFF" stroke="none" />
          <circle cx="38" cy="33" r="3.4" fill="#FFFFFF" stroke="none" />
          <circle cx="27" cy="33" r="1.5" fill="#2C2621" stroke="none" />
          <circle cx="39" cy="33" r="1.5" fill="#2C2621" stroke="none" />
          <path d="M29 40 Q32 43 35 40" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M12 36 L20 37 M12 41 L20 40 M52 36 L44 37 M52 41 L44 40" stroke="#2C2621" strokeWidth="2" />
        </g>
      )}
      {avatar === 'angry-pencil' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="20" y="14" width="24" height="30" rx="3" fill="#FFD43B" />
          <rect x="20" y="10" width="24" height="8" rx="2" fill="#FF7875" />
          <polygon points="20,44 44,44 32,57" fill="#F5D0A9" />
          <polygon points="29,52 35,52 32,57" fill="#2C2621" />
          <path d="M24 27 L30 30 M40 27 L34 30" strokeWidth="2.6" />
          <circle cx="27" cy="33" r="2" fill="#2C2621" stroke="none" />
          <circle cx="37" cy="33" r="2" fill="#2C2621" stroke="none" />
          <path d="M27 39 Q32 36 37 39" fill="none" />
        </g>
      )}
      {avatar === 'paint-bucket' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 22 H46 L42 52 H22 Z" fill="#FFFFFF" />
          <path d="M17 22 Q24 34 30 25 Q36 36 47 22 Z" fill="#2EB5FF" />
          <path d="M21 20 C21 10 43 10 43 20" fill="none" />
          <circle cx="27" cy="39" r="2.2" fill="#2C2621" stroke="none" />
          <circle cx="37" cy="39" r="2.2" fill="#2C2621" stroke="none" />
          <path d="M28 45 Q32 48 36 45" fill="none" />
        </g>
      )}
      {avatar === 'abstract-sage' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 18 L48 16 L44 50 L20 52 Z" fill="#FFFFFF" />
          <path d="M32 17 L30 51" stroke="#F0656C" strokeWidth="2.2" />
          <circle cx="25" cy="30" r="4.5" fill="#2EB5FF" />
          <rect x="35" y="27" width="8" height="8" fill="#FFD43B" />
          <path d="M24 43 L40 41" />
        </g>
      )}
      {avatar === 'night-owl' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="32" cy="35" rx="18" ry="19" fill="#6D5D4B" />
          <circle cx="25" cy="31" r="6.5" fill="#FFFFFF" />
          <circle cx="39" cy="31" r="6.5" fill="#FFFFFF" />
          <circle cx="25" cy="31" r="2.6" fill="#2C2621" stroke="none" />
          <circle cx="39" cy="31" r="2.6" fill="#2C2621" stroke="none" />
          <path d="M20 26 L30 28 M44 26 L34 28" stroke="#2C2621" strokeWidth="2.2" />
          <polygon points="29,37 35,37 32,43" fill="#FFA940" />
        </g>
      )}
      {avatar === 'palette-spirit' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 12 C48 12 54 24 52 36 C50 48 40 52 30 52 C18 52 12 44 12 33 C12 20 20 12 32 12 Z" fill="#E39B4B" />
          <circle cx="23" cy="24" r="3.6" fill="#F0656C" />
          <circle cx="35" cy="20" r="3.6" fill="#FFD43B" />
          <circle cx="44" cy="28" r="3.6" fill="#2EB5FF" />
          <circle cx="41" cy="40" r="4.2" fill="#FFD591" />
          <circle cx="24" cy="37" r="2" fill="#2C2621" stroke="none" />
          <circle cx="32" cy="37" r="2" fill="#2C2621" stroke="none" />
          <path d="M25 43 Q28 46 32 43" fill="none" />
        </g>
      )}
      {avatar === 'salty-fish' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 34 C18 20 38 18 48 30 L56 22 L54 44 L46 37 C38 48 18 46 12 34 Z" fill="#5B9BD5" />
          <circle cx="24" cy="30" r="3.8" fill="#FFFFFF" />
          <circle cx="24" cy="30" r="1.4" fill="#2C2621" stroke="none" />
          <path d="M19 38 L29 37" />
          <path d="M34 27 L36 39 M40 28 L42 38" strokeWidth="2" />
        </g>
      )}
      {avatar === 'pixel-goose' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 52 L22 24 C22 14 38 14 38 24 L38 36 C44 36 48 42 46 52 Z" fill="#FFFFFF" />
          <path d="M36 24 L50 26 L48 31 L36 30 Z" fill="#FF8C24" />
          <circle cx="31" cy="23" r="2.2" fill="#2C2621" stroke="none" />
          <path d="M27 19 L34 21" strokeWidth="2.2" />
        </g>
      )}
    </svg>
  );
}

/**
 * Playful hand-drawn paper title lockup matching the cheerful sketchbook style
 * of the user's reference (bold charcoal lettering flanked by lively hand-drawn burst strokes).
 */
export function GameTitleEmblem({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 116"
      className={`w-full max-w-[540px] h-auto select-none mx-auto ${className}`}
      role="img"
      aria-label="看谁画的牛逼！！！"
    >
      {/* Left hand-drawn playful emphasis bursts */}
      <g stroke="#3A3530" strokeWidth="7" strokeLinecap="round">
        <line x1="28" y1="26" x2="48" y2="38" />
        <line x1="20" y1="58" x2="44" y2="58" />
        <line x1="28" y1="90" x2="48" y2="78" />
      </g>
      {/* Right hand-drawn playful emphasis bursts */}
      <g stroke="#3A3530" strokeWidth="7" strokeLinecap="round">
        <line x1="572" y1="26" x2="552" y2="38" />
        <line x1="580" y1="58" x2="556" y2="58" />
        <line x1="572" y1="90" x2="552" y2="78" />
      </g>
      {/* Subtle sunny yellow highlighter swipe under main title */}
      <path
        d="M84 82 Q 300 72, 514 84"
        fill="none"
        stroke="#FFE066"
        strokeWidth="18"
        strokeLinecap="round"
        opacity="0.78"
      />
      {/* Main bouncy Chinese hand-drawn title */}
      <text
        x="298"
        y="78"
        textAnchor="middle"
        fill="#3A3530"
        fontSize="58"
        fontWeight="700"
        letterSpacing="3"
        fontFamily="'ZCOOL KuaiLe', 'Noto Sans SC', sans-serif"
      >
        看谁画的牛逼!!!
      </text>
    </svg>
  );
}

/**
 * Cute white-line cartoon cat painter illustration for the "创建房间" sky-blue sticky note.
 */
export function CreateRoomMascot() {
  return (
    <svg viewBox="0 0 140 96" className="w-28 h-20 mx-auto" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        {/* Cute cat ears & round head */}
        <path d="M36 52 C32 34 38 22 44 16 L53 26 C60 24 68 24 75 26 L84 16 C90 22 96 34 92 52 C88 64 40 64 36 52 Z" />
        {/* Happy winking eyes & smile */}
        <path d="M49 38 Q53 34 57 38" />
        <circle cx="75" cy="38" r="2.4" fill="#FFFFFF" stroke="none" />
        <path d="M58 46 Q64 52 70 46" />
        <path d="M62 49 Q64 56 67 50" />
        {/* Body & raised paw */}
        <path d="M44 60 L34 82 H94 L84 60" />
        <path d="M38 66 Q20 62 18 52 Q28 48 39 58" />
        {/* Big lively paintbrush / fan held on right */}
        <path d="M88 62 L116 24" strokeWidth="4" />
        <path d="M108 16 C120 12, 130 22, 124 32 C116 32, 108 26, 108 16 Z" />
        <path d="M122 44 L132 42 M124 54 L134 55" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

/**
 * Cute white-line cheering duo friends illustration for the "加入房间" sky-blue sticky note.
 */
export function JoinRoomMascot() {
  return (
    <svg viewBox="0 0 140 96" className="w-28 h-20 mx-auto" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        {/* Left friend with hair buns */}
        <circle cx="28" cy="28" r="7" />
        <circle cx="62" cy="28" r="7" />
        <circle cx="45" cy="40" r="16" />
        <path d="M38 38 Q41 34 44 38 M48 38 Q51 34 54 38" />
        <path d="M41 46 Q45 50 49 46" />
        <path d="M32 58 L24 84 H62 L56 58" />
        <path d="M30 62 L14 44" />
        {/* Right friend with headphones */}
        <circle cx="96" cy="40" r="16" />
        <path d="M79 38 C79 18, 113 18, 113 38" />
        <rect x="75" y="34" width="6" height="12" rx="3" />
        <rect x="111" y="34" width="6" height="12" rx="3" />
        <path d="M89 39 Q92 35 95 39 M99 39 Q102 35 105 39" />
        <path d="M92 47 Q96 51 100 47" />
        <path d="M84 58 L78 84 H114 L108 58" />
        <path d="M108 62 L126 42" />
      </g>
    </svg>
  );
}

/**
 * Cute illustrated mascot for the left Cobalt Blue Hardcover Card (画师档案 / 公开大厅)
 */
export function StudioNotebookMascot() {
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 mx-auto" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 48 C30 28 38 18 46 14 L52 24 H68 L74 14 C82 18 90 28 88 48 C86 64 34 64 32 48 Z" fill="rgba(255,255,255,0.16)" />
        <circle cx="49" cy="40" r="3" fill="#FFFFFF" stroke="none" />
        <circle cx="71" cy="40" r="3" fill="#FFFFFF" stroke="none" />
        <path d="M55 50 Q60 55 65 50" />
        <path d="M38 64 L32 98 H88 L82 64" fill="rgba(255,255,255,0.12)" />
        {/* Paintbrush held upright */}
        <line x1="94" y1="30" x2="94" y2="94" strokeWidth="4" />
        <path d="M88 30 C88 18, 94 12, 94 12 C94 12, 100 18, 100 30 Z" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/**
 * Cute illustrated prompt-pack treasure box for the right Cobalt Blue Card (题库收藏簿)
 */
export function PromptBookMascot() {
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 mx-auto" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Floating prompt cards */}
        <rect x="20" y="18" width="22" height="30" rx="3" transform="rotate(-14 31 33)" fill="rgba(255,255,255,0.22)" />
        <rect x="44" y="12" width="22" height="30" rx="3" fill="rgba(255,255,255,0.28)" />
        <rect x="68" y="18" width="22" height="30" rx="3" transform="rotate(14 79 33)" fill="rgba(255,255,255,0.22)" />
        {/* Sparkle stars */}
        <path d="M98 20 L100 26 L106 28 L100 30 L98 36 L96 30 L90 28 L96 26 Z" fill="#FFFFFF" stroke="none" />
        <path d="M18 54 L20 58 L24 60 L20 62 L18 66 L16 62 L12 60 L16 58 Z" fill="#FFFFFF" stroke="none" />
        {/* Open treasure box */}
        <path d="M24 72 L58 60 L96 74 L62 88 Z" fill="rgba(255,255,255,0.18)" />
        <path d="M24 72 V96 L62 110 V88" />
        <path d="M96 74 V96 L62 110" />
      </g>
    </svg>
  );
}
