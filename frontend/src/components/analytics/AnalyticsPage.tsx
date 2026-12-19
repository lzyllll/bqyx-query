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
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fetchAnalyticsOverview } from '../../api/client';
import type { AnalyticsOverviewResponse } from '../../types/api';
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
  排行榜查询: '#18A058',
  趋势图分析: '#2080F0',
  军团探索: '#F0A020',
  互动工具: '#D03050',
  数据导出: '#8B5CF6',
  其他功能: '#7D5A44',
};

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  排行榜查询: 'bg-[#DFF5E8] text-[#146C43]',
  趋势图分析: 'bg-[#E1F0FF] text-[#145CA8]',
  军团探索: 'bg-[#FFF0CC] text-[#8F5300]',
  互动工具: 'bg-[#FFE2EA] text-[#A61E4D]',
  数据导出: 'bg-[#EFE6FF] text-[#6B21A8]',
};

const KEYWORD_PILL_STYLES = [
  'bg-[#FFE2EA] text-[#9E2448]',
  'bg-[#DFF5E8] text-[#146C43]',
  'bg-[#FFF0CC] text-[#8F5300]',
  'bg-[#E1F0FF] text-[#145CA8]',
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
        right: 4,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: '#7D5A44', fontSize: 12 },
      },
      grid: { left: 40, right: 36, top: 36, bottom: 26 },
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
          itemStyle: { color: '#24B47E', borderRadius: [6, 6, 0, 0] },
          data: events,
        },
        {
          name: '独立访客 (UV)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          lineStyle: { color: '#F59E0B', width: 2.6 },
          itemStyle: { color: '#F59E0B', borderColor: '#FFFFFF', borderWidth: 1.5 },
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
        top: '34%',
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
          radius: ['50%', '74%'],
          center: ['50%', '43%'],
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
              color: CATEGORY_COLORS[f.category] || '#18A058',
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
        axisLabel: { color: '#8C6B53', fontSize: 10, interval: 1 },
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
              color: maxVal > 0 && h.events === maxVal ? '#E05A47' : '#FFA93A',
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

  const parseUnionIdFromLabel = (label: string): number | null => {
    const m = label.match(/#(\d+)/);
    return m ? Number(m[1]) : null;
  };

  const coveragePct =
    data && data.kpi.totalCatalogFeatures > 0
      ? Math.round((data.kpi.activeFeaturesCount / data.kpi.totalCatalogFeatures) * 100)
      : 0;

  return (
    <div className="space-y-7 pb-14 pt-3">
      {/* 0. 致敬参考图：左上大弧角奶油芒黄主卡 + 破框探出插画 + 右上暖橘星星挂签 */}
      <section className="relative mt-4 sm:mt-6 rounded-tl-[56px] rounded-tr-[28px] rounded-b-[28px] bg-[#FFE6A8] shadow-[0_14px_32px_-14px_rgba(186,112,32,0.28)] px-6 py-6 sm:px-8 sm:py-7">
        {/* 右上角暖橘书签挂签（参考图同款星标挂带） */}
        <HangingBookmark bgClass="bg-[#FFBC6B]" textClass="text-[#7A3F0B]">
          <Star className="w-4 h-4 fill-[#FFF5DF] text-[#7A3F0B]" />
          <span className="text-[10px] font-bold tracking-tight tabular-nums">
            {data ? `${data.kpi.activeFeaturesCount}/${data.kpi.totalCatalogFeatures}` : '22项'}
          </span>
        </HangingBookmark>

        <div className="flex flex-col md:flex-row items-center gap-6 pr-10 sm:pr-14">
          {/* 向上破框探出的活力插画（类似参考图探出卡片的多肉橘甘露） */}
          <div className="-mt-12 sm:-mt-14 md:-my-10 md:-ml-2 shrink-0">
            <AnalyticsPopOutArt />
          </div>

          <div className="flex-1 space-y-3 text-center md:text-left">
            <h2 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#4A2E1B]">
              功能使用统计
            </h2>

            {/* 参考图同款双色粉/绿柔和贴纸胶囊（类似「可做热饮」「低卡路里」） */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFE4E8] text-[#B03A48] text-xs font-semibold">
                <Flame className="w-3.5 h-3.5" />
                实时自动埋点
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E3F1D8] text-[#3F6E2A] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                热门与冷门一目了然
              </span>
              {data && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF7E2] text-[#7D5A44] text-xs font-medium tabular-nums">
                  <Clock className="w-3 h-3" />
                  {data.generatedAt}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#6E4B32] leading-relaxed max-w-2xl">
              追踪全站排行榜周期偏好、趋势图分析、军团搜索与互动工具点击，帮你直观判断哪些功能最受欢迎、哪些低频入口可以精简。
            </p>

            {/* 时间范围胶囊切换 + 暖橘刷新按钮 */}
            <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
              <div className="inline-flex items-center rounded-full bg-[#FFF7E4] p-1 shadow-[inset_0_1px_2px_rgba(120,70,20,0.08)]">
                {RANGE_OPTIONS.map(opt => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setDays(opt.days)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      days === opt.days
                        ? 'bg-[#F08C2E] text-white shadow-[0_4px_10px_-3px_rgba(240,140,46,0.55)]'
                        : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void loadData(days)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white text-[#8C4A14] shadow-[0_4px_12px_-4px_rgba(160,90,20,0.25)] hover:bg-[#FFFBF2] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>刷新</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl bg-[#FFE2EA] border-l-4 border-[#D03050] px-4 py-3 flex items-center gap-2.5 text-sm text-[#9E2448]">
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
          {/* 1. 四宫格「不对称大弧角 + 暖彩纯底 + 右上挂签」KPI 卡片 */}
          <section className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* 卡片 1：奶油芒黄 */}
              <div className="relative rounded-tl-[40px] rounded-tr-[20px] rounded-b-[20px] bg-[#FFEBC2] shadow-[0_10px_24px_-12px_rgba(186,112,32,0.26)] px-5 pt-5 pb-4 overflow-hidden">
                <HangingBookmark bgClass="bg-[#FFBD6B]" textClass="text-[#6B3708]">
                  <TrendingUp className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="pr-10">
                  <div className="text-xs font-bold text-[#7D5128]">总查询 / 操作次数</div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#4A2E1B] tabular-nums">
                      {data.kpi.totalEvents.toLocaleString()}
                    </span>
                    {data.kpi.growthPct !== null && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          data.kpi.growthPct >= 0
                            ? 'bg-[#E3F1D8] text-[#356820]'
                            : 'bg-[#FFE2EA] text-[#A61E4D]'
                        }`}
                      >
                        {data.kpi.growthPct >= 0 ? '+' : ''}
                        {data.kpi.growthPct}%
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF8E8] text-[11px] font-semibold text-[#7D5128] tabular-nums">
                    今日活跃 <b className="text-[#D96E24]">{data.kpi.todayEvents}</b> 次
                  </div>
                </div>
              </div>

              {/* 卡片 2：薄荷奶绿 */}
              <div className="relative rounded-tl-[40px] rounded-tr-[20px] rounded-b-[20px] bg-[#DCF4E6] shadow-[0_10px_24px_-12px_rgba(24,130,80,0.22)] px-5 pt-5 pb-4 overflow-hidden">
                <HangingBookmark bgClass="bg-[#8ADBB0]" textClass="text-[#0E5935]">
                  <Users className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="pr-10">
                  <div className="text-xs font-bold text-[#1D6B45]">估算独立访客 (UV)</div>
                  <div className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-[#1E3F2E] tabular-nums">
                    {data.kpi.uniqueVisitors.toLocaleString()}
                  </div>
                  <div className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2FCF6] text-[11px] font-semibold text-[#1D6B45] tabular-nums">
                    人均{' '}
                    <b>
                      {data.kpi.uniqueVisitors > 0
                        ? (data.kpi.totalEvents / data.kpi.uniqueVisitors).toFixed(1)
                        : '0.0'}
                    </b>{' '}
                    次操作
                  </div>
                </div>
              </div>

              {/* 卡片 3：草莓奶昔粉 */}
              <div className="relative rounded-tl-[40px] rounded-tr-[20px] rounded-b-[20px] bg-[#FFE1E9] shadow-[0_10px_24px_-12px_rgba(208,48,80,0.22)] px-5 pt-5 pb-4 overflow-hidden">
                <HangingBookmark bgClass="bg-[#FA9BB1]" textClass="text-[#871B37]">
                  <Layers className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="pr-10">
                  <div className="text-xs font-bold text-[#942947]">功能启用覆盖率</div>
                  <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#4E1B2B]">
                      {data.kpi.activeFeaturesCount}
                    </span>
                    <span className="text-xs font-bold text-[#A33654]">
                      / {data.kpi.totalCatalogFeatures} 项
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#FFF4F7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#E65578] transition-all duration-300"
                        style={{ width: `${Math.max(5, coveragePct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-semibold text-[#942947] tabular-nums">
                      已启用 {coveragePct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* 卡片 4：晴空奶蓝 */}
              <div className="relative rounded-tl-[40px] rounded-tr-[20px] rounded-b-[20px] bg-[#DCEEFF] shadow-[0_10px_24px_-12px_rgba(32,128,240,0.22)] px-5 pt-5 pb-4 overflow-hidden">
                <HangingBookmark bgClass="bg-[#8EC5FF]" textClass="text-[#114A8A]">
                  <Gauge className="w-3.5 h-3.5" />
                </HangingBookmark>
                <div className="pr-10">
                  <div className="text-xs font-bold text-[#1D5B9E]">平均响应 / 移动端</div>
                  <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#163659]">
                      {data.kpi.avgDurationMs}
                    </span>
                    <span className="text-xs font-bold text-[#256AB5]">ms</span>
                  </div>
                  <div className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F8FF] text-[11px] font-semibold text-[#1D5B9E] tabular-nums">
                    手机端占比 <b>{data.kpi.mobileRatio}%</b>
                  </div>
                </div>
              </div>
            </div>

            {/* 参考图同款极简药丸轮播装饰点 */}
            <div className="flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
              <span className="w-2.5 h-1.5 rounded-full bg-[#F5CFA0]" />
              <span className="w-7 h-1.5 rounded-full bg-[#F08C2E]" />
              <span className="w-2.5 h-1.5 rounded-full bg-[#F5CFA0]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F8DFBF]" />
            </div>
          </section>

          {/* 2. 第一排可视化图表：柔和彩框包圆润奶白画布 + 挂签 */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="relative lg:col-span-2 rounded-tl-[42px] rounded-tr-[24px] rounded-b-[24px] bg-[#DFF4E8] p-3.5 sm:p-4 shadow-[0_12px_28px_-14px_rgba(24,130,80,0.2)] overflow-hidden">
              <HangingBookmark bgClass="bg-[#8ADBB0]" textClass="text-[#0E5935]">
                <Activity className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#1E3F2E]">每日使用趋势</h3>
                <p className="text-xs text-[#2D6E4C] mt-0.5">
                  柱状为当日总操作次数，折线为独立访客数
                </p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-3 sm:p-4">
                <div ref={dailyRef} className="w-full h-64" />
              </div>
            </div>

            <div className="relative rounded-tl-[42px] rounded-tr-[24px] rounded-b-[24px] bg-[#FFEBC2] p-3.5 sm:p-4 shadow-[0_12px_28px_-14px_rgba(186,112,32,0.22)] overflow-hidden">
              <HangingBookmark bgClass="bg-[#FFBD6B]" textClass="text-[#6B3708]">
                <PieChart className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#4A2E1B]">五大模块占比</h3>
                <p className="text-xs text-[#7D5A44] mt-0.5">用户精力主要花在哪一块</p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-3 sm:p-4">
                <div ref={categoryRef} className="w-full h-64" />
              </div>
            </div>
          </section>

          {/* 3. 第二排可视化图表：Top 10 功能热度（草莓粉） + 24小时活跃（晴空蓝） */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="relative rounded-tl-[42px] rounded-tr-[24px] rounded-b-[24px] bg-[#FFE3EB] p-3.5 sm:p-4 shadow-[0_12px_28px_-14px_rgba(208,48,80,0.2)] overflow-hidden">
              <HangingBookmark bgClass="bg-[#FA9BB1]" textClass="text-[#871B37]">
                <Flame className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12">
                <h3 className="text-sm font-extrabold text-[#4E1B2B]">最受欢迎功能排行 (Top 10)</h3>
                <p className="text-xs text-[#942947] mt-0.5">
                  按模块配色，悬停可同时查看使用人数 (UV)
                </p>
              </div>
              <div className="rounded-[20px] bg-white/95 p-3 sm:p-4">
                <div ref={topFeatureRef} className="w-full h-72" />
              </div>
            </div>

            <div className="relative rounded-tl-[42px] rounded-tr-[24px] rounded-b-[24px] bg-[#DFEEFF] p-3.5 sm:p-4 shadow-[0_12px_28px_-14px_rgba(32,128,240,0.2)] overflow-hidden">
              <HangingBookmark bgClass="bg-[#8EC5FF]" textClass="text-[#114A8A]">
                <Clock className="w-3.5 h-3.5" />
              </HangingBookmark>
              <div className="px-2 pb-3 pr-12 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#163659]">24 小时活跃时段 (CST)</h3>
                  <p className="text-xs text-[#235C99] mt-0.5">红柱为最高峰，可做维护窗口参考</p>
                </div>
                {peakHour && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E05A47] text-white tabular-nums">
                    高峰 {peakHour.label}
                  </span>
                )}
              </div>
              <div className="rounded-[20px] bg-white/95 p-3 sm:p-4">
                <div ref={hourlyRef} className="w-full h-72" />
              </div>
            </div>
          </section>

          {/* 4. 致敬参考图底部经典「三层层叠圆弧彩卡抽屉」（暖芒橘 → 焦糖陶红 → 暖可可白底） */}
          <section className="pt-2">
            {/* 第 1 层：暖芒橘（类似参考图「关于」层）—— 排行榜周期偏好拆解 */}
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
                    <h3 className="text-base font-extrabold text-[#4A2E1B]">排行榜周期偏好拆解</h3>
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
                              idx === 0 ? '#18A058' : idx === 1 ? '#F08C2E' : idx === 2 ? '#D96B43' : '#4EA8FF',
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
                              ? 'bg-[#FFE2EA] text-[#A61E4D]'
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
                                <td className="py-2.5 px-4 text-right font-bold text-[#146C43] tabular-nums">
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
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#24B47E] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#18A058]" />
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
                    <div className="rounded-tl-[28px] rounded-tr-[16px] rounded-b-[16px] bg-[#F1FAF5] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-extrabold text-[#1E3F2E]">热门搜索关键词</h4>
                        <Search className="w-4 h-4 text-[#18A058]" />
                      </div>
                      {data.topSearchedKeywords.length === 0 ? (
                        <p className="text-xs text-[#6E8B7B] py-5 text-center">暂无搜索记录</p>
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
                    <div className="rounded-tl-[28px] rounded-tr-[16px] rounded-b-[16px] bg-[#EEF6FF] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-extrabold text-[#163659]">访问终端分布</h4>
                        <Monitor className="w-4 h-4 text-[#2080F0]" />
                      </div>
                      <div className="space-y-3">
                        <div className="h-3 w-full rounded-full bg-white overflow-hidden flex">
                          <div
                            className="h-full bg-[#3B9EFF]"
                            style={{ width: `${data.deviceBreakdown[0]?.sharePct ?? 0}%` }}
                          />
                          <div
                            className="h-full bg-[#F2637E]"
                            style={{ width: `${data.deviceBreakdown[1]?.sharePct ?? 0}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          {data.deviceBreakdown.map(d => {
                            const isMobile = d.device === 'mobile';
                            return (
                              <div
                                key={d.device}
                                className="rounded-xl bg-white p-2.5 shadow-[0_2px_8px_-4px_rgba(32,90,160,0.16)]"
                              >
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A2E1B]">
                                  {isMobile ? (
                                    <Smartphone className="w-3.5 h-3.5 text-[#E0526F]" />
                                  ) : (
                                    <Monitor className="w-3.5 h-3.5 text-[#2080F0]" />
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
                                    <Smartphone className="w-3.5 h-3.5 text-[#E0526F] inline" />
                                  ) : (
                                    <Monitor className="w-3.5 h-3.5 text-[#2080F0] inline" />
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
