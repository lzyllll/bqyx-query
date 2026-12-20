import { cachedUnionName, rememberUnionNames, type UnionName } from './unionNames';
import type {
  AnalyticsOverviewResponse,
  ChartDataResponse,
  ChartDataType,
  ChartMetric,
  ChartQueryType,
  ChartScale,
  LatestSnapshotMeta,
  RankBoardResponse,
  RankPeriod,
  SubBoardType,
  UnionDetailResponse,
  UnionHourlyPoint,
  UnionSearchItem,
} from '../types/api';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SnapshotGapReport {
  start: string | null;
  end: string | null;
  days: {
    date: string;
    first: number;
    last: number;
    gaps: { hour: number; status: 'missing' | 'failed' | 'running' }[];
  }[];
}

export function fetchSnapshotGaps(signal: AbortSignal) {
  return fetchJson<SnapshotGapReport>('/api/rank/gaps', signal);
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  const text = await res.text();
  let json: ApiEnvelope<T>;
  try {
    json = JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    throw new Error(`服务器返回异常 (${res.status})`);
  }
  if (!res.ok || !json.success || json.data === undefined) {
    throw new Error(json.error || `请求失败 (${res.status})`);
  }
  return json.data;
}

export async function downloadFromApi(url: string, fallbackName: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) {
    let msg = `导出失败 (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson.error) msg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const disposition = res.headers.get('Content-Disposition') || '';
  let fileName = fallbackName;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (utf8Match?.[1]) {
    try {
      fileName = decodeURIComponent(utf8Match[1]);
    } catch {
      fileName = utf8Match[1];
    }
  } else if (plainMatch?.[1]) {
    fileName = plainMatch[1];
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}

export function fetchRankMeta(refresh = false): Promise<LatestSnapshotMeta> {
  const qs = refresh ? '?refresh=1' : '';
  return fetchJson<LatestSnapshotMeta>(`/api/rank/meta${qs}`);
}

export interface FetchRankParams {
  period: RankPeriod;
  date?: string;
  month?: string;
  startDate?: string;
  endDate?: string;
  includeNew?: boolean;
  refresh?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  search?: string;
  minMembers?: number;
  hideZero?: boolean;
  trend?: 'all' | 'up' | 'down';
  topLimit?: number;
  unionIds?: number[];
  myUnionId?: number | null;
}

export async function fetchRankBoard(params: FetchRankParams, signal?: AbortSignal): Promise<RankBoardResponse> {
  const sp = new URLSearchParams();
  sp.set('period', params.period);
  if (params.date) sp.set('date', params.date);
  if (params.month) sp.set('month', params.month);
  if (params.startDate) sp.set('startDate', params.startDate);
  if (params.endDate) sp.set('endDate', params.endDate);
  if (params.includeNew) sp.set('includeNew', '1');
  if (params.refresh) sp.set('refresh', '1');
  if (params.page && params.page > 0) sp.set('page', String(params.page));
  if (params.pageSize !== undefined) sp.set('pageSize', String(params.pageSize));
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortDir) sp.set('sortDir', params.sortDir);
  if (params.search && params.search.trim()) sp.set('search', params.search.trim());
  if (params.minMembers && params.minMembers > 0) sp.set('minMembers', String(params.minMembers));
  if (params.hideZero) sp.set('hideZero', '1');
  if (params.trend && params.trend !== 'all') sp.set('trend', params.trend);
  if (params.topLimit && params.topLimit > 0) sp.set('topLimit', String(params.topLimit));
  if (params.unionIds && params.unionIds.length > 0) sp.set('unionIds', params.unionIds.join(','));
  if (params.myUnionId && params.myUnionId > 0) sp.set('myUnionId', String(params.myUnionId));
  const board = await fetchJson<RankBoardResponse>(`/api/rank?${sp.toString()}`, signal);
  rememberUnionNames([...board.items, ...(board.topThree ?? []), ...(board.myUnionItem ? [board.myUnionItem] : [])]);
  return board;
}

export async function fetchChartUnionNames(ids: number[], signal: AbortSignal) {
  const missing = ids.filter(id => !cachedUnionName(id));
  if (missing.length) {
    const params = new URLSearchParams({ ids: missing.join(',') });
    const rows = await fetchJson<UnionName[]>(`/api/charts/union-names?${params}`, signal);
    rememberUnionNames(rows);
  }
  return ids.map(unionId => ({ unionId, name: cachedUnionName(unionId) }));
}

export async function searchUnionsApi(q: string, limit = 15, signal?: AbortSignal): Promise<UnionSearchItem[]> {
  const sp = new URLSearchParams({ q, limit: String(limit) });
  const rows = await fetchJson<UnionSearchItem[]>(`/api/unions/search?${sp.toString()}`, signal);
  rememberUnionNames(rows);
  return rows;
}

export async function fetchUnionDetail(
  unionId: number,
  days = 30,
  hours = 24,
  signal?: AbortSignal
): Promise<UnionDetailResponse> {
  const detail = await fetchJson<UnionDetailResponse>(`/api/unions/${unionId}/detail?days=${days}&hours=${hours}`, signal);
  rememberUnionNames([detail.profile]);
  return detail;
}

export function fetchUnionHourly(unionId: number, hours: number, signal: AbortSignal) {
  return fetchJson<UnionHourlyPoint[]>(`/api/unions/${unionId}/hourly?hours=${hours}`, signal);
}

export interface ExportRankParams extends FetchRankParams {
  subBoard: SubBoardType;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  search?: string;
  minMembers?: number;
  hideZero?: boolean;
  trend?: 'all' | 'up' | 'down';
  limit?: number;
  unionIds?: number[];
}

export function exportFilteredRankExcel(params: ExportRankParams): Promise<void> {
  const sp = new URLSearchParams();
  sp.set('period', params.period);
  sp.set('subBoard', params.subBoard);
  if (params.date) sp.set('date', params.date);
  if (params.month) sp.set('month', params.month);
  if (params.startDate) sp.set('startDate', params.startDate);
  if (params.endDate) sp.set('endDate', params.endDate);
  if (params.includeNew) sp.set('includeNew', '1');
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortDir) sp.set('sortDir', params.sortDir);
  if (params.search) sp.set('search', params.search);
  if (params.minMembers && params.minMembers > 0) sp.set('minMembers', String(params.minMembers));
  if (params.hideZero) sp.set('hideZero', '1');
  if (params.trend && params.trend !== 'all') sp.set('trend', params.trend);
  if (params.limit && params.limit > 0) sp.set('limit', String(params.limit));
  if (params.unionIds && params.unionIds.length > 0) sp.set('unionIds', params.unionIds.join(','));
  return downloadFromApi(`/api/export/rank?${sp.toString()}`, `排行榜_${params.period}.xlsx`);
}

export interface FetchChartParams {
  queryType: ChartQueryType;
  queryValue?: string;
  minValue?: string;
  maxValue?: string;
  startDate: string;
  endDate: string;
  scale: ChartScale;
  type: ChartDataType;
  metric: ChartMetric;
}

function buildChartQueryString(params: FetchChartParams): string {
  const sp = new URLSearchParams();
  sp.set('queryType', params.queryType);
  sp.set('startDate', params.startDate);
  sp.set('endDate', params.endDate);
  sp.set('scale', params.scale);
  sp.set('type', params.type);
  sp.set('metric', params.metric);
  if (params.queryType === 'value_range') {
    if (params.minValue !== undefined) sp.set('minValue', params.minValue);
    if (params.maxValue !== undefined) sp.set('maxValue', params.maxValue);
  } else if (params.queryValue !== undefined) {
    sp.set('queryValue', params.queryValue);
  }
  return sp.toString();
}

export async function fetchChartData(params: FetchChartParams, signal?: AbortSignal): Promise<ChartDataResponse> {
  const chart = await fetchJson<ChartDataResponse>(`/api/charts/union-data?${buildChartQueryString(params)}`, signal);
  rememberUnionNames(chart.datasets.flatMap(d => d.unionId ? [{ unionId: d.unionId, name: d.label }] : []));
  return chart;
}

export function exportChartDataExcel(params: FetchChartParams): Promise<void> {
  return downloadFromApi(`/api/export/chart-data?${buildChartQueryString(params)}`, '图表数据.xlsx');
}

export function fetchAnalyticsOverview(
  days: number,
  signal?: AbortSignal
): Promise<AnalyticsOverviewResponse> {
  return fetchJson<AnalyticsOverviewResponse>(`/api/analytics/overview?days=${days}`, signal);
}

const _trackedSessionKeys = new Set<string>();

/** 同一浏览器会话内仅上报一次（用于收藏、关注过滤等开关型操作，避免反复点击或批量勾选放大计数） */
export function trackFeatureOncePerSession(
  featureKey: string,
  targetLabel?: string,
  meta?: Record<string, unknown>
): void {
  const storageKey = `bqyx_tracked:${featureKey}`;
  if (_trackedSessionKeys.has(storageKey)) return;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(storageKey) === '1') {
      _trackedSessionKeys.add(storageKey);
      return;
    }
    _trackedSessionKeys.add(storageKey);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(storageKey, '1');
    }
  } catch {
    _trackedSessionKeys.add(storageKey);
  }
  trackFeature(featureKey, targetLabel, meta);
}

/** 轻量无阻塞前端功能埋点（绝不抛错、不影响交互） */
export function trackFeature(
  featureKey: string,
  targetLabel?: string,
  meta?: Record<string, unknown>
): void {
  try {
    const body = JSON.stringify({
      eventType: 'ui_action',
      featureKey,
      targetLabel: targetLabel ?? null,
      meta: meta ?? null,
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/track', blob);
      return;
    }
    void fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 静默忽略埋点异常
  }
}
