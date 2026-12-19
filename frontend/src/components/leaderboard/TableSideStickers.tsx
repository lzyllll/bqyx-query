/**
 * Playful Naive-UI-style geometric side stickers anchored flush to the leaderboard table edges.
 * - Renders exactly 2 randomly chosen, distinct artworks per page load (1 left, 1 right),
 *   placed at asymmetric vertical offsets so the layout stays organic and never competes with data.
 * - Every artwork has its root/base glued flush to x=0 (tucked 1px behind the white card edge)
 *   so grass, color-block bars, rainbow arches, and the peeking cat appear attached right to the table.
 * - Pure flat Naive-UI colors (#18a058 emerald, #f7be2c yellow, #e8485f coral red) · zero gradients.
 */
import { useMemo } from 'react';

type StickerKind = 'pillars' | 'grass' | 'cat' | 'rainbow';

const ALL_KINDS: StickerKind[] = ['pillars', 'grass', 'cat', 'rainbow'];

const UPPER_OFFSETS = ['top-24', 'top-40', 'top-56'];
const LOWER_OFFSETS = ['bottom-28', 'bottom-48', 'bottom-72'];

/** 1. Naive-UI 红/黄/绿错落色块柱（横向紧贴表格边缘伸出） */
function SidePillarsSvg() {
  return (
    <svg viewBox="0 0 116 200" fill="none" className="w-full h-auto block">
      {/* Top compact emerald bar + yellow dot */}
      <path d="M -2 24 H 46 A 11 11 0 0 1 46 46 H -2 Z" fill="#18a058" />
      <circle cx="34" cy="35" r="4" fill="#63e2b7" />
      <circle cx="70" cy="35" r="7" fill="#f7be2c" />

      {/* Main long coral-red color-block bar + yellow semicircle perch */}
      <path d="M -2 58 H 82 A 15 15 0 0 1 82 88 H -2 Z" fill="#e8485f" />
      <rect x="14" y="69" width="28" height="7" rx="3.5" fill="#ff9bab" />
      <circle cx="66" cy="73" r="5" fill="#ffffff" />
      <path d="M 38 58 A 14 14 0 0 1 66 58 Z" fill="#f7be2c" />

      {/* Medium sunny-yellow bar + sprouting emerald twin leaves */}
      <path d="M -2 100 H 68 A 13 13 0 0 1 68 126 H -2 Z" fill="#f7be2c" />
      <circle cx="24" cy="113" r="4.5" fill="#ffffff" />
      <circle cx="42" cy="113" r="4.5" fill="#e8485f" />
      {/* Sprout growing from rounded tip */}
      <path d="M 80 113 C 92 108 100 96 90 92 C 82 89 76 102 80 113 Z" fill="#18a058" />
      <path d="M 80 113 C 94 114 104 124 94 130 C 86 134 78 122 80 113 Z" fill="#36ad6a" />

      {/* Lower emerald bar + coral berry dot */}
      <path d="M -2 138 H 52 A 11 11 0 0 1 52 160 H -2 Z" fill="#36ad6a" />
      <rect x="12" y="146" width="22" height="5" rx="2.5" fill="#d7f7e7" />
      <circle cx="76" cy="149" r="6" fill="#e8485f" />

      {/* Subtle sky-blue stub */}
      <path d="M -2 170 H 28 A 7 7 0 0 1 28 184 H -2 Z" fill="#2080f0" />
    </svg>
  );
}

