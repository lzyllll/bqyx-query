/**
 * Naive-UI-inspired playful flat geometric pop-art hero banner.
 * Zero gradients: pure flat Emerald, Sunny Yellow, Coral Red & Sky Blue fills
 * with crisp charcoal ink outlines (#262421) and flat comic offset shadows.
 * Compact height so leaderboard controls & data remain immediately above the fold.
 */
import { Clock, Flame, Star } from 'lucide-react';
import type { LatestSnapshotMeta } from '../types/api';
import { TopWaveNotch } from './AmbientMilkTeaBg';
import { SnapshotGaps } from './leaderboard/SnapshotGaps';

interface HeroArtBannerProps {
  meta: LatestSnapshotMeta | null;
}

function LeftHeroIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 280 124"
      fill="none"
      className="w-[210px] lg:w-[260px] h-auto shrink-0 select-none"
    >
      {/* Soft pastel geometric backdrops */}
      <circle cx="42" cy="112" r="54" fill="#ffe8ee" />
      <circle cx="222" cy="24" r="30" fill="#fff8d6" />

      {/* 3x2 coral confetti dots */}
      {[0, 1, 2].map(c =>
        [0, 1].map(r => (
          <circle
            key={`hl-dot-${c}-${r}`}
            cx={12 + c * 12}
            cy={18 + r * 12}
            r="2.4"
            fill="#ee536f"
          />
        ))
      )}

      {/* Emerald half-arch base (Naive UI Memphis motif) */}
      <path
        d="M 10 120 A 42 42 0 0 1 94 120 Z"
        fill="#2ac284"
        stroke="#262421"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M 24 120 A 28 28 0 0 1 80 120"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="4 5"
      />

      {/* Cute smiling yellow mascot peeking out with tiny coral flag */}
      <g>
        {/* Flag pole & coral pennant */}
        <path
          d="M 28 74 L 24 42"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 24 42 L 46 47 L 26 57 Z"
          fill="#ee536f"
          stroke="#262421"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Mascot body */}
        <path
          d="M 38 92 C 38 66 76 66 76 92 L 76 108 L 38 108 Z"
          fill="#ffea8a"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Cute eyes, rosy cheeks & smile */}
        <circle cx="50" cy="84" r="2.4" fill="#262421" />
        <circle cx="64" cy="84" r="2.4" fill="#262421" />
        <circle cx="44" cy="89" r="3" fill="#ee536f" opacity="0.65" />
        <circle cx="70" cy="89" r="3" fill="#ee536f" opacity="0.65" />
        <path
          d="M 53 89 Q 57 94 61 89"
          stroke="#262421"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      {/* Stepped Podium (1-2-3) with crisp flat offset shadow */}
      <g>
        {/* Flat comic shadow */}
        <path
          d="M 96 90 H 128 V 74 H 168 V 98 H 200 V 120 H 96 Z"
          fill="#262421"
          transform="translate(4, 4)"
        />
        {/* #2 Coral Red */}
        <rect
          x="94"
          y="88"
          width="34"
          height="32"
          rx="3"
          fill="#ee536f"
          stroke="#262421"
          strokeWidth="2.4"
        />
        {/* #1 Sunny Yellow */}
        <rect
          x="128"
          y="72"
          width="40"
          height="48"
          rx="3"
          fill="#f7be2c"
          stroke="#262421"
          strokeWidth="2.4"
        />
        {/* #3 Sky Blue */}
        <rect
          x="168"
          y="96"
          width="34"
          height="24"
          rx="3"
          fill="#3ea9f4"
          stroke="#262421"
          strokeWidth="2.4"
        />
        {/* Crisp white rank numerals */}
        <text
          x="111"
          y="109"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="13"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
        >
          2
        </text>
        <text
          x="148"
          y="101"
          textAnchor="middle"
          fill="#262421"
          fontSize="15"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
        >
          1
        </text>
        <text
          x="185"
          y="112"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="12"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
        >
          3
        </text>
      </g>

      {/* Golden Pop-Art Trophy perched on TOP 1 */}
      <g>
        {/* Handles */}
        <path
          d="M 131 32 C 121 32 121 48 132 49"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 165 32 C 175 32 175 48 164 49"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Stem & pedestal */}
        <rect
          x="144"
          y="56"
          width="8"
          height="10"
          fill="#f7be2c"
          stroke="#262421"
          strokeWidth="2.4"
        />
        <rect
          x="136"
          y="65"
          width="24"
          height="7"
          rx="2"
          fill="#2ac284"
          stroke="#262421"
          strokeWidth="2.4"
        />
        {/* Cup body */}
        <path
          d="M 130 26 H 166 V 42 C 166 52 158 58 148 58 C 138 58 130 52 130 42 Z"
          fill="#f7be2c"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Crisp white shine arc */}
        <path
          d="M 136 33 V 42 C 136 45 138 48 140 50"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Coral star emblem on trophy */}
        <path
          d="M 148 33 L 150.6 38.4 L 156.5 39.2 L 152.2 43.3 L 153.2 49.2 L 148 46.4 L 142.8 49.2 L 143.8 43.3 L 139.5 39.2 L 145.4 38.4 Z"
          fill="#ee536f"
          stroke="#262421"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>

      {/* Rising boost rocket-arrow on the right */}
      <g transform="translate(216, 22) rotate(12)">
        <path
          d="M 18 4 L 34 26 H 24 V 54 H 12 V 26 H 2 Z"
          fill="#262421"
          transform="translate(3, 3)"
        />
        <path
          d="M 18 4 L 34 26 H 24 V 54 H 12 V 26 H 2 Z"
          fill="#ee536f"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <line x1="18" y1="22" x2="18" y2="44" stroke="#ffea8a" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Floating geometric accents: sparkles, sky ring & yellow diamond */}
      <path
        d="M 96 22 L 99 30 L 107 33 L 99 36 L 96 44 L 93 36 L 85 33 L 93 30 Z"
        fill="#f7be2c"
        stroke="#262421"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="254" cy="96" r="10" stroke="#2ac284" strokeWidth="3" fill="#ffffff" />
      <circle cx="254" cy="96" r="3.5" fill="#262421" />
      <rect
        x="194"
        y="14"
        width="11"
        height="11"
        rx="2"
        transform="rotate(25 194 14)"
        fill="#3ea9f4"
        stroke="#262421"
        strokeWidth="2"
      />
    </svg>
  );
}

function RightHeroIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 280 124"
      fill="none"
      className="w-[210px] lg:w-[260px] h-auto shrink-0 select-none"
    >
      {/* Soft pastel geometric backdrops */}
      <circle cx="234" cy="94" r="52" fill="#ebf8ff" />
      <circle cx="58" cy="28" r="26" fill="#e8fff7" />

      {/* Playful Arcade Target Bullseye (nod to 爆枪英雄) + Emerald Dart */}
      <g>
        <circle cx="56" cy="74" r="29" fill="#262421" />
        <circle cx="52" cy="70" r="29" fill="#ee536f" stroke="#262421" strokeWidth="2.4" />
        <circle cx="52" cy="70" r="19" fill="#ffffff" stroke="#262421" strokeWidth="2.2" />
        <circle cx="52" cy="70" r="10" fill="#f7be2c" stroke="#262421" strokeWidth="2" />
        <circle cx="52" cy="70" r="3.4" fill="#262421" />
        {/* Dart stuck right in bullseye */}
        <line
          x1="21"
          y1="39"
          x2="50"
          y2="68"
          stroke="#262421"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 15 33 L 28 36 L 23 41 L 26 46 L 15 33 Z"
          fill="#2ac284"
          stroke="#262421"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M 15 33 L 18 46 L 23 41 L 28 36 Z"
          fill="#3ea9f4"
          stroke="#262421"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      {/* Cute Emerald Pill-Buddy peeking over the analytics window */}
      <g transform="translate(194, 10) rotate(8)">
        <rect
          x="0"
          y="0"
          width="32"
          height="36"
          rx="16"
          fill="#2ac284"
          stroke="#262421"
          strokeWidth="2.4"
        />
        <circle cx="11" cy="14" r="2.2" fill="#262421" />
        <circle cx="21" cy="14" r="2.2" fill="#262421" />
        <path
          d="M 13 19 Q 16 23 19 19"
          stroke="#262421"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Tilted Naive-UI-style Mini Analytics Card with skyrocketing trend line */}
      <g transform="translate(102, 24) rotate(-4)">
        {/* Offset flat shadow */}
        <rect x="4" y="4" width="114" height="78" rx="9" fill="#262421" />
        {/* Card body */}
        <rect
          x="0"
          y="0"
          width="114"
          height="78"
          rx="9"
          fill="#ffffff"
          stroke="#262421"
          strokeWidth="2.4"
        />
        {/* Window header bar */}
        <line x1="0" y1="18" x2="114" y2="18" stroke="#262421" strokeWidth="2.2" />
        <circle cx="12" cy="9" r="3.2" fill="#ee536f" />
        <circle cx="23" cy="9" r="3.2" fill="#f7be2c" />
        <circle cx="34" cy="9" r="3.2" fill="#2ac284" />

        {/* Colorful mini bars behind curve */}
        <rect x="14" y="54" width="10" height="16" rx="2" fill="#e8fff7" stroke="#2ac284" strokeWidth="1.6" />
        <rect x="34" y="46" width="10" height="24" rx="2" fill="#ebf8ff" stroke="#3ea9f4" strokeWidth="1.6" />
        <rect x="54" y="50" width="10" height="20" rx="2" fill="#fff8d6" stroke="#f7be2c" strokeWidth="1.6" />
        <rect x="74" y="34" width="10" height="36" rx="2" fill="#ffe8ee" stroke="#ee536f" strokeWidth="1.6" />
        <rect x="94" y="26" width="10" height="44" rx="2" fill="#fff8d6" stroke="#f7be2c" strokeWidth="1.6" />

        {/* Bold rising coral trend line */}
        <path
          d="M 16 56 L 39 44 L 59 49 L 79 31 L 101 23"
          stroke="#ee536f"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Peak dot */}
        <circle cx="101" cy="23" r="4.5" fill="#f7be2c" stroke="#262421" strokeWidth="2" />
      </g>

      {/* Stylish Guild Shield Emblem on the right */}
      <g transform="translate(226, 52) rotate(8)">
        <path
          d="M 22 2 L 42 10 V 28 C 42 42 32 51 22 56 C 12 51 2 42 2 28 V 10 Z"
          fill="#262421"
          transform="translate(3, 3)"
        />
        <path
          d="M 22 2 L 42 10 V 28 C 42 42 32 51 22 56 C 12 51 2 42 2 28 V 10 Z"
          fill="#f7be2c"
          stroke="#262421"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Lightning bolt inside shield */}
        <path
          d="M 24 14 L 14 30 H 22 L 20 44 L 31 27 H 23 Z"
          fill="#ee536f"
          stroke="#262421"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>

      {/* Playful wavy ribbon & sparkles */}
      <path
        d="M 88 108 C 96 100 104 100 112 108 C 120 116 128 116 136 108"
        stroke="#3ea9f4"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M 84 12 L 86.5 18.5 L 93 21 L 86.5 23.5 L 84 30 L 81.5 23.5 L 75 21 L 81.5 18.5 Z"
        fill="#f7be2c"
        stroke="#262421"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M 254 20 V 32 M 248 26 H 260"
        stroke="#ee536f"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="14" cy="102" r="5" fill="#f7be2c" stroke="#262421" strokeWidth="2" />
    </svg>
  );
}

