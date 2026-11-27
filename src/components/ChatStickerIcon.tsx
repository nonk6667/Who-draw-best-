import type { LobbyChatStickerId } from '../shared/chatStickers';

interface ChatStickerIconProps {
  stickerId: LobbyChatStickerId;
  size?: number;
  className?: string;
}

/**
 * Hand-drawn cartoon SVG stickers matching the sunlit sketchbook palette
 * and bold #2C2621 ink outline aesthetic of PlayerAvatar.
 */
export function ChatStickerIcon({
  stickerId,
  size = 28,
  className = '',
}: ChatStickerIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {stickerId === 'brush' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Sparkles */}
          <path
            d="M14 14 L16 19 L21 21 L16 23 L14 28 L12 23 L7 21 L12 19 Z"
            fill="#FFD43B"
            strokeWidth="2"
          />
          <circle cx="51" cy="46" r="3.5" fill="#2EB5FF" strokeWidth="2" />
          {/* Wooden handle */}
          <path d="M46 10 L54 18 L31 41 L23 33 Z" fill="#F59E0B" />
          {/* Metal ferrule */}
          <path d="M23 33 L31 41 L26 46 L18 38 Z" fill="#D4D4D8" />
          {/* Vibrant sky-blue paint tip */}
          <path
            d="M18 38 L26 46 C22 52 14 55 9 54 C11 48 13 42 18 38 Z"
            fill="#2EB5FF"
          />
          {/* Paint swoosh */}
          <path d="M12 56 Q28 59 42 52" fill="none" stroke="#2EB5FF" strokeWidth="3.2" />
        </g>
      )}

      {stickerId === 'laugh' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Cheerful golden face */}
          <circle cx="32" cy="32" r="22" fill="#FFD43B" />
          {/* Happy squinting > < eyes */}
          <path d="M19 23 L26 27 L19 31" fill="none" strokeWidth="3.2" />
          <path d="M45 23 L38 27 L45 31" fill="none" strokeWidth="3.2" />
          {/* Big open laughing mouth */}
          <path d="M20 36 Q32 39 44 36 C43 47 38 50 32 50 C26 50 21 47 20 36 Z" fill="#F0656C" />
          <path d="M23 37 Q32 40 41 37" fill="none" stroke="#FFFFFF" strokeWidth="3" />
          {/* Joyful tear drops */}
          <path d="M13 31 C9 34 8 39 11 41 C14 42 17 38 15 33 Z" fill="#2EB5FF" strokeWidth="2.2" />
          <path d="M51 31 C55 34 56 39 53 41 C50 42 47 38 49 33 Z" fill="#2EB5FF" strokeWidth="2.2" />
        </g>
      )}

      {stickerId === 'cheer' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Energetic burst rays */}
          <path d="M32 7 L32 13 M14 14 L18 19 M50 14 L46 19" stroke="#F59E0B" strokeWidth="3.2" />
          {/* Fiery heart/flame aura behind fist */}
          <path
            d="M32 15 C42 18 52 28 50 42 C48 52 40 57 32 57 C24 57 16 52 14 42 C12 28 22 18 32 15 Z"
            fill="#FF7875"
          />
          <path
            d="M32 23 C39 26 44 33 43 43 C42 50 37 53 32 53 C27 53 22 50 21 43 C20 33 25 26 32 23 Z"
            fill="#FFD43B"
            stroke="none"
          />
          {/* Raised cheering fist */}
          <rect x="22" y="29" width="20" height="17" rx="5" fill="#FFF2DE" />
          <path d="M27 29 V36 M32 29 V36 M37 29 V36" strokeWidth="2.2" />
          <path d="M22 39 H34 C37 39 38 43 34 44 H22" fill="#FFF2DE" />
          <rect x="26" y="46" width="12" height="9" rx="2" fill="#2EB5FF" />
        </g>
      )}

      {stickerId === 'question' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Soft badge circle */}
          <circle cx="32" cy="32" r="23" fill="#EDE4FF" />
          {/* Big playful purple question mark */}
          <path
            d="M23 23 C23 16 28 13 34 13 C41 13 45 17 45 23 C45 28 41 30 37 33 C35 34.5 34 36 34 39"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="6.5"
          />
          <circle cx="34" cy="48.5" r="4" fill="#F0656C" stroke="#2C2621" strokeWidth="2.4" />
          {/* Mini side question marks */}
          <path
            d="M14 21 C14 18 17 17 18.5 19 C19.5 20.5 18 22 16.5 23.5"
            fill="none"
            stroke="#2EB5FF"
            strokeWidth="2.6"
          />
          <circle cx="16.5" cy="27.5" r="1.4" fill="#2EB5FF" stroke="none" />
          <path
            d="M49 36 C49 33 52 32 53.5 34 C54.5 35.5 53 37 51.5 38.5"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2.6"
          />
          <circle cx="51.5" cy="42.5" r="1.4" fill="#F59E0B" stroke="none" />
        </g>
      )}

      {stickerId === 'crown' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Sparkle above crown */}
          <path
            d="M32 7 L34 12 L39 14 L34 16 L32 21 L30 16 L25 14 L30 12 Z"
            fill="#2EB5FF"
            strokeWidth="2"
          />
          {/* Royal golden crown */}
          <path
            d="M11 48 L15 24 L25 34 L32 20 L39 34 L49 24 L53 48 Z"
            fill="#FFD43B"
          />
          <rect x="11" y="48" width="42" height="7" rx="3" fill="#F59E0B" />
          {/* Gems */}
          <circle cx="32" cy="39" r="3.6" fill="#F0656C" strokeWidth="2" />
          <circle cx="21" cy="41" r="2.6" fill="#2EB5FF" strokeWidth="2" />
          <circle cx="43" cy="41" r="2.6" fill="#2EB5FF" strokeWidth="2" />
        </g>
      )}

      {stickerId === 'sweat' && (
        <g stroke="#2C2621" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Flustered mint/cream face */}
          <circle cx="30" cy="34" r="20" fill="#D1FAE5" />
          {/* Dizzy eyes */}
          <path d="M19 29 L25 35 M25 29 L19 35" strokeWidth="2.8" />
          <path d="M35 29 L41 35 M41 29 L35 35" strokeWidth="2.8" />
          {/* Wavy nervous mouth */}
          <path d="M21 44 Q24 41 27 44 T33 44 T39 44" fill="none" strokeWidth="2.8" />
          {/* Giant cartoon sweat drop */}
          <path
            d="M50 13 C55 21 57 26 55 31 C53 35 47 35 45 31 C43 26 45 21 50 13 Z"
            fill="#2EB5FF"
          />
          <path d="M48.5 23 Q48 27 49.5 29" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}
