import { useEffect, useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Clock } from 'lucide-react';
import { fetchUnionHourly } from '../../api/client';
import type { UnionHourlyPoint } from '../../types/api';
import { formatCompactNumber, formatExactNumber } from '../../utils/format';
import { EChartBox } from '../EChartBox';

const ranges = [
  ['today', '当天'],
  [24, '近24小时'],
  [72, '近72小时'],
  [168, '近7天'],
] as const;
type Range = (typeof ranges)[number][0];

const beijingDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
const time = (hour: number) => String(hour).padStart(2, '0') + ':00';

export function HourlyActivityCard({ unionId, points }: { unionId: number; points: UnionHourlyPoint[] }) {
  const [range, setRange] = useState<Range>(24);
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

  const today = beijingDate.format(new Date());
  const rows = useMemo(() => {
    if (!data) return [];
    if (range !== 'today') return data;
    // 整点快照记录上一小时的增量，零点的增量属于前一天。
    const byHour = new Map(data.filter(p => p.date === today).map(p => [p.hour, p]));
    return Array.from({ length: 24 }, (_, i) => byHour.get(i + 1));
  }, [data, range, today]);

  const option = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const first = Array.isArray(params) ? params[0] : params;
        const idx = (first as { dataIndex: number }).dataIndex;
        const point = rows[idx];
        if (!point) return '';
        const end = time(point.hour);
        const label = range === 'today' ? time(idx) + ' – ' + end : end;
        return `${point.date} ${label}<br/>该小时增量：<strong>${formatExactNumber(point.growth)}</strong>`;
      },
    },
    grid: { left: 8, right: 12, top: 18, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: rows.map((p, i) => range === 'today' ? time(i) : p?.label ?? ''),
      axisLabel: { fontSize: 10, color: '#87654e', hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      axisLabel: { fontSize: 10, color: '#87654e', formatter: (v: number) => formatCompactNumber(v, 1) },
      splitLine: { lineStyle: { color: '#f5e9db' } },
    },
    series: [{
      name: '小时增量',
      type: 'bar',
      barMaxWidth: 16,
      itemStyle: { color: '#D87245', borderRadius: [4, 4, 0, 0] },
      data: rows.map(p => p?.growth ?? '-'),
    }],
  }), [range, rows]);

  return (
    <div className="card-raised p-3 sm:p-5 space-y-2.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-muted">
          <Clock className="w-4 h-4 text-primary-600" />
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
                range === value ? 'bg-primary-100 text-primary-700' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {range === 'today' && (
        <div className="text-xs text-ink-muted">{today} · 北京时间，按小时起点标注</div>
      )}
      {rows.some(p => p?.growth != null) ? (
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
