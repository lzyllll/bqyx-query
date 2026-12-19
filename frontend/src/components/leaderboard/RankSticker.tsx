export const ALL_KINDS = ['medal', 'cup', 'crown', 'shield'] as const;
type StickerKind = (typeof ALL_KINDS)[number];

const cocoa = '#794323';
const caramel = '#C57936';
const honey = '#F4B954';
const cream = '#FFF0C9';

function Star() {
  return (
    <path
      d="M0-15 4-5 15-4 7 3 9 14 0 8-9 14-7 3-15-4-4-5Z"
      fill={cream}
      stroke={cocoa}
      strokeWidth="2.5"
    />
  );
}

function Emblem({ kind }: { kind: StickerKind }) {
  switch (kind) {
    case 'medal':
      return (
        <>
          <path d="M-22 9-30 46-15 39-6 50 0 17 7 50 16 39 30 46 21 9Z" fill={caramel} />
          <circle r="31" fill={honey} />
          <circle r="23" stroke={caramel} fill={cream} />
          <circle r="19" fill={honey} stroke="none" />
          <Star />
        </>
      );
    case 'cup':
      return (
        <>
          <path d="M-21-20H-37Q-37 4-17 6M21-20H37Q37 4 17 6" fill="none" strokeWidth="6" />
          <path d="M-5 9V25L-16 30H16L5 25V9" fill={caramel} />
          <rect x="-21" y="29" width="42" height="10" rx="3" fill={honey} />
          <path d="M-24-26H24Q24 15 0 15T-24-26Z" fill={honey} />
          <path d="M-25-26H25" strokeWidth="6" />
          <g transform="translate(0 -7) scale(.8)"><Star /></g>
        </>
      );
    case 'crown':
      return (
        <>
          <path d="M-27 18-36-17-16-3 0-30 16-3 36-17 27 18Z" fill={honey} />
          <rect x="-28" y="14" width="56" height="11" rx="4" fill={caramel} />
          {[-36, 0, 36].map(x => <circle key={x} cx={x} cy={x ? -18 : -30} r="5" fill={cream} />)}
          <path d="M0-10 7 0 0 10-7 0Z" fill={cream} />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M0-36Q13-26 32-25V-4Q32 23 0 38Q-32 23-32-4V-25Q-13-26 0-36Z" fill={honey} />
          <path d="M0-26 23-18V-3Q23 16 0 28Q-23 16-23-3V-18Z" fill={caramel} />
          <Star />
        </>
      );
  }
}

export function RankSticker({ kind }: { kind: StickerKind }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 116 174" className="block w-full h-auto drop-shadow-sm">
      <path d="M0 23Q33 57 56 54A40 40 0 0 1 58 134Q20 130 0 157Z" fill="#F7D59A" />
      <path d="M0 64Q21 79 55 75L42 109Q13 108 0 121Z" fill={caramel} />
      <path d="M0 83 40 92" stroke={cream} strokeWidth="5" />
      <g transform="translate(52 87) rotate(12)" stroke={cocoa} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <Emblem kind={kind} />
      </g>
      <g fill={caramel}>
        <path d="M79 15Q80 28 91 30Q80 32 79 45Q77 32 66 30Q77 28 79 15Z" />
        <path d="M95 117Q96 126 104 128Q96 129 95 139Q94 129 86 128Q94 126 95 117Z" />
        <circle cx="41" cy="31" r="4" fill={honey} />
        <circle cx="100" cy="57" r="3" />
        <circle cx="59" cy="149" r="4" fill={honey} />
      </g>
    </svg>
  );
}
