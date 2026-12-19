import type { ReactNode } from 'react';

export function AnalyticsPopOutArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 270 150" className="w-40 lg:w-60 shrink-0 drop-shadow-sm">
      <circle cx="142" cy="75" r="71" fill="#FFF3C9" />
      <g stroke="#713D20" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <g transform="rotate(-10 128 80)">
          <rect x="66" y="15" width="115" height="124" rx="12" fill="#C97B3B" />
          <rect x="75" y="23" width="97" height="106" rx="6" fill="#FFFEF4" />
          <rect x="102" y="9" width="44" height="21" rx="6" fill="#FFBB42" />
          <path d="M116 19h16M90 46h48M90 56h25" />
          <rect x="91" y="88" width="12" height="24" rx="2" fill="#FFD780" />
          <rect x="113" y="73" width="12" height="39" rx="2" fill="#F19043" />
          <rect x="135" y="60" width="12" height="52" rx="2" fill="#D06033" />
          <path d="M86 112h71" />
        </g>
        <path d="m198 96 32 29q8 9-3 15l-8-2-32-33" fill="#C57936" />
        <circle cx="173" cy="80" r="37" fill="#FFBF48" />
        <circle cx="173" cy="80" r="28" fill="#FFF0C9" />
        <path d="m153 88 12-13 11 8 15-18m-10 1 10-1-1 10" fill="none" stroke="#A94B22" strokeWidth="5" />
        <path d="M35 33q2 12 13 14-11 2-13 14-2-12-13-14 11-2 13-14ZM225 19q2 9 10 11-8 2-10 11-2-9-10-11 8-2 10-11Z" fill="#FFBF48" strokeWidth="2.5" />
        <path d="m36 98 12-4m-5 20 11-9m166-40 14-8m-12 20 18-1" stroke="#C57936" />
      </g>
    </svg>
  );
}

export function HangingBookmark({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="absolute top-0 right-4 px-2.5 pt-3 pb-3.5 rounded-b-xl shadow-sm bg-[#FFDC91] text-[#80421D]">
      {children}
    </div>
  );
}
