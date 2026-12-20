import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Activity } from 'lucide-react';
import type { UnionDailyPoint } from '../../types/api';
import { formatCompactNumber } from '../../utils/format';
import { EChartBox } from '../EChartBox';

export function DailyTrendCard({ points }: { points: UnionDailyPoint[] }) {
  const [trendRange, setTrendRange] = useState<7 | 14 | 30>(14);
  const [chartTab, setChartTab] = useState<'contrib' | 'members'>('contrib');

  const dailySlice = useMemo(() => {
    return points.slice(-trendRange);
  }, [points, trendRange]);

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
            itemStyle: { color: '#D87245', borderRadius: [3, 3, 0, 0] },
            data: dailySlice.map(d => d.growth),
          },
          {
            name: '总贡献',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbolSize: 5,
            itemStyle: { color: '#925532' },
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
          itemStyle: { color: '#D87245' },
          areaStyle: { color: 'rgba(216, 114, 69, 0.14)' },
          data: dailySlice.map(d => d.members_num),
        },
        {
          name: '军队 DPS',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          itemStyle: { color: '#925532' },
          data: dailySlice.map(d => d.dps),
        },
      ],
    };
  }, [dailySlice, chartTab]);

  return (
    <div className="card-raised p-3 sm:p-5 space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <Activity className="w-4 h-4 text-neutral-400" />
          近期每日走势
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
  );
}