/** 2. 紧贴表格侧边生长的几何绿草与圆瓣小花（根部直接粘在表格边框） */
function SideGrassSvg() {
  return (
    <svg viewBox="0 0 116 200" fill="none" className="w-full h-auto block">
      {/* Reaching geometric grass blades curving out & upward from table wall */}
      <path d="M 0 92 C 26 70 46 50 74 46 C 58 70 38 88 0 104 Z" fill="#18a058" />
      <path d="M 0 114 C 34 98 62 94 94 96 C 68 112 36 122 0 124 Z" fill="#36ad6a" />
      <path d="M 0 132 C 30 134 56 144 80 160 C 50 156 24 148 0 142 Z" fill="#18a058" />
      <path d="M 0 70 C 16 44 26 24 44 12 C 36 36 24 58 0 82 Z" fill="#36ad6a" />

      {/* Mossy layered semicircle grass cushions glued flush along x=0 */}
      <path d="M -2 54 A 24 24 0 0 1 -2 102 Z" fill="#18a058" />
      <path d="M -2 90 A 32 32 0 0 1 -2 154 Z" fill="#36ad6a" />
      <path d="M -2 126 A 24 24 0 0 1 -2 174 Z" fill="#63e2b7" />
      <path d="M -2 78 A 18 18 0 0 1 -2 114 Z" fill="#63e2b7" />

      {/* Coral-red circle-petal flower blooming at upper blade tip */}
      <circle cx="76" cy="36" r="8" fill="#e8485f" />
      <circle cx="85" cy="45" r="8" fill="#e8485f" />
      <circle cx="67" cy="45" r="8" fill="#e8485f" />
      <circle cx="76" cy="54" r="8" fill="#e8485f" />
      <circle cx="76" cy="45" r="7" fill="#f7be2c" />

      {/* Sunny yellow & coral buds on secondary blades */}
      <circle cx="94" cy="96" r="7.5" fill="#f7be2c" />
      <circle cx="82" cy="160" r="6" fill="#e8485f" />
      <circle cx="14" cy="118" r="5" fill="#ffe066" />
      <circle cx="12" cy="78" r="4" fill="#e8485f" />
    </svg>
  );
}

/** 3. 扒在表格侧边探头的圆形创意小猫（贴在表格边框后面探出来） */
function SideCatSvg() {
  return (
    <svg viewBox="0 0 116 200" fill="none" className="w-full h-auto block">
      {/* Small grass tufts clinging along the wall above & below the cat */}
      <path d="M -2 38 A 18 18 0 0 1 -2 74 Z" fill="#18a058" />
      <path d="M -2 132 A 22 22 0 0 1 -2 176 Z" fill="#36ad6a" />
      <path d="M 0 156 C 22 152 38 158 50 170 C 32 170 16 168 0 164 Z" fill="#18a058" />

      {/* Coral triangle ears peeking out */}
      <path d="M 10 74 L 18 46 L 42 66 Z" fill="#e8485f" />
      <path d="M 42 74 L 58 50 L 66 78 Z" fill="#e8485f" />

      {/* Sunny-yellow circle cat head emerging from x=0 */}
      <circle cx="30" cy="100" r="36" fill="#f7be2c" />
      {/* Forehead playful stripe */}
      <rect x="28" y="65" width="8" height="14" rx="4" fill="#e8485f" />

      {/* Curious eyes, rosy cheek, nose & smile */}
      <circle cx="24" cy="94" r="4" fill="#262421" />
      <circle cx="48" cy="94" r="4" fill="#262421" />
      <circle cx="25.3" cy="92.7" r="1.3" fill="#ffffff" />
      <circle cx="49.3" cy="92.7" r="1.3" fill="#ffffff" />
      <circle cx="56" cy="103" r="5" fill="#e8485f" opacity="0.55" />
      <circle cx="15" cy="103" r="5" fill="#e8485f" opacity="0.55" />
      <path d="M 33 101 H 41 L 37 106 Z" fill="#e8485f" />
      <path
        d="M 31 110 Q 37 115 43 110"
        stroke="#262421"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Whiskers */}
      <line x1="60" y1="98" x2="76" y2="94" stroke="#262421" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="60" y1="106" x2="76" y2="108" stroke="#262421" strokeWidth="2.2" strokeLinecap="round" />

      {/* Little paws gripping the table edge */}
      <ellipse cx="4" cy="134" rx="12" ry="8" fill="#ffe066" stroke="#f7be2c" strokeWidth="2" />

      {/* Floating lively sparkle & dot */}
      <path d="M 86 58 L 89 65 L 96 68 L 89 71 L 86 78 L 83 71 L 76 68 L 83 65 Z" fill="#e8485f" />
      <circle cx="84" cy="134" r="6" fill="#18a058" />
    </svg>
  );
}

