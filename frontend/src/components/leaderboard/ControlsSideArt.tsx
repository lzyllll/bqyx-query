const cocoa = '#794323';
const caramel = '#C57936';
const honey = '#F4B954';
const cream = '#FFF0C9';

function GrowthArt() {
  return (
    <svg viewBox="0 0 120 150" className="block w-full drop-shadow-sm">
      <path d="M120 21C98 52 19 39 17 93S96 119 120 144Z" fill="#F7D59A" />
      <g stroke={cocoa} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <rect x="25" y="88" width="18" height="27" rx="4" fill={cream} />
        <rect x="53" y="69" width="18" height="46" rx="4" fill={honey} />
        <rect x="81" y="52" width="18" height="63" rx="4" fill={caramel} />
        <path d="M18 115H122" />
        <path d="M18 72 47 43 62 51 87 23" fill="none" strokeWidth="6" />
        <path d="M69 20 94 14 90 39Z" fill={honey} />
      </g>
      <path d="M23 25Q24 35 33 36Q24 37 23 47Q22 37 13 36Q22 35 23 25Z" fill={caramel} />
      <circle cx="45" cy="19" r="4" fill={honey} />
    </svg>
  );
}

function CalendarArt() {
  return (
    <svg viewBox="0 0 120 150" className="block w-full drop-shadow-sm">
      <path d="M0 6C26 33 100 26 100 80S33 107 0 139Z" fill="#F7D59A" />
      <g transform="rotate(11 48 75)" stroke={cocoa} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="42" width="79" height="72" rx="10" fill={caramel} />
        <rect x="9" y="36" width="79" height="72" rx="10" fill={cream} />
        <path d="M9 57V46Q9 36 19 36H78Q88 36 88 46V57Z" fill={honey} />
        <path d="M29 30V44M68 30V44" strokeWidth="6" />
        <g fill={caramel} stroke="none">
          {[24, 44, 64].map(x => <rect key={x} x={x} y="67" width="9" height="9" rx="2" />)}
          <rect x="24" y="85" width="9" height="9" rx="2" />
          <rect x="44" y="85" width="9" height="9" rx="2" />
        </g>
        <circle cx="81" cy="99" r="19" fill={honey} />
        <path d="m72 99 6 6 12-14" fill="none" strokeWidth="5" />
      </g>
      <path d="M98 16Q99 27 109 28Q99 29 98 40Q97 29 87 28Q97 27 98 16Z" fill={caramel} />
      <circle cx="49" cy="130" r="4" fill={honey} />
    </svg>
  );
}

export function ControlsSideArt() {
  return (
    <div aria-hidden="true" className="hidden min-[1400px]:block pointer-events-none select-none">
      <div className="absolute right-full -mr-[2px] bottom-2 w-[92px] min-[1560px]:w-[128px] min-[1760px]:w-[160px]">
        <GrowthArt />
      </div>
      <div className="absolute left-full -ml-[2px] top-1 w-[92px] min-[1560px]:w-[128px] min-[1760px]:w-[160px]">
        <CalendarArt />
      </div>
    </div>
  );
}
