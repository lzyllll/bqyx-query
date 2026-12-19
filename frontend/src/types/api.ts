export type RankPeriod =
  | 'total'
  | 'last_1h'
  | 'today'
  | 'daily'
  | 'this_week'
  | 'weekly'
  | 'monthly'
  | 'custom';

export type RankingMode = 'total' | 'growth';

export type TimePreset =
  | 'last_1h'
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'custom';

export type SubBoardType =
  | 'contribution'
  | 'per_member'
  | 'members'
  | 'riser'
  | 'dps'
  | 'level';

export type ChartMetric =
  | 'contribution'
  | 'members_num'
  | 'dps'
  | 'life'
  | 'money'
  | 'level'
  | 'bs';

export type ChartScale = 'hourly' | 'daily' | 'weekly' | 'monthly';
export type ChartDataType = 'total' | 'growth';
export type ChartQueryType = 'id' | 'name' | 'rank' | 'value_range';

export interface LatestSnapshotMeta {
  minDate: string;
  maxDate: string;
  latestHour: number;
}

export interface RankBoardItem {
  unionId: number;
  name: string;
  global_rank?: number | null;
  growth_rank: number | null;
  today_rank: number;
  prev_rank: number | null;
  rank_change: number | null;
  is_new: boolean;
  total_contribution: number;
  prev_contribution: number | null;
  growth: number | null;
  daily_avg: number | null;
  growth_rate: number | null;
  per_member_growth: number | null;
  per_member_total: number;
  level: number;
  level_change: number | null;
  members_num: number;
  members_change: number | null;
  dps: number;
  dps_change: number | null;
  life: number;
  money: number;
  bs: number;
  gap_to_prev_total: number;
  gap_to_prev_growth: number | null;
  overtake_days: number | null;
}

export interface RankBoardSummary {
  totalUnions: number;
  activeUnions: number;
  totalGrowth: number;
  avgGrowth: number;
  newEntrantsCount: number;
  topGrowthUnion: { unionId: number; name: string; growth: number } | null;
  biggestRiser: { unionId: number; name: string; rank_change: number; today_rank: number } | null;
  biggestMemberGain: { unionId: number; name: string; members_change: number; members_num: number } | null;
}

export interface RankBoardMeta {
  period: RankPeriod;
  dateRange: string;
  startPoint: string;
  endPoint: string;
  dayCount: number;
  minDate: string;
  maxDate: string;
  latestHour: number;
  cached: boolean;
  cachedAt: string;
}

export interface PaginationInfo {
  page: number;
  pageSize: number;
  totalFilteredCount: number;
  totalPages: number;
}

export interface RankBoardResponse {
  meta: RankBoardMeta;
  summary: RankBoardSummary;
  topThree?: RankBoardItem[];
  primaryMax?: number;
  myUnionItem?: RankBoardItem | null;
  myUnionFilteredIndex?: number | null;
  pagination?: PaginationInfo;
  items: RankBoardItem[];
}

export interface UnionSearchItem {
  unionId: number;
  name: string;
  today_rank: number | null;
  total_contribution: number;
  level: number;
  members_num: number;
}

export interface UnionDailyPoint {
  date: string;
  contribution: number;
  growth: number | null;
  level: number;
  members_num: number;
  dps: number;
  life: number;
  money: number;
  bs: number;
}

export interface UnionHourlyPoint {
  label: string;
  date: string;
  hour: number;
  contribution: number;
  growth: number | null;
  total_rank?: number | null;
  rank_change?: number | null;
}

export interface UnionNeighborInfo {
  unionId: number;
  name: string;
  rank: number;
  total_contribution: number;
  gap: number;
  avg7dGrowth: number;
  predictedDays: number | null;
}

export interface UnionDetailResponse {
  profile: {
    unionId: number;
    name: string;
    current_rank: number | null;
    total_contribution: number;
    level: number;
    members_num: number;
    dps: number;
    life: number;
    money: number;
    bs: number;
    per_member_total: number;
    updatedAt: string;
  };
  stats: {
    todayGrowth: number | null;
    yesterdayGrowth: number | null;
    avg7dGrowth: number;
    avg14dGrowth: number;
    avg30dGrowth: number;
    maxDailyGrowth: number | null;
    maxDailyDate: string | null;
    memberChange7d: number | null;
    dpsChange7d: number | null;
  };
  neighbors: {
    above: UnionNeighborInfo | null;
    below: UnionNeighborInfo | null;
  };
  recentDaily: UnionDailyPoint[];
  hourlyActivity: UnionHourlyPoint[];
}

export interface ChartDataResponse {
  labels: string[];
  datasets: {
    unionId?: number;
    label: string;
    data: (number | null)[];
  }[];
}

export interface ChartJumpPayload {
  unionIds: number[];
  scale?: ChartScale;
  type?: ChartDataType;
  metric?: ChartMetric;
  days?: number;
  nonce: number;
}

export interface MyUnionBinding {
  unionId: number;
  name?: string;
  boundAt: string;
}

export interface AnalyticsKpi {
  totalEvents: number;
  prevTotalEvents: number;
  growthPct: number | null;
  uniqueVisitors: number;
  todayEvents: number;
  avgDurationMs: number;
  mobileRatio: number;
  activeFeaturesCount: number;
  totalCatalogFeatures: number;
}

export interface AnalyticsDailyPoint {
  date: string;
  events: number;
  visitors: number;
}

export interface AnalyticsHourlyPoint {
  hour: number;
  label: string;
  events: number;
}

export interface AnalyticsCategoryItem {
  category: string;
  events: number;
  sharePct: number;
}

export interface AnalyticsFeatureItem {
  featureKey: string;
  featureName: string;
  category: string;
  events: number;
  uniqueVisitors: number;
  sharePct: number;
  avgDurationMs: number | null;
  lastUsedAt: string | null;
}

export interface AnalyticsRankPeriodItem {
  featureKey: string;
  name: string;
  events: number;
  sharePct: number;
}

export interface AnalyticsLabelCount {
  label: string;
  count: number;
}

export interface AnalyticsDeviceItem {
  device: string;
  label: string;
  count: number;
  sharePct: number;
}

export interface AnalyticsRecentEvent {
  id: number;
  createdAt: string;
  featureKey: string;
  featureName: string;
  category: string;
  durationMs: number | null;
  deviceType: string;
}

export interface AnalyticsOverviewResponse {
  rangeDays: number;
  generatedAt: string;
  kpi: AnalyticsKpi;
  dailyTrend: AnalyticsDailyPoint[];
  hourlyDistribution: AnalyticsHourlyPoint[];
  categoryBreakdown: AnalyticsCategoryItem[];
  featureRanking: AnalyticsFeatureItem[];
  coldFeatures: AnalyticsFeatureItem[];
  rankPeriodBreakdown: AnalyticsRankPeriodItem[];
  topSearchedKeywords: AnalyticsLabelCount[];
  topViewedUnions: AnalyticsLabelCount[];
  deviceBreakdown: AnalyticsDeviceItem[];
  recentEvents: AnalyticsRecentEvent[];
}
