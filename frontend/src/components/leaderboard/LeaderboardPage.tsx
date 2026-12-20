import './leaderboard.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  exportFilteredRankExcel,
  fetchRankBoard,
  trackFeature,
  trackFeatureOncePerSession,
  type FetchRankParams,
} from '../../api/client';
import type {
  ChartDataType,
  LatestSnapshotMeta,
  MyUnionBinding,
  RankBoardItem,
  RankBoardResponse,
  RankingMode,
  TimePreset,
} from '../../types/api';
import {
  diffDateDays,
  formatGrowthDaysLabel,
  getCstDateStr,
  getPresetDateRange,
} from '../../utils/format';
import { HeroArtBanner } from '../HeroArtBanner';
import { MyUnionBanner } from '../MyUnionBanner';
import { CompareFloatingBar } from './CompareFloatingBar';
import {
  LeaderboardControls,
  type LeaderboardFilterState,
} from './LeaderboardControls';
import { LeaderboardTable, type SortColumn } from './LeaderboardTable';
import { OvertakeCalculatorModal } from './OvertakeCalculatorModal';
import { PosterModal, type PosterRangeMode } from './PosterModal';
import { SummaryPodium } from './SummaryPodium';

interface LeaderboardPageProps {
  snapshotMeta: LatestSnapshotMeta | null;
  myUnion: MyUnionBinding | null;
  onSyncMyUnionName: (unionId: number, name: string) => void;
  onOpenMyUnionModal: () => void;
  favoriteIds: number[];
  favoriteSet: Set<number>;
  onToggleFavorite: (unionId: number) => void;
  onOpenUnionDetail: (unionId: number) => void;
  onJumpToChart: (unionIds: number[], type?: ChartDataType) => void;
}

interface RankQueryConfig {
  mode: RankingMode;
  preset: TimePreset;
  startDate: string;
  endDate: string;
}

function detectMatchingPreset(
  start: string,
  end: string,
  minDate: string,
  maxDate: string
): TimePreset {
  const candidates: Array<Exclude<TimePreset, 'custom' | 'last_1h'>> = [
    'today',
    'yesterday',
    'this_week',
    'last_week',
    'this_month',
  ];
  for (const preset of candidates) {
    const r = getPresetDateRange(preset, minDate, maxDate);
    if (r.start === start && r.end === end) {
      return preset;
    }
  }
  return 'custom';
}

function buildBaseRankParams(
  cfg: RankQueryConfig,
  maxDate: string,
  refresh: boolean
): FetchRankParams {
  if (cfg.mode === 'total') {
    return { period: 'total', includeNew: true, refresh };
  }
  if (cfg.preset === 'last_1h') {
    return { period: 'last_1h', refresh };
  }
  if (cfg.preset === 'today') {
    return { period: 'today', refresh };
  }
  if (cfg.preset === 'yesterday') {
    return { period: 'daily', date: cfg.startDate, refresh };
  }
  if (cfg.preset === 'this_week') {
    return { period: 'this_week', refresh };
  }
  if (cfg.preset === 'last_week') {
    return { period: 'weekly', date: cfg.startDate, refresh };
  }
  if (cfg.preset === 'this_month') {
    return { period: 'monthly', month: cfg.startDate.slice(0, 7), refresh };
  }
  if (cfg.startDate === cfg.endDate) {
    if (cfg.startDate === maxDate) {
      return { period: 'today', refresh };
    }
    return { period: 'daily', date: cfg.startDate, refresh };
  }
  return {
    period: 'custom',
    startDate: cfg.startDate,
    endDate: cfg.endDate,
    refresh,
  };
}

function isSameQueryConfig(a: RankQueryConfig, b: RankQueryConfig): boolean {
  if (a.mode !== b.mode) return false;
  if (a.mode === 'total') return true;
  if (a.preset === 'last_1h' || b.preset === 'last_1h') {
    return a.preset === b.preset;
  }
  return a.preset === b.preset && a.startDate === b.startDate && a.endDate === b.endDate;
}

