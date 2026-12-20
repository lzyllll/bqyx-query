/**
 * Constraint brief (Refactoring UI):
 * - Card elevation (card-raised) separates table from #f4f6f8 canvas without heavy outer borders (§8.5).
 * - Table headers: uppercase + tracking-wide + muted supporting color (§4.8.2, §2.5.3).
 * - Numeric columns right-aligned with tabular-nums (§4.7.2).
 * - Toolbar actions are secondary outlined (§2.8.a) so the page keeps a single primary action.
 * - Flipped-contrast badges for rank climb/drop (§5.6.1) + arrows (§5.7).
 * - Designed empty state with clear reset CTA (§8.4).
 */
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Eye,
  Flame,
  Image as ImageIcon,
  Loader2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { RankBoardItem, RankingMode } from '../../types/api';
import {
  formatCompactNumber,
  formatExactNumber,
  formatSignedNumber,
} from '../../utils/format';
import type { LeaderboardFilterState } from './LeaderboardControls';
import { TableSideStickers } from './TableSideStickers';

export type SortColumn =
  | 'today_rank'
  | 'total_contribution'
  | 'growth'
  | 'daily_avg'
  | 'rank_change'
  | 'members_num';

function getMetricBarColor(mode: RankingMode, ratio: number): string {
  if (mode === 'total') {
    if (ratio >= 60) return 'bg-warning-400';
    if (ratio >= 25) return 'bg-primary-400';
    return 'bg-info-400';
  }
  // 增长模式按 14万/天 达标率四档分色，方便快速查看缺贡：
  // >=100% 翡翠绿(满贡) · 80~99% 晴空蓝(微缺) · 50~79% 暖阳黄(中缺) · <50% 珊瑚红(严缺)
  if (ratio >= 100) return 'bg-primary-400';
  if (ratio >= 80) return 'bg-info-400';
  if (ratio >= 50) return 'bg-warning-400';
  return 'bg-danger-400';
}

