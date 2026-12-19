import { useEffect, useMemo, useState } from 'react';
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
        setFetchedItems(list);
        if (rangeMode === 'around_my' && list.length === 0) {
          setNotice('当前榜单前 2000 名中暂未找到已绑定的我军记录。');
        }
      })
      .catch(err => {
        if ((err as Error).name !== 'AbortError') {
          setFetchedItems(items);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [open, topN, rangeMode, fetchPosterItems, items]);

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
    if (!open || effectiveItems.length === 0) return '';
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1B0E]/45 backdrop-blur-[2px] p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94dvh] sm:max-h-[90dvh] rounded-tl-[32px] rounded-tr-[20px] rounded-b-[20px] bg-[#FFFDF9] border border-[#F2DEC8] shadow-xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#FFF4E0] border-b border-[#F2DEC8] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-[#D87245]" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#4A2E1B]">导出排行榜战报长图 (PNG)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#7D5A44] hover:text-[#4A2E1B] hover:bg-white/80 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Options Toolbar */}
        <div className="px-3 sm:px-6 py-3 bg-[#FFF9F0] border-b border-[#F5E6D0] flex items-center flex-wrap justify-between gap-3 shrink-0">
          <div className="grid w-full gap-2.5 text-xs whitespace-nowrap sm:w-auto sm:flex sm:items-center sm:flex-wrap sm:gap-2">
            {/* 导出范围：榜单前列 vs 定位到我军 */}
            <div className="grid grid-cols-2 sm:inline-flex items-center rounded-full bg-white border border-[#EED8BE] p-0.5">
              <button
                type="button"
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

            <div className="hidden sm:block h-4 w-px bg-[#EAD6BE] mx-0.5" />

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

            <div className="hidden sm:block h-4 w-px bg-[#EAD6BE] mx-0.5" />

            <div className="flex items-center gap-1.5 sm:gap-2">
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

          <button
            type="button"
            disabled={!previewUrl || loading}
            onClick={handleDownload}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 px-4 py-2.5 sm:py-1.5 rounded-full text-xs font-extrabold bg-[#D87245] hover:bg-[#C45F33] disabled:opacity-50 text-white shadow-sm active:shadow-none transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            下载高清 PNG
          </button>
        </div>

        {/* Preview Area */}
        <div className="flex-1 overflow-y-auto bg-[#F5EAE0] p-3 sm:p-6 flex justify-center">
          {loading ? (
            <div className="py-20 inline-flex items-center gap-2 text-sm text-[#7D5A44]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D87245]" />
              {rangeMode === 'around_my'
                ? `正在定位「${myUnionName || `#${myUnionId}`}」周边 ${topN} 条并生成高清长图...`
                : `正在拉取 Top ${topN} 榜单并生成高清长图...`}
            </div>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="战报预览"
              className="max-w-full h-auto rounded-xl shadow-lg self-start"
            />
          ) : (
            <div className="py-20 text-sm text-[#7D5A44]">
              {notice || '当前无可导出的榜单数据'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
