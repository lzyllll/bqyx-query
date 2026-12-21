import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import {
  Activity,
  AlertCircle,
  ChevronDown,
  Clock,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Monitor,
  PieChart,
  RefreshCw,
  Search,
  Smartphone,
  Snowflake,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fetchAnalyticsOverview } from '../../api/client';
import type { AnalyticsOverviewResponse } from '../../types/api';
import './analytics.css';
import { TopWaveNotch } from '../AmbientMilkTeaBg';
import { AnalyticsPopOutArt, HangingBookmark } from './AnalyticsHeroArt';

interface AnalyticsPageProps {
  active: boolean;
  onOpenUnionDetail?: (unionId: number) => void;
}

const RANGE_OPTIONS: Array<{ days: number; label: string }> = [
  { days: 7, label: '近 7 天' },
  { days: 30, label: '近 30 天' },
  { days: 90, label: '近 90 天' },
  { days: 0, label: '全部时间' },
];

const CATEGORY_COLORS: Record<string, string> = {
  排行榜查询: '#AF5024',
  趋势图分析: '#EE9A36',
  军团探索: '#68371F',
  互动工具: '#CC6755',
  数据导出: '#9C7290',
  其他功能: '#7D5A44',
};

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  排行榜查询: 'bg-[#FFE6A7] text-[#76411B]',
  趋势图分析: 'bg-[#F5E4CE] text-[#76411B]',
  军团探索: 'bg-[#FFF0CC] text-[#8F5300]',
  互动工具: 'bg-[#FFE2D6] text-[#92361E]',
  数据导出: 'bg-[#F3E6E8] text-[#76411B]',
};

const KEYWORD_PILL_STYLES = [
  'bg-[#FFE2D6] text-[#92361E]',
  'bg-[#FFE6A7] text-[#76411B]',
  'bg-[#FFF0CC] text-[#8F5300]',
  'bg-[#F5E4CE] text-[#76411B]',
];

const MEDAL_BADGE_STYLES = [
  'bg-[#FFA93A] text-[#4A2E1B]',
  'bg-[#E2DFD7] text-[#4A2E1B]',
  'bg-[#E69A6B] text-white',
];

