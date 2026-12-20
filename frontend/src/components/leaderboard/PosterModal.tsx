import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Download,
  Image as ImageIcon,
  Loader2,
  Moon,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import type { RankBoardItem, RankingMode } from '../../types/api';
import { renderLeaderboardPosterDataUrl } from '../../utils/posterExport';

export type PosterRangeMode = 'top' | 'around_my';

interface PosterModalProps {
  open: boolean;
  items: RankBoardItem[];
  fetchPosterItems?: (
    topN: number,
    rangeMode: PosterRangeMode,
    signal?: AbortSignal
  ) => Promise<RankBoardItem[]>;
  globalRankMap: Map<number, number>;
  rankingMode: RankingMode;
  growthLabel: string;
  dateRange: string;
  myUnionId: number | null;
  myUnionName?: string;
  onOpenBindMyUnion?: () => void;
  onClose: () => void;
}

export function PosterModal({
  open,
  items,
  fetchPosterItems,
  globalRankMap,
  rankingMode,
  growthLabel,
  dateRange,
  myUnionId,
  myUnionName,
  onOpenBindMyUnion,
  onClose,
}: PosterModalProps) {
  const [rangeMode, setRangeMode] = useState<PosterRangeMode>('top');
  const [topN, setTopN] = useState<number>(20);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [compactNumbers, setCompactNumbers] = useState<boolean>(true);
  const [highlightMy, setHighlightMy] = useState<boolean>(true);
  const [fetchedItems, setFetchedItems] = useState<RankBoardItem[] | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);

  // 原生模态层独立于页面的层叠上下文，避免被吸顶导航遮住。
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.documentElement.style.overflow = previous;
    };
  }, [open]);

  // 若解绑了我军，自动回退到榜单前列模式
  useEffect(() => {
    if (!myUnionId && rangeMode === 'around_my') {
      setRangeMode('top');
    }
  }, [myUnionId, rangeMode]);

  useEffect(() => {
    if (!open || !fetchPosterItems) {
      setFetchedItems(null);
      setNotice(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setNotice(null);
    fetchPosterItems(topN, rangeMode, controller.signal)
      .then(list => {
        if (controller.signal.aborted) return;
        setFetchedItems(list);
        if (rangeMode === 'around_my' && list.length === 0) {
          setNotice('当前榜单前 2000 名中暂未找到已绑定的我军记录。');
        }
      })
      .catch(err => {
        if (!controller.signal.aborted && (err as Error).name !== 'AbortError') {
          setFetchedItems(items);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, topN, rangeMode, fetchPosterItems, items]);

  const generating = Boolean(fetchPosterItems && (loading || fetchedItems === null));
  const effectiveItems = fetchedItems ?? items;
  const effectiveRankMap = useMemo(() => {
    const map = new Map<number, number>(globalRankMap);
    effectiveItems.forEach((item, idx) => {
      if (item.global_rank) {
        map.set(item.unionId, item.global_rank);
      } else if (!map.has(item.unionId)) {
        map.set(item.unionId, idx + 1);
      }
    });
    return map;
  }, [effectiveItems, globalRankMap]);

  const previewUrl = useMemo(() => {
    if (!open || generating || effectiveItems.length === 0) return '';
    return renderLeaderboardPosterDataUrl({
      items: effectiveItems,
      globalRankMap: effectiveRankMap,
      rankingMode,
      growthLabel,
      dateRange,
      topN,
      rangeMode,
      theme,
      compactNumbers,
      myUnionId: highlightMy ? myUnionId : null,
    });
  }, [
    open,
    generating,
    effectiveItems,
    effectiveRankMap,
    rankingMode,
    growthLabel,
    dateRange,
    topN,
    rangeMode,
    theme,
    compactNumbers,
    highlightMy,
    myUnionId,
  ]);

  if (!open) return null;

  const handleSelectAroundMy = () => {
    if (!myUnionId) {
      if (onOpenBindMyUnion) {
        onClose();
        onOpenBindMyUnion();
      }
      return;
    }
    setHighlightMy(true);
    setRangeMode('around_my');
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    const ts = new Date().toISOString().slice(0, 19).replace(/[-T:]/g, '');
    const modeName = rankingMode === 'total' ? '按总贡献排名' : `${growthLabel}排名`;
    const firstRank =
      effectiveItems.length > 0
        ? (effectiveItems[0].global_rank ?? effectiveRankMap.get(effectiveItems[0].unionId) ?? 1)
        : 1;
    const lastRank =
      effectiveItems.length > 0
        ? (effectiveItems[effectiveItems.length - 1].global_rank ??
            effectiveRankMap.get(effectiveItems[effectiveItems.length - 1].unionId) ??
            effectiveItems.length)
        : effectiveItems.length;
    const rangeTag =
      rangeMode === 'around_my'
        ? `我军周边_${firstRank}-${lastRank}`
        : `TOP${Math.min(topN, effectiveItems.length)}`;
    a.href = previewUrl;
    a.download = `战报_${modeName}_${rangeTag}_${ts}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="poster-title"
      className="poster-dialog"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="poster-heading flex shrink-0 items-center gap-2.5 px-3 py-2 sm:px-5 sm:py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#D87245] text-white shadow-sm">
            <ImageIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="poster-title" className="text-base font-extrabold text-[#4A2E1B]">战报长图</h2>
            <p className="truncate text-xs text-[#855335]">{dateRange || '排行榜预览'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#E7BD9B] bg-white px-3 text-sm font-bold text-[#763916] shadow-sm hover:bg-[#FFF7EB]"
          >
            <X aria-hidden="true" className="size-4" />关闭
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="grid gap-2 border-b border-[#EEDAC3] bg-[#FFFBF5] px-3 py-3 text-xs whitespace-nowrap sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:px-5">
            {/* 导出范围：榜单前列 vs 定位到我军 */}
            <div className="grid grid-cols-2 sm:inline-flex items-center rounded-full bg-white border border-[#EED8BE] p-0.5">
              <button
                type="button"
                aria-pressed={rangeMode === 'top'}
                onClick={() => setRangeMode('top')}
                className={`inline-flex items-center justify-center gap-1 px-1 py-2 sm:px-2.5 sm:py-1 rounded-full font-bold transition cursor-pointer ${
                  rangeMode === 'top'
                    ? 'bg-[#D87245] text-white'
                    : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                }`}
              >
                <Trophy className="w-3 h-3" />
                榜单前列
              </button>
              <button
                type="button"
                aria-pressed={rangeMode === 'around_my'}
                onClick={handleSelectAroundMy}
                title={
                  myUnionId
                    ? `以「${myUnionName || `#${myUnionId}`}」为中心截取前后名次生成战报`
                    : '请先绑定我的军队'
                }
                className={`inline-flex items-center justify-center gap-1 px-1 py-2 sm:px-2.5 sm:py-1 rounded-full font-bold transition cursor-pointer ${
                  rangeMode === 'around_my'
                    ? 'bg-[#D87245] text-white'
                    : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                {myUnionId ? '定位到我军' : '绑定并定位我军'}
              </button>
            </div>

            <div className="hidden lg:block h-4 w-px bg-[#EAD6BE] mx-0.5" />

            <div className="grid grid-cols-[auto_repeat(4,minmax(0,1fr))] items-center gap-1 sm:flex sm:gap-2">
              <span className="text-[#8C6B53] font-semibold">
                {rangeMode === 'around_my' ? '截取条数' : '展示数量'}
              </span>
              {[10, 20, 30, 50].map(n => (
                <button
                  key={n}
                  aria-pressed={topN === n}
                  type="button"
                  onClick={() => setTopN(n)}
                  className={`px-0 py-2 sm:px-2.5 sm:py-1 rounded-full font-bold cursor-pointer transition ${
                    topN === n
                      ? 'bg-[#F7BA6A] border border-transparent text-[#5C2B0C]'
                      : 'bg-white border border-[#EED8BE] text-[#7D5A44] hover:text-[#4A2E1B]'
                  }`}
                >
                  {rangeMode === 'around_my' ? `${n} 条` : `Top ${n}`}
                </button>
              ))}
            </div>

            <div className="hidden lg:block h-4 w-px bg-[#EAD6BE] mx-0.5" />

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
                className="inline-flex items-center gap-1.5 px-2 py-2 sm:px-2.5 sm:py-1 rounded-full border border-[#EED8BE] bg-white text-[#6E4B32] font-semibold hover:bg-[#FFFBF2] cursor-pointer"
              >
                {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                {theme === 'dark' ? '深色版' : '浅色版'}
              </button>

              <button
                type="button"
                onClick={() => setCompactNumbers(v => !v)}
                className="px-2 py-2 sm:px-2.5 sm:py-1 rounded-full border border-[#EED8BE] bg-white text-[#6E4B32] font-semibold hover:bg-[#FFFBF2] cursor-pointer"
              >
                {compactNumbers ? '单位：万/亿' : '单位：精确值'}
              </button>

              {myUnionId && (
                <label className="inline-flex items-center gap-1.5 text-[#6E4B32] font-medium cursor-pointer ml-auto sm:ml-1">
                  <input
                    type="checkbox"
                    checked={highlightMy}
                    onChange={e => setHighlightMy(e.target.checked)}
                    className="size-4 sm:size-3.5 rounded accent-[#D87245]"
                  />
                  高亮我军
                </label>
              )}
            </div>
          </div>

          <div className="poster-preview" aria-busy={generating}>
            {generating ? (
              <div role="status" className="grid justify-items-center gap-3 py-10 text-center text-sm font-semibold text-[#784628]">
                <span className="grid size-12 place-items-center rounded-2xl bg-white shadow-sm">
                  <Loader2 className="size-6 animate-spin text-[#D87245]" />
                </span>
                {rangeMode === 'around_my' ? '正在生成我军周边战报…' : `正在生成 Top ${topN} 战报…`}
              </div>
            ) : previewUrl ? (
              <img src={previewUrl} alt="战报预览" className="view-enter mx-auto h-auto w-full rounded-xl shadow-md" />
            ) : (
              <p role="status" className="py-10 text-center text-sm text-[#7D5A44]">
                {notice || '当前无可导出的榜单数据'}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#EAD3BC] bg-[#FFFDF9] px-3 py-2.5 sm:px-5">
          <span className="hidden text-xs text-[#855335] sm:block">
            {previewUrl && 'PNG 长图 · 高清原图'}
          </span>
          <button
            type="button"
            disabled={!previewUrl || generating}
            onClick={handleDownload}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#C85D30] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#B44D23] disabled:cursor-default disabled:opacity-55 sm:w-auto"
          >
            <Download className="size-4" />
            下载高清 PNG
          </button>
        </div>
      </div>
    </dialog>
  );
}
