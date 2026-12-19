/**
 * Constraint brief (Refactoring UI):
 * - Single primary action on page: 「查询」 button (bg-primary-500 text-white shadow-sm §2.8).
 * - Selectable mode cards use flipped contrast (§5.6.1): soft primary-50 tint + 2px primary-500
 *   border + radio indicator rather than glaring solid blocks (§2.4).
 * - Outer spacing (space-y-6 / p-6) > inner spacing (space-y-2 / gap-2) (§3.6).
 * - Section footer separated by subtle neutral-50 background change (§8.5.2).
 */
import {
  Check,
  Clock,
  Flame,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import type { RankBoardMeta, RankingMode, TimePreset } from '../../types/api';
import {
  diffDateDays,
  formatMonthDayCn,
  formatTimeShort,
} from '../../utils/format';
import { TopWaveNotch } from '../AmbientMilkTeaBg';
import { CalendarRangeSlider } from '../CalendarRangeSlider';
import { ControlsSideArt } from './ControlsSideArt';

export interface LeaderboardFilterState {
  search: string;
  topLimit: number; // 0 = all
  minMembers: number;
  hideZero: boolean;
  trend: 'all' | 'up' | 'down';
  onlyFavorites: boolean;
  pinMyUnion: boolean;
  compactNumbers: boolean;
}

interface LeaderboardControlsProps {
  draftMode: RankingMode;
  onDraftModeChange: (mode: RankingMode) => void;
  draftPreset: TimePreset;
  onSelectDraftPreset: (preset: Exclude<TimePreset, 'custom'>) => void;
  draftStart: string;
  draftEnd: string;
  onDraftRangeChange: (start: string, end: string) => void;
  hasPendingChanges: boolean;
  onSubmitQuery: () => void;
  minDate: string;
  maxDate: string;
  meta: RankBoardMeta | null;
  loading: boolean;
  onRefresh: () => void;
}

const RANKING_MODES: Array<{
  id: RankingMode;
  label: string;
  desc: string;
  icon: typeof Trophy;
}> = [
  {
    id: 'growth',
    label: '贡献增长排名',
    desc: '自选统计时间，按所选天数贡献增长排名',
    icon: Flame,
  },
  {
    id: 'total',
    label: '按总贡献排名',
    desc: '按全服军队累计总贡献高低排名',
    icon: Trophy,
  },
];

const TIME_PRESETS: Array<{ id: Exclude<TimePreset, 'custom'>; label: string }> = [
  { id: 'last_1h', label: '近1小时' },
  { id: 'today', label: '今日实时' },
  { id: 'yesterday', label: '昨日' },
  { id: 'this_week', label: '本周' },
  { id: 'last_week', label: '上周' },
  { id: 'this_month', label: '本月' },
];

export function LeaderboardControls({
  draftMode,
  onDraftModeChange,
  draftPreset,
  onSelectDraftPreset,
  draftStart,
  draftEnd,
  onDraftRangeChange,
  hasPendingChanges,
  onSubmitQuery,
  minDate,
  maxDate,
  meta,
  loading,
  onRefresh,
}: LeaderboardControlsProps) {
  const draftDays = Math.max(1, diffDateDays(draftStart, draftEnd) + 1);

  return (
    <div className="relative">
      <ControlsSideArt />
      <section className="relative z-10 rounded-tl-[42px] rounded-tr-[24px] rounded-b-[24px] bg-[#FFF6EA] border border-[#F2DEC8] shadow-[0_14px_30px_-14px_rgba(141,75,40,0.22)] overflow-hidden">
        {/* 顶部居中白色波浪凹槽 */}
        <TopWaveNotch fill="#F6EAE0" />

        {/* 右上角焦糖陶红挂签 */}
        <div className="absolute top-0 right-5 px-2.5 pt-2 pb-2.5 rounded-b-xl bg-[#D87245] text-[#FFF7EA] shadow-[0_4px_12px_-4px_rgba(141,75,40,0.35)] flex items-center justify-center select-none">
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </div>

      {/* Main Form Area */}
      <div className="p-5 sm:p-6 space-y-6">
        {/* Group 1: 排名方式 */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#7D5128]">
              排名方式
            </h2>
            {meta && (
              <div className="hidden sm:flex items-center gap-2 text-xs text-[#7D5A44] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#D9822B]" />
                <span>
                  已展示快照：{meta.startPoint.slice(5)} → {meta.endPoint.slice(5)}
                </span>
                <span className="text-[#DFC29B]">·</span>
                <span>
                  {meta.cached ? '缓存' : '实时'} {formatTimeShort(meta.cachedAt)}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {RANKING_MODES.map(item => {
              const Icon = item.icon;
              const active = draftMode === item.id;
              const isTotal = item.id === 'total';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onDraftModeChange(item.id)}
                  className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-tl-[26px] rounded-tr-[16px] rounded-b-[16px] text-left transition cursor-pointer ${
                    active
                      ? isTotal
                        ? 'bg-[#FFE6A8] ring-2 ring-[#F08C2E] shadow-[0_6px_16px_-8px_rgba(240,140,46,0.45)]'
                        : 'bg-[#FFE1E9] ring-2 ring-[#E65578] shadow-[0_6px_16px_-8px_rgba(230,85,120,0.4)]'
                      : 'bg-white/90 hover:bg-white shadow-[0_3px_10px_-6px_rgba(140,85,30,0.18)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                        active
                          ? isTotal
                            ? 'bg-[#F08C2E] text-white'
                            : 'bg-[#E65578] text-white'
                          : isTotal
                          ? 'bg-[#FFF0CC] text-[#B8620A]'
                          : 'bg-[#FFE6EC] text-[#C83758]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-extrabold ${
                          active ? 'text-[#4A2E1B]' : 'text-[#5C3D28]'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-xs text-[#8C6B53] truncate mt-0.5">
                        {item.desc}
                      </div>
                    </div>
                  </div>

                  {/* Radio check indicator */}
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition ${
                      active
                        ? isTotal
                          ? 'bg-[#F08C2E] text-white'
                          : 'bg-[#E65578] text-white'
                        : 'border border-[#DFC7A7] bg-white'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Group 2: 统计时间（仅在「贡献增长排名」下展开） */}
        {draftMode === 'growth' && (
          <div className="space-y-3">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#7D5128] mr-1">
                统计时间
              </span>
              {TIME_PRESETS.map(preset => {
                const active = draftPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectDraftPreset(preset.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs transition cursor-pointer ${
                      active
                        ? 'bg-[#F08C2E] text-white font-bold shadow-[0_4px_10px_-3px_rgba(240,140,46,0.55)]'
                        : 'bg-white/90 text-[#6E4B32] hover:bg-white hover:text-[#4A2E1B] font-semibold'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              {draftPreset === 'custom' && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#DFF5E8] text-[#146C43]">
                  <SlidersHorizontal className="w-3 h-3" />
                  自定义 · {draftDays}天增长
                </span>
              )}
            </div>

            {draftPreset === 'last_1h' ? (
              <div className="rounded-2xl bg-white/90 px-4 py-3 text-xs text-[#6E4B32] flex items-center justify-between gap-3">
                <span>按最新整点快照对比上一小时，查看过去 1 小时的贡献飙升与排名变动。</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE2EA] text-[#A61E4D] font-bold shrink-0">
                  1小时增长
                </span>
              </div>
            ) : (
              <div className="rounded-2xl bg-white/90 p-1">
                <CalendarRangeSlider
                  minDate={minDate}
                  maxDate={maxDate}
                  startDate={draftStart}
                  endDate={draftEnd}
                  onChange={onDraftRangeChange}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Action Bar: 致敬参考图焦糖陶红底条 + 暖杏金「查询」胶囊 + 右下角烤可可圆弧 */}
      <div className="relative overflow-hidden px-5 sm:px-6 py-4 bg-[#D87245] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* 顶部居中柔和白弧凹槽 */}
        <TopWaveNotch fill="#FFF6EA" />

        {/* 右下角深可可 1/4 圆弧装饰（参考图同款右下深棕角标） */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 -bottom-7 w-20 h-20 rounded-full bg-[#8D4B28]/85"
        />

        <div className="relative z-10 text-xs flex items-center flex-wrap gap-2 tabular-nums">
          {hasPendingChanges ? (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF7EA] text-[#8D4B28] font-bold shadow-2xs">
              {draftMode === 'total'
                ? '条件已变更为「按总贡献排名」，请点击查询更新结果'
                : draftPreset === 'last_1h'
                ? '条件已变更为「近1小时增长排名」，请点击查询更新结果'
                : `已选择 ${formatMonthDayCn(draftStart)}${
                    draftStart !== draftEnd ? ` ~ ${formatMonthDayCn(draftEnd)}` : ''
                  }（${draftDays}天增长），请点击查询更新结果`}
            </span>
          ) : (
            <span className="text-[#FFF3E6] font-medium">
              {draftMode === 'total'
                ? '当前条件：按总贡献排名（全服实时总榜）'
                : draftPreset === 'last_1h'
                ? '当前条件：贡献增长排名 · 近1小时（最新整点对比上一小时）'
                : `当前条件：贡献增长排名 · ${formatMonthDayCn(draftStart)}${
                    draftStart !== draftEnd ? ` ~ ${formatMonthDayCn(draftEnd)}` : ''
                  }（${draftDays}天增长）`}
            </span>
          )}
        </div>

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          {/* Secondary action */}
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            title="强制刷新当前榜单最新快照（跳过缓存）"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-[#FFF7EA]/95 text-[#8D4B28] hover:bg-white shadow-[0_3px_10px_-4px_rgba(74,34,12,0.3)] disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D87245]' : 'text-[#A86238]'}`}
            />
            刷新
          </button>

          {/* Primary action — 参考图底部同款暖杏金「选定」大胶囊 */}
          <button
            type="button"
            disabled={loading}
            onClick={onSubmitQuery}
            className={`min-w-[120px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full text-sm font-extrabold bg-[#F7BA6A] hover:bg-[#F5AC4E] text-[#5C2B0C] shadow-[0_6px_16px_-4px_rgba(74,34,12,0.38)] active:shadow-none disabled:opacity-60 transition cursor-pointer ${
              hasPendingChanges ? 'ring-2 ring-offset-2 ring-offset-[#D87245] ring-[#FFF3D6]' : ''
            }`}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>{hasPendingChanges ? '立即查询' : '查询'}</span>
          </button>
        </div>
      </div>
    </section>
    </div>
  );
}