function useEChart(option: echarts.EChartsOption | null, active: boolean) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !active || !option) return;

    if (!chartRef.current) {
      chartRef.current = echarts.init(el);
    }
    chartRef.current.setOption(option, true);
    chartRef.current.resize();

    const handleResize = () => chartRef.current?.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [option, active]);

  useEffect(() => {
    return () => {
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  return containerRef;
}

export function AnalyticsPage({ active, onOpenUnionDetail }: AnalyticsPageProps) {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AnalyticsOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllFeatures, setShowAllFeatures] = useState<boolean>(false);
  const [openDrawers, setOpenDrawers] = useState<{
    periods: boolean;
    cold: boolean;
    live: boolean;
  }>({ periods: false, cold: false, live: false });

  const toggleDrawer = (key: 'periods' | 'cold' | 'live') => {
    setOpenDrawers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const loadData = useCallback(
    async (targetDays: number, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAnalyticsOverview(targetDays, signal);
        setData(res);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : '加载使用统计失败');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    void loadData(days, ctrl.signal);
    return () => ctrl.abort();
  }, [active, days, loadData]);

  // 1. 每日访问趋势图（柱状操作数 + 折线独立访客）
  const dailyOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!data) return null;
    const dates = data.dailyTrend.map(d => d.date.slice(5));
    const events = data.dailyTrend.map(d => d.events);
    const visitors = data.dailyTrend.map(d => d.visitors);
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#FFFDF8',
        borderColor: '#F3D6A4',
        textStyle: { color: '#4A2E1B', fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: '#7D5A44', fontSize: 12 },
      },
      grid: { left: 40, right: 36, top: 55, bottom: 26 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#F0DFC8' } },
        axisLabel: { color: '#8C6B53', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: '次数',
          minInterval: 1,
          nameTextStyle: { color: '#9E7D65', fontSize: 11 },
          splitLine: { lineStyle: { color: '#F8EFE2', type: 'dashed' } },
          axisLabel: { color: '#8C6B53', fontSize: 11 },
        },
        {
          type: 'value',
          name: '访客',
          minInterval: 1,
          nameTextStyle: { color: '#9E7D65', fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: '#8C6B53', fontSize: 11 },
        },
      ],
      series: [
        {
          name: '查询 / 操作次数',
          type: 'bar',
          barMaxWidth: 22,
          itemStyle: { color: '#F3AE4B', borderRadius: [6, 6, 0, 0] },
          data: events,
        },
        {
          name: '独立访客 (UV)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          lineStyle: { color: '#793A1E', width: 2.6 },
          itemStyle: { color: '#793A1E', borderColor: '#FFFFFF', borderWidth: 1.5 },
          data: visitors,
        },
      ],
    };
  }, [data]);

  // 2. 五大功能模块占比环形图
  const categoryOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!data) return null;
    const pieData =
      data.categoryBreakdown.length > 0
        ? data.categoryBreakdown.map(c => ({
            name: c.category,
            value: c.events,
            itemStyle: { color: CATEGORY_COLORS[c.category] || '#7D5A44' },
          }))
        : [{ name: '暂无数据', value: 1, itemStyle: { color: '#F2E5D0' } }];

    return {
      tooltip: {
        trigger: 'item',
        formatter:
          data.categoryBreakdown.length > 0 ? '{b}<br/><b>{c}</b> 次（{d}%）' : '暂无使用记录',
        backgroundColor: '#FFFDF8',
        borderColor: '#F3D6A4',
        textStyle: { color: '#4A2E1B', fontSize: 12 },
      },
      title: {
        text: data.kpi.totalEvents.toLocaleString(),
        subtext: '总计次数',
        left: 'center',
        top: '30%',
        textStyle: { fontSize: 20, fontWeight: 700, color: '#4A2E1B' },
        subtextStyle: { fontSize: 11, color: '#8C6B53' },
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: '#6E4F3A', fontSize: 11 },
      },
      series: [
        {
          type: 'pie',
          radius: ['50%', '71%'],
          center: ['50%', '40%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#FFFFFF', borderWidth: 2.5, borderRadius: 6 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 5 },
          data: pieData,
        },
      ],
    };
  }, [data]);

  // 3. 功能热度 Top 10 横向柱状图
  const topFeatureOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!data) return null;
    const top10 = data.featureRanking.slice(0, 10).reverse();
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#FFFDF8',
        borderColor: '#F3D6A4',
        textStyle: { color: '#4A2E1B', fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const first = arr[0] as { dataIndex?: number } | undefined;
          const item = first?.dataIndex !== undefined ? top10[first.dataIndex] : undefined;
          if (!item) return '';
          return `${item.featureName}<br/>使用次数：<b>${item.events}</b> 次<br/>独立访客：<b>${item.uniqueVisitors}</b> 人`;
        },
      },
      grid: { left: 132, right: 44, top: 8, bottom: 18 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#F8EFE2', type: 'dashed' } },
        axisLabel: { color: '#8C6B53', fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: top10.map(f => f.featureName),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#4A2E1B', fontSize: 12, width: 122, overflow: 'truncate' },
      },
      series: [
        {
          name: '使用次数',
          type: 'bar',
          barMaxWidth: 16,
          label: {
            show: true,
            position: 'right',
            color: '#6E4F3A',
            fontSize: 11,
            fontWeight: 600,
            formatter: '{c}',
          },
          data: top10.map(f => ({
            value: f.events,
            itemStyle: {
              color: CATEGORY_COLORS[f.category] || '#AF5024',
              borderRadius: [0, 6, 6, 0],
            },
          })),
        },
      ],
    };
  }, [data]);

  // 4. 24 小时活跃分布柱状图
  const peakHour = useMemo(() => {
    if (!data || data.hourlyDistribution.length === 0) return null;
    const best = data.hourlyDistribution.reduce(
      (acc, cur) => (cur.events > acc.events ? cur : acc),
      data.hourlyDistribution[0]
    );
    return best.events > 0 ? best : null;
  }, [data]);

  const hourlyOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!data) return null;
    const maxVal = peakHour?.events ?? 0;
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: '{b}<br/>活跃操作：<b>{c}</b> 次',
        backgroundColor: '#FFFDF8',
        borderColor: '#F3D6A4',
        textStyle: { color: '#4A2E1B', fontSize: 12 },
      },
      grid: { left: 36, right: 16, top: 18, bottom: 26 },
      xAxis: {
        type: 'category',
        data: data.hourlyDistribution.map(h => `${String(h.hour).padStart(2, '0')}时`),
        axisLine: { lineStyle: { color: '#F0DFC8' } },
        axisLabel: { color: '#8C6B53', fontSize: 10, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#F8EFE2', type: 'dashed' } },
        axisLabel: { color: '#8C6B53', fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 16,
          data: data.hourlyDistribution.map(h => ({
            value: h.events,
            itemStyle: {
              color: maxVal > 0 && h.events === maxVal ? '#953D1C' : '#FFA93A',
              borderRadius: [6, 6, 0, 0],
            },
          })),
        },
      ],
    };
  }, [data, peakHour]);

  const dailyRef = useEChart(dailyOption, active);
  const categoryRef = useEChart(categoryOption, active);
  const topFeatureRef = useEChart(topFeatureOption, active);
  const hourlyRef = useEChart(hourlyOption, active);

  // 使用服务端的北京时间，全部历史模式下今天还没有操作时可能没有对应行。
  const today = data?.dailyTrend.find(point => point.date === data.generatedAt.slice(0, 10));
  const todayVisitors = today?.visitors ?? 0;

  const parseUnionIdFromLabel = (label: string): number | null => {
    const m = label.match(/#(\d+)/);
    return m ? Number(m[1]) : null;
  };

  const coveragePct =
    data && data.kpi.totalCatalogFeatures > 0
      ? Math.round((data.kpi.activeFeaturesCount / data.kpi.totalCatalogFeatures) * 100)
      : 0;

  return (
    <div className="space-y-4 sm:space-y-5 pb-14">
      <section className="stats-banner relative flex items-center justify-between gap-3 rounded-[26px] sm:rounded-tl-[48px] px-4 py-5 sm:px-8">
        <div className="space-y-3">
          <div className="flex items-center gap-x-4 gap-y-1 flex-wrap">
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#4A2E1B]">
              功能使用统计
            </h2>
            {data && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#785029] tabular-nums">
                <Clock size={14} />更新于 {data.generatedAt}
              </span>
            )}
          </div>
          <div className="flex items-center flex-wrap gap-2.5">
            <div className="inline-flex rounded-full bg-[#FFFAEB] p-1 shadow-inner">
              {RANGE_OPTIONS.map(opt => (
                <button
                  key={opt.days}
                  type="button"
                  aria-pressed={days === opt.days}
                  onClick={() => setDays(opt.days)}
                  className={`px-2 sm:px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                    days === opt.days
                      ? 'bg-[#80421D] text-white shadow-sm'
                      : 'text-[#754B2E] hover:bg-[#FFE8B6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="刷新统计"
              onClick={() => void loadData(days)}
              disabled={loading}
              className="absolute top-4 right-4 sm:static inline-flex items-center gap-1.5 p-2.5 sm:px-4 rounded-full text-xs font-bold bg-white text-[#80421D] shadow-sm hover:bg-[#FFFBF2] transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">刷新</span>
            </button>
          </div>
        </div>
        <div className="hidden md:block"><AnalyticsPopOutArt /></div>
      </section>

      {error && (
        <div className="rounded-2xl bg-[#FFE2D6] border-l-4 border-[#CC6755] px-4 py-3 flex items-center gap-2.5 text-sm text-[#92361E]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-tl-[44px] rounded-tr-[24px] rounded-b-[24px] bg-[#FFF8EB] py-24 flex flex-col items-center justify-center gap-3 text-[#7D5A44]">
          <Loader2 className="w-7 h-7 animate-spin text-[#F08C2E]" />
          <div className="text-sm font-bold text-[#4A2E1B]">正在加载使用统计数据...</div>
        </div>
      ) : data ? (
        <>

          <section className="space-y-3">
            <div className="ui-stagger grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">

              <div className="stats-metric">
                <HangingBookmark>
                  <TrendingUp className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#7D5128]">查询与操作总次数</div>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-xl sm:text-3xl font-extrabold text-[#4A2E1B] tabular-nums">
                      {data.kpi.totalEvents.toLocaleString()}
                    </span>
                    {data.kpi.growthPct !== null && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          data.kpi.growthPct >= 0
                            ? 'bg-[#FFE6A7] text-[#76411B]'
                            : 'bg-[#FFE2D6] text-[#92361E]'
                        }`}
                      >
                        {data.kpi.growthPct >= 0 ? '+' : ''}
                        {data.kpi.growthPct}%
                      </span>
                    )}
                  </div>
                  <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF8E8] text-[11px] font-semibold text-[#7D5128] tabular-nums">
                    今日操作 <b className="text-[#D96E24]">{data.kpi.todayEvents}</b> 次
                  </div>
                </div>
              </div>


              <div className="stats-metric">
                <HangingBookmark>
                  <Users className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#76411B]" title="北京时间今日零点起，按匿名访客标识去重估算">今日累计活跃人数</div>
                  <div className="text-xl sm:text-3xl font-extrabold text-[#4A2E1B] tabular-nums">
                    {todayVisitors.toLocaleString()}
                  </div>
                  <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF6E6] text-[11px] font-semibold text-[#76411B] tabular-nums">
                    今日人均{' '}
                    <b>
                      {today && todayVisitors > 0
                        ? (today.events / todayVisitors).toFixed(1)
                        : '0.0'}
                    </b>{' '}
                    次操作
                  </div>
                </div>
              </div>


              <div className="stats-metric">
                <HangingBookmark>
                  <Layers className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#76411B]">已使用功能</div>
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span className="text-xl sm:text-3xl font-extrabold text-[#4A2E1B]">
                      {data.kpi.activeFeaturesCount}
                    </span>
                    <span className="text-xs font-bold text-[#79533B]">
                      / {data.kpi.totalCatalogFeatures} 项
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#FFF6E6] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C45B29] transition-all duration-300"
                        style={{ width: `${coveragePct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-semibold text-[#76411B] tabular-nums">
                      覆盖率 {coveragePct}%
                    </div>
                  </div>
                </div>
              </div>


              <div className="stats-metric">
                <HangingBookmark>
                  <Gauge className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#76411B]">平均响应时间</div>
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span className="text-xl sm:text-3xl font-extrabold text-[#4A2E1B]">
                      {data.kpi.avgDurationMs}
                    </span>
                    <span className="text-xs font-bold text-[#79533B]">ms</span>
                  </div>
                  <div className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF6E6] text-[11px] font-semibold text-[#76411B] tabular-nums">
                    手机端占比 <b>{data.kpi.mobileRatio}%</b>
                  </div>
                </div>
              </div>
            </div>

          </section>


          <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 stats-chart">
              <HangingBookmark>
                <Activity className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#4A2E1B]">每日使用趋势</h3>
                <p className="text-xs text-[#79533B] mt-0.5">
                  柱形表示操作次数，折线表示访客数
                </p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-1.5 sm:p-3">
                <div ref={dailyRef} className="w-full h-64" />
              </div>
            </div>

            <div className="stats-chart">
              <HangingBookmark>
                <PieChart className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#4A2E1B]">模块使用占比</h3>
                <p className="text-xs text-[#7D5A44] mt-0.5">各模块操作次数占总次数的比例</p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-1.5 sm:p-3">
                <div ref={categoryRef} className="w-full h-64" />
              </div>
            </div>
          </section>


          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="stats-chart">
              <HangingBookmark>
                <Flame className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#4A2E1B]">热门功能 TOP 10</h3>
                <p className="text-xs text-[#76411B] mt-0.5">
                  按操作次数排序，颜色对应所属模块
                </p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-1.5 sm:p-3">
                <div ref={topFeatureRef} className="w-full h-72" />
              </div>
            </div>

            <div className="stats-chart">
              <HangingBookmark>
                <Clock className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#4A2E1B]">24 小时活跃时段 (CST)</h3>
                  <p className="text-xs text-[#79533B] mt-0.5">深色柱标出操作次数最多的时段</p>
                </div>
                {peakHour && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#953D1C] text-white tabular-nums">
                    高峰 {peakHour.label}
                  </span>
                )}
              </div>
              <div className="rounded-[20px] bg-white/95 p-1.5 sm:p-3">
                <div ref={hourlyRef} className="w-full h-72" />
              </div>
            </div>
          </section>


          <section className="pt-2">
            {/* 第 1 层：暖芒橘（类似参考图「关于」层）—— 排行榜查询周期偏好 */}
            <div className="rounded-t-[32px] bg-[#F7BC6B] shadow-[0_-6px_20px_-10px_rgba(180,100,20,0.22)] pb-8">
              <button
                type="button"
                onClick={() => toggleDrawer('periods')}
                className="w-full px-6 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#FFF5DF] text-[#B85D0E] flex items-center justify-center shadow-2xs">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-[#4A2E1B]">排行榜查询周期偏好</h3>
                    <p className="text-xs text-[#6E4518]">
                      8 种排行周期点击占比，一眼看懂大家最爱查哪一档
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!openDrawers.periods && data.rankPeriodBreakdown[0] && (
                    <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF5DF] text-[11px] font-bold text-[#8F4D0B] tabular-nums">
                      热门：{data.rankPeriodBreakdown[0].name} ({data.rankPeriodBreakdown[0].events})
                    </span>
                  )}
                  <ChevronDown
                    className={`w-5 h-5 text-[#4A2E1B] transition-transform ${
                      openDrawers.periods ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDrawers.periods && (
                <div className="px-5 sm:px-6 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.rankPeriodBreakdown.map((item, idx) => (
                    <div
                      key={item.featureKey}
                      className="rounded-2xl bg-[#FFF9EC] px-4 py-3 space-y-2 shadow-[0_4px_12px_-6px_rgba(120,70,20,0.16)]"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-bold text-[#4A2E1B]">
                          <span
                            className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold tabular-nums ${
                              MEDAL_BADGE_STYLES[idx] || 'bg-[#F0E2CC] text-[#7D5A44]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          {item.name}
                        </span>
                        <span className="tabular-nums text-[#7D5A44]">
                          <b className="text-[#4A2E1B]">{item.events}</b> 次 · {item.sharePct}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F5E4C8] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.events > 0 ? 5 : 0, item.sharePct)}%`,
                            backgroundColor:
                              idx === 0 ? '#AF5024' : idx === 1 ? '#F08C2E' : idx === 2 ? '#D96B43' : '#B67742',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 第 2 层：焦糖陶红（复刻参考图「成分」层 + 顶部居中白色弧形凹槽！） */}
            <div className="relative -mt-5 rounded-t-[32px] bg-[#D87245] shadow-[0_-8px_22px_-10px_rgba(120,45,15,0.3)] pb-8 overflow-hidden">
              <TopWaveNotch fill="#F7BC6B" />
              <button
                type="button"
                onClick={() => toggleDrawer('cold')}
                className="w-full px-6 pt-5 pb-4 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#FFE9DF] text-[#B84720] flex items-center justify-center shadow-2xs">
                    <Snowflake className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-white">冷门 / 零使用功能提示</h3>
                    <p className="text-xs text-[#FFE5D9]">
                      当前周期使用最少的功能列表，方便评估精简、折叠或加强引导
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!openDrawers.cold && (
                    <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFE9DF] text-[11px] font-bold text-[#A63B17] tabular-nums">
                      {data.kpi.totalCatalogFeatures - data.kpi.activeFeaturesCount} 项暂未使用
                    </span>
                  )}
                  <ChevronDown
                    className={`w-5 h-5 text-white transition-transform ${
                      openDrawers.cold ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDrawers.cold && (
                <div className="px-5 sm:px-6 pb-3 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {data.coldFeatures.map(f => (
                      <div
                        key={f.featureKey}
                        className="rounded-2xl bg-[#FFF6F0] px-4 py-3 flex items-center justify-between gap-3 text-xs shadow-[0_4px_12px_-6px_rgba(90,30,10,0.2)]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold shrink-0 ${
                              CATEGORY_BADGE_CLASS[f.category] || 'bg-[#F0E2CC] text-[#7D5A44]'
                            }`}
                          >
                            {f.category}
                          </span>
                          <span className="font-bold text-[#4A2E1B] truncate">{f.featureName}</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 tabular-nums ${
                            f.events === 0
                              ? 'bg-[#FFE2D6] text-[#92361E]'
                              : 'bg-[#FFF0CC] text-[#8F5300]'
                          }`}
                        >
                          {f.events === 0 ? '0 次 · 尚未使用' : `仅 ${f.events} 次`}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAllFeatures(v => !v)}
                    className="w-full py-2.5 rounded-2xl bg-[#FFF6F0] hover:bg-white text-xs font-extrabold text-[#B84720] shadow-xs transition cursor-pointer"
                  >
                    {showAllFeatures
                      ? '收起全部功能明细表'
                      : `展开查看全部 ${data.featureRanking.length} 项功能明细（含独立人数 UV）`}
                  </button>

                  {showAllFeatures && (
                    <div className="rounded-2xl bg-white overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-[#FFF0DB] text-[#5C3618]">
                            <tr>
                              <th className="py-2.5 px-4 font-bold">#</th>
                              <th className="py-2.5 px-4 font-bold">功能名称</th>
                              <th className="py-2.5 px-4 font-bold">所属模块</th>
                              <th className="py-2.5 px-4 font-bold text-right">使用次数</th>
                              <th className="py-2.5 px-4 font-bold text-right">使用人数 (UV)</th>
                              <th className="py-2.5 px-4 font-bold text-right">占比</th>
                              <th className="py-2.5 px-4 font-bold text-right">平均耗时</th>
                              <th className="py-2.5 px-4 font-bold text-right">最近使用</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F7E8D4]">
                            {data.featureRanking.map((f, idx) => (
                              <tr
                                key={f.featureKey}
                                className="odd:bg-white even:bg-[#FFF8EE] hover:bg-[#FFEFD6] transition-colors"
                              >
                                <td className="py-2.5 px-4 text-[#8C6B53] tabular-nums">{idx + 1}</td>
                                <td className="py-2.5 px-4 font-bold text-[#4A2E1B]">{f.featureName}</td>
                                <td className="py-2.5 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                                      CATEGORY_BADGE_CLASS[f.category] || 'bg-[#F0E2CC] text-[#7D5A44]'
                                    }`}
                                  >
                                    {f.category}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-extrabold text-[#4A2E1B] tabular-nums">
                                  {f.events}
                                </td>
                                <td className="py-2.5 px-4 text-right font-bold text-[#76411B] tabular-nums">
                                  {f.uniqueVisitors} 人
                                </td>
                                <td className="py-2.5 px-4 text-right text-[#7D5A44] tabular-nums">
                                  {f.sharePct}%
                                </td>
                                <td className="py-2.5 px-4 text-right text-[#8C6B53] tabular-nums">
                                  {f.avgDurationMs !== null ? `${f.avgDurationMs} ms` : '前端'}
                                </td>
                                <td className="py-2.5 px-4 text-right text-[#8C6B53] tabular-nums">
                                  {f.lastUsedAt || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 第 3 层：洁白大圆弧底部卡片 + 右下角烤可可 1/4 圆弧饰角 */}
            <div className="relative -mt-5 rounded-[32px] bg-[#FFFDF9] border border-[#F3E2CA] shadow-[0_12px_30px_-14px_rgba(140,80,30,0.22)] overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -bottom-6 w-16 h-16 rounded-full bg-[#8D4B28]/85"
              />
              <button
                type="button"
                onClick={() => toggleDrawer('live')}
                className={`w-full px-6 py-4 flex items-center justify-between text-left cursor-pointer ${
                  openDrawers.live ? 'border-b border-[#F5E8D6]' : ''
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F3AE4B] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#AF5024]" />
                  </span>
                  <h3 className="text-base font-extrabold text-[#4A2E1B]">
                    内容洞察与实时操作动态
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!openDrawers.live && (
                    <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF2DE] text-[11px] font-bold text-[#8F5300] tabular-nums">
                      最近 {data.recentEvents.length} 条动态
                    </span>
                  )}
                  <ChevronDown
                    className={`w-5 h-5 text-[#7D5A44] transition-transform ${
                      openDrawers.live ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDrawers.live && (
                <div className="p-5 sm:p-6 space-y-6">
                  {/* 细分洞察三联小卡 */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* 热门搜索词 */}
                    <div className="rounded-tl-[28px] rounded-tr-[16px] rounded-b-[16px] bg-[#FFF6E6] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-extrabold text-[#4A2E1B]">热门搜索关键词</h4>
                        <Search className="w-4 h-4 text-[#AF5024]" />
                      </div>
                      {data.topSearchedKeywords.length === 0 ? (
                        <p className="text-xs text-[#79533B] py-5 text-center">暂无搜索记录</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {data.topSearchedKeywords.map((item, idx) => (
                            <span
                              key={item.label}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                                KEYWORD_PILL_STYLES[idx % KEYWORD_PILL_STYLES.length]
                              }`}
                            >
                              <span>{item.label}</span>
                              <span className="px-1.5 rounded-full bg-white/85 text-[11px] tabular-nums">
                                {item.count}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 最常被查档案军队 */}
                    <div className="rounded-tl-[28px] rounded-tr-[16px] rounded-b-[16px] bg-[#FFF6E2] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-extrabold text-[#4A2E1B]">最常被查档案军队</h4>
                        <Flame className="w-4 h-4 text-[#E07A22]" />
                      </div>
                      {data.topViewedUnions.length === 0 ? (
                        <p className="text-xs text-[#9C7D60] py-5 text-center">暂无档案查看记录</p>
                      ) : (
                        <div className="space-y-1.5">
                          {data.topViewedUnions.map((u, idx) => {
                            const uid = parseUnionIdFromLabel(u.label);
                            return (
                              <div
                                key={u.label}
                                className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-xl hover:bg-[#FFEBC2]/70 transition"
                              >
                                <button
                                  type="button"
                                  disabled={!uid || !onOpenUnionDetail}
                                  onClick={() => uid && onOpenUnionDetail?.(uid)}
                                  className="inline-flex items-center gap-2 truncate text-left font-semibold text-[#4A2E1B] hover:text-[#D96E24] transition cursor-pointer disabled:cursor-default"
                                >
                                  <span
                                    className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-extrabold shrink-0 tabular-nums ${
                                      MEDAL_BADGE_STYLES[idx] || 'bg-[#F0E2CC] text-[#7D5A44]'
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                  <span className="truncate">{u.label}</span>
                                </button>
                                <span className="px-2 py-0.5 rounded-full bg-white text-[#9C5214] font-bold tabular-nums shrink-0">
                                  {u.count} 次
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 访问终端分布 */}
                    <div className="rounded-tl-[28px] rounded-tr-[16px] rounded-b-[16px] bg-[#FFF6E6] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-extrabold text-[#4A2E1B]">访问终端分布</h4>
                        <Monitor className="w-4 h-4 text-[#EE9A36]" />
                      </div>
                      <div className="space-y-3">
                        <div className="h-3 w-full rounded-full bg-white overflow-hidden flex">
                          <div
                            className="h-full bg-[#B67742]"
                            style={{ width: `${data.deviceBreakdown[0]?.sharePct ?? 0}%` }}
                          />
                          <div
                            className="h-full bg-[#C45B29]"
                            style={{ width: `${data.deviceBreakdown[1]?.sharePct ?? 0}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          {data.deviceBreakdown.map(d => {
                            const isMobile = d.device === 'mobile';
                            return (
                              <div
                                key={d.device}
                                className="rounded-xl bg-white p-2.5 shadow-[0_2px_8px_-4px_rgba(124,69,22,0.16)]"
                              >
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A2E1B]">
                                  {isMobile ? (
                                    <Smartphone className="w-3.5 h-3.5 text-[#C45B29]" />
                                  ) : (
                                    <Monitor className="w-3.5 h-3.5 text-[#EE9A36]" />
                                  )}
                                  <span>{d.label}</span>
                                </div>
                                <div className="mt-1 text-base font-extrabold text-[#4A2E1B] tabular-nums">
                                  {d.sharePct}%
                                </div>
                                <div className="text-[11px] text-[#8C6B53] tabular-nums">
                                  {d.count} 次
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 最近 25 条实时操作动态流（暖橙白相间斑马纹） */}
                  <div className="rounded-2xl border border-[#F3DFC4] overflow-hidden">
                    <div className="px-4 py-3 bg-[#FFF2DE] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#5C3618]">
                        <Clock className="w-4 h-4 text-[#E07A22]" />
                        <span>最近 25 条实时操作记录</span>
                      </div>
                      <span className="text-[11px] text-[#8F5B28]">
                        切去排行榜点几下再回来点「刷新」即可实时查看
                      </span>
                    </div>

                    {data.recentEvents.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#8C6B53] bg-white">
                        暂时还没有记录，去排行榜或趋势图查几次就会自动出现在这里～
                      </div>
                    ) : (
                      <div className="overflow-x-auto bg-white">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-[#FFF8EC] text-[#7D5128] border-b border-[#F5E4CA]">
                            <tr>
                              <th className="py-2.5 px-4 font-bold">时间</th>
                              <th className="py-2.5 px-4 font-bold">模块</th>
                              <th className="py-2.5 px-4 font-bold">功能</th>
                              <th className="py-2.5 px-4 font-bold text-right">耗时</th>
                              <th className="py-2.5 px-4 font-bold text-center">终端</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F8ECDC]">
                            {data.recentEvents.map(ev => (
                              <tr
                                key={ev.id}
                                className="odd:bg-white even:bg-[#FFF7EB] hover:bg-[#FFEDD5] transition-colors"
                              >
                                <td className="py-2.5 px-4 text-[#8C6B53] tabular-nums whitespace-nowrap">
                                  {ev.createdAt}
                                </td>
                                <td className="py-2.5 px-4 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                                      CATEGORY_BADGE_CLASS[ev.category] || 'bg-[#F0E2CC] text-[#7D5A44]'
                                    }`}
                                  >
                                    {ev.category}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 font-bold text-[#4A2E1B] whitespace-nowrap">
                                  {ev.featureName}
                                </td>
                                <td className="py-2.5 px-4 text-right text-[#8C6B53] tabular-nums whitespace-nowrap">
                                  {ev.durationMs !== null ? `${ev.durationMs} ms` : '前端'}
                                </td>
                                <td className="py-2.5 px-4 text-center">
                                  {ev.deviceType === 'mobile' ? (
                                    <Smartphone className="w-3.5 h-3.5 text-[#C45B29] inline" />
                                  ) : (
                                    <Monitor className="w-3.5 h-3.5 text-[#EE9A36] inline" />
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
