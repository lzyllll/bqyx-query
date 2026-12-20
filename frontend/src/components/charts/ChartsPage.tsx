import './trends.css';
import { UnionPicker } from './UnionPicker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  AlertCircle,
  BarChart2,
  Check,
  Download,
  Flame,
  Focus,
  Image as ImageIcon,
  LayoutGrid,
  LineChart,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Trophy,
} from 'lucide-react';
import { exportChartDataExcel, fetchChartData } from '../../api/client';
import type {
  ChartDataResponse,
  ChartDataType,
  ChartJumpPayload,
  ChartQueryType,
  ChartScale,
  LatestSnapshotMeta,
  MyUnionBinding,
} from '../../types/api';
import {
  clampDate,
  formatCompactNumber,
  formatExactNumber,
  getCstDateStr,
  getPresetDateRange,
  shiftDate,
} from '../../utils/format';
import { TopWaveNotch } from '../AmbientMilkTeaBg';
import { Collapsible } from '../Collapsible';
import { CalendarRangeSlider } from '../CalendarRangeSlider';
import { EChartBox, type EChartBoxHandle } from '../EChartBox';

interface ChartsPageProps {
  snapshotMeta: LatestSnapshotMeta | null;
  myUnion: MyUnionBinding | null;
  favoriteIds: number[];
  jumpPayload: ChartJumpPayload | null;
  onOpenMyUnionModal: () => void;
  onOpenUnionDetail: (unionId: number) => void;
}

// Warm lead series, with distinct hues for comparisons.
const CHART_COLORS = [
  '#AE4F1E', '#4968B4', '#E79A20', '#A23865', '#7753A5',
  '#427C97', '#E56D56', '#665046', '#B77CC1', '#315279',
];

type ChartPresetKey = '24h' | 'this_week' | 'last_week' | 'this_month' | '14d' | '30d';

function getHourlyRange(day: string) {
  return { start: `${day}T00:00`, end: `${shiftDate(day, 1)}T00:00` };
}

const ANALYSIS_STANDARDS: Array<{
  id: ChartDataType;
  label: string;
  desc: string;
  icon: typeof Trophy;
}> = [
  {
    id: 'total',
    label: '按总贡献',
    desc: '查看军队累计贡献的变化',
    icon: Trophy,
  },
  {
    id: 'growth',
    label: '按贡献增长',
    desc: '比较各时段新增的贡献',
    icon: Flame,
  },
];

