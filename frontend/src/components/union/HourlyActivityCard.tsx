import { useEffect, useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Clock } from 'lucide-react';
import { fetchUnionHourly } from '../../api/client';
import type { UnionDailyPoint, UnionHourlyPoint } from '../../types/api';
import { formatCompactNumber, formatExactNumber, getCstDateStr } from '../../utils/format';
import { EChartBox } from '../EChartBox';

const ranges = [
  ['today', '当天'],
  [24, '近24小时'],
  [72, '近72小时'],
  [168, '近7天'],
] as const;
type Range = (typeof ranges)[number][0];

const time = (hour: number) => String(hour).padStart(2, '0') + ':00';

interface HourlyActivityCardProps {
  unionId: number;
  points: UnionHourlyPoint[];
  daily: UnionDailyPoint[];
}

export function HourlyActivityCard({ unionId, points, daily }: HourlyActivityCardProps) {
  const [range, setRange] = useState<Range>('today');
  const [cache, setCache] = useState<Partial<Record<number, UnionHourlyPoint[]>>>({});
  const [failed, setFailed] = useState<Range | null>(null);
  const data = range === 'today' || range === 24 ? points : cache[range];

  useEffect(() => {
    if (data || range === 'today' || failed === range) return;
    const controller = new AbortController();
    fetchUnionHourly(unionId, range, controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setCache(prev => ({ ...prev, [range]: rows }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(range);
      });
    return () => controller.abort();
  }, [unionId, range, data, failed]);

  const today = getCstDateStr();
  const isToday = range === 'today';
  const rows = useMemo(() => {
    if (!data) return [];
    if (!isToday) return data;
    const byHour = new Map(data.filter(p => p.date === today).map(p => [p.hour, p]));
    return Array.from({ length: 24 }, (_, hour) => byHour.get(hour));
  }, [data, isToday, today]);

  // 各天独立计算。滚动范围可能从中午开始，此时用每日快照补足零点基准。
  const cumulative = useMemo(() => {
    const baselines = new Map(daily.map(p => [p.date, p.contribution]));
    for (const point of rows) {
      if (point?.hour === 0) baselines.set(point.date, point.contribution);
    }
    const segments = new Map<string, (number | null)[]>();
    const values = rows.map((point, i) => {
      const date = point?.date ?? (isToday && i === 0 ? today : undefined);
      if (!date) return null;
      const baseline = baselines.get(date);
      if (baseline == null) return null;
      const growth = point ? point.contribution - baseline : 0;
      // 每天独立成线，避免跨午夜连成一条下跌线。
      if (!segments.has(date)) segments.set(date, Array(rows.length).fill(null));
      segments.get(date)![i] = growth;
      return growth;
    });
    return segments.size ? { values, segments } : null;
  }, [daily, isToday, rows, today]);
  const hasData = rows.some((point, hour) =>
    (!isToday || hour > 0) && (point?.growth != null || cumulative?.values[hour] != null)
  );

  const option = useMemo<EChartsOption>(() => {
    const axisLabel = { fontSize: 10, color: '#87654e', formatter: (v: number) => formatCompactNumber(v, 1) };
    return {
      legend: cumulative ? {
        top: 0,
        selectedMode: false,
        itemWidth: 16,
        itemHeight: 9,
        textStyle: { fontSize: 11, color: '#765139' },
      } : undefined,
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const first = Array.isArray(params) ? params[0] : params;
          const idx = (first as { dataIndex?: number } | undefined)?.dataIndex;
          if (idx == null) return '';
          if (isToday && idx === 0) return cumulative ? `${today} 00:00<br/>当日累计：<strong>0</strong>` : '';
          const point = rows[idx];
          if (!point) return '';
          const end = time(point.hour);
          const label = isToday ? time(idx - 1) + ' – ' + end : end;
          const total = cumulative ? `<br/>当日累计：<strong>${formatExactNumber(cumulative.values[idx])}</strong>` : '';
          return `${point.date} ${label}<br/>该小时增量：<strong>${formatExactNumber(point.growth)}</strong>${total}`;
        },
      },
      grid: { left: 8, right: 8, top: cumulative ? 38 : 18, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((p, i) => isToday ? time(i) : p?.label ?? ''),
        axisLabel: { fontSize: 10, color: '#87654e', hideOverlap: true },
      },
      yAxis: [
        { type: 'value', axisLabel, splitLine: { lineStyle: { color: '#f5e9db' } } },
        ...(cumulative ? [{
          type: 'value' as const, axisLabel: { ...axisLabel, color: '#67391F' }, splitLine: { show: false },
        }] : []),
      ],
      series: [{
        name: cumulative ? '小时增量（左）' : '小时增量',
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: '#D87245', borderRadius: [4, 4, 0, 0] },
        data: rows.map((p, i) => isToday && i === 0 ? null : p?.growth ?? null),
      }, ...Array.from(cumulative?.segments ?? [], ([date, values]) => ({
        id: date,
        name: '当日累计（右）',
        type: 'line' as const,
        yAxisIndex: 1,
        showSymbol: rows.length <= 24,
        symbol: 'circle',
        symbolSize: 5,
        itemStyle: { color: '#67391F' },
        lineStyle: { width: 2.5 },
        data: values,
      }))],
    };
  }, [isToday, rows, cumulative, today]);

  return (
    <div className="card-raised p-3 sm:p-5 space-y-2.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-muted">
          <Clock className="w-4 h-4 text-[#D87245]" />
          按小时贡献变化分布
        </div>
        <div className="inline-flex flex-wrap rounded-md bg-surface p-0.5 text-xs">
          {ranges.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => { setFailed(null); setRange(value); }}
              className={`px-2 sm:px-2.5 py-1.5 rounded font-semibold cursor-pointer ${
                range === value ? 'bg-[#FFE3B4] text-[#874018]' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="text-xs text-ink-muted">
        {isToday ? `${today} · 北京时间，按整点标注` : '按北京时间每日零点重新累计'}
      </div>
      {hasData && !cumulative && (
        <div className="text-xs text-ink-muted">缺少零点快照，仅显示小时增量</div>
      )}
      {hasData ? (
        <EChartBox option={option} className="w-full h-52" />
      ) : (
        <div role="status" className="h-52 flex items-center justify-center text-xs text-ink-muted">
          {failed === range ? (
            <button type="button" onClick={() => setFailed(null)}>小时数据加载失败，点击重试</button>
          ) : !data ? '正在加载小时数据…' : range === 'today' ? '当天暂无完整小时数据' : '暂无小时级活跃数据'}
        </div>
      )}
    </div>
  );
}
