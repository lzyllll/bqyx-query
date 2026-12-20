/**
 * Constraint brief (Refactoring UI):
 * - Primary: page title & active nav tab (emphasize by de-emphasizing §2.4 + bottom accent §8.2)
 * - Secondary: my-union button (outlined §2.8.a — NOT primary filled)
 * - Tertiary: snapshot timestamp, info trigger
 * - Tokens: bg-surface-raised, border-t-primary-500 (§8.2), ink/ink-secondary/ink-muted (§2.2.a),
 *           weights 400/600 (§2.2.b), shadow-xs header / shadow-lg popover (§6.2.a).
 */
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Info,
  Shield,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import type { LatestSnapshotMeta, MyUnionBinding } from '../types/api';

export type ActiveTab = 'leaderboard' | 'charts' | 'analytics';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  meta: LatestSnapshotMeta | null;
  myUnion: MyUnionBinding | null;
  favoriteCount: number;
  onOpenMyUnionModal: () => void;
  onQuickViewMyUnionDetail: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  meta,
  myUnion,
  favoriteCount,
  onOpenMyUnionModal,
  onQuickViewMyUnionDetail,
}: HeaderProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!infoOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [infoOpen]);

  const latestTimeLabel = meta
    ? `${meta.maxDate.slice(5)} ${String(meta.latestHour).padStart(2, '0')}:00`
    : '同步中';

  return (
    <>
      <header className="relative z-40 md:sticky md:top-0 bg-[#FFFBF5]/95 backdrop-blur-xs shadow-[0_2px_12px_-4px_rgba(141,75,40,0.12)] border-b border-[#F0DFCE]">
        {/* Roasted terracotta / apricot / cocoa / honey signature top bar (zero gradients) */}
        <div className="h-[3.5px] w-full grid grid-cols-4">
          <span className="bg-[#F7BA6A]" />
          <span className="bg-[#D87245]" />
          <span className="bg-[#8D4B28]" />
          <span className="bg-[#EAA35A]" />
        </div>
        <div className="max-w-[1280px] 2xl:max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8">
          {/* Top Row: Brand + Desktop Nav + Right Actions (always 1 crisp row) */}
          <div className="flex items-center justify-between gap-2 sm:gap-4 h-14">
            {/* Left: Brand + Desktop-only Nav */}
            <div className="flex items-center gap-5 lg:gap-7 min-w-0 h-full">
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#D87245] text-white shadow-[0_3px_8px_-2px_rgba(216,114,69,0.45)] flex items-center justify-center shrink-0">
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFF7E2]" />
                </span>
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-[#4A2E1B] whitespace-nowrap">
                  爆枪英雄 · 军队榜
                </h1>
              </div>

              {/* Desktop Navigation (>= md) */}
              <nav className="hidden md:flex items-stretch gap-1 h-full -mb-px">
                <button
                  type="button"
                  onClick={() => onTabChange('leaderboard')}
                  className={`inline-flex items-center gap-1.5 px-3 text-sm border-b-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === 'leaderboard'
                      ? 'border-[#D87245] text-[#4A2E1B] font-bold'
                      : 'border-transparent text-[#8C6B53] hover:text-[#4A2E1B] font-medium'
                  }`}
                >
                  <Trophy
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === 'leaderboard' ? 'text-[#D87245]' : 'text-[#C29A78]'
                    }`}
                  />
                  <span>军队排行榜</span>
                  {favoriteCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold bg-[#F7BA6A]/45 text-[#8D4B28] tabular-nums leading-none">
                      {favoriteCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onTabChange('charts')}
                  className={`inline-flex items-center gap-1.5 px-3 text-sm border-b-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === 'charts'
                      ? 'border-[#D87245] text-[#4A2E1B] font-bold'
                      : 'border-transparent text-[#8C6B53] hover:text-[#4A2E1B] font-medium'
                  }`}
                >
                  <BarChart3
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === 'charts' ? 'text-[#D87245]' : 'text-[#C29A78]'
                    }`}
                  />
                  <span>数据趋势图</span>
                </button>

                <button
                  type="button"
                  onClick={() => onTabChange('analytics')}
                  className={`inline-flex items-center gap-1.5 px-3 text-sm border-b-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'border-[#D87245] text-[#4A2E1B] font-bold'
                      : 'border-transparent text-[#8C6B53] hover:text-[#4A2E1B] font-medium'
                  }`}
                >
                  <Activity
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === 'analytics' ? 'text-[#D87245]' : 'text-[#C29A78]'
                    }`}
                  />
                  <span>使用统计</span>
                </button>
              </nav>
            </div>

            {/* Right: Snapshot meta (lg+) + My Union pill + Info */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <span
                className="hidden lg:inline-flex items-center gap-1.5 text-xs text-[#8C6B53] tabular-nums whitespace-nowrap"
                title={
                  meta
                    ? `最新完整快照：${meta.maxDate} ${String(meta.latestHour).padStart(2, '0')}:00 (CST)`
                    : undefined
                }
              >
                <Clock className="w-3.5 h-3.5 text-[#C29A78]" />
                <span>快照 {latestTimeLabel}</span>
              </span>

              {myUnion ? (
                <div className="inline-flex items-center rounded-full border border-[#EED8BE] bg-white shadow-2xs overflow-hidden">
                  <button
                    type="button"
                    onClick={onQuickViewMyUnionDetail}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#4A2E1B] hover:bg-[#FFF7EA] transition cursor-pointer"
                    title="查看我的军队详细档案"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D87245] shrink-0" />
                    <span className="max-w-[76px] sm:max-w-[115px] truncate">
                      {myUnion.name || `#${myUnion.unionId}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMyUnionModal}
                    className="px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-[#8C6B53] hover:text-[#4A2E1B] hover:bg-[#FFF7EA] border-l border-[#F2E3D4] whitespace-nowrap transition cursor-pointer"
                    title="切换或解绑我的军队"
                  >
                    切换
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenMyUnionModal}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold border border-[#EED8BE] bg-white text-[#6E4B32] hover:text-[#4A2E1B] hover:bg-[#FFF7EA] shadow-2xs whitespace-nowrap transition cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-[#D87245]" />
                  <span>绑定我军</span>
                </button>
              )}

              <div ref={infoRef} className="relative">
                <button
                  type="button"
                  onClick={() => setInfoOpen(v => !v)}
                  aria-label="数据说明"
                  title="数据采集与统计说明"
                  className={`p-1.5 rounded-md transition cursor-pointer ${
                    infoOpen
                      ? 'bg-primary-100 text-primary-700'
                      : 'text-ink-muted hover:text-ink hover:bg-surface'
                  }`}
                >
                  <Info className="w-4 h-4" />
                </button>

                {infoOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg bg-surface-raised text-ink-secondary shadow-lg ring-1 ring-neutral-900/5 p-5 z-50">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <Info className="w-4 h-4 text-primary-500" />
                        <span>数据采集与排行说明</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInfoOpen(false)}
                        className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <ul className="space-y-2 text-xs text-ink-secondary leading-relaxed list-disc pl-4">
                      <li>
                        历史快照自 <span className="font-semibold text-ink">{meta?.minDate || '2025-12-21'}</span> 起按东八区每小时采集，覆盖总贡献全服 <span className="font-semibold text-ink">前 2000</span> 军队。
                      </li>
                      <li>
                        贡献增长均以每日 <span className="font-semibold text-ink">00:00 (CST)</span> 快照为日界；可通过快捷周期、日历滑动条或点击日历自由组合查询。
                      </li>
                      <li>
                        「我的军队」与「关注收藏」仅保存在当前浏览器本地，不会上传服务器，可随时修改或清除。
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav aria-label="主要功能" className="sticky top-0 z-30 grid grid-cols-3 md:hidden border-b border-[#EED8BE] bg-[#FFFBF5]/95 px-1 shadow-[0_4px_12px_-6px_rgba(141,75,40,0.22)] backdrop-blur-md">
        <button
          type="button"
          onClick={() => onTabChange('leaderboard')}
          className={`inline-flex items-center justify-center gap-1 min-h-11 py-2.5 text-xs border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'border-[#D87245] text-[#4A2E1B] font-bold'
              : 'border-transparent text-[#8C6B53] font-medium'
          }`}
        >
          <Trophy
            className={`w-3.5 h-3.5 shrink-0 ${
              activeTab === 'leaderboard' ? 'text-[#D87245]' : 'text-[#C29A78]'
            }`}
          />
          <span>军队排行</span>
          {favoriteCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F7BA6A]/50 text-[#8D4B28] tabular-nums leading-none">
              {favoriteCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('charts')}
          className={`inline-flex items-center justify-center gap-1 min-h-11 py-2.5 text-xs border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === 'charts'
              ? 'border-[#D87245] text-[#4A2E1B] font-bold'
              : 'border-transparent text-[#8C6B53] font-medium'
          }`}
        >
          <BarChart3
            className={`w-3.5 h-3.5 shrink-0 ${
              activeTab === 'charts' ? 'text-[#D87245]' : 'text-[#C29A78]'
            }`}
          />
          <span>数据趋势</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('analytics')}
          className={`inline-flex items-center justify-center gap-1 min-h-11 py-2.5 text-xs border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === 'analytics'
              ? 'border-[#D87245] text-[#4A2E1B] font-bold'
              : 'border-transparent text-[#8C6B53] font-medium'
          }`}
        >
          <Activity
            className={`w-3.5 h-3.5 shrink-0 ${
              activeTab === 'analytics' ? 'text-[#D87245]' : 'text-[#C29A78]'
            }`}
          />
          <span>使用统计</span>
        </button>
      </nav>
    </>
  );
}