export function ChartsPage({
  snapshotMeta,
  myUnion,
  favoriteIds,
  jumpPayload,
  onOpenMyUnionModal,
  onOpenUnionDetail,
}: ChartsPageProps) {
  const minDate = snapshotMeta?.minDate || '2025-12-21';
  const maxDate = snapshotMeta?.maxDate || getCstDateStr(0);

  const [queryType, setQueryType] = useState<ChartQueryType>('rank');
  const queryDrafts = useRef<Partial<Record<ChartQueryType, string>>>({ rank: '10' });
  // Both pickers store the exact IDs selected, even when the search used a name.
  const requestType = queryType === 'name' ? 'id' : queryType;
  const [queryValue, setQueryValue] = useState<string>('10');
  const [minValue, setMinValue] = useState<string>('');
  const [maxValue, setMaxValue] = useState<string>('');
  const [scale, setScale] = useState<ChartScale>('daily');
  const [dataType, setDataType] = useState<ChartDataType>('growth');
  const [startDate, setStartDate] = useState<string>(() => shiftDate(getCstDateStr(0), -14));
  const [endDate, setEndDate] = useState<string>(() => shiftDate(getCstDateStr(0), -1));
  const [activePreset, setActivePreset] = useState<ChartPresetKey | null>('14d');
  const [seriesType, setSeriesType] = useState<'line' | 'bar'>('line');
  const [yAxisMode, setYAxisMode] = useState<'focus' | 'zero'>('focus');
  const [viewLayout, setViewLayout] = useState<'combined' | 'grid'>('combined');

  const [chartData, setChartData] = useState<ChartDataResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const chartBoxRef = useRef<EChartBoxHandle | null>(null);
  const lastHandledNonceRef = useRef<number>(0);
  const syncedMetaDateRef = useRef<boolean>(false);

  useEffect(() => {
    if (!snapshotMeta || syncedMetaDateRef.current) return;
    syncedMetaDateRef.current = true;
    if (scale === 'hourly') {
      const day = startDate.split('T')[0];
      const clampedDay = clampDate(day, minDate, maxDate);
      if (day !== clampedDay) {
        const range = getHourlyRange(clampedDay);
        setStartDate(range.start);
        setEndDate(range.end);
      }
    } else if (endDate > snapshotMeta.maxDate) {
      const clampedEnd = shiftDate(snapshotMeta.maxDate, -1);
      setStartDate(shiftDate(clampedEnd, -13));
      setEndDate(clampedEnd);
    }
  }, [snapshotMeta, scale, startDate, endDate, minDate, maxDate]);

  const setHourlyDay = (day: string) => {
    const range = getHourlyRange(clampDate(day, minDate, maxDate));
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const handleScaleChange = (nextScale: ChartScale) => {
    const wasHourly = scale === 'hourly';
    const willBeHourly = nextScale === 'hourly';
    setScale(nextScale);
    if (!wasHourly && willBeHourly) {
      setHourlyDay(endDate || maxDate);
    } else if (wasHourly && !willBeHourly) {
      const day = startDate.includes('T') ? startDate.split('T')[0] : startDate;
      setStartDate(day);
      setEndDate(day);
    }
  };

  const applyPresetRange = (preset: ChartPresetKey) => {
    setActivePreset(preset);
    if (preset === '24h') {
      setScale('hourly');
      setHourlyDay(maxDate);
      return;
    }

    setScale('daily');
    if (preset === 'this_week') {
      const r = getPresetDateRange('this_week', minDate, maxDate);
      setStartDate(r.start);
      setEndDate(r.end);
    } else if (preset === 'last_week') {
      const r = getPresetDateRange('last_week', minDate, maxDate);
      setStartDate(r.start);
      setEndDate(r.end);
    } else if (preset === 'this_month') {
      const r = getPresetDateRange('this_month', minDate, maxDate);
      setStartDate(r.start);
      setEndDate(r.end);
    } else if (preset === '14d') {
      const end = shiftDate(maxDate, -1);
      setStartDate(shiftDate(end, -13));
      setEndDate(end);
    } else if (preset === '30d') {
      const end = shiftDate(maxDate, -1);
      setStartDate(shiftDate(end, -29));
      setEndDate(end);
    }
  };

  const executeQuery = useCallback(
    async (overrides?: {
      queryType?: ChartQueryType;
      queryValue?: string;
      startDate?: string;
      endDate?: string;
      scale?: ChartScale;
      type?: ChartDataType;
    }) => {
      const qType = overrides?.queryType ?? requestType;
      const qVal = (overrides?.queryValue ?? queryValue).trim();
      const sDate = overrides?.startDate ?? startDate;
      const eDate = overrides?.endDate ?? endDate;
      const sc = overrides?.scale ?? scale;
      const dt = overrides?.type ?? dataType;

      if (qType === 'value_range') {
        if (minValue.trim() === '' || maxValue.trim() === '') {
          setStatusMessage({ type: 'error', text: '请填写完整的最小值和最大值。' });
          return;
        }
      } else if (!qVal) {
        setStatusMessage({ type: 'error', text: qType === 'id' ? '请先选择军队。' : '请输入排行榜 Top 数量。' });
        return;
      }

      if (!sDate || !eDate) {
        setStatusMessage({ type: 'error', text: '请选择完整的开始日期和结束日期。' });
        return;
      }
      if (new Date(sDate) > new Date(eDate)) {
        setStatusMessage({ type: 'error', text: '开始日期不能晚于结束日期。' });
        return;
      }

      setLoading(true);
      setStatusMessage({ type: 'info', text: '正在聚合查询数据并渲染图表...' });

      try {
        const data = await fetchChartData({
          queryType: qType,
          queryValue: qVal,
          minValue: minValue.trim(),
          maxValue: maxValue.trim(),
          startDate: sDate,
          endDate: eDate,
          scale: sc,
          type: dt,
          metric: 'contribution',
        });

        setChartData(data);
        if (!data.labels.length || !data.datasets.length) {
          setStatusMessage({
            type: 'error',
            text: '查询完成，但当前条件下未找到有效数据，请调整日期或条件重试。',
          });
        } else {
          setStatusMessage({
            type: 'success',
            text: `查询成功：已加载 ${data.datasets.length} 支军队、${data.labels.length} 个时间点。`,
          });
        }
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text: `生成失败：${err instanceof Error ? err.message : '未知错误'}`,
        });
      } finally {
        setLoading(false);
      }
    },
    [requestType, queryValue, minValue, maxValue, startDate, endDate, scale, dataType]
  );

  useEffect(() => {
    if (!jumpPayload || jumpPayload.nonce === lastHandledNonceRef.current) return;
    lastHandledNonceRef.current = jumpPayload.nonce;

    const idsText = jumpPayload.unionIds.join(',');
    const nextScale = jumpPayload.scale ?? 'daily';
    const nextType: ChartDataType = jumpPayload.type ?? 'growth';
    const lastCompleteDay = shiftDate(maxDate, -1);
    const { start, end } = nextScale === 'hourly'
      ? getHourlyRange(clampDate(lastCompleteDay, minDate, maxDate))
      : { start: shiftDate(lastCompleteDay, 1 - (jumpPayload.days ?? 14)), end: lastCompleteDay };

    setQueryType('id');
    setQueryValue(idsText);
    setScale(nextScale);
    setDataType(nextType);
    setStartDate(start);
    setEndDate(end);
    setActivePreset(nextScale === 'hourly' ? null : '14d');

    void executeQuery({
      queryType: 'id',
      queryValue: idsText,
      startDate: start,
      endDate: end,
      scale: nextScale,
      type: nextType,
    });
  }, [jumpPayload, minDate, maxDate, executeQuery]);

  const handleQueryMyUnion = () => {
    if (!myUnion) {
      onOpenMyUnionModal();
      return;
    }
    const idStr = String(myUnion.unionId);
    setQueryType('id');
    setQueryValue(idStr);
    void executeQuery({ queryType: 'id', queryValue: idStr });
  };

  const handleQueryMyAndFavorites = () => {
    const ids = Array.from(
      new Set([...(myUnion ? [myUnion.unionId] : []), ...favoriteIds])
    ).slice(0, 15);
    if (ids.length === 0) {
      setStatusMessage({ type: 'error', text: '请先绑定我的军队或在排行榜中关注军队。' });
      return;
    }
    const idStr = ids.join(',');
    setQueryType('id');
    setQueryValue(idStr);
    void executeQuery({ queryType: 'id', queryValue: idStr });
  };

  const handleExportExcel = async () => {
    if (requestType === 'id' && !queryValue) {
      setStatusMessage({ type: 'error', text: '请先选择军队。' });
      return;
    }
    setExporting(true);
    try {
      await exportChartDataExcel({
        queryType: requestType,
        queryValue: queryValue.trim(),
        minValue: minValue.trim(),
        maxValue: maxValue.trim(),
        startDate,
        endDate,
        scale,
        type: dataType,
        metric: 'contribution',
      });
      setStatusMessage({ type: 'success', text: 'Excel 文件导出成功！' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: `导出失败：${err instanceof Error ? err.message : '未知错误'}`,
      });
    } finally {
      setExporting(false);
    }
  };

  const handleExportImage = () => {
    const dataUrl = chartBoxRef.current?.getDataURL({ backgroundColor: '#ffffff', pixelRatio: 2 });
    if (!dataUrl) {
      setStatusMessage({ type: 'error', text: '请先生成图表后再导出图片。' });
      return;
    }
    const ts = new Date().toISOString().slice(0, 19).replace(/[-T:]/g, '');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `bqyx_chart_contribution_${dataType}_${ts}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMessage({ type: 'success', text: '高清图表 PNG 导出成功！' });
  };

  const chartRangeStats = useMemo(() => {
    if (!chartData || chartData.datasets.length === 0) return null;
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const ds of chartData.datasets) {
      for (const v of ds.data) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return null;
    return { minVal, maxVal, span: maxVal - minVal };
  }, [chartData]);

  const formattedLabels = useMemo(() => {
    if (!chartData) return [];
    return chartData.labels.map(label => {
      if (scale === 'hourly' && label.includes(' ')) {
        const [d, t] = label.split(' ');
        return `${d.slice(5)} ${t}`;
      }
      return label;
    });
  }, [chartData, scale]);

  const chartOption = useMemo<EChartsOption>(() => {
    if (!chartData || chartData.labels.length === 0) return {};

    const titleText =
      dataType === 'growth' ? '军队贡献增长趋势分析' : '军队总贡献趋势分析';

    const useFocusY = yAxisMode === 'focus' && seriesType === 'line';
    const isDailyGrowth = dataType === 'growth' && scale === 'daily';

    // 智能聚焦 Y 轴边界，避免前 N 军队数据聚集在顶部时下方大片空白
    let yMin: number | undefined;
    let yMax: number | undefined;
    let yDecimals = 1;
    if (useFocusY && chartRangeStats) {
      const { minVal, maxVal, span } = chartRangeStats;
      const pad = Math.max(span * 0.22, Math.abs(maxVal) * 0.01, 500);
      const rawMin = minVal - pad;
      const rawMax = maxVal + pad;
      const step =
        span < 5000 ? 500 : span < 20000 ? 1000 : span < 100000 ? 5000 : 10000;
      yMin = minVal >= 0 ? Math.max(0, Math.floor(rawMin / step) * step) : Math.floor(rawMin / step) * step;
      yMax = Math.ceil(rawMax / step) * step;
      if (yMax - yMin < 40000) yDecimals = 2;
    }

    const showQuotaMarkLine =
      isDailyGrowth &&
      chartRangeStats !== null &&
      chartRangeStats.maxVal >= 70000 &&
      chartRangeStats.minVal <= 280000 &&
      (typeof yMin !== 'number' || yMin <= 140000) &&
      (typeof yMax !== 'number' || yMax >= 140000);

    return {
      color: CHART_COLORS,
      title: {
        text: titleText,
        left: 'center',
        top: 6,
        textStyle: { fontSize: 15, fontWeight: 700, color: '#4A2E1B' },
      },
      tooltip: {
        trigger: 'axis',
        order: 'valueDesc',
        confine: true,
        backgroundColor: 'rgba(255, 251, 245, 0.96)',
        borderColor: '#EBD4BA',
        borderWidth: 1,
        textStyle: { color: '#4A2E1B', fontSize: 12 },
        formatter: (params: unknown) => {
          const list = (Array.isArray(params) ? params : [params]) as Array<{
            axisValueLabel?: string;
            seriesName?: string;
            marker?: string;
            value?: number | null;
          }>;
          const rows = list.filter(p => p.seriesName && p.seriesName !== '__quota_14w__');
          if (rows.length === 0) return '';
          const header = `<div style="font-weight:700;margin-bottom:4px;color:#4A2E1B">${rows[0].axisValueLabel || ''}</div>`;
          const body = rows
            .map(p => {
              const valStr =
                typeof p.value === 'number' && Number.isFinite(p.value)
                  ? formatExactNumber(p.value)
                  : '-';
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;line-height:1.7"><span>${p.marker || ''}${p.seriesName}</span><b style="font-variant-numeric:tabular-nums">${valStr}</b></div>`;
            })
            .join('');
          return header + body;
        },
      },
      legend: {
        type: 'scroll',
        top: 38,
        left: 20,
        right: 20,
        data: chartData.datasets.map(ds => ds.label),
        textStyle: { fontSize: 12, color: '#6E4B32' },
        pageIconColor: '#D87245',
        pageTextStyle: { color: '#8C6B53' },
      },
      grid: {
        left: 18,
        right: showQuotaMarkLine ? 96 : 28,
        top: 82,
        bottom: 66,
        containLabel: true,
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        {
          type: 'slider',
          height: 22,
          bottom: 12,
          borderColor: '#EED8BE',
          backgroundColor: '#FFF9F0',
          fillerColor: 'rgba(216, 114, 69, 0.16)',
          handleStyle: { color: '#D87245', borderColor: '#FFFFFF' },
          dataBackground: {
            lineStyle: { color: '#D87245', opacity: 0.4 },
            areaStyle: { color: '#F7BA6A', opacity: 0.2 },
          },
        },
      ],
      xAxis: {
        type: 'category',
        data: formattedLabels,
        axisLabel: { color: '#7D5A44', fontSize: 11, hideOverlap: true, showMinLabel: true, showMaxLabel: true },
        axisLine: { lineStyle: { color: '#EBD4BA' } },
      },
      yAxis: {
        type: 'value',
        scale: useFocusY,
        min: yMin,
        max: yMax,
        axisLabel: {
          color: '#7D5A44',
          fontSize: 11,
          formatter: (val: number) => formatCompactNumber(val, yDecimals),
        },
        splitLine: { lineStyle: { color: '#F6EAE0', type: 'dashed' } },
      },
      series: [
        ...chartData.datasets.map(ds => ({
          name: ds.label,
          type: seriesType,
          smooth: seriesType === 'line' ? 0.28 : undefined,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: seriesType === 'line' ? { width: 2.2 } : undefined,
          barMaxWidth: 24,
          itemStyle: seriesType === 'bar' ? { borderRadius: [5, 5, 0, 0] } : undefined,
          connectNulls: false,
          emphasis: {
            focus: 'series' as const,
            lineStyle: seriesType === 'line' ? { width: 3.4 } : undefined,
          },
          blur: {
            lineStyle: { opacity: 0.14 },
            itemStyle: { opacity: 0.18 },
          },
          data: ds.data,
        })),
        ...(showQuotaMarkLine
          ? [
              {
                name: '__quota_14w__',
                type: 'line' as const,
                silent: true,
                showSymbol: false,
                legendHoverLink: false,
                animation: false,
                z: 10,
                tooltip: { show: false },
                lineStyle: {
                  color: '#D87245',
                  type: 'dashed' as const,
                  width: 1.8,
                  opacity: 0.9,
                },
                endLabel: {
                  show: true,
                  formatter: '14万 满贡线',
                  distance: 6,
                  color: '#B85420',
                  backgroundColor: '#FFF4E0',
                  borderColor: '#EBC296',
                  borderWidth: 1,
                  borderRadius: 4,
                  padding: [2, 6],
                  fontSize: 11,
                  fontWeight: 700,
                },
                blur: {
                  lineStyle: {
                    color: '#D87245',
                    type: 'dashed' as const,
                    width: 1.8,
                    opacity: 0.9,
                  },
                  endLabel: {
                    show: true,
                    opacity: 1,
                    color: '#B85420',
                    backgroundColor: '#FFF4E0',
                    borderColor: '#EBC296',
                    borderWidth: 1,
                  },
                },
                data: formattedLabels.map(() => 140000),
              },
            ]
          : []),
      ],
    };
  }, [chartData, chartRangeStats, formattedLabels, dataType, scale, seriesType, yAxisMode]);

  // 为「分军小图（Small Multiples）」视图生成每支军队的独立迷你曲线配置
  const smallMultipleItems = useMemo(() => {
    if (!chartData || chartData.datasets.length === 0) return [];
    const isDailyGrowth = dataType === 'growth' && scale === 'daily';
    return chartData.datasets.map((ds, idx) => {
      const color = CHART_COLORS[idx % CHART_COLORS.length];
      const nums = ds.data.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const minV = nums.length > 0 ? Math.min(...nums) : 0;
      const maxV = nums.length > 0 ? Math.max(...nums) : 0;
      const avgV = nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
      const span = maxV - minV;
      const pad = Math.max(span * 0.25, Math.abs(maxV) * 0.015, 500);
      const yMin =
        yAxisMode === 'focus' && seriesType === 'line'
          ? minV >= 0
            ? Math.max(0, Math.floor((minV - pad) / 500) * 500)
            : Math.floor((minV - pad) / 500) * 500
          : 0;
      const yMax =
        yAxisMode === 'focus' && seriesType === 'line'
          ? Math.ceil((maxV + pad) / 500) * 500
          : undefined;
      const lowDays = isDailyGrowth ? nums.filter(v => v < 140000).length : 0;

      const option: EChartsOption = {
        color: [color],
        tooltip: {
          trigger: 'axis',
          confine: true,
          backgroundColor: 'rgba(255, 251, 245, 0.96)',
          borderColor: '#EBD4BA',
          borderWidth: 1,
          textStyle: { color: '#4A2E1B', fontSize: 11 },
        },
        grid: { left: 48, right: 12, top: 14, bottom: 22 },
        xAxis: {
          type: 'category',
          data: formattedLabels.map(l => (l.length > 5 && !l.includes(':') ? l.slice(5) : l)),
          axisLabel: { color: '#8C6B53', fontSize: 10, hideOverlap: true, showMinLabel: true, showMaxLabel: true },
          axisLine: { lineStyle: { color: '#EFE0CE' } },
          axisTick: { show: false },
        },
        yAxis: {
          type: 'value',
          scale: yAxisMode === 'focus' && seriesType === 'line',
          min: yMin,
          max: yMax,
          splitNumber: 3,
          axisLabel: {
            color: '#8C6B53',
            fontSize: 10,
            formatter: (v: number) => formatCompactNumber(v, span < 25000 ? 2 : 1),
          },
          splitLine: { lineStyle: { color: '#F6ECE0', type: 'dashed' } },
        },
        series: [
          {
            name: ds.label,
            type: seriesType,
            smooth: seriesType === 'line' ? 0.3 : undefined,
            symbol: 'circle',
            symbolSize: 5,
            lineStyle: seriesType === 'line' ? { width: 2.2, color } : undefined,
            itemStyle: seriesType === 'bar' ? { borderRadius: [4, 4, 0, 0], color } : { color },
            areaStyle:
              seriesType === 'line'
                ? { color, opacity: 0.1 }
                : undefined,
            markLine:
              isDailyGrowth && maxV >= 70000
                ? {
                    symbol: 'none',
                    silent: true,
                    lineStyle: { color: '#D87245', type: 'dashed', width: 1.2, opacity: 0.7 },
                    label: { show: false },
                    data: [{ yAxis: 140000 }],
                  }
                : undefined,
            data: ds.data,
          },
        ],
      };

      return {
        unionId: ds.unionId,
        label: ds.label,
        color,
        avgV,
        minV,
        maxV,
        lowDays,
        isDailyGrowth,
        option,
      };
    });
  }, [chartData, formattedLabels, dataType, scale, seriesType, yAxisMode]);

  const datasetStats = useMemo(() => {
    if (!chartData || chartData.datasets.length === 0) return [];
    return chartData.datasets.map((ds, idx) => {
      const validPairs = ds.data
        .map((v, i) => ({ value: v, label: chartData.labels[i] }))
        .filter((p): p is { value: number; label: string } => typeof p.value === 'number');

      const sum = validPairs.reduce((acc, p) => acc + p.value, 0);
      const avg = validPairs.length > 0 ? Math.round(sum / validPairs.length) : 0;
      const maxPair = validPairs.reduce<{ value: number; label: string } | null>(
        (best, cur) => (!best || cur.value > best.value ? cur : best),
        null
      );
      const latest = validPairs.length > 0 ? validPairs[validPairs.length - 1] : null;
      return {
        unionId: ds.unionId,
        label: ds.label,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        points: validPairs.length,
        sum,
        avg,
        maxValue: maxPair?.value ?? null,
        maxDate: maxPair?.label ?? '-',
        latestValue: latest?.value ?? null,
      };
    });
  }, [chartData]);

  const sliderStart = startDate.includes('T') ? startDate.split('T')[0] : startDate;
  const hourlyDay = sliderStart || maxDate;
  const selectDay = (day: string) => {
    if (!day) return;
    setHourlyDay(day);
    setActivePreset(null);
  };
  const sliderEnd = endDate.includes('T') ? endDate.split('T')[0] : endDate;

  return (
    <div className="trends space-y-5 pb-12">
      <section className="trend-panel bg-[#FFFCF6]">
        <div className="trend-header px-4 sm:px-7 py-4 sm:py-5">
          <h2 className="text-xl sm:text-2xl text-ink font-extrabold mb-3">军队贡献趋势</h2>
          <div className="flex items-center flex-wrap gap-2 max-w-full md:max-w-[52%]">
              <button
                type="button"
                onClick={handleQueryMyUnion}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface shadow-xs active:shadow-none transition cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-primary-500" />
                {myUnion
                  ? `一键查我军 (${myUnion.name || `#${myUnion.unionId}`})`
                  : '绑定并查询我军'}
              </button>

              {(favoriteIds.length > 0 || myUnion) && (
                <button
                  type="button"
                  onClick={handleQueryMyAndFavorites}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-border-strong bg-surface-raised text-ink-secondary hover:text-ink hover:bg-surface shadow-xs active:shadow-none transition cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 text-warning-500" />
                  对比我军 + 关注 ({favoriteIds.length})
                </button>
              )}
          </div>
        </div>
        <div className="p-4 sm:p-6 space-y-5">
          {/* 分析标准：仅保留「按总贡献」与「按贡献增长」（与排行榜保持一致） */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              分析标准
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ANALYSIS_STANDARDS.map(item => {
                const Icon = item.icon;
                const active = dataType === item.id;
                return (
                  <button
                    key={item.id}
                    aria-pressed={active}
                    type="button"
                    onClick={() => setDataType(item.id)}
                    className={`trend-standard flex items-center justify-between gap-2 px-3 sm:px-4 py-3 rounded-2xl text-left transition cursor-pointer ${
                      active
                        ? 'ring-1 ring-[#B55328]'
                        : 'ring-1 ring-border hover:ring-primary-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                          active
                            ? 'bg-[#F7BA6A] text-[#582608]'
                            : 'bg-primary-100 text-primary-600'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            active ? 'text-ink' : 'text-ink-secondary'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="text-xs text-ink-muted mt-0.5">{item.desc}</div>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition ${
                        active
                          ? 'bg-[#F7BA6A] text-[#582608]'
                          : 'border border-border-strong bg-surface-raised'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 表单控件网格 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">
                查询方式
              </label>
              <select
                value={queryType}
                onChange={e => {
                  const next = e.target.value as ChartQueryType;
                  queryDrafts.current[queryType] = queryValue;
                  setQueryType(next);
                  const defaultId = next === 'id' && myUnion ? String(myUnion.unionId) : '';
                  setQueryValue(queryDrafts.current[next] ?? defaultId);
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner text-ink focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-500"
              >
                <option value="id">按军队 ID（可多选）</option>
                <option value="name">按军队名称搜索（可多选）</option>
                <option value="rank">
                  {dataType === 'growth' ? '按贡献增长 Top N' : '按总贡献 Top N'}
                </option>
                <option value="value_range">
                  {dataType === 'growth' ? '按贡献增长区间筛选' : '按总贡献区间筛选'}
                </option>
              </select>
            </div>

            <div key={queryType} className="ui-enter min-w-0">
              {queryType === 'value_range' ? (
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">
                    {dataType === 'growth' ? '贡献增长范围' : '总贡献范围'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={minValue}
                      onChange={e => setMinValue(e.target.value)}
                      placeholder="最小值"
                      className="w-1/2 px-2.5 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none focus:border-primary-500 tabular-nums"
                    />
                    <input
                      type="number"
                      value={maxValue}
                      onChange={e => setMaxValue(e.target.value)}
                      placeholder="最大值"
                      className="w-1/2 px-2.5 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none focus:border-primary-500 tabular-nums"
                    />
                  </div>
                </div>
              ) : queryType === 'id' || queryType === 'name' ? (
                <UnionPicker
                  mode={queryType}
                  value={queryValue}
                  onChange={setQueryValue}
                  myUnionId={myUnion?.unionId}
                  favoriteIds={favoriteIds}
                />
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">
                    排行榜 Top 数量
                  </label>
                  <input
                    type="number"
                    value={queryValue}
                    onChange={e => setQueryValue(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') void executeQuery();
                    }}
                    placeholder="例如: 10 (最多50)"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-500"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">
                时间尺度
              </label>
              <select
                value={scale}
                onChange={e => handleScaleChange(e.target.value as ChartScale)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner text-ink focus:outline-none focus:border-primary-500"
              >
                <option value="hourly">按小时</option>
                <option value="daily">按日</option>
                <option value="weekly">按周</option>
                <option value="monthly">按月</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <span className="shrink-0 font-semibold text-ink-secondary">快捷时段</span>
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5">
                {(
                  [
                    ['this_week', '本周'],
                    ['last_week', '上周'],
                    ['this_month', '本月'],
                    ['14d', '近14天'],
                    ['30d', '近30天'],
                    ['24h', '单日按小时'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={activePreset === key}
                    type="button"
                    onClick={() => applyPresetRange(key)}
                    className={`px-1 sm:px-3 py-1.5 rounded-full transition cursor-pointer ${
                      activePreset === key
                        ? 'bg-primary-500 text-white font-bold shadow-sm'
                        : 'bg-surface text-ink-secondary hover:bg-surface-sunken hover:text-ink font-normal'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Collapsible open={scale === 'hourly'}>
                <div className="rounded-2xl bg-white/90 border border-[#F0DEC8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center flex-wrap gap-2.5">
                    <label className="text-xs font-bold text-[#6E4B32] whitespace-nowrap">
                      选择查询日期
                    </label>
                    <input
                      type="date"
                      min={minDate}
                      max={maxDate}
                      value={hourlyDay}
                      onChange={e => selectDay(e.target.value)}
                      className="px-3 py-1.5 text-sm rounded-lg border border-[#EED8BE] bg-white text-[#4A2E1B] focus:outline-none focus:border-[#D87245] tabular-nums"
                    />
                  </div>
                  <span className="text-xs text-[#8C6B53] tabular-nums">
                    {hourlyDay} 00:00 至次日 00:00（24 小时）
                  </span>
                </div>
              </Collapsible>
              <Collapsible open={scale !== 'hourly'}>
                <CalendarRangeSlider
                  minDate={minDate}
                  maxDate={maxDate}
                  startDate={sliderStart}
                  endDate={sliderEnd}
                  compact
                  onChange={(s, e) => {
                    setStartDate(s);
                    setEndDate(e);
                    setActivePreset(null);
                  }}
                />
              </Collapsible>
            </div>
          </div>

          {statusMessage && (
            <div
              className={`rounded-md px-4 py-2.5 text-xs font-semibold flex items-center gap-2 border-l-4 ${
                statusMessage.type === 'error'
                  ? 'bg-danger-100 text-danger-700 border-danger-500'
                  : statusMessage.type === 'success'
                  ? 'bg-success-100 text-success-700 border-success-500'
                  : 'bg-primary-100 text-primary-700 border-primary-500'
              }`}
            >
              {statusMessage.type === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </div>

        <div className="relative overflow-hidden bg-[#D87245] px-4 sm:px-6 py-4 flex items-center flex-wrap justify-between gap-3">
          <TopWaveNotch fill="#FFFCF6" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-7 size-20 rounded-full bg-[#8D4B28]/85" />
          <div className="relative z-10 inline-flex rounded-full bg-[#A54A24] p-1 text-xs">
            <button
              type="button"
              onClick={() => setSeriesType('line')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-bold transition cursor-pointer ${
                seriesType === 'line'
                  ? 'bg-white text-[#5C2B0C] shadow-sm'
                  : 'text-[#FFF3E5] hover:text-white'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
              折线图
            </button>
            <button
              type="button"
              onClick={() => setSeriesType('bar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-bold transition cursor-pointer ${
                seriesType === 'bar'
                  ? 'bg-white text-[#5C2B0C] shadow-sm'
                  : 'text-[#FFF3E5] hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              柱状图
            </button>
          </div>

          <div className="trend-actions relative flex items-center flex-wrap gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-full text-xs font-bold bg-[#FFF7EA]/95 text-[#8D4B28] hover:bg-white shadow-xs disabled:opacity-60 transition cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D87245]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#A86238]" />
              )}
              导出 Excel
            </button>
            <button
              type="button"
              disabled={!chartData || chartData.labels.length === 0}
              onClick={handleExportImage}
              className="inline-flex items-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-full text-xs font-bold bg-[#FFF7EA]/95 text-[#8D4B28] hover:bg-white shadow-xs disabled:opacity-50 transition cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#A86238]" />
              导出 PNG
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void executeQuery()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-extrabold bg-[#F7BA6A] hover:bg-[#FFCB85] text-[#5C2B0C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:shadow-none disabled:opacity-60 shadow-[0_6px_16px_-4px_rgba(74,34,12,0.38)] transition cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              生成趋势图表
            </button>
          </div>
        </div>
      </section>

      {/* ECharts 画布卡片（支持「智能聚焦 Y 轴」与「分军独立小图」双视图） */}
      <section className="trend-panel bg-white">
        {chartData && chartData.labels.length > 0 && (
          <div className="px-5 py-3 bg-[#FFF8EE] border-b border-[#F3E2CE] flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center flex-wrap gap-2">
              {/* 视图模式：合并对比 vs 分军小图 */}
              <div className="inline-flex items-center rounded-full bg-white border border-[#EED8BE] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewLayout('combined')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold transition cursor-pointer ${
                    viewLayout === 'combined'
                      ? 'bg-primary-500 text-white'
                      : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                  }`}
                >
                  <LineChart className="w-3.5 h-3.5" />
                  合并对比
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('grid')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold transition cursor-pointer ${
                    viewLayout === 'grid'
                      ? 'bg-primary-500 text-white'
                      : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  分军小图 ({chartData.datasets.length})
                </button>
              </div>

              {/* Y轴缩放模式：智能聚焦差异 vs 从0起点 */}
              {seriesType === 'line' && (
                <div className="inline-flex items-center rounded-full bg-white border border-[#EED8BE] p-0.5">
                  <button
                    type="button"
                    onClick={() => setYAxisMode('focus')}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold transition cursor-pointer ${
                      yAxisMode === 'focus'
                        ? 'bg-[#F7BA6A] text-[#5C2B0C]'
                        : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                    }`}
                  >
                    <Focus className="w-3.5 h-3.5" />
                    聚焦差异
                  </button>
                  <button
                    type="button"
                    onClick={() => setYAxisMode('zero')}
                    className={`px-3 py-1 rounded-full font-bold transition cursor-pointer ${
                      yAxisMode === 'zero'
                        ? 'bg-[#F7BA6A] text-[#5C2B0C]'
                        : 'text-[#7D5A44] hover:text-[#4A2E1B]'
                    }`}
                  >
                    从 0 起点
                  </button>
                </div>
              )}
            </div>

            <span className="text-[11px] text-[#8C6B53]">
              {viewLayout === 'combined'
                ? '悬停某条曲线或图例可单独高亮 · 鼠标滚轮可局部缩放'
                : '每支军队独立放大展示 · 点击卡片名称可查看详细档案'}
            </span>
          </div>
        )}

        <div className="p-2 sm:p-5">
          {chartData && chartData.labels.length > 0 ? (
            viewLayout === 'combined' ? (
              <EChartBox ref={chartBoxRef} option={chartOption} loading={loading} className="w-full h-[360px] sm:h-[480px]" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {smallMultipleItems.map(card => (
                  <div
                    key={card.label}
                    className="rounded-tl-[26px] rounded-tr-[16px] rounded-b-[16px] bg-[#FFFBF5] border border-[#F3E2CE] p-3.5 flex flex-col gap-2 hover:shadow-[0_8px_20px_-10px_rgba(141,75,40,0.22)] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={!card.unionId}
                        onClick={() => card.unionId && onOpenUnionDetail(card.unionId)}
                        className="inline-flex items-center gap-2 min-w-0 text-left group cursor-pointer disabled:cursor-default"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: card.color }}
                        />
                        <span className="text-xs font-extrabold text-[#4A2E1B] group-hover:text-[#D87245] truncate transition">
                          {card.label}
                        </span>
                      </button>

                      {card.isDailyGrowth ? (
                        card.lowDays === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 text-[10px] font-bold shrink-0">
                            全勤满贡
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFE2EA] text-[#A61E4D] text-[10px] font-bold shrink-0 tabular-nums">
                            缺贡 {card.lowDays} 天
                          </span>
                        )
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#8C6B53] tabular-nums">
                      <span>
                        均值 <b className="text-[#4A2E1B]">{formatCompactNumber(card.avgV, 2)}</b>
                      </span>
                      <span>
                        低 {formatCompactNumber(card.minV, 2)} · 高 {formatCompactNumber(card.maxV, 2)}
                      </span>
                    </div>

                    <div className="rounded-xl bg-white border border-[#F6E9D8] pt-1">
                      <EChartBox option={card.option} className="w-full h-[155px]" />
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="min-h-44 px-4 py-5 text-center rounded-2xl bg-linear-to-b from-[#FFFAF0] to-white flex flex-col items-center justify-center text-ink-muted gap-3">
              {loading ? (
                <>
                  <Loader2 className="w-7 h-7 animate-spin text-[#D87245]" />
                  <span className="text-sm font-semibold text-[#4A2E1B]">正在加载图表数据...</span>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-[#FFF4E0] flex items-center justify-center">
                    <LineChart className="w-6 h-6 text-[#D87245]" />
                  </div>
                  <p className="text-sm font-semibold text-[#4A2E1B]">在这里查看军队走势</p>
                  <p className="text-xs text-[#8C6B53]">
                    点击「生成趋势图表」，或在排行榜勾选多支军队进行对比。
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 区间统计摘要表（橙白相间与排行榜风格统一） */}
      {datasetStats.length > 0 && (
        <section className="trend-panel bg-white">
          <div className="h-[3px] w-full bg-accent-400" />
          <div className="px-5 py-3.5 bg-accent-50 border-b border-accent-200 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            各军队区间统计摘要（点击军队名称查看详细档案）
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] whitespace-nowrap text-sm border-collapse">
              <thead className="bg-accent-50/70 border-b border-accent-200 text-xs text-ink-muted uppercase tracking-wide">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">军队名称</th>
                  <th className="px-4 py-3 text-right font-semibold">有效点数</th>
                  {dataType === 'growth' && (
                    <th className="px-4 py-3 text-right font-semibold">区间累计增长</th>
                  )}
                  <th className="px-4 py-3 text-right font-semibold">
                    {dataType === 'growth' ? '平均每期增长' : '区间均值'}
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">最新值</th>
                  <th className="px-5 py-3 text-right font-semibold">区间峰值 (时间)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-accent-200/55 tabular-nums">
                {datasetStats.map((row, idx) => (
                  <tr
                    key={`${row.unionId ?? ''}-${row.label}`}
                    className={
                      idx % 2 === 1
                        ? 'bg-accent-100/80 hover:bg-accent-100 transition-colors'
                        : 'bg-surface-raised hover:bg-accent-50 transition-colors'
                    }
                  >
                    <td className="px-5 py-3 font-semibold text-ink">
                      <button
                        type="button"
                        disabled={!row.unionId}
                        onClick={() => row.unionId && onOpenUnionDetail(row.unionId)}
                        className="inline-flex items-center gap-2 hover:text-primary-600 disabled:cursor-default cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span>{row.label}</span>
                        {row.unionId && (
                          <span className="text-xs font-normal text-ink-muted">
                            #{row.unionId}
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right text-ink-muted">{row.points}</td>
                    {dataType === 'growth' && (
                      <td
                        className="px-4 py-3 text-right font-semibold text-success-600"
                        title={formatExactNumber(row.sum)}
                      >
                        +{formatCompactNumber(row.sum)}
                      </td>
                    )}
                    <td
                      className="px-4 py-3 text-right text-ink-secondary"
                      title={formatExactNumber(row.avg)}
                    >
                      {formatCompactNumber(row.avg)}
                    </td>
                    <td
                      className="px-4 py-3 text-right text-ink-secondary"
                      title={formatExactNumber(row.latestValue)}
                    >
                      {formatCompactNumber(row.latestValue)}
                    </td>
                    <td
                      className="px-5 py-3 text-right text-ink-secondary"
                      title={formatExactNumber(row.maxValue)}
                    >
                      <span className="font-semibold text-ink">
                        {formatCompactNumber(row.maxValue)}
                      </span>{' '}
                      <span className="text-xs text-ink-muted">({row.maxDate})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
