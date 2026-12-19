/**
 * Warm organic pop-art illustrations & hanging ribbon bookmark motifs
 * inspired by tactile fruit-tea card aesthetics:
 * - Asymmetric giant top-left curves + pop-out overflowing hero art
 * - Soft hanging bookmark ribbons on top-right card edges
 * - Pure flat Naive-UI pastel fills with warm espresso ink (#4A2E1B), zero gradients.
 */
import type { ReactNode } from 'react';

/** Pop-out hero illustration designed to rise above the top edge of the hero card */
export function AnalyticsPopOutArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 210 140"
      fill="none"
      className="w-[160px] sm:w-[190px] h-auto shrink-0 select-none drop-shadow-[0_10px_14px_rgba(176,104,32,0.18)]"
    >
      {/* Soft cream-white halo behind pop-out bars */}
      <circle cx="105" cy="84" r="50" fill="#FFF7E2" />

      {/* Decorative citrus leaves peeking behind */}
      <path
        d="M 52 54 C 30 44, 24 22, 46 22 C 62 22, 64 42, 52 54 Z"
        fill="#2AC284"
        stroke="#4A2E1B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M 39 30 Q 48 39 52 52"
        stroke="#FFF7E2"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 156 50 C 176 38, 186 52, 174 66 C 164 76, 152 64, 156 50 Z"
        fill="#2AC284"
        stroke="#4A2E1B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Tall pop-out chart bars breaking through top */}
      <rect
        x="48"
        y="66"
        width="30"
        height="58"
        rx="10"
        fill="#4EA8FF"
        stroke="#4A2E1B"
        strokeWidth="2.5"
      />
      <rect
        x="86"
        y="20"
        width="34"
        height="104"
        rx="12"
        fill="#FFA93A"
        stroke="#4A2E1B"
        strokeWidth="2.5"
      />
      {/* Creamy foam / highlight cap on tallest bar */}
      <path
        d="M 94 28 H 112"
        stroke="#FFF7E2"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect
        x="128"
        y="46"
        width="30"
        height="78"
        rx="10"
        fill="#F2637E"
        stroke="#4A2E1B"
        strokeWidth="2.5"
      />

      {/* Cute smiling little tangerine-mascot perched in front */}
      <g>
        <circle
          cx="148"
          cy="104"
          r="21"
          fill="#2AC284"
          stroke="#4A2E1B"
          strokeWidth="2.5"
        />
        {/* Leaf sprout on mascot head */}
        <path
          d="M 148 83 C 148 74, 158 72, 160 79 C 156 83, 151 83, 148 83 Z"
          fill="#FFE066"
          stroke="#4A2E1B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Eyes & happy smile */}
        <circle cx="141" cy="102" r="2.3" fill="#4A2E1B" />
        <circle cx="155" cy="102" r="2.3" fill="#4A2E1B" />
        <circle cx="137" cy="106" r="2.6" fill="#FFB3C1" />
        <circle cx="159" cy="106" r="2.6" fill="#FFB3C1" />
        <path
          d="M 143 108 Q 148 113 153 108"
          stroke="#4A2E1B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      {/* Mini half-orange data badge on bottom-left */}
      <g>
        <circle
          cx="46"
          cy="112"
          r="15"
          fill="#FF9F38"
          stroke="#4A2E1B"
          strokeWidth="2.4"
        />
        <circle cx="46" cy="112" r="10.5" fill="#FFF3D1" />
        <path
          d="M 46 112 L 46 102 A 10 10 0 0 1 55 115 Z"
          fill="#F2637E"
        />
        <path
          d="M 46 112 L 55 115 A 10 10 0 0 1 37 115 Z"
          fill="#FFA93A"
        />
      </g>

      {/* Playful 4-point sparkle stars */}
      <path
        d="M 72 16 L 74.5 22 L 80.5 24.5 L 74.5 27 L 72 33 L 69.5 27 L 63.5 24.5 L 69.5 22 Z"
        fill="#FFE066"
        stroke="#4A2E1B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="144" cy="24" r="4.5" fill="#4EA8FF" stroke="#4A2E1B" strokeWidth="2" />
    </svg>
  );
}

/** Reference-inspired top-right hanging bookmark ribbon tab */
export function HangingBookmark({
  bgClass,
  textClass,
  children,
}: {
  bgClass: string;
  textClass: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute top-0 right-4 sm:right-5 px-2.5 pt-2.5 pb-3 rounded-b-2xl shadow-[0_6px_14px_-6px_rgba(120,70,25,0.28)] flex flex-col items-center justify-center gap-0.5 select-none ${bgClass} ${textClass}`}
    >
      {children}
    </div>
  );
}
