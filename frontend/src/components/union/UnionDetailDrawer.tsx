import { useEffect, useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  Activity,
  BarChart3,
  Clock,
  Flame,
  Loader2,
  Shield,
  ShieldCheck,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { fetchUnionDetail } from '../../api/client';
import type { UnionDetailResponse } from '../../types/api';
import {
  formatCompactNumber,
  formatExactNumber,
  formatSignedNumber,
} from '../../utils/format';
import { EChartBox } from '../EChartBox';

interface UnionDetailDrawerProps {
  unionId: number | null;
  myUnionId: number | null;
  isFavorite: boolean;
  onClose: () => void;
  onBindAsMyUnion: (unionId: number, name?: string) => void;
  onToggleFavorite: (unionId: number) => void;
  onJumpToChart: (unionId: number) => void;
}

export function UnionDetailDrawer({
  unionId,
  myUnionId,
  isFavorite,
  onClose,
  onBindAsMyUnion,
  onToggleFavorite,
  onJumpToChart,
}: UnionDetailDrawerProps) {
  const [renderedUnionId, setRenderedUnionId] = useState<number | null>(unionId);
  const [visible, setVisible] = useState(false);
  const [detail, setDetail] = useState<UnionDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<7 | 14 | 30>(14);
  const [hourlyRange, setHourlyRange] = useState<24 | 72 | 168>(24);
  const [chartTab, setChartTab] = useState<'contrib' | 'members'>('contrib');

  // 控制居中弹窗平滑渐现弹出与关闭渐隐动画
  useEffect(() => {
    if (unionId !== null) {
      setRenderedUnionId(unionId);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }
    setVisible(false);
    const timer = window.setTimeout(() => {
      setRenderedUnionId(null);
      setDetail(null);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [unionId]);

  // 打开时支持 ESC 关闭并锁定背景滚动
  useEffect(() => {
    if (unionId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [unionId, onClose]);

  useEffect(() => {
    if (!unionId) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchUnionDetail(unionId, 30, hourlyRange, controller.signal)
      .then(data => {
        setDetail(data);
      })
      .catch(err => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : '加载军队详情失败');
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [unionId, hourlyRange]);

  const dailySlice = useMemo(() => {
    if (!detail) return [];
    return detail.recentDaily.slice(-trendRange);
  }, [detail, trendRange]);

  const trendOption = useMemo<EChartsOption>(() => {
    const labels = dailySlice.map(d => d.date.slice(5));
    if (chartTab === 'contrib') {
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' },
        },
        legend: {
          top: 0,
          textStyle: { fontSize: 11, color: '#444957' },
        },
        grid: { left: 56, right: 56, top: 34, bottom: 26 },
        xAxis: {
          type: 'category',
          data: labels,
          axisLabel: { fontSize: 11, color: '#565d6d' },
        },
        yAxis: [
          {
            type: 'value',
            name: '日增',
            nameTextStyle: { fontSize: 10, color: '#565d6d' },
            axisLabel: {
              fontSize: 10,
              color: '#565d6d',
              formatter: (v: number) => formatCompactNumber(v, 1),
            },
            splitLine: { lineStyle: { color: '#f4f6f8' } },
          },
          {
            type: 'value',
            name: '总贡',
            scale: true,
            nameTextStyle: { fontSize: 10, color: '#565d6d' },
            axisLabel: {
              fontSize: 10,
              color: '#565d6d',
              formatter: (v: number) => formatCompactNumber(v, 1),
            },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: '日贡献增长',
            type: 'bar',
            barMaxWidth: 18,
            itemStyle: { color: '#18a058', borderRadius: [3, 3, 0, 0] },
            data: dailySlice.map(d => d.growth),
          },
          {
            name: '总贡献',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbolSize: 5,
            itemStyle: { color: '#2080f0' },
            lineStyle: { width: 2 },
            data: dailySlice.map(d => d.contribution),
          },
        ],
      };
    }

    return {
      tooltip: { trigger: 'axis' },
      legend: {
        top: 0,
        textStyle: { fontSize: 11, color: '#444957' },
      },
      grid: { left: 48, right: 56, top: 34, bottom: 26 },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { fontSize: 11, color: '#565d6d' },
      },
      yAxis: [
        {
          type: 'value',
          name: '人数',
          scale: true,
          nameTextStyle: { fontSize: 10, color: '#565d6d' },
          axisLabel: { fontSize: 10, color: '#565d6d' },
          splitLine: { lineStyle: { color: '#f4f6f8' } },
        },
        {
          type: 'value',
          name: 'DPS',
          scale: true,
          nameTextStyle: { fontSize: 10, color: '#565d6d' },
          axisLabel: {
            fontSize: 10,
            color: '#565d6d',
            formatter: (v: number) => formatCompactNumber(v, 1),
          },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '成员人数',
          type: 'line',
          smooth: true,
          itemStyle: { color: '#18a058' },
          areaStyle: { color: 'rgba(24, 160, 88, 0.14)' },
          data: dailySlice.map(d => d.members_num),
        },
        {
          name: '军队 DPS',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          itemStyle: { color: '#2080f0' },
          data: dailySlice.map(d => d.dps),
        },
      ],
    };
  }, [dailySlice, chartTab]);

  const hourlyOption = useMemo<EChartsOption>(() => {
    const list = detail?.hourlyActivity ?? [];
    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const p = arr[0] as { dataIndex?: number } | undefined;
          const idx = p?.dataIndex ?? 0;
          const item = list[idx];
          if (!item) return '';
          return `${item.date} ${item.label}<br/>该小时增量：<strong>${formatExactNumber(item.growth)}</strong>`;
        },
      },
      grid: { left: 48, right: 16, top: 18, bottom: 26 },
      xAxis: {
        type: 'category',
        data: list.map(h => h.label),
        axisLabel: { fontSize: 10, color: '#565d6d', interval: 2 },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          fontSize: 10,
          color: '#565d6d',
          formatter: (v: number) => formatCompactNumber(v, 1),
        },
        splitLine: { lineStyle: { color: '#f4f6f8' } },
      },
      series: [
        {
          name: '小时增量',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: {
            color: '#2ac284',
            borderRadius: [3, 3, 0, 0],
          },
          data: list.map(h => h.growth ?? 0),
        },
      ],
    };
  }, [detail]);

  if (!renderedUnionId) return null;

  const activeId = renderedUnionId;
  const isMy = myUnionId === activeId;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#2A1B0E]/45 backdrop-blur-[2px] transition-opacity duration-200 ease-out ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full max-w-3xl max-h-[88vh] rounded-tl-[36px] rounded-tr-[22px] rounded-b-[22px] bg-[#FFFDF9] border border-[#F3DFC4] shadow-[0_24px_60px_-16px_rgba(74,46,27,0.34)] flex flex-col overflow-hidden transition-all duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          visible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-4'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 bg-[#FFF4E0] border-b border-[#F3DFC4] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-extrabold text-[#4A2E1B] truncate">
                {detail?.profile.name || `军队 #${activeId}`}
              </h3>
              {detail?.profile.current_rank && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFE6A8] text-[#7A3F0B] tabular-nums">
                  总榜 #{detail.profile.current_rank}
                </span>
              )}
              <span className="text-xs font-semibold text-[#8C6B53] tabular-nums">#{activeId}</span>
            </div>
            {detail && (
              <div className="text-xs text-[#7D5A44] mt-1 flex items-center gap-3 tabular-nums">
                <span>Lv.{detail.profile.level}</span>
                <span>{detail.profile.members_num} 人</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#C2854B]" />
                  快照 {detail.profile.updatedAt}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭档案弹窗"
            className="p-1.5 rounded-full text-[#7D5A44] hover:text-[#4A2E1B] hover:bg-white/80 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="px-6 py-3 bg-[#FFF9F0] border-b border-[#F5E6D0] flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onBindAsMyUnion(activeId, detail?.profile.name)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              isMy
                ? 'bg-[#DCF4E6] text-[#146C43]'
                : 'border border-[#ECCEA6] bg-white text-[#6E4B32] hover:text-[#4A2E1B] hover:bg-[#FFFBF2]'
            }`}
          >
            {isMy ? <ShieldCheck className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5 text-[#C2854B]" />}
            {isMy ? '已绑定为我的军队' : '设为我的军队'}
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(activeId)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              isFavorite
                ? 'bg-[#FFE6A8] text-[#8F4D0B]'
                : 'border border-[#ECCEA6] bg-white text-[#6E4B32] hover:text-[#4A2E1B] hover:bg-[#FFFBF2]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#F08C2E] text-[#F08C2E]' : 'text-[#C2854B]'}`} />
            {isFavorite ? '已关注' : '关注军队'}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onJumpToChart(activeId);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#F08C2E] hover:bg-[#DF7B1F] text-white shadow-[0_4px_12px_-4px_rgba(240,140,46,0.5)] transition cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            在趋势图中分析
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-2 text-ink-muted">
              <Loader2 className="w-7 h-7 animate-spin text-primary-500" />
              <span className="text-sm">正在加载军队历史档案...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg bg-danger-100 border-l-4 border-danger-500 p-4 text-sm text-danger-700">
              {error}
            </div>
          ) : detail ? (
            <>
              {/* 实时核心属性卡片 */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted">总贡献</div>
                  <div
                    className="text-lg font-semibold text-ink mt-1 tabular-nums"
                    title={formatExactNumber(detail.profile.total_contribution)}
                  >
                    {formatCompactNumber(detail.profile.total_contribution)}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    人均 {formatCompactNumber(detail.profile.per_member_total)}
                  </div>
                </div>

                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted">7日均日贡</div>
                  <div className="text-lg font-semibold text-success-600 mt-1 tabular-nums">
                    +{formatCompactNumber(detail.stats.avg7dGrowth)}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    昨日 {detail.stats.yesterdayGrowth !== null ? `+${formatCompactNumber(detail.stats.yesterdayGrowth)}` : '-'}
                  </div>
                </div>

                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted">近30日单日峰值</div>
                  <div className="text-lg font-semibold text-ink mt-1 tabular-nums">
                    {detail.stats.maxDailyGrowth !== null
                      ? `+${formatCompactNumber(detail.stats.maxDailyGrowth)}`
                      : '-'}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    {detail.stats.maxDailyDate || '暂无记录'}
                  </div>
                </div>

                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted flex items-center gap-1">
                    <Users className="w-3 h-3 text-neutral-400" />
                    成员人数
                  </div>
                  <div className="text-lg font-semibold text-ink mt-1 tabular-nums">
                    {detail.profile.members_num} 人
                    {detail.stats.memberChange7d !== null && detail.stats.memberChange7d !== 0 && (
                      <span
                        className={`ml-1.5 text-xs ${
                          detail.stats.memberChange7d > 0 ? 'text-success-600' : 'text-danger-600'
                        }`}
                      >
                        7日 {formatSignedNumber(detail.stats.memberChange7d)}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    等级 Lv.{detail.profile.level}
                  </div>
                </div>

                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted">军队 DPS / 生命</div>
                  <div className="text-lg font-semibold text-ink mt-1 tabular-nums">
                    {formatCompactNumber(detail.profile.dps)}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    生命 {formatCompactNumber(detail.profile.life)}
                  </div>
                </div>

                <div className="card-raised p-4">
                  <div className="text-xs text-ink-muted">资金 / BS</div>
                  <div className="text-lg font-semibold text-ink mt-1 tabular-nums">
                    {formatCompactNumber(detail.profile.money)}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                    BS {formatCompactNumber(detail.profile.bs)}
                  </div>
                </div>
              </div>

              {/* 邻近排名赶超态势 */}
              {(detail.neighbors.above || detail.neighbors.below) && (
                <div className="card-raised p-5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <Target className="w-4 h-4 text-neutral-400" />
                    总榜邻近席位 & 7日增速赶超预测
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {detail.neighbors.above && (
                      <div className="rounded-md bg-success-100 border-l-4 border-success-500 p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-success-700 font-semibold">
                          <span className="inline-flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5" />
                            上一名 #{detail.neighbors.above.rank}
                          </span>
                          <span className="truncate max-w-[130px]">{detail.neighbors.above.name}</span>
                        </div>
                        <div className="text-ink-secondary tabular-nums">
                          差距 <span className="font-semibold text-ink">{formatCompactNumber(detail.neighbors.above.gap)}</span> · 对方7日均 +{formatCompactNumber(detail.neighbors.above.avg7dGrowth)}
                        </div>
                        <div className="font-semibold text-success-700 tabular-nums">
                          {detail.neighbors.above.predictedDays !== null ? (
                            <span className="inline-flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5" />
                              预计 {detail.neighbors.above.predictedDays} 天反超
                            </span>
                          ) : (
                            <span className="text-ink-muted font-normal">当前7日增速低于对方，暂无法反超</span>
                          )}
                        </div>
                      </div>
                    )}

                    {detail.neighbors.below && (
                      <div className="rounded-md bg-danger-100 border-l-4 border-danger-500 p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-danger-700 font-semibold">
                          <span className="inline-flex items-center gap-1">
                            <TrendingDown className="w-3.5 h-3.5" />
                            下一名 #{detail.neighbors.below.rank}
                          </span>
                          <span className="truncate max-w-[130px]">{detail.neighbors.below.name}</span>
                        </div>
                        <div className="text-ink-secondary tabular-nums">
                          领先 <span className="font-semibold text-ink">{formatCompactNumber(detail.neighbors.below.gap)}</span> · 对方7日均 +{formatCompactNumber(detail.neighbors.below.avg7dGrowth)}
                        </div>
                        <div className="font-semibold text-danger-700 tabular-nums">
                          {detail.neighbors.below.predictedDays !== null ? (
                            <span>预警：约 {detail.neighbors.below.predictedDays} 天可能被反超</span>
                          ) : (
                            <span className="text-success-700 font-normal">领先稳固，我方增速高于后一名</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 近期每日趋势图表 */}
              <div className="card-raised p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <Activity className="w-4 h-4 text-neutral-400" />
                    近期每日走势
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md bg-surface p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setChartTab('contrib')}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                          chartTab === 'contrib' ? 'bg-surface-raised text-ink shadow-xs' : 'text-ink-muted'
                        }`}
                      >
                        贡献趋势
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartTab('members')}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                          chartTab === 'members' ? 'bg-surface-raised text-ink shadow-xs' : 'text-ink-muted'
                        }`}
                      >
                        人数/DPS
                      </button>
                    </div>

                    <div className="inline-flex rounded-md bg-surface p-0.5 text-xs">
                      {([7, 14, 30] as const).map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setTrendRange(d)}
                          className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                            trendRange === d
                              ? 'bg-primary-100 text-primary-700'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {d}天
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {dailySlice.length > 0 ? (
                  <EChartBox option={trendOption} className="w-full h-64" />
                ) : (
                  <div className="py-10 text-center text-xs text-ink-muted">暂无近期每日记录</div>
                )}
              </div>

              {/* 按小时活跃与变化分布（支持 24h / 72h / 7天切换） */}
              <div className="card-raised p-5 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <Clock className="w-4 h-4 text-neutral-400" />
                    按小时贡献变化分布
                  </div>
                  <div className="inline-flex rounded-md bg-surface p-0.5 text-xs">
                    {(
                      [
                        [24, '近24小时'],
                        [72, '近72小时'],
                        [168, '近7天'],
                      ] as const
                    ).map(([h, label]) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHourlyRange(h)}
                        className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                          hourlyRange === h
                            ? 'bg-primary-100 text-primary-700'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {detail.hourlyActivity.length > 0 ? (
                  <EChartBox option={hourlyOption} className="w-full h-52" />
                ) : (
                  <div className="py-8 text-center text-xs text-ink-muted">暂无小时级活跃数据</div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
