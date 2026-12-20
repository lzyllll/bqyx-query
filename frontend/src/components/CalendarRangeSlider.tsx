/**
 * Constraint brief (Refactoring UI):
 * - Recessed well (bg-surface §6.4.1) inside raised card — no redundant outer border (§8.5.2).
 * - Inset inputs and track rail (shadow-inner §6.1.3); raised thumbs lift on drag (§6.2.2).
 * - Flipped contrast day-count badge (bg-[#FFE3B4] text-[#874018] §5.6.1).
 * - Only MM-DD labels on ticks/tooltips; clickable native date inputs retained; zero hover pointer text.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react';
import {
  clampDate,
  diffDateDays,
  formatMonthDay,
  getMonthDateBounds,
  shiftDate,
  shiftYearMonth,
} from '../utils/format';

interface CalendarRangeSliderProps {
  minDate: string;
  maxDate: string;
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  onCommit?: (start: string, end: string) => void;
  compact?: boolean;
  custom?: boolean;
}

type DragTarget = 'start' | 'end' | 'window' | null;

export function CalendarRangeSlider({
  minDate,
  maxDate,
  startDate,
  endDate,
  onChange,
  onCommit,
  compact = false,
  custom = false,
}: CalendarRangeSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragTargetRef = useRef<DragTarget>(null);
  const windowDragRef = useRef<{ anchorIdx: number; initStart: number; initEnd: number } | null>(
    null
  );

  const clampedStart = clampDate(startDate, minDate, maxDate);
  const clampedEnd = clampDate(endDate, clampedStart, maxDate);

  const minMonth = minDate.slice(0, 7);
  const maxMonth = maxDate.slice(0, 7);

  const viewMonth = clampedEnd.slice(0, 7);
  const crossesMonth = clampedStart.slice(0, 7) !== viewMonth;
  const { firstDay, lastDay } = getMonthDateBounds(viewMonth);
  const trackMin = clampDate(firstDay, minDate, maxDate);
  const trackMax = clampDate(lastDay, minDate, maxDate);
  const totalDays = Math.max(1, diffDateDays(trackMin, trackMax));

  const startIdx = Math.max(0, Math.min(totalDays, diffDateDays(trackMin, clampedStart)));
  const endIdx = Math.max(startIdx, Math.min(totalDays, diffDateDays(trackMin, clampedEnd)));

  const latestRangeRef = useRef<{ start: string; end: string }>({
    start: clampedStart,
    end: clampedEnd,
  });

  useEffect(() => {
    latestRangeRef.current = { start: clampedStart, end: clampedEnd };
  }, [clampedStart, clampedEnd]);

  const [dragging, setDragging] = useState<DragTarget>(null);

  const idxToDate = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(totalDays, Math.round(idx)));
      return shiftDate(trackMin, clamped);
    },
    [trackMin, totalDays]
  );

  const clientXToIdx = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return startIdx;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return startIdx;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(ratio * totalDays);
    },
    [startIdx, totalDays]
  );

  const startPct = (startIdx / totalDays) * 100;
  const endPct = (endIdx / totalDays) * 100;
  const inclusiveDays = diffDateDays(clampedStart, clampedEnd) + 1;
  const handlesClose = endPct - startPct < 16;

  const dayTicks = useMemo(() => {
    const ticks: Array<{ idx: number; pct: number; label: string }> = [];
    const maxLabels = 6;
    const step = Math.max(1, Math.ceil(totalDays / maxLabels));

    for (let i = 0; i <= totalDays; i += step) {
      const pct = (i / totalDays) * 100;
      if (i > 0 && i < totalDays && 100 - pct < 11) continue;
      ticks.push({
        idx: i,
        pct,
        label: formatMonthDay(shiftDate(trackMin, i)),
      });
    }

    const lastTick = ticks[ticks.length - 1];
    if (!lastTick || lastTick.idx !== totalDays) {
      ticks.push({
        idx: totalDays,
        pct: 100,
        label: formatMonthDay(trackMax),
      });
    }
    return ticks;
  }, [trackMin, trackMax, totalDays]);

  const showDailyDots = totalDays <= 35;

  const applyRangeLive = useCallback(
    (nextStartIdx: number, nextEndIdx: number) => {
      const s = Math.max(0, Math.min(totalDays, nextStartIdx));
      const e = Math.max(s, Math.min(totalDays, nextEndIdx));
      const sDate = idxToDate(s);
      const eDate = idxToDate(e);
      latestRangeRef.current = { start: sDate, end: eDate };
      onChange(sDate, eDate);
    },
    [idxToDate, onChange, totalDays]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const target = dragTargetRef.current;
      if (!target) return;

      const idx = clientXToIdx(e.clientX);

      if (target === 'start') {
        if (idx > endIdx) {
          dragTargetRef.current = 'end';
          setDragging('end');
          applyRangeLive(endIdx, idx);
        } else {
          applyRangeLive(idx, endIdx);
        }
      } else if (target === 'end') {
        if (idx < startIdx) {
          dragTargetRef.current = 'start';
          setDragging('start');
          applyRangeLive(idx, startIdx);
        } else {
          applyRangeLive(startIdx, idx);
        }
      } else if (target === 'window' && windowDragRef.current) {
        const { anchorIdx, initStart, initEnd } = windowDragRef.current;
        const span = initEnd - initStart;
        const delta = idx - anchorIdx;
        let nextS = initStart + delta;
        let nextE = nextS + span;
        if (nextS < 0) {
          nextS = 0;
          nextE = span;
        }
        if (nextE > totalDays) {
          nextE = totalDays;
          nextS = Math.max(0, totalDays - span);
        }
        applyRangeLive(nextS, nextE);
      }
    },
    [applyRangeLive, clientXToIdx, endIdx, startIdx, totalDays]
  );

  const finishDrag = useCallback(() => {
    if (!dragTargetRef.current) return;
    dragTargetRef.current = null;
    windowDragRef.current = null;
    setDragging(null);
    const { start, end } = latestRangeRef.current;
    onCommit?.(start, end);
  }, [onCommit]);

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const targetEl = e.target as HTMLElement;
    const role = targetEl.dataset.sliderPart as DragTarget | undefined;
    const idx = clientXToIdx(e.clientX);

    e.currentTarget.setPointerCapture(e.pointerId);

    if (role === 'start' || role === 'end') {
      dragTargetRef.current = role;
      setDragging(role);
      return;
    }

    if (role === 'window' && endIdx > startIdx) {
      dragTargetRef.current = 'window';
      setDragging('window');
      windowDragRef.current = {
        anchorIdx: idx,
        initStart: startIdx,
        initEnd: endIdx,
      };
      return;
    }

    const distToStart = Math.abs(idx - startIdx);
    const distToEnd = Math.abs(idx - endIdx);
    const chosen: DragTarget = distToStart <= distToEnd ? 'start' : 'end';
    dragTargetRef.current = chosen;
    setDragging(chosen);
    if (chosen === 'start') {
      applyRangeLive(Math.min(idx, endIdx), endIdx);
    } else {
      applyRangeLive(startIdx, Math.max(idx, startIdx));
    }
  };

  const handleSwitchMonth = (delta: number) => {
    const nextMonth = shiftYearMonth(viewMonth, delta);
    if (nextMonth < minMonth || nextMonth > maxMonth) return;
    const { firstDay, lastDay } = getMonthDateBounds(nextMonth);
    const s = clampDate(firstDay, minDate, maxDate);
    const e = clampDate(lastDay, minDate, maxDate);
    onChange(s, e);
    onCommit?.(s, e);
  };

  const handleThumbKeyDown = (which: 'start' | 'end', e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 7 : 1;
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = -step;
    else if (e.key === 'ArrowRight') delta = step;
    else return;

    e.preventDefault();
    if (which === 'start') {
      const next = Math.max(0, Math.min(endIdx, startIdx + delta));
      const sDate = idxToDate(next);
      onChange(sDate, clampedEnd);
      onCommit?.(sDate, clampedEnd);
    } else {
      const next = Math.max(startIdx, Math.min(totalDays, endIdx + delta));
      const eDate = idxToDate(next);
      onChange(clampedStart, eDate);
      onCommit?.(clampedStart, eDate);
    }
  };

  const handleDirectStartInput = (val: string) => {
    if (!val) return;
    const clamped = clampDate(val, minDate, maxDate);
    const nextEnd = clamped > clampedEnd ? clamped : clampedEnd;
    onChange(clamped, nextEnd);
    onCommit?.(clamped, nextEnd);
  };

  const handleDirectEndInput = (val: string) => {
    if (!val) return;
    const clamped = clampDate(val, minDate, maxDate);
    const nextStart = clamped < clampedStart ? clamped : clampedStart;
    onChange(nextStart, clamped);
    onCommit?.(nextStart, clamped);
  };

  const viewMonthNum = Number(viewMonth.split('-')[1]);
  const midPct = (startPct + endPct) / 2;

  return (
    <div
      className={`rounded-lg bg-surface max-[375px]:px-2 ${
        compact ? 'px-4 py-3' : 'px-4 sm:px-5 py-4'
      } space-y-3`}
    >
      {/* Top Bar: Month Switcher + Clickable Calendar Inputs + Flipped-Contrast Day Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2.5">
          {/* 月份切换 */}
          <div className="inline-flex items-center rounded-md border border-border-strong bg-surface-raised shadow-xs overflow-hidden">
            <button
              type="button"
              disabled={viewMonth <= minMonth}
              onClick={() => handleSwitchMonth(-1)}
              title="切换至上个月"
              className="px-2 py-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-35 transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-ink tabular-nums border-x border-border">
              <Calendar className="w-3.5 h-3.5 text-neutral-400" />
              {viewMonthNum}月
            </span>
            <button
              type="button"
              disabled={viewMonth >= maxMonth}
              onClick={() => handleSwitchMonth(1)}
              title="切换至下个月"
              className="px-2 py-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-35 transition cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 保留可点击日历弹窗（内凹质感 §6.1.3） */}
          <div className={`inline-flex items-center gap-1.5 px-3 max-[375px]:px-1 max-[375px]:gap-1 py-1.5 rounded-md border shadow-inner focus-within:border-[#D87245] focus-within:ring-2 focus-within:ring-[#F7BA6A]/50 transition ${
            custom ? 'bg-[#FFF5E0] border-[#DF803D] ring-2 ring-[#F7BA6A]/35' : 'bg-surface-raised border-border-strong'
          }`}>
            <input
              type="date"
              aria-label="开始日期"
              value={clampedStart}
              min={minDate}
              max={maxDate}
              onChange={e => handleDirectStartInput(e.target.value)}
              className="text-xs font-semibold text-ink bg-transparent focus:outline-none tabular-nums cursor-pointer"
            />
            <span className="text-neutral-400 text-xs">→</span>
            <input
              type="date"
              aria-label="结束日期"
              value={clampedEnd}
              min={minDate}
              max={maxDate}
              onChange={e => handleDirectEndInput(e.target.value)}
              className="text-xs font-semibold text-ink bg-transparent focus:outline-none tabular-nums cursor-pointer"
            />
          </div>

          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFE3B4] text-[#874018] tabular-nums">
            {inclusiveDays}天增长
          </span>
        </div>

        <span className={`${custom ? 'inline-flex text-[#874018]' : 'hidden sm:inline-flex text-ink-muted'} items-center gap-1.5 text-xs`}>
          <MoveHorizontal className="w-3.5 h-3.5 text-neutral-400" />
          {crossesMonth ? '跨月范围请用起止日期调整' : '滑块仅限当月，跨月请用起止日期选择'}
        </span>
      </div>

      {/* Interactive Slider Rail */}
      {!crossesMonth && trackMin < trackMax && (
        <div className="pt-7 pb-1 px-3 select-none">
          <div
            ref={trackRef}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            className="relative h-8 flex items-center cursor-pointer touch-none"
          >
            {/* Inset Track Well (§6.1.3) */}
            <div className="w-full h-2 rounded-full bg-neutral-200 shadow-inner relative">
              {showDailyDots &&
                Array.from({ length: totalDays + 1 }, (_, i) => (
                  <span
                    key={i}
                    style={{ left: `${(i / totalDays) * 100}%` }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-neutral-400/60 pointer-events-none"
                  />
                ))}
            </div>

            {/* Active Lively Emerald Range Bar */}
            <div
              data-slider-part="window"
              style={{
                left: `${startPct}%`,
                width: `${Math.max(1.2, endPct - startPct)}%`,
              }}
              className={`absolute h-2.5 rounded-full bg-[#F5A24C] transition-transform ${
                dragging === 'window' ? 'cursor-grabbing scale-y-110' : 'cursor-grab'
              }`}
            />

            {/* 合并气泡（当两端靠得较近时防重叠） */}
            {handlesClose && (
              <div
                style={{ left: `clamp(48px, ${midPct}%, 100% - 48px)` }}
                className="pointer-events-none absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded bg-neutral-900 text-white text-xs font-semibold whitespace-nowrap tabular-nums shadow-sm"
              >
                {clampedStart === clampedEnd
                  ? formatMonthDay(clampedStart)
                  : `${formatMonthDay(clampedStart)} ~ ${formatMonthDay(clampedEnd)}`}
              </div>
            )}

            {/* Start Handle (lifts on drag §6.2.2) */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="开始日期滑块"
              aria-valuemin={0}
              aria-valuemax={totalDays}
              aria-valuenow={startIdx}
              aria-valuetext={formatMonthDay(clampedStart)}
              data-slider-part="start"
              onKeyDown={e => handleThumbKeyDown('start', e)}
              style={{ left: `${startPct}%` }}
              className={`absolute -translate-x-1/2 w-5 h-5 rounded-full bg-surface-raised border-2 border-[#D87245] transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F7BA6A]/50 ${
                dragging === 'start'
                  ? 'scale-115 z-30 cursor-grabbing shadow-md'
                  : 'z-20 cursor-grab shadow-sm hover:shadow-md'
              }`}
            >
              {!handlesClose && (
                <div
                  className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap tabular-nums shadow-xs ${
                    dragging === 'start'
                      ? 'bg-[#B55328] text-white'
                      : 'bg-neutral-900 text-white'
                  }`}
                >
                  {formatMonthDay(clampedStart)}
                </div>
              )}
            </div>

            {/* End Handle */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="结束日期滑块"
              aria-valuemin={0}
              aria-valuemax={totalDays}
              aria-valuenow={endIdx}
              aria-valuetext={formatMonthDay(clampedEnd)}
              data-slider-part="end"
              onKeyDown={e => handleThumbKeyDown('end', e)}
              style={{ left: `${endPct}%` }}
              className={`absolute -translate-x-1/2 w-5 h-5 rounded-full bg-surface-raised border-2 border-[#D87245] transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F7BA6A]/50 ${
                dragging === 'end'
                  ? 'scale-115 z-30 cursor-grabbing shadow-md'
                  : 'z-20 cursor-grab shadow-sm hover:shadow-md'
              }`}
            >
              {!handlesClose && (
                <div
                  className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap tabular-nums shadow-xs ${
                    dragging === 'end'
                      ? 'bg-[#B55328] text-white'
                      : 'bg-neutral-900 text-white'
                  }`}
                >
                  {formatMonthDay(clampedEnd)}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Ticks: 仅显示月和日 (MM-DD) */}
          <div className="relative h-4 mt-1.5 text-xs text-ink-muted tabular-nums select-none">
            {dayTicks.map((tick, i) => {
              const isFirst = i === 0;
              const isLast = i === dayTicks.length - 1;
              const hideOnMobile = !isFirst && !isLast &&
                (i !== Math.floor(dayTicks.length / 2) || tick.pct < 32 || tick.pct > 68);
              const alignClass = isFirst
                ? 'translate-x-0 text-ink-secondary'
                : isLast
                ? '-translate-x-full text-ink-secondary'
                : '-translate-x-1/2 text-ink-muted';
              return (
                <span
                  key={tick.idx}
                  style={{ left: `${tick.pct}%` }}
                  className={`absolute whitespace-nowrap ${alignClass} ${hideOnMobile ? 'hidden sm:block' : ''}`}
                >
                  {tick.label}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
