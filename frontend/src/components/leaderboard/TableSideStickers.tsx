import { useMemo } from 'react';

import { ALL_KINDS, RankSticker } from './RankSticker';

const UPPER_OFFSETS = ['top-24', 'top-40', 'top-56'];
const LOWER_OFFSETS = ['bottom-28', 'bottom-48', 'bottom-72'];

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
        <RankSticker kind={layout.leftKind} />
      </div>

      {/* Right table-edge sticker (flat root glues right onto the right border) */}
      <div
        aria-hidden="true"
        className={`hidden min-[1380px]:block pointer-events-none select-none absolute left-full -ml-[2px] ${layout.rightPos} w-[92px] min-[1560px]:w-[136px] min-[1760px]:w-[172px] z-0`}
      >
        <RankSticker kind={layout.rightKind} />
      </div>
    </>
  );
}
