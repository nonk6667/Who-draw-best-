/**
 * Illustrated sunlit honey-oak art studio tabletop backdrop inspired by
 * bright casual drawing party games: warm wood planks, rolled sketch scroll,
 * wooden paintbrushes, ceramic coffee mug, and spiral notebook corner.
 */
export function StudioDeskBackdrop({ showProps = true }: { showProps?: boolean }) {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden wood-desk-bg"
      aria-hidden="true"
    >
      {/* Subtle hand-painted organic woodgrain lines */}
      <svg
        className="absolute inset-0 w-full h-full opacity-35"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <g fill="none" stroke="#9B622A" strokeWidth="2.2" strokeLinecap="round" opacity="0.45">
          <path d="M-20 82 Q 260 66, 560 88 T 1180 78 T 1480 92" />
          <path d="M-20 194 Q 340 212, 720 190 T 1480 202" />
          <path d="M-20 315 Q 240 296, 600 320 T 1240 308 T 1480 318" />
          <path d="M-20 442 Q 380 462, 820 438 T 1480 450" />
          <path d="M-20 572 Q 310 554, 710 580 T 1480 568" />
          <path d="M-20 698 Q 420 718, 900 694 T 1480 710" />
          <path d="M-20 824 Q 290 808, 690 830 T 1480 818" />
        </g>
        {/* Subtle wood knots */}
        <ellipse cx="180" cy="252" rx="46" ry="9" fill="none" stroke="#9B622A" strokeWidth="1.8" opacity="0.28" />
        <ellipse cx="1270" cy="632" rx="58" ry="11" fill="none" stroke="#9B622A" strokeWidth="1.8" opacity="0.26" />
        <ellipse cx="1220" cy="368" rx="34" ry="7" fill="none" stroke="#9B622A" strokeWidth="1.6" opacity="0.22" />
      </svg>

      {showProps && (
        <>
          {/* Top-center rolled parchment scroll */}
          <svg
            className="hidden md:block absolute -top-4 left-[44%] w-72 h-24 drop-shadow-md"
            viewBox="0 0 320 100"
          >
            <g transform="rotate(6 160 50)">
              <rect x="12" y="16" width="270" height="44" rx="18" fill="#E9D6B5" stroke="#8C673B" strokeWidth="2.5" />
              <ellipse cx="280" cy="38" rx="16" ry="22" fill="#D4B78B" stroke="#8C673B" strokeWidth="2.5" />
              <path
                d="M276 26 C285 26 289 35 284 43 C279 49 271 45 273 37 C275 32 281 33 280 39"
                fill="none"
                stroke="#8C673B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Top-left paintbrushes peeking onto desk */}
          <svg
            className="hidden md:block absolute top-28 -left-6 w-48 h-36 drop-shadow-md"
            viewBox="0 0 220 160"
          >
            <g transform="rotate(-24 90 95)">
              <rect x="-10" y="88" width="128" height="16" rx="7" fill="#7D4A26" stroke="#4D2B14" strokeWidth="2.5" />
              <rect x="112" y="87" width="26" height="18" rx="2" fill="#D5D8DC" stroke="#5D646B" strokeWidth="2.2" />
              <path d="M138 87 C158 84, 178 90, 188 96 C176 104, 158 108, 138 105 Z" fill="#633D22" stroke="#3D2412" strokeWidth="2.2" />
            </g>
            <g transform="rotate(-12 60 45)">
              <rect x="-20" y="38" width="84" height="13" rx="6" fill="#9A5B2F" stroke="#532E14" strokeWidth="2.2" />
              <rect x="60" y="37" width="20" height="15" rx="2" fill="#E5E7EB" stroke="#64748B" strokeWidth="2" />
              <path d="M80 37 L106 34 L106 54 L80 52 Z" fill="#8C5935" stroke="#4A2C16" strokeWidth="2" />
            </g>
          </svg>

          {/* Top-right ceramic coffee mug */}
          <svg
            className="hidden lg:block absolute top-14 -right-6 w-52 h-52 drop-shadow-lg"
            viewBox="0 0 220 220"
          >
            <g transform="rotate(-10 110 110)">
              {/* Mug handle */}
              <path
                d="M158 92 C192 90, 196 126, 160 128"
                fill="none"
                stroke="#F3EFE6"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M158 92 C192 90, 196 126, 160 128"
                fill="none"
                stroke="#C5BCB0"
                strokeWidth="2.5"
              />
              {/* Mug body */}
              <circle cx="110" cy="110" r="64" fill="#F6F3EC" stroke="#BEB5A8" strokeWidth="3" />
              <circle cx="110" cy="110" r="50" fill="#3B2316" />
              {/* Warm coffee highlight */}
              <path
                d="M78 96 C88 76, 126 70, 144 86"
                fill="none"
                stroke="rgba(255,232,198,0.22)"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Bottom-left spiral sketchbook & brush */}
          <svg
            className="hidden md:block absolute -bottom-8 -left-8 w-64 h-48 drop-shadow-md"
            viewBox="0 0 260 190"
          >
            <g transform="rotate(18 90 130)">
              <rect x="6" y="64" width="160" height="120" rx="8" fill="#FAF6EB" stroke="#C5B9A3" strokeWidth="2.5" />
              {[24, 46, 68, 90, 112, 134].map((x) => (
                <rect key={x} x={x} y="54" width="8" height="22" rx="4" fill="#8C8378" />
              ))}
            </g>
            {/* Turquoise colored pencil */}
            <g transform="rotate(25 140 140)">
              <rect x="35" y="138" width="135" height="13" rx="3" fill="#468B82" stroke="#2B5952" strokeWidth="2" />
              <polygon points="170,138 196,144.5 170,151" fill="#F2D2A9" stroke="#8C673B" strokeWidth="1.8" />
              <polygon points="187,142 196,144.5 187,147" fill="#2E6B62" />
            </g>
          </svg>

          {/* Bottom-right torn sketchpad corner */}
          <svg
            className="hidden lg:block absolute -bottom-10 -right-8 w-64 h-44 drop-shadow-md"
            viewBox="0 0 260 180"
          >
            <g transform="rotate(-19 150 110)">
              <rect x="44" y="46" width="210" height="130" rx="6" fill="#F7F1E3" stroke="#C8BBA2" strokeWidth="2.5" />
              {[62, 84, 106, 128, 150, 172, 194].map((x) => (
                <circle key={x} cx={x} cy="56" r="5" fill="#C98E4F" />
              ))}
            </g>
          </svg>
        </>
      )}
    </div>
  );
}