function getGrowthTextColor(ratio: number | null): string {
  if (ratio === null) return 'text-primary-700';
  if (ratio >= 100) return 'text-primary-700';
  if (ratio >= 80) return 'text-info-600';
  if (ratio >= 50) return 'text-warning-600';
  return 'text-danger-600';
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  // 固定输出 7 个槽位，配合定宽按钮确保连续点击「上一页/下一页」时按钮绝不左右位移
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', total];
  }
  if (current >= total - 3) {
    return [1, 'ellipsis', total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

interface LeaderboardTableProps {
  items: RankBoardItem[];
  serverPaginated?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  hasPendingChanges?: boolean;
  primaryMaxOverride?: number;
  showProgress: boolean;
  globalRankMap: Map<number, number>;
  pinnedMyItem: { item: RankBoardItem; boardRank: number } | null;
  totalFilteredCount: number;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
  sortBy: SortColumn;
  sortDir: 'asc' | 'desc';
  onSortChange: (col: SortColumn) => void;
  rankingMode: RankingMode;
  growthLabel: string;
  showDailyAvg: boolean;
  filters: LeaderboardFilterState;
  onFiltersChange: (patch: Partial<LeaderboardFilterState>) => void;
  favoriteCount: number;
  hasMyUnion: boolean;
  myUnionId: number | null;
  favoriteSet: Set<number>;
  selectedCompareIds: Set<number>;
  highlightedUnionId: number | null;
  exportingExcel: boolean;
  onToggleFavorite: (unionId: number) => void;
  onToggleCompare: (unionId: number) => void;
  onOpenDetail: (unionId: number) => void;
  onJumpToChart: (unionId: number) => void;
  onExportExcel: () => void;
  onOpenPoster: () => void;
  onOpenOvertake: () => void;
}

export function LeaderboardTable({
  items,
  serverPaginated = false,
  collapsed = false,
  onToggleCollapse,
  hasPendingChanges = false,
  primaryMaxOverride,
  showProgress,
  globalRankMap,
  pinnedMyItem,
  totalFilteredCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortDir,
  onSortChange,
  rankingMode,
  growthLabel,
  showDailyAvg,
  filters,
  onFiltersChange,
  favoriteCount,
  hasMyUnion,
  myUnionId,
  favoriteSet,
  selectedCompareIds,
  highlightedUnionId,
  exportingExcel,
  onToggleFavorite,
  onToggleCompare,
  onOpenDetail,
  onJumpToChart,
  onExportExcel,
  onOpenPoster,
  onOpenOvertake,
}: LeaderboardTableProps) {
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const tableSectionRef = useRef<HTMLElement | null>(null);

  const scrollToTableTop = () => {
    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSelect = (nextPage: number) => {
    if (nextPage === page) return;
    onPageChange(nextPage);
    scrollToTableTop();
  };

  const handlePageSizeSelect = (nextSize: number) => {
    onPageSizeChange(nextSize);
    scrollToTableTop();
  };

  useEffect(() => {
    if (!filterPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (filterPopoverRef.current && !e.composedPath().includes(filterPopoverRef.current)) {
        setFilterPopoverOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterPopoverOpen(false);
        filterButtonRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('click', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [filterPopoverOpen]);

  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / pageSize));
  const startIdx = (page - 1) * pageSize;
  const pageItems = serverPaginated ? items : items.slice(startIdx, startIdx + pageSize);

  const fmtNum = (val: number | null | undefined) =>
    filters.compactNumbers ? formatCompactNumber(val) : formatExactNumber(val);

  const primaryMax = (() => {
    if (primaryMaxOverride && primaryMaxOverride > 0) return primaryMaxOverride;
    if (items.length === 0) return 1;
    let maxVal = 0;
    for (let i = 0; i < Math.min(items.length, 200); i++) {
      const v =
        rankingMode === 'total'
          ? items[i].total_contribution
          : Math.max(0, items[i].growth ?? 0);
      if (v > maxVal) maxVal = v;
    }
    return maxVal > 0 ? maxVal : 1;
  })();

  const advancedFilterCount =
    (filters.topLimit > 0 ? 1 : 0) +
    (filters.minMembers > 0 ? 1 : 0) +
    (filters.trend !== 'all' ? 1 : 0) +
    (!filters.compactNumbers ? 1 : 0);

  const hasAnyActiveFilter =
    Boolean(filters.search.trim()) ||
    filters.onlyFavorites ||
    filters.hideZero ||
    filters.topLimit > 0 ||
    filters.minMembers > 0 ||
    filters.trend !== 'all';

  const handleResetAllFilters = () => {
    onFiltersChange({
      search: '',
      topLimit: 0,
      minMembers: 0,
      hideZero: false,
      trend: 'all',
      onlyFavorites: false,
    });
  };

  const primaryColLabel = rankingMode === 'total' ? '军队总贡献' : growthLabel;
  const primaryWidth = showProgress ? 'w-[190px] lg:w-[215px]' : 'w-[140px]';
  const primarySortCol: SortColumn = rankingMode === 'total' ? 'total_contribution' : 'growth';
  const pageNumbers = buildPageNumbers(page, totalPages);

  const emphasizedHeaderClass =
    rankingMode === 'total'
      ? 'bg-warning-50 text-warning-800 border-b-2 border-warning-400'
      : 'bg-danger-50 text-danger-700 border-b-2 border-danger-400';

  const renderSortHeader = (
    label: string,
    col: SortColumn,
    align: 'left' | 'right' | 'center' = 'right',
    emphasized = false,
    extraClass = ''
  ) => {
    const active = sortBy === col;
    const textAlignClass =
      align === 'left' ? 'text-left' : align === 'center' ? 'text-center' : 'text-right';
    const alignClass =
      align === 'left' ? 'justify-start' : align === 'center' ? 'justify-center' : 'justify-end';
    return (
      <th
        className={`px-3.5 py-3 text-xs font-semibold uppercase tracking-wide whitespace-nowrap select-none ${textAlignClass} ${
          emphasized ? emphasizedHeaderClass : 'text-ink-muted'
        } ${extraClass}`}
      >
        <button
          type="button"
          onClick={() => onSortChange(col)}
          className={`inline-flex items-center gap-1 hover:text-ink transition cursor-pointer ${alignClass} ${
            active && !emphasized ? 'text-primary-700' : ''
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortDir === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5" />
            ) : (
              <ArrowUp className="w-3.5 h-3.5" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 text-neutral-300" />
          )}
        </button>
      </th>
    );
  };

  const renderRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center justify-center gap-0.5 min-w-8 h-7 px-1.5 rounded-md bg-warning-400 text-ink shadow-xs font-semibold text-xs tabular-nums">
          <Crown className="w-3.5 h-3.5 shrink-0" />
          <span>1</span>
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-danger-500 text-white shadow-xs font-semibold text-xs tabular-nums">
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-primary-500 text-white shadow-xs font-semibold text-xs tabular-nums">
          3
        </span>
      );
    }
    if (rank <= 10) {
      return (
        <span className="inline-flex items-center justify-center min-w-7 h-6 px-1.5 rounded-md bg-info-100 text-info-700 ring-1 ring-inset ring-info-200 font-semibold text-xs tabular-nums">
          {rank}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center min-w-7 h-6 px-1.5 rounded-md bg-surface-raised ring-1 ring-inset ring-border-strong text-ink-secondary font-semibold text-xs tabular-nums">
        {rank}
      </span>
    );
  };

  const renderRankRiseCell = (item: RankBoardItem) => {
    let badge: React.ReactNode;
    if (item.is_new) {
      badge = (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-info-100 text-info-700 ring-1 ring-inset ring-info-200">
          <Sparkles className="w-3 h-3" />
          新上榜
        </span>
      );
    } else if (item.rank_change === null || item.rank_change === 0) {
      badge = (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-surface-raised ring-1 ring-inset ring-border text-ink-muted">
          持平
        </span>
      );
    } else if (item.rank_change >= 10) {
      badge = (
        <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success-100 text-success-700 ring-1 ring-inset ring-success-200 tabular-nums">
          <Flame className="w-3 h-3 text-danger-500" />
          ↑ {item.rank_change}
        </span>
      );
    } else if (item.rank_change > 0) {
      badge = (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-success-100 text-success-700 ring-1 ring-inset ring-success-200 tabular-nums">
          ↑ {item.rank_change}
        </span>
      );
    } else {
      badge = (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-danger-100 text-danger-700 ring-1 ring-inset ring-danger-200 tabular-nums">
          ↓ {Math.abs(item.rank_change)}
        </span>
      );
    }

    return (
      <div className="inline-flex flex-col items-center gap-1">
        {badge}
        {rankingMode !== 'total' && (
          <span className="text-[11px] text-ink-muted tabular-nums">总榜 #{item.today_rank}</span>
        )}
      </div>
    );
  };

  const renderRow = (
    item: RankBoardItem,
    boardRank: number,
    rowIndex: number,
    isPinnedCopy = false
  ) => {
    const isMy = myUnionId === item.unionId;
    const isFav = favoriteSet.has(item.unionId);
    const isChecked = selectedCompareIds.has(item.unionId);
    const isHighlighted = highlightedUnionId === item.unionId && !isPinnedCopy;
    const isOrangeRow = rowIndex % 2 === 1;

    const primaryNumeric =
      rankingMode === 'total' ? item.total_contribution : item.growth;
    const rawPct =
      primaryNumeric !== null && primaryNumeric > 0
        ? Math.floor((primaryNumeric / primaryMax) * 100)
        : 0;
    const barRatio =
      primaryNumeric !== null && primaryNumeric > 0
        ? Math.max(4, Math.min(100, (primaryNumeric / primaryMax) * 100))
        : 0;
    const barColorClass = getMetricBarColor(rankingMode, rawPct);

    // 表格淡橙白相间（奇数行纯白、偶数行极淡奶油橙，保留 Top 3 左侧色条）
    const leftStripeClass = isHighlighted
      ? 'border-l-[3px] border-l-warning-500'
      : boardRank === 1
      ? 'border-l-[3px] border-l-warning-400'
      : boardRank === 2
      ? 'border-l-[3px] border-l-danger-400'
      : boardRank === 3
      ? 'border-l-[3px] border-l-primary-400'
      : isOrangeRow
      ? 'border-l-[3px] border-l-[#F5CFA0]/55'
      : 'border-l-[3px] border-l-transparent';

    const rowBgClass = isPinnedCopy
      ? 'bg-white border-b-2 border-[#F3DEC2] hover:bg-[#FFF9F0]'
      : isHighlighted
      ? 'bg-warning-100'
      : isOrangeRow
      ? 'bg-[#FFF9F0] hover:bg-[#FFF2DF]'
      : 'bg-white hover:bg-[#FFFBF5]';

    return (
      <tr
        key={isPinnedCopy ? `pinned-${item.unionId}` : item.unionId}
        id={isPinnedCopy ? undefined : `rank-row-${item.unionId}`}
        className={`border-b border-[#F7E9D6] transition-colors ${leftStripeClass} ${rowBgClass}`}
      >
        {/* 对比勾选 (§8.1 custom accent) */}
        <td className="pl-3.5 pr-1 py-3 text-center">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => onToggleCompare(item.unionId)}
            title="勾选以在图表中多军对比"
            className="w-3.5 h-3.5 rounded accent-primary-500 border-border-strong cursor-pointer"
          />
        </td>

        {/* 排名（始终保持全局真实排名） */}
        <td className="px-2 py-3 text-center">{renderRankBadge(boardRank)}</td>

        {/* 军队名称 + 元信息 */}
        <td className="px-3.5 py-3 min-w-[220px]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(item.unionId)}
              title={isFav ? '取消关注' : '加入关注'}
              className="shrink-0 p-0.5 text-neutral-300 hover:text-warning-500 transition cursor-pointer"
            >
              <Star className={`w-4 h-4 ${isFav ? 'fill-warning-500 text-warning-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onOpenDetail(item.unionId)}
              className="text-left min-w-0 flex-1 group cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-ink group-hover:text-primary-600 truncate transition">
                  {item.name}
                </span>
                {isMy && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-500 text-white shrink-0 leading-none">
                    <ShieldCheck className="w-3 h-3" />
                    {isPinnedCopy ? '置顶·我军' : '我军'}
                  </span>
                )}
              </div>
              <div className="text-xs text-ink-muted tabular-nums mt-1 flex items-center flex-wrap gap-1.5">
                <span>#{item.unionId}</span>
                <span className="px-1.5 py-0.25 rounded bg-surface-raised ring-1 ring-inset ring-border text-ink-secondary font-semibold text-[11px] leading-tight">
                  Lv.{item.level}
                </span>
                {item.overtake_days !== null && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.25 rounded bg-warning-100 text-warning-800 font-semibold text-[11px] leading-tight">
                    <Zap className="w-2.5 h-2.5" />
                    {item.overtake_days}天反超
                  </span>
                )}
              </div>
            </button>
          </div>
        </td>

        {/* 小时榜只展示增长数值 */}
        <td
          className={`px-4 py-3 tabular-nums whitespace-nowrap ${primaryWidth}`}
          title={formatExactNumber(primaryNumeric)}
        >
          <div className="w-full flex flex-col gap-1.5">
            <div className={`w-full flex items-baseline gap-2 ${showProgress ? 'justify-between' : 'justify-end'}`}>
              {rankingMode === 'total' ? (
                <span className="text-sm font-semibold text-ink">
                  {fmtNum(item.total_contribution)}
                </span>
              ) : item.growth === null ? (
                <span className="text-sm text-ink-muted">-</span>
              ) : (
                <span
                  className={`text-sm font-semibold ${
                    item.growth > 0 ? getGrowthTextColor(showProgress ? rawPct : null) : 'text-ink-muted'
                  }`}
                >
                  {item.growth > 0 ? `+${fmtNum(item.growth)}` : fmtNum(item.growth)}
                </span>
              )}
              {showProgress && primaryNumeric !== null && primaryNumeric > 0 && (
                <span
                  className={`text-[11px] font-semibold ${
                    rankingMode === 'growth' ? getGrowthTextColor(rawPct) : 'text-ink-muted'
                  }`}
                >
                  {rawPct}%
                </span>
              )}
            </div>
            {showProgress && (
              <div className="w-full h-2 rounded-full bg-surface-raised/90 ring-1 ring-inset ring-border overflow-hidden">
                <div
                  style={{ width: `${barRatio}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                />
              </div>
            )}
          </div>
        </td>

        {/* 配套对比指标 1 */}
        {rankingMode === 'total' ? (
          <td
            className="px-3.5 py-3 text-right text-sm font-semibold tabular-nums whitespace-nowrap"
            title={formatExactNumber(item.growth)}
          >
            {item.growth === null ? (
              <span className="text-neutral-300 font-normal">-</span>
            ) : item.growth > 0 ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-raised/90 ring-1 ring-inset ring-success-200 text-success-700 text-xs font-semibold">
                +{fmtNum(item.growth)}
              </span>
            ) : (
              <span className="text-ink-muted text-xs">{fmtNum(item.growth)}</span>
            )}
          </td>
        ) : showDailyAvg ? (
          <td
            className="px-3.5 py-3 text-right text-sm tabular-nums whitespace-nowrap"
            title={formatExactNumber(item.daily_avg)}
          >
            {item.daily_avg !== null ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-raised/90 ring-1 ring-inset ring-warning-200 text-warning-800 text-xs font-semibold">
                +{fmtNum(item.daily_avg)}
              </span>
            ) : (
              <span className="text-ink-muted">-</span>
            )}
          </td>
        ) : null}

        {/* 配套对比指标 2 */}
        {rankingMode !== 'total' && (
          <td
            className="px-3.5 py-3 text-right text-sm font-semibold text-ink-secondary tabular-nums whitespace-nowrap"
            title={formatExactNumber(item.total_contribution)}
          >
            {fmtNum(item.total_contribution)}
          </td>
        )}

        {/* 军队排名上升 */}
        <td className="px-3.5 py-3 text-center whitespace-nowrap tabular-nums">
          {renderRankRiseCell(item)}
        </td>

        {/* 人数与变动 */}
        <td className="px-3.5 py-3 text-right text-sm tabular-nums whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1.5">
            <span className="inline-flex items-center gap-1 text-ink font-semibold">
              <Users className="w-3.5 h-3.5 text-info-500" />
              {item.members_num}
            </span>
            {item.members_change !== null && item.members_change !== 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none ring-1 ring-inset ${
                  item.members_change > 0
                    ? 'bg-success-100 text-success-700 ring-success-200'
                    : 'bg-danger-100 text-danger-700 ring-danger-200'
                }`}
              >
                {formatSignedNumber(item.members_change)}
              </span>
            )}
          </div>
        </td>

        {/* 快捷操作（清晰图标 + 简短标签） */}
        <td className="px-3.5 py-3 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDetail(item.unionId)}
              title="查看军队档案与近30天趋势"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-surface-raised/90 ring-1 ring-inset ring-info-200 text-info-700 hover:bg-info-100 transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>档案</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToChart(item.unionId)}
              title="带入趋势图表分析"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-surface-raised/90 ring-1 ring-inset ring-primary-200 text-primary-700 hover:bg-primary-100 transition cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>走势</span>
            </button>
          </div>
        </td>
      </tr>
    );
  };

  const renderMobileCard = (
    item: RankBoardItem,
    boardRank: number,
    rowIndex: number,
    isPinnedCopy = false
  ) => {
    const isMy = myUnionId === item.unionId;
    const isFav = favoriteSet.has(item.unionId);
    const isHighlighted = highlightedUnionId === item.unionId && !isPinnedCopy;
    const isOrangeCard = rowIndex % 2 === 1;

    const primaryNumeric =
      rankingMode === 'total' ? item.total_contribution : item.growth;
    const rawPct =
      primaryNumeric !== null && primaryNumeric > 0
        ? Math.floor((primaryNumeric / primaryMax) * 100)
        : 0;

    // 卡片边框与底色：TOP 1 黄 · TOP 2 红 · TOP 3 绿 · 其余橙白相间（不高亮我军卡片）
    const cardSurfaceClass = isHighlighted
      ? 'bg-warning-100 border-warning-500'
      : boardRank === 1
      ? 'bg-warning-50/85 border-warning-400'
      : boardRank === 2
      ? 'bg-danger-50/60 border-danger-300'
      : boardRank === 3
      ? 'bg-primary-50/75 border-primary-300'
      : isOrangeCard
      ? 'bg-[#FFFBF4] border-[#F4DFC2]'
      : 'bg-white border-[#F5E8D6]';

    const rankTextClass =
      boardRank === 1
        ? 'text-warning-800'
        : boardRank === 2
        ? 'text-danger-700'
        : boardRank === 3
        ? 'text-primary-700'
        : 'text-ink';

    const dotClass =
      boardRank === 1
        ? 'bg-warning-400 ring-warning-100'
        : boardRank === 2
        ? 'bg-danger-400 ring-danger-100'
        : boardRank === 3
        ? 'bg-primary-400 ring-primary-100'
        : boardRank <= 10
        ? 'bg-info-400 ring-info-100'
        : 'bg-accent-400 ring-accent-100';

    const rankLabel = String(boardRank).padStart(2, '0');

    const subtitleText =
      rankingMode === 'total'
        ? `Lv.${item.level} · ${item.members_num}人${
            item.growth !== null && item.growth > 0 ? ` · ${growthLabel} +${fmtNum(item.growth)}` : ''
          }`
        : `总榜 #${item.today_rank} · Lv.${item.level} · ${item.members_num}人`;

    return (
      <div
        key={isPinnedCopy ? `m-pinned-${item.unionId}` : `m-${item.unionId}`}
        id={isPinnedCopy ? undefined : `rank-card-${item.unionId}`}
        role="button"
        tabIndex={0}
        onClick={() => onOpenDetail(item.unionId)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDetail(item.unionId);
          }
        }}
        className={`rounded-2xl border px-3.5 py-3 shadow-xs active:scale-[0.99] transition cursor-pointer flex items-center justify-between gap-3 ${cardSurfaceClass}`}
      >
        {/* 左侧：序号 + 彩色圆点 + 军队名与精简副标题 */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className={`min-w-[2.1rem] text-center text-base font-semibold tabular-nums shrink-0 ${rankTextClass}`}
          >
            {rankLabel}
          </span>

          <span className={`w-2.5 h-2.5 rounded-full ring-4 shrink-0 ${dotClass}`} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[15px] font-semibold text-ink truncate leading-snug">
                {item.name}
              </span>
              {isMy && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-primary-500 text-white shrink-0 leading-none">
                  {isPinnedCopy ? '置顶' : '我军'}
                </span>
              )}
              <button
                type="button"
                aria-label={isFav ? '取消关注' : '加入关注'}
                onClick={e => {
                  e.stopPropagation();
                  onToggleFavorite(item.unionId);
                }}
                className="p-1 -m-1 shrink-0 text-neutral-300 hover:text-warning-500 transition cursor-pointer"
              >
                <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-warning-500 text-warning-500' : ''}`} />
              </button>
            </div>
            <div className="text-xs text-ink-muted truncate tabular-nums mt-0.5">
              {subtitleText}
            </div>
          </div>
        </div>

        {/* 右侧：核心数值 + 排名升降三角指示 */}
        <div className="text-right shrink-0 tabular-nums">
          <div
            className={`text-base font-semibold leading-snug ${
              rankingMode === 'total'
                ? 'text-ink'
                : item.growth === null || item.growth <= 0
                ? 'text-ink-muted'
                : getGrowthTextColor(showProgress ? rawPct : null)
            }`}
          >
            {rankingMode === 'total'
              ? fmtNum(item.total_contribution)
              : item.growth === null
              ? '-'
              : item.growth > 0
              ? `+${fmtNum(item.growth)}`
              : fmtNum(item.growth)}
          </div>

          <div className="text-xs font-semibold mt-0.5 flex items-center justify-end gap-0.5">
            {item.is_new ? (
              <span className="text-info-600">新上榜</span>
            ) : item.rank_change !== null && item.rank_change > 0 ? (
              <span className="text-success-600">▲ +{item.rank_change}</span>
            ) : item.rank_change !== null && item.rank_change < 0 ? (
              <span className="text-danger-600">▼ {Math.abs(item.rank_change)}</span>
            ) : (
              <span className="text-ink-muted font-normal">— 持平</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative">
      {/* 随机两个 Naive-UI 风格贴边几何创意装饰（粘在表格左右两侧，收起时自动隐藏） */}
      <TableSideStickers visible={!collapsed && pageItems.length >= 4} />

      <section
        ref={tableSectionRef}
        className="relative z-10 scroll-mt-14 md:scroll-mt-20 rounded-tl-[40px] rounded-tr-[24px] rounded-b-[24px] bg-white border border-[#F5E4CC] leaderboard-panel overflow-hidden"
      >
        {/* 可点击收缩/展开顶栏 */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`w-full px-5 py-3 leaderboard-trim bg-[#FFF5E6] hover:bg-[#FFEFD8] flex flex-wrap items-center justify-between gap-2 text-left transition cursor-pointer ${
              collapsed ? '' : 'border-b border-[#F5E4CC]'
            }`}
          >
            <div className="flex items-center flex-wrap gap-2 min-w-0">
              <span className="text-sm font-extrabold text-[#4A2E1B]">
                军队排行榜列表
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white text-[11px] font-bold text-[#8D4B28] border border-[#F0DAC2] tabular-nums">
                共 {totalFilteredCount} 支
              </span>
              {collapsed && hasPendingChanges && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE6A8] text-[11px] font-bold text-[#8D4B28]">
                  条件已调整 · 点击上方「立即查询」刷新
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-xs font-bold text-[#8D4B28] border border-[#F0DAC2] shrink-0">
              <span>{collapsed ? '展开列表' : '收起列表'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  collapsed ? '' : 'rotate-180'
                }`}
              />
            </span>
          </button>
        )}

        {!collapsed && (
          <div className="view-enter">
            {/* Toolbar: Soft whisper-apricot header strip */}
      <div className="px-5 py-4 border-b border-[#F5E4CC] bg-[#FFF8EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#C2854B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={e => onFiltersChange({ search: e.target.value })}
              placeholder="搜索军队名称或 ID..."
              className="w-full pl-9 pr-8 py-1.5 text-sm rounded-full border border-[#ECCEA6] bg-white text-[#4A2E1B] placeholder:text-[#A88565] focus:outline-none focus:ring-2 focus:ring-[#FFBC6B] focus:border-[#F08C2E] transition"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onFiltersChange({ search: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onFiltersChange({ onlyFavorites: !filters.onlyFavorites })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
              filters.onlyFavorites
                ? 'bg-warning-100 text-warning-800 ring-1 ring-inset ring-warning-200'
                : 'border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                filters.onlyFavorites ? 'fill-warning-500 text-warning-500' : 'text-warning-500'
              }`}
            />
            关注 ({favoriteCount})
          </button>

          <button
            type="button"
            onClick={() => onFiltersChange({ hideZero: !filters.hideZero })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
              filters.hideZero
                ? 'bg-danger-100 text-danger-700 ring-1 ring-inset ring-danger-200'
                : 'border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${filters.hideZero ? 'text-danger-600' : 'text-danger-400'}`} />
            过滤0增长
          </button>

          {hasMyUnion && (
            <button
              type="button"
              onClick={() => onFiltersChange({ pinMyUnion: !filters.pinMyUnion })}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                filters.pinMyUnion
                  ? 'bg-primary-100 text-primary-700 ring-1 ring-inset ring-primary-300'
                  : 'border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface'
              }`}
            >
              置顶我军
            </button>
          )}

          {/* 窄屏让面板直接参与工具栏换行，避免浮窗被榜单边界裁切。 */}
          <div ref={filterPopoverRef} className="contents lg:relative lg:block">
            <button
              ref={filterButtonRef}
              type="button"
              aria-expanded={filterPopoverOpen}
              onClick={() => setFilterPopoverOpen(v => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                advancedFilterCount > 0 || filterPopoverOpen
                  ? 'bg-[#FFE6BE] text-[#813C18] ring-1 ring-inset ring-[#EEAD62]'
                  : 'border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              更多筛选
              {advancedFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#B55328] text-white text-xs leading-none">
                  {advancedFilterCount}
                </span>
              )}
            </button>

            {filterPopoverOpen && (
              <div className="ui-enter w-full min-w-0 basis-full rounded-2xl bg-white shadow-sm ring-1 ring-[#F1D7B9] p-3 space-y-3 lg:absolute lg:left-0 lg:mt-2 lg:w-72 lg:p-5 lg:shadow-lg lg:z-30">
                <div className="flex items-center gap-2">
                  <span className="mr-auto text-sm font-bold text-[#75401F]">
                    高级筛选与显示
                  </span>
                  {advancedFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onFiltersChange({
                          topLimit: 0,
                          minMembers: 0,
                          trend: 'all',
                          compactNumbers: true,
                        })
                      }
                      className="py-2 px-1 text-xs font-semibold text-[#B55328] hover:underline cursor-pointer"
                    >
                      重置
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="关闭更多筛选"
                    onClick={() => {
                      setFilterPopoverOpen(false);
                      filterButtonRef.current?.focus({ preventScroll: true });
                    }}
                    className="grid size-8 place-items-center rounded-full bg-[#FFF3E0] text-[#854421] hover:bg-[#FFE6BE] cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid items-center gap-1.5 min-[375px]:max-lg:grid-cols-[5.5rem_minmax(0,1fr)]">
                    <label htmlFor="rank-top-limit" className="block font-semibold text-ink-secondary">
                      名次截取
                    </label>
                    <select
                      id="rank-top-limit"
                      value={filters.topLimit}
                      onChange={e => onFiltersChange({ topLimit: Number(e.target.value) })}
                      className="w-full min-w-0 min-h-10 px-2 py-2 rounded-lg border border-[#ECD5B9] bg-[#FFFBF5] text-[#542E17] focus:outline-none focus:border-[#D87245] focus:ring-2 focus:ring-[#F7BA6A]/40"
                    >
                      <option value={0}>全部名次</option>
                      <option value={50}>Top 50</option>
                      <option value={100}>Top 100</option>
                      <option value={200}>Top 200</option>
                      <option value={500}>Top 500</option>
                    </select>
                  </div>

                  <div className="grid items-center gap-1.5 min-[375px]:max-lg:grid-cols-[5.5rem_minmax(0,1fr)]">
                    <label htmlFor="rank-min-members" className="block font-semibold text-ink-secondary">
                      最低成员人数
                    </label>
                    <select
                      id="rank-min-members"
                      value={filters.minMembers}
                      onChange={e => onFiltersChange({ minMembers: Number(e.target.value) })}
                      className="w-full min-w-0 min-h-10 px-2 py-2 rounded-lg border border-[#ECD5B9] bg-[#FFFBF5] text-[#542E17] focus:outline-none focus:border-[#D87245] focus:ring-2 focus:ring-[#F7BA6A]/40"
                    >
                      <option value={0}>不限人数</option>
                      <option value={10}>人数 ≥ 10</option>
                      <option value={20}>人数 ≥ 20</option>
                      <option value={30}>人数 ≥ 30</option>
                      <option value={50}>人数 ≥ 50</option>
                    </select>
                  </div>

                  <div className="grid items-center gap-1.5 min-[375px]:max-lg:grid-cols-[5.5rem_minmax(0,1fr)]">
                    <label htmlFor="rank-trend" className="block font-semibold text-ink-secondary">
                      军队排名升降
                    </label>
                    <select
                      id="rank-trend"
                      value={filters.trend}
                      onChange={e =>
                        onFiltersChange({
                          trend: e.target.value as LeaderboardFilterState['trend'],
                        })
                      }
                      className="w-full min-w-0 min-h-10 px-2 py-2 rounded-lg border border-[#ECD5B9] bg-[#FFFBF5] text-[#542E17] focus:outline-none focus:border-[#D87245] focus:ring-2 focus:ring-[#F7BA6A]/40"
                    >
                      <option value="all">全部走势</option>
                      <option value="up">仅看排名上升 ↑</option>
                      <option value="down">仅看排名下降 ↓</option>
                    </select>
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-border">
                    <span className="font-semibold text-ink-secondary">数值单位格式</span>
                    <button
                      type="button"
                      onClick={() =>
                        onFiltersChange({ compactNumbers: !filters.compactNumbers })
                      }
                      className="px-3 py-2.5 rounded-lg bg-[#FFF1D9] hover:bg-[#FFE6BE] text-[#814219] font-semibold transition cursor-pointer"
                    >
                      {filters.compactNumbers ? '万 / 亿简写' : '精确千分位'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Actions: all secondary outlined (§2.8.a) so 「查询」 stays the sole primary */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenOvertake}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface shadow-xs active:shadow-none transition cursor-pointer"
          >
            <Target className="w-3.5 h-3.5 text-danger-500" />
            赶超测算
          </button>

          <button
            type="button"
            onClick={onOpenPoster}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface shadow-xs active:shadow-none transition cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-warning-600" />
            战报长图
          </button>

          <button
            type="button"
            disabled={exportingExcel}
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-border-strong bg-surface-raised text-ink hover:bg-surface shadow-xs active:shadow-none disabled:opacity-60 transition cursor-pointer"
          >
            {exportingExcel ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-500" />
            ) : (
              <Download className="w-3.5 h-3.5 text-primary-500" />
            )}
            导出 Excel
          </button>
        </div>
      </div>

      {/* Main Data Table / Designed Empty State (§8.4) */}
      {pageItems.length === 0 && !pinnedMyItem ? (
        <div className="py-16 px-6 text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-surface flex items-center justify-center">
            <Search className="w-5 h-5 text-neutral-400" />
          </div>
          <p className="mt-4 text-base font-semibold text-ink">未找到符合条件的军队</p>
          <p className="mt-1 text-sm text-ink-muted">
            {filters.onlyFavorites
              ? '你关注的军队不在当前查询范围内，或尚未关注任何军队。'
              : '请尝试放宽筛选条件或更换搜索关键词。'}
          </p>
          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold border border-border-strong bg-surface-raised text-ink hover:bg-surface shadow-xs transition cursor-pointer"
            >
              重置筛选条件
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 手机端（<768px）：极简圆角卡片列表 + 快捷排序条 */}
          <div className="md:hidden bg-surface/65 px-3 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-0.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { col: primarySortCol, label: primaryColLabel },
                    { col: 'rank_change' as SortColumn, label: '排名上升' },
                    ...(rankingMode !== 'total'
                      ? [{ col: 'total_contribution' as SortColumn, label: '总贡献' }]
                      : [{ col: 'growth' as SortColumn, label: growthLabel }]),
                    { col: 'members_num' as SortColumn, label: '人数' },
                  ] as Array<{ col: SortColumn; label: string }>
                ).map(opt => {
                  const active = sortBy === opt.col;
                  return (
                    <button
                      key={opt.col}
                      type="button"
                      onClick={() => onSortChange(opt.col)}
                      className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                        active
                          ? 'bg-accent-100 text-warning-800 ring-1 ring-inset ring-accent-400 font-semibold'
                          : 'bg-surface-raised border border-border text-ink-secondary'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active &&
                        (sortDir === 'desc' ? (
                          <ArrowDown className="w-3 h-3" />
                        ) : (
                          <ArrowUp className="w-3 h-3" />
                        ))}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-ink-muted shrink-0">点卡片看详情</span>
            </div>

            {pinnedMyItem &&
              renderMobileCard(pinnedMyItem.item, pinnedMyItem.boardRank, 0, true)}
            {pageItems.map((item, idx) =>
              renderMobileCard(
                item,
                item.global_rank ?? globalRankMap.get(item.unionId) ?? startIdx + idx + 1,
                idx,
                false
              )
            )}
          </div>

          {/* 桌面 / 平板端（>=768px）：完整橙白相间数据表格 */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-[#FFFBF5] border-b border-[#F5E4CC]">
                <tr>
                  <th className="pl-3.5 pr-1 py-3 w-12 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                    对比
                  </th>
                  <th className="px-2 py-3 w-16 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                    排名
                  </th>
                  <th className="px-3.5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                    军队名称
                  </th>

                  {renderSortHeader(
                    primaryColLabel,
                    primarySortCol,
                    showProgress ? 'left' : 'right',
                    true,
                    `${primaryWidth} px-4`
                  )}

                  {rankingMode === 'total'
                    ? renderSortHeader(growthLabel, 'growth', 'right')
                    : showDailyAvg
                    ? renderSortHeader('日均增长', 'daily_avg', 'right')
                    : null}

                  {rankingMode !== 'total' &&
                    renderSortHeader('军队总贡献', 'total_contribution', 'right')}

                  {renderSortHeader('军队排名上升', 'rank_change', 'center')}
                  {renderSortHeader('人数', 'members_num', 'right')}
                  <th className="px-3.5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-ink-muted whitespace-nowrap">
                    操作
                  </th>
                </tr>
              </thead>

              <tbody>
                {pinnedMyItem && renderRow(pinnedMyItem.item, pinnedMyItem.boardRank, 0, true)}
                {pageItems.map((item, idx) =>
                  renderRow(
                    item,
                    item.global_rank ?? globalRankMap.get(item.unionId) ?? startIdx + idx + 1,
                    idx,
                    false
                  )
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Pagination Bar (默认 25 条/页) */}
      <div className="px-5 py-3.5 bg-neutral-50 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-secondary">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            共 <span className="font-semibold text-ink">{totalFilteredCount}</span> 支军队，显示{' '}
            {totalFilteredCount === 0
              ? '0'
              : `${startIdx + 1} - ${Math.min(startIdx + pageSize, totalFilteredCount)}`}
          </span>
          <select
            value={pageSize}
            onChange={e => handlePageSizeSelect(Number(e.target.value))}
            className="px-2.5 py-1 rounded-md border border-border-strong bg-surface-raised text-xs font-semibold text-ink"
          >
            <option value={25}>25 条/页</option>
            <option value={50}>50 条/页</option>
            <option value={100}>100 条/页</option>
            <option value={200}>200 条/页</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 tabular-nums">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => handlePageSelect(1)}
            className="px-2.5 py-1.5 rounded-md border border-border-strong bg-surface-raised hover:bg-surface disabled:opacity-40 font-semibold text-ink-secondary cursor-pointer"
          >
            首页
          </button>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => handlePageSelect(page - 1)}
            className="p-1.5 rounded-md border border-border-strong bg-surface-raised hover:bg-surface disabled:opacity-40 text-ink-secondary cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="hidden sm:inline-flex items-center gap-1">
            {pageNumbers.map((p, idx) =>
              p === 'ellipsis' ? (
                <span
                  key={`el-${idx}`}
                  className="w-8 h-7 inline-flex items-center justify-center text-ink-muted select-none"
                >
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePageSelect(p)}
                  className={`w-8 h-7 rounded-md text-xs font-semibold transition cursor-pointer ${
                    p === page
                      ? 'bg-[#F08C2E] text-white shadow-xs'
                      : 'border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface'
                  }`}
                >
                  {p}
                </button>
              )
            )}
          </div>

          <span className="sm:hidden px-3 font-semibold text-ink">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => handlePageSelect(page + 1)}
            className="p-1.5 rounded-md border border-border-strong bg-surface-raised hover:bg-surface disabled:opacity-40 text-ink-secondary cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => handlePageSelect(totalPages)}
            className="px-2.5 py-1.5 rounded-md border border-border-strong bg-surface-raised hover:bg-surface disabled:opacity-40 font-semibold text-ink-secondary cursor-pointer"
          >
            末页
          </button>
        </div>
      </div>
          </div>
        )}
    </section>
    </div>
  );
}