/** 4. 贴在表格侧边的红/黄/绿半彩虹拱 + 绿草圆果簇 */
function SideRainbowSvg() {
  return (
    <svg viewBox="0 0 116 200" fill="none" className="w-full h-auto block">
      {/* Concentric vertical half-rainbow arches rooted flush into x=0 */}
      <path d="M -2 38 A 62 62 0 0 1 -2 162" stroke="#e8485f" strokeWidth="14" />
      <path d="M -2 54 A 46 46 0 0 1 -2 146" stroke="#f7be2c" strokeWidth="14" />
      <path d="M -2 70 A 30 30 0 0 1 -2 130" stroke="#18a058" strokeWidth="14" />

      {/* Circle foliage tufts anchoring top & bottom rainbow ends to the table */}
      <circle cx="4" cy="38" r="16" fill="#18a058" />
      <circle cx="20" cy="44" r="10" fill="#63e2b7" />
      <circle cx="8" cy="34" r="5" fill="#ffe066" />

      <circle cx="4" cy="162" r="18" fill="#18a058" />
      <circle cx="22" cy="158" r="11" fill="#36ad6a" />
      <circle cx="10" cy="166" r="5.5" fill="#e8485f" />

      {/* Playful geometric dots floating outside arch */}
      <circle cx="84" cy="96" r="9" fill="#f7be2c" />
      <circle cx="76" cy="64" r="5.5" fill="#2080f0" />
      <rect
        x="72"
        y="128"
        width="12"
        height="12"
        rx="3"
        transform="rotate(20 72 128)"
        fill="#e8485f"
      />
    </svg>
  );
}

function renderSticker(kind: StickerKind) {
  switch (kind) {
    case 'pillars':
      return <SidePillarsSvg />;
    case 'grass':
      return <SideGrassSvg />;
    case 'cat':
      return <SideCatSvg />;
    case 'rainbow':
      return <SideRainbowSvg />;
  }
}

interface TableSideStickersProps {
  /** Only render when the table has enough height so stickers never dangle below a short empty state */
  visible: boolean;
}

export function TableSideStickers({ visible }: TableSideStickersProps) {
  // Pick 2 distinct random artworks & asymmetric staggered vertical positions once per page load
  const layout = useMemo(() => {
    const pool = [...ALL_KINDS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const leftKind = pool[0];
    const rightKind = pool[1];

    const leftIsUpper = Math.random() < 0.5;
    const upperCls = UPPER_OFFSETS[Math.floor(Math.random() * UPPER_OFFSETS.length)];
    const lowerCls = LOWER_OFFSETS[Math.floor(Math.random() * LOWER_OFFSETS.length)];

    return {
      leftKind,
      rightKind,
      leftPos: leftIsUpper ? upperCls : lowerCls,
      rightPos: leftIsUpper ? lowerCls : upperCls,
    };
  }, []);

  if (!visible) return null;

  return (
    <>
      {/* Left table-edge sticker (mirrored horizontally so flat root glues right onto the left border) */}
      <div
        aria-hidden="true"
        className={`hidden min-[1380px]:block pointer-events-none select-none absolute right-full -mr-[2px] ${layout.leftPos} w-[92px] min-[1560px]:w-[136px] min-[1760px]:w-[172px] z-0 -scale-x-100`}
      >
        {renderSticker(layout.leftKind)}
      </div>

      {/* Right table-edge sticker (flat root glues right onto the right border) */}
      <div
        aria-hidden="true"
        className={`hidden min-[1380px]:block pointer-events-none select-none absolute left-full -ml-[2px] ${layout.rightPos} w-[92px] min-[1560px]:w-[136px] min-[1760px]:w-[172px] z-0`}
      >
        {renderSticker(layout.rightKind)}
      </div>
    </>
  );
}