export function HeroArtBanner({ meta }: HeroArtBannerProps) {
  const latestLabel = meta
    ? `${meta.maxDate} ${String(meta.latestHour).padStart(2, '0')}:00`
    : '正在读取快照';

  return (
    <section className="relative rounded-tl-[52px] rounded-tr-[26px] rounded-b-[26px] bg-[#FCE0B4] shadow-[0_14px_32px_-14px_rgba(141,75,40,0.26)] overflow-hidden px-5 sm:px-7 py-5">
      {/* 顶部居中白色弧形凹槽 */}
      <TopWaveNotch fill="#F6EAE0" />

      {/* 底部极柔和奶泡波浪装饰带 */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 32"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-5 opacity-55"
      >
        <path
          d="M 0 18 Q 100 4 200 18 T 400 18 T 600 18 T 800 18 V 32 H 0 Z"
          fill="#FFF7EB"
        />
      </svg>

      {/* 右上角焦糖陶红星标挂签（极窄手机端隐藏以防挤压标题） */}
      <div className="hidden sm:flex absolute top-0 right-5 px-2.5 pt-2.5 pb-3 rounded-b-2xl bg-[#D87245] text-[#FFF7EA] shadow-[0_6px_14px_-6px_rgba(141,75,40,0.38)] flex-col items-center gap-0.5 select-none">
        <Star className="w-4 h-4 fill-[#F7BA6A] text-[#FFF7EA]" />
        <span className="text-[10px] font-extrabold tracking-tight">TOP 2000</span>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-4 sm:pr-12">
        {/* Left flat pop-art SVG illustration */}
        <div className="hidden md:flex items-center">
          <LeftHeroIllustration />
        </div>

        {/* Center warm editorial title & pastel pill tags */}
        <div className="flex-1 text-center space-y-2.5 py-1 min-w-0">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#4A2E1B]">
            爆枪英雄 · 军队贡献排行榜
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFE4E8] text-[#B03A48] text-xs font-semibold">
              <Flame className="w-3.5 h-3.5" />
              全服前 2000 军队追踪
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFE9C5] text-[#784222] text-xs font-semibold tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              最新快照 {latestLabel}
            </span>
            <SnapshotGaps />
          </div>

          <p className="text-xs text-[#6E4B32]">
            自由组合周期与日历滑块查看贡献增长，点击任意军队查看档案与小时走势
          </p>
        </div>

        {/* Right flat pop-art SVG illustration */}
        <div className="hidden md:flex items-center">
          <RightHeroIllustration />
        </div>
      </div>
    </section>
  );
}
