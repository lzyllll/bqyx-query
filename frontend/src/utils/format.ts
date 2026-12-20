import type { RankingMode, TimePreset } from '../types/api';

/** 格式化大数字为紧凑中文单位（万 / 亿） */
export function formatCompactNumber(num: number | null | undefined, precision: number = 2): string {
  if (num === null || num === undefined || Number.isNaN(num)) {
    return '-';
  }
  const abs = Math.abs(num);
  if (abs < 10_000) {
    return Math.round(num).toLocaleString('zh-CN');
  }
  if (abs < 100_000_000) {
    return `${parseFloat((num / 10_000).toFixed(precision))}万`;
  }
  return `${parseFloat((num / 100_000_000).toFixed(precision))}亿`;
}

/** 精确千分位数字 */
export function formatExactNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || Number.isNaN(num)) {
    return '-';
  }
  return Math.round(num).toLocaleString('zh-CN');
}

/** 带正负号的数字 */
export function formatSignedNumber(num: number | null | undefined, compact: boolean = false): string {
  if (num === null || num === undefined || Number.isNaN(num)) {
    return '-';
  }
  const prefix = num > 0 ? '+' : '';
  return `${prefix}${compact ? formatCompactNumber(num) : formatExactNumber(num)}`;
}

/** 获取东八区日期字符串 YYYY-MM-DD */
export function getCstDateStr(offsetDays: number = 0): string {
  const utc8 = Date.now() + 8 * 60 * 60 * 1000;
  const d = new Date(utc8);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

/** 解析 YYYY-MM-DD 为 UTC Date */
export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

/** 日期字符串增减天数 */
export function shiftDate(dateStr: string, offsetDays: number): string {
  const dt = parseDateStr(dateStr);
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().split('T')[0];
}

/** 计算两个 YYYY-MM-DD 之间相差的天数 (end - start) */
export function diffDateDays(startDate: string, endDate: string): number {
  const ms = parseDateStr(endDate).getTime() - parseDateStr(startDate).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

/** 限制日期在 [minDate, maxDate] 内 */
export function clampDate(dateStr: string, minDate: string, maxDate: string): string {
  if (dateStr < minDate) return minDate;
  if (dateStr > maxDate) return maxDate;
  return dateStr;
}

/** 格式化为 MM-DD（仅显示月和日） */
export function formatMonthDay(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  return `${parts[1]}-${parts[2]}`;
}

/** 格式化为 M月D日（仅显示月和日） */
export function formatMonthDayCn(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  return `${Number(parts[1])}月${Number(parts[2])}日`;
}

/** 快照时间为北京时间 YYYY-MM-DD HH:00，同一天只显示一次日期。 */
export function formatSnapshotRange(start: string, end: string): string {
  const startDate = start.slice(0, 10);
  const endDate = end.slice(0, 10);
  const endLabel = startDate === endDate ? '' : `${formatMonthDayCn(endDate)} `;
  return `${formatMonthDayCn(startDate)} ${start.slice(11)} 至 ${endLabel}${end.slice(11)}`;
}

/** 获取 YYYY-MM 月份的首日与末日 */
export function getMonthDateBounds(yearMonth: string): { firstDay: string; lastDay: string } {
  const [y, m] = yearMonth.split('-').map(Number);
  const firstDay = `${y}-${String(m).padStart(2, '0')}-01`;
  const nextMonth = new Date(Date.UTC(y, m, 1));
  nextMonth.setUTCDate(nextMonth.getUTCDate() - 1);
  const lastDay = nextMonth.toISOString().split('T')[0];
  return { firstDay, lastDay };
}

/** YYYY-MM 增减月份 */
export function shiftYearMonth(yearMonth: string, offsetMonths: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** 获取给定日期所在自然周（周一 ~ 周日） */
export function getWeekBounds(dateStr: string): { monday: string; sunday: string } {
  const dt = parseDateStr(dateStr);
  const dow = dt.getUTCDay(); // 0=Sun
  const daysToMonday = dow === 0 ? 6 : dow - 1;
  const monday = shiftDate(dateStr, -daysToMonday);
  const sunday = shiftDate(monday, 6);
  return { monday, sunday };
}

/** 获取给定日期的星期简写 */
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export function getWeekdayShort(dateStr: string): string {
  const dt = parseDateStr(dateStr);
  return WEEKDAY_NAMES[dt.getUTCDay()] ?? '';
}

/** 根据时间预设计算在 [minDate, maxDate] 内的起止日期 */
export function getPresetDateRange(
  preset: Exclude<TimePreset, 'custom'>,
  minDate: string,
  maxDate: string
): { start: string; end: string } {
  const safeClamp = (d: string) => clampDate(d, minDate, maxDate);

  switch (preset) {
    case 'last_1h':
    case 'today':
      return { start: maxDate, end: maxDate };
    case 'yesterday': {
      const yest = safeClamp(shiftDate(maxDate, -1));
      return { start: yest, end: yest };
    }
    case 'this_week': {
      const { monday } = getWeekBounds(maxDate);
      return { start: safeClamp(monday), end: maxDate };
    }
    case 'last_week': {
      const { monday } = getWeekBounds(maxDate);
      const lastMon = safeClamp(shiftDate(monday, -7));
      const lastSun = safeClamp(shiftDate(monday, -1));
      return { start: lastMon, end: lastSun < lastMon ? lastMon : lastSun };
    }
    case 'this_month': {
      const firstDay = safeClamp(`${maxDate.slice(0, 7)}-01`);
      return { start: firstDay, end: maxDate };
    }
  }
}

/** 生成“X天增长”文案 */
export function formatGrowthDaysLabel(days: number): string {
  const safeDays = Math.max(1, Math.round(days));
  return `${safeDays}天增长`;
}

/** 格式化 ISO 时间为简洁时分秒 */
export function formatTimeShort(iso: string): string {
  try {
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  } catch {
    return '';
  }
}

export const METRIC_LABELS: Record<string, string> = {
  contribution: '总贡献',
  members_num: '军队人数',
  dps: '军队 DPS',
  life: '军队生命',
  money: '军队资金',
  level: '军队等级',
  bs: 'BS 值',
};

export const RANKING_MODE_LABELS: Record<RankingMode, string> = {
  total: '按总贡献排名',
  growth: '贡献增长排名',
};

export const TIME_PRESET_LABELS: Record<TimePreset, string> = {
  last_1h: '近1小时',
  today: '今日增长',
  yesterday: '昨日',
  this_week: '本周',
  last_week: '上周',
  this_month: '本月',
  custom: '自定义区间',
};