export function LeaderboardPage({
  snapshotMeta,
  myUnion,
  onSyncMyUnionName,
  onOpenMyUnionModal,
  favoriteIds,
  favoriteSet,
  onToggleFavorite,
  onOpenUnionDetail,
  onJumpToChart,
}: LeaderboardPageProps) {
  const fallbackMin = '2025-12-21';
  const fallbackMax = useMemo(() => getCstDateStr(0), []);

  const initialQuery = useMemo<RankQueryConfig>(() => {
    const r = getPresetDateRange('this_week', fallbackMin, fallbackMax);
    return {
      mode: 'growth',
      preset: 'this_week',
      startDate: r.start,
      endDate: r.end,
    };
  }, [fallbackMax]);

  // draftQuery：用户正在编辑的条件（修改时不立即查询）
  // committedQuery：点击“查询”后才更新，驱动结果请求与展示
  const [draftQuery, setDraftQuery] = useState<RankQueryConfig>(initialQuery);
  const [committedQuery, setCommittedQuery] = useState<RankQueryConfig>(initialQuery);
  const [querySeq, setQuerySeq] = useState<number>(0);

  const userModifiedDraftRef = useRef<boolean>(false);
  const syncedSnapshotMetaRef = useRef<boolean>(false);
  const forceRefreshRef = useRef<boolean>(false);

  const [sortBy, setSortBy] = useState<SortColumn>('growth');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [filters, setFilters] = useState<LeaderboardFilterState>({
    search: '',
    topLimit: 0,
    minMembers: 0,
    hideZero: false,
    trend: 'all',
    onlyFavorites: false,
    pinMyUnion: true,
    compactNumbers: true,
  });

  // 搜索框防抖，避免每次敲字立即请求后端
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const [boardData, setBoardData] = useState<RankBoardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [tableCollapsed, setTableCollapsed] = useState<boolean>(false);

  // 分页默认每页 25 条（后端 PostgreSQL 真分页）
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [highlightedUnionId, setHighlightedUnionId] = useState<number | null>(null);
  const pendingScrollUnionIdRef = useRef<number | null>(null);

  // 跨页多选对比缓存
  const [selectedCompareMap, setSelectedCompareMap] = useState<Map<number, RankBoardItem>>(
    () => new Map()
  );
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);
  const [posterOpen, setPosterOpen] = useState<boolean>(false);
  const [overtakeOpen, setOvertakeOpen] = useState<boolean>(false);
  const [overtakeInitialId, setOvertakeInitialId] = useState<number | null>(null);

  const minDate = boardData?.meta.minDate || snapshotMeta?.minDate || fallbackMin;
  const maxDate = boardData?.meta.maxDate || snapshotMeta?.maxDate || fallbackMax;
  const syncedMetaSource = snapshotMeta || boardData?.meta || null;

  // 首次同步数据库真实日期边界（仅当用户尚未手动修改条件时）
  useEffect(() => {
    if (!syncedMetaSource || syncedSnapshotMetaRef.current) return;
    syncedSnapshotMetaRef.current = true;
    if (userModifiedDraftRef.current) return;

    const synced = getPresetDateRange(
      'this_week',
      syncedMetaSource.minDate,
      syncedMetaSource.maxDate
    );
    const nextCfg: RankQueryConfig = {
      mode: 'growth',
      preset: 'this_week',
      startDate: synced.start,
      endDate: synced.end,
    };
    setDraftQuery(nextCfg);
    setCommittedQuery(nextCfg);
  }, [syncedMetaSource]);

  // 编辑草稿：切换排名方式（不自动发请求，同时自动收起旧表格）
  const handleDraftModeChange = (nextMode: RankingMode) => {
    userModifiedDraftRef.current = true;
    setTableCollapsed(true);
    setDraftQuery(prev => ({ ...prev, mode: nextMode }));
  };

  // 编辑草稿：点击快捷时间按钮（不自动发请求，同时自动收起旧表格）
  const handleSelectDraftPreset = (preset: TimePreset) => {
    userModifiedDraftRef.current = true;
    setTableCollapsed(true);
    if (preset === 'custom') {
      setDraftQuery(prev => ({ ...prev, preset }));
      return;
    }
    const range = getPresetDateRange(preset, minDate, maxDate);
    setDraftQuery(prev => ({
      ...prev,
      preset,
      startDate: range.start,
      endDate: range.end,
    }));
  };

  // 编辑草稿：拖动日历滑动条（不自动发请求，同时自动收起旧表格）
  const handleDraftRangeChange = useCallback(
    (start: string, end: string) => {
      userModifiedDraftRef.current = true;
      setTableCollapsed(true);
      const matched = detectMatchingPreset(start, end, minDate, maxDate);
      setDraftQuery(prev => ({
        ...prev,
        preset: prev.preset === 'custom' ? 'custom' : matched,
        startDate: start,
        endDate: end,
      }));
    },
    [minDate, maxDate]
  );

  // 点击「查询」按钮：正式提交当前条件并自动展开表格
  const handleSubmitQuery = () => {
    setTableCollapsed(false);
    setCommittedQuery(draftQuery);
    setSortBy(draftQuery.mode === 'total' ? 'total_contribution' : 'growth');
    setSortDir('desc');
    setPage(1);
    setQuerySeq(s => s + 1);
  };

  // 点击强制刷新按钮：跳过缓存重新拉取当前页最新结果并展开表格
  const handleForceRefresh = () => {
    setTableCollapsed(false);
    forceRefreshRef.current = true;
    setQuerySeq(s => s + 1);
  };

  const hasPendingChanges = !isSameQueryConfig(draftQuery, committedQuery);
  const favoriteIdsKey = favoriteIds.join(',');

  // 向 FastAPI 发起数据库真分页请求
  useEffect(() => {
    // 若开启“只看关注”但尚未关注任何军队，直接返回空页避免查全服
    if (filters.onlyFavorites && favoriteIds.length === 0) {
      setBoardData(prev =>
        prev
          ? {
              ...prev,
              items: [],
              pagination: { page: 1, pageSize, totalFilteredCount: 0, totalPages: 1 },
            }
          : prev
      );
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const shouldRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;

    const baseParams = buildBaseRankParams(committedQuery, maxDate, shouldRefresh);
    const reqParams: FetchRankParams = {
      ...baseParams,
      page,
      pageSize,
      sortBy,
      sortDir,
      search: debouncedSearch || undefined,
      minMembers: filters.minMembers,
      hideZero: filters.hideZero,
      trend: filters.trend,
      topLimit: filters.topLimit || undefined,
      unionIds: filters.onlyFavorites ? favoriteIds : undefined,
      myUnionId: myUnion?.unionId ?? null,
    };

    fetchRankBoard(reqParams, controller.signal)
      .then(data => {
        setBoardData(data);
        if (pendingScrollUnionIdRef.current !== null) {
          const targetUid = pendingScrollUnionIdRef.current;
          pendingScrollUnionIdRef.current = null;
          window.setTimeout(() => {
            const elId =
              window.innerWidth < 768 ? `rank-card-${targetUid}` : `rank-row-${targetUid}`;
            document.getElementById(elId)?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }, 100);
        }
      })
      .catch(err => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : '加载排行榜失败');
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [
    committedQuery.mode,
    committedQuery.preset,
    committedQuery.startDate,
    committedQuery.endDate,
    querySeq,
    page,
    pageSize,
    sortBy,
    sortDir,
    debouncedSearch,
    filters.minMembers,
    filters.hideZero,
    filters.trend,
    filters.topLimit,
    filters.onlyFavorites,
    favoriteIdsKey,
    myUnion?.unionId,
  ]);

  // 自动同步我的军队名称
  useEffect(() => {
    const found = boardData?.myUnionItem;
    if (myUnion && found && found.name && found.name !== myUnion.name) {
      onSyncMyUnionName(myUnion.unionId, found.name);
    }
  }, [myUnion, boardData?.myUnionItem, onSyncMyUnionName]);

  // 计算当前结果的增长列标题（支持 1小时增长 / X天增长）
  const hours = committedQuery.mode === 'growth' && committedQuery.preset.match(/^last_(\d+)h$/)?.[1];
  const isHourlyPreset = Boolean(hours);
  const growthDays = useMemo(() => {
    if (isHourlyPreset) return 0;
    if (committedQuery.mode === 'total') {
      return Math.max(1, Math.ceil(boardData?.meta.dayCount ?? 1));
    }
    return Math.max(1, diffDateDays(committedQuery.startDate, committedQuery.endDate) + 1);
  }, [isHourlyPreset, committedQuery, boardData?.meta.dayCount]);

  const growthLabel = hours ? `${hours}小时增长` : formatGrowthDaysLabel(growthDays);
  const showDailyAvg = !isHourlyPreset && growthDays > 1 && committedQuery.mode === 'growth';

  const pageItems = boardData?.items ?? [];
  const topThree = useMemo(
    () => boardData?.topThree ?? pageItems.slice(0, 3),
    [boardData?.topThree, pageItems]
  );
  const totalFilteredCount = boardData?.pagination?.totalFilteredCount ?? pageItems.length;

  const globalRankMap = useMemo(() => {
    const map = new Map<number, number>();
    pageItems.forEach((item, idx) => {
      map.set(item.unionId, item.global_rank ?? (page - 1) * pageSize + idx + 1);
    });
    if (boardData?.myUnionItem) {
      map.set(
        boardData.myUnionItem.unionId,
        boardData.myUnionItem.global_rank ?? boardData.myUnionItem.today_rank
      );
    }
    return map;
  }, [pageItems, boardData?.myUnionItem, page, pageSize]);

  const myUnionInfo = useMemo(() => {
    const item = boardData?.myUnionItem ?? null;
    if (!item) return { item: null, boardRank: null };
    return { item, boardRank: item.global_rank ?? item.today_rank };
  }, [boardData?.myUnionItem]);

  const pinnedMyItem = useMemo(() => {
    if (!filters.pinMyUnion || !myUnionInfo.item || !myUnionInfo.boardRank) return null;
    return { item: myUnionInfo.item, boardRank: myUnionInfo.boardRank };
  }, [filters.pinMyUnion, myUnionInfo]);

  const handleSortChange = (col: SortColumn) => {
    if (sortBy === col) {
      setSortDir(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'today_rank' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleFiltersChange = (patch: Partial<LeaderboardFilterState>) => {
    if (patch.onlyFavorites === true && !filters.onlyFavorites) {
      trackFeatureOncePerSession('ui:filter_favorites', `${favoriteIds.length}支关注`);
    }
    setFilters(prev => ({ ...prev, ...patch }));
    if (
      patch.search !== undefined ||
      patch.topLimit !== undefined ||
      patch.minMembers !== undefined ||
      patch.hideZero !== undefined ||
      patch.trend !== undefined ||
      patch.onlyFavorites !== undefined
    ) {
      setPage(1);
    }
  };

  const handleLocateMyUnion = useCallback(() => {
    if (!myUnion || !boardData) return;
    setTableCollapsed(false);
    const filteredIdx = boardData.myUnionFilteredIndex;
    if (filteredIdx !== null && filteredIdx !== undefined && filteredIdx >= 0) {
      const targetPage = Math.floor(filteredIdx / pageSize) + 1;
      setHighlightedUnionId(myUnion.unionId);
      window.setTimeout(() => setHighlightedUnionId(null), 3000);
      if (targetPage !== page) {
        pendingScrollUnionIdRef.current = myUnion.unionId;
        setPage(targetPage);
      } else {
        window.setTimeout(() => {
          const elId =
            window.innerWidth < 768
              ? `rank-card-${myUnion.unionId}`
              : `rank-row-${myUnion.unionId}`;
          document.getElementById(elId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 60);
      }
      return;
    }

    // 当前筛选条件隐藏了我军时，自动重置筛选并跳到我军所在页
    const globalRank = boardData.myUnionItem?.global_rank;
    setFilters(prev => ({
      ...prev,
      search: '',
      topLimit: 0,
      minMembers: 0,
      hideZero: false,
      trend: 'all',
      onlyFavorites: false,
    }));
    setHighlightedUnionId(myUnion.unionId);
    window.setTimeout(() => setHighlightedUnionId(null), 3000);
    pendingScrollUnionIdRef.current = myUnion.unionId;
    if (globalRank && globalRank > 0) {
      setPage(Math.floor((globalRank - 1) / pageSize) + 1);
    } else {
      setPage(1);
    }
  }, [myUnion, boardData, pageSize, page]);

  const handleToggleCompare = (unionId: number) => {
    setSelectedCompareMap(prev => {
      const next = new Map(prev);
      if (next.has(unionId)) {
        next.delete(unionId);
      } else if (next.size < 10) {
        const found =
          pageItems.find(i => i.unionId === unionId) ||
          (boardData?.myUnionItem?.unionId === unionId ? boardData.myUnionItem : undefined);
        if (found) next.set(unionId, found);
      }
      return next;
    });
  };

  const selectedCompareIds = useMemo(
    () => new Set(selectedCompareMap.keys()),
    [selectedCompareMap]
  );
  const selectedCompareItems = useMemo(
    () => Array.from(selectedCompareMap.values()),
    [selectedCompareMap]
  );

  // 战报长图按需从后端拉取 Top N 或「定位到我军周边 N 条」（支持 10/20/30/50）
  const fetchPosterItems = useCallback(
    async (
      topN: number,
      rangeMode: PosterRangeMode = 'top',
      signal?: AbortSignal
    ): Promise<RankBoardItem[]> => {
      if (rangeMode === 'top' && filters.onlyFavorites && favoriteIds.length === 0) return [];
      const baseParams = buildBaseRankParams(committedQuery, maxDate, false);

      if (rangeMode === 'around_my' && myUnion) {
        if (!boardData) return [];
        // 优先在当前筛选结果中定位；若我军被当前筛选隐藏，则回退在全服当前榜中定位我军周边
        const hasFilteredIdx =
          boardData.myUnionFilteredIndex !== null &&
          boardData.myUnionFilteredIndex !== undefined &&
          boardData.myUnionFilteredIndex >= 0;
        const myRank1Based = boardData.myUnionItem?.global_rank ?? null;
        if (!hasFilteredIdx && !myRank1Based) return [];

        const useFilters = hasFilteredIdx;
        const targetIdx = hasFilteredIdx
          ? (boardData.myUnionFilteredIndex as number)
          : Math.max(0, (myRank1Based as number) - 1);
        const totalCnt = hasFilteredIdx
          ? (boardData.pagination?.totalFilteredCount ?? boardData.items.length)
          : Math.max(myRank1Based ?? topN, boardData.summary.totalUnions ?? 2000);

        const startOffset = Math.max(
          0,
          Math.min(targetIdx - Math.floor(topN / 2), Math.max(0, totalCnt - topN))
        );
        const p1 = Math.floor(startOffset / topN) + 1;
        const p2 = Math.floor((startOffset + topN - 1) / topN) + 1;

        const commonParams: FetchRankParams = {
          ...baseParams,
          pageSize: topN,
          sortBy,
          sortDir,
          myUnionId: myUnion.unionId,
          ...(useFilters
            ? {
                search: debouncedSearch || undefined,
                minMembers: filters.minMembers,
                hideZero: filters.hideZero,
                trend: filters.trend,
                topLimit: filters.topLimit || undefined,
                unionIds: filters.onlyFavorites ? favoriteIds : undefined,
              }
            : {}),
        };

        const pagesToFetch = p2 !== p1 ? [p1, p2] : [p1];
        const responses = await Promise.all(
          pagesToFetch.map(p => fetchRankBoard({ ...commonParams, page: p }, signal))
        );
        const merged = responses.flatMap(r => r.items);
        const sliceStart = startOffset - (p1 - 1) * topN;
        return merged.slice(sliceStart, sliceStart + topN);
      }

      const res = await fetchRankBoard(
        {
          ...baseParams,
          page: 1,
          pageSize: topN,
          sortBy,
          sortDir,
          search: debouncedSearch || undefined,
          minMembers: filters.minMembers,
          hideZero: filters.hideZero,
          trend: filters.trend,
          topLimit: filters.topLimit || undefined,
          unionIds: filters.onlyFavorites ? favoriteIds : undefined,
        },
        signal
      );
      return res.items;
    },
    [
      committedQuery,
      maxDate,
      sortBy,
      sortDir,
      debouncedSearch,
      filters.minMembers,
      filters.hideZero,
      filters.trend,
      filters.topLimit,
      filters.onlyFavorites,
      favoriteIds,
      myUnion,
      boardData,
    ]
  );

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const baseParams = buildBaseRankParams(committedQuery, maxDate, false);
      await exportFilteredRankExcel({
        ...baseParams,
        subBoard: 'contribution',
        sortBy,
        sortDir,
        search: filters.search.trim() || undefined,
        minMembers: filters.minMembers,
        hideZero: filters.hideZero,
        trend: filters.trend,
        limit: filters.topLimit || undefined,
        unionIds: filters.onlyFavorites ? favoriteIds : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出 Excel 失败');
    } finally {
      setExportingExcel(false);
    }
  };

  // 为赶超测算弹窗提供初始候选池（Top3 + 我军 + 当前页）
  const overtakeSeedItems = useMemo(() => {
    const map = new Map<number, RankBoardItem>();
    for (const item of topThree) map.set(item.unionId, item);
    if (boardData?.myUnionItem) map.set(boardData.myUnionItem.unionId, boardData.myUnionItem);
    for (const item of pageItems) map.set(item.unionId, item);
    return Array.from(map.values());
  }, [topThree, boardData?.myUnionItem, pageItems]);

  return (
    <div className="space-y-6 pb-16">
      {/* 0. Naive-UI 风格扁平波普创意插画横幅 */}
      <HeroArtBanner meta={snapshotMeta} />

      {/* 1. 已绑定我军速览条 */}
      <MyUnionBanner
        myUnion={myUnion}
        myItem={myUnionInfo.item}
        myBoardRank={myUnionInfo.boardRank}
        rankingMode={committedQuery.mode}
        growthLabel={growthLabel}
        onOpenBindModal={onOpenMyUnionModal}
        onLocateInTable={handleLocateMyUnion}
        onOpenDetail={onOpenUnionDetail}
        onJumpToChart={id => onJumpToChart([id])}
        onOpenOvertake={id => {
          trackFeature('ui:overtake', `#${id}`);
          setOvertakeInitialId(id);
          setOvertakeOpen(true);
        }}
      />

      {/* 2. 核心控制面板：按总贡献排名 / 贡献增长排名（含近1小时、周期与日历滑动条）+ 查询按钮 */}
      <LeaderboardControls
        draftMode={draftQuery.mode}
        onDraftModeChange={handleDraftModeChange}
        draftPreset={draftQuery.preset}
        onSelectDraftPreset={handleSelectDraftPreset}
        draftStart={draftQuery.startDate}
        draftEnd={draftQuery.endDate}
        onDraftRangeChange={handleDraftRangeChange}
        hasPendingChanges={hasPendingChanges}
        onSubmitQuery={handleSubmitQuery}
        minDate={minDate}
        maxDate={maxDate}
        meta={boardData?.meta ?? null}
        loading={loading}
        onRefresh={handleForceRefresh}
      />

      {/* 错误提示（翻转对比度 + 左侧色条 §5.6.1 / §8.2） */}
      {error && (
        <div className="rounded-lg bg-danger-100 border-l-4 border-danger-500 px-4 py-3 flex items-center gap-2.5 text-sm text-danger-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. Loading / 领奖台与主排行榜表格 */}
      {loading && !boardData ? (
        <div className="card-raised py-24 flex flex-col items-center justify-center gap-3 text-ink-muted">
          <Loader2 className="w-7 h-7 animate-spin text-primary-500" />
          <div className="text-sm font-semibold text-ink">正在加载排行榜数据...</div>
          <div className="text-xs text-ink-muted">PostgreSQL 数据库真分页 · 仅拉取当前页</div>
        </div>
      ) : boardData ? (
        <div
          className={`space-y-6 transition-opacity duration-200 ${
            loading ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {/* 精简亮点条（排名上升最多 & 扩编最多） */}
          <SummaryPodium
            summary={boardData.summary}
            onSelectUnion={onOpenUnionDetail}
          />

          {/* 主排行榜卡片（可手动/联动收缩，桌面端淡橙白表格 / 手机端圆角卡片） */}
          <LeaderboardTable
            items={pageItems}
            serverPaginated
            collapsed={tableCollapsed}
            onToggleCollapse={() => setTableCollapsed(v => !v)}
            hasPendingChanges={hasPendingChanges}
            showProgress={!isHourlyPreset}
            primaryMaxOverride={
              committedQuery.mode === 'total' || isHourlyPreset
                ? boardData.primaryMax
                : 140000 * growthDays
            }
            globalRankMap={globalRankMap}
            pinnedMyItem={pinnedMyItem}
            totalFilteredCount={totalFilteredCount}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={s => {
              setPageSize(s);
              setPage(1);
            }}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
            rankingMode={committedQuery.mode}
            growthLabel={growthLabel}
            showDailyAvg={showDailyAvg}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            favoriteCount={favoriteIds.length}
            hasMyUnion={Boolean(myUnion)}
            myUnionId={myUnion?.unionId ?? null}
            favoriteSet={favoriteSet}
            selectedCompareIds={selectedCompareIds}
            highlightedUnionId={highlightedUnionId}
            exportingExcel={exportingExcel}
            onToggleFavorite={onToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onOpenDetail={onOpenUnionDetail}
            onJumpToChart={id => onJumpToChart([id])}
            onExportExcel={handleExportExcel}
            onOpenPoster={() => {
              trackFeature('ui:poster', boardData?.meta.dateRange || undefined);
              setPosterOpen(true);
            }}
            onOpenOvertake={() => {
              trackFeature('ui:overtake', myUnion ? `#${myUnion.unionId}` : '排行榜入口');
              setOvertakeInitialId(myUnion?.unionId ?? null);
              setOvertakeOpen(true);
            }}
          />
        </div>
      ) : null}

      {/* 多选对比悬浮栏 */}
      <CompareFloatingBar
        selectedItems={selectedCompareItems}
        onRemove={id => handleToggleCompare(id)}
        onClear={() => setSelectedCompareMap(new Map())}
        onCompare={(ids, type) => {
          setSelectedCompareMap(new Map());
          onJumpToChart(ids, type);
        }}
      />

      {/* 赶超预测弹窗 */}
      <OvertakeCalculatorModal
        open={overtakeOpen}
        items={overtakeSeedItems}
        initialUnionId={overtakeInitialId}
        onClose={() => setOvertakeOpen(false)}
      />

      {/* 战报长图导出弹窗 */}
      <PosterModal
        open={posterOpen}
        items={pageItems}
        fetchPosterItems={fetchPosterItems}
        globalRankMap={globalRankMap}
        rankingMode={committedQuery.mode}
        growthLabel={growthLabel}
        dateRange={boardData?.meta.dateRange ?? ''}
        myUnionId={myUnion?.unionId ?? null}
        myUnionName={myUnionInfo.item?.name || myUnion?.name}
        onOpenBindMyUnion={onOpenMyUnionModal}
        onClose={() => setPosterOpen(false)}
      />
    </div>
  );
}
