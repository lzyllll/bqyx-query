import { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Flame, Target } from 'lucide-react';
import { UnionDialog } from '../UnionDialog';
import { fetchUnionDetail, searchUnionsApi } from '../../api/client';
import type { RankBoardItem } from '../../types/api';
import {
  formatCompactNumber,
  formatExactNumber,
  getCstDateStr,
  shiftDate,
} from '../../utils/format';

interface OvertakeCandidate {
  unionId: number;
  name: string;
  today_rank: number;
  total_contribution: number;
  daily_avg: number;
}

interface OvertakeCalculatorModalProps {
  open: boolean;
  items: RankBoardItem[];
  initialUnionId: number | null;
  onClose: () => void;
}

function toCandidate(item: RankBoardItem): OvertakeCandidate {
  return {
    unionId: item.unionId,
    name: item.name,
    today_rank: item.today_rank,
    total_contribution: item.total_contribution,
    daily_avg: item.daily_avg ?? item.growth ?? 0,
  };
}

export function OvertakeCalculatorModal({
  open,
  items,
  initialUnionId,
  onClose,
}: OvertakeCalculatorModalProps) {
  const [searchA, setSearchA] = useState('');
  const [searchB, setSearchB] = useState('');
  const [remoteA, setRemoteA] = useState<OvertakeCandidate[]>([]);
  const [remoteB, setRemoteB] = useState<OvertakeCandidate[]>([]);
  const [extraMap, setExtraMap] = useState<Map<number, OvertakeCandidate>>(() => new Map());
  const [unionAId, setUnionAId] = useState<number | null>(null);
  const [unionBId, setUnionBId] = useState<number | null>(null);
  const [customSpeedA, setCustomSpeedA] = useState<string>('');
  const [customSpeedB, setCustomSpeedB] = useState<string>('');

  const localCandidates = useMemo(() => {
    const map = new Map<number, OvertakeCandidate>();
    for (const item of items) {
      map.set(item.unionId, toCandidate(item));
    }
    for (const [id, c] of extraMap.entries()) {
      if (!map.has(id)) map.set(id, c);
    }
    return Array.from(map.values()).sort((a, b) => a.today_rank - b.today_rank);
  }, [items, extraMap]);

  // 打开弹窗时初始化默认追赶方与目标方
  useEffect(() => {
    if (!open || localCandidates.length < 2) return;
    const defaultA =
      (initialUnionId && localCandidates.find(u => u.unionId === initialUnionId)) ||
      localCandidates[1];
    const rankAbove = localCandidates.find(u => u.today_rank === defaultA.today_rank - 1);
    const defaultB = rankAbove || localCandidates[0];

    setUnionAId(defaultA.unionId);
    setUnionBId(
      defaultB.unionId === defaultA.unionId ? localCandidates[1].unionId : defaultB.unionId
    );
    setSearchA('');
    setSearchB('');
    setRemoteA([]);
    setRemoteB([]);
    setCustomSpeedA('');
    setCustomSpeedB('');
  }, [open, initialUnionId, localCandidates.length]);

  // 远程防抖搜索（兼容服务端分页，支持搜索全服任意军队）
  useEffect(() => {
    if (!open) return;
    const q = searchA.trim();
    if (!q) {
      setRemoteA([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchUnionsApi(q, 20, controller.signal)
        .then(res => {
          const list = res.map(u => ({
            unionId: u.unionId,
            name: u.name,
            today_rank: u.today_rank ?? 9999,
            total_contribution: u.total_contribution,
            daily_avg: 0,
          }));
          setRemoteA(list);
        })
        .catch(() => {});
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, searchA]);

  useEffect(() => {
    if (!open) return;
    const q = searchB.trim();
    if (!q) {
      setRemoteB([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchUnionsApi(q, 20, controller.signal)
        .then(res => {
          const list = res.map(u => ({
            unionId: u.unionId,
            name: u.name,
            today_rank: u.today_rank ?? 9999,
            total_contribution: u.total_contribution,
            daily_avg: 0,
          }));
          setRemoteB(list);
        })
        .catch(() => {});
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, searchB]);

  const hydrateCandidate = (unionId: number) => {
    if (items.some(i => i.unionId === unionId)) return;
    fetchUnionDetail(unionId, 14, 24)
      .then(detail => {
        setExtraMap(prev => {
          const next = new Map(prev);
          next.set(unionId, {
            unionId: detail.profile.unionId,
            name: detail.profile.name,
            today_rank: detail.profile.current_rank ?? 9999,
            total_contribution: detail.profile.total_contribution,
            daily_avg: detail.stats.avg7dGrowth,
          });
          return next;
        });
      })
      .catch(() => {});
  };

  const allById = useMemo(() => {
    const map = new Map<number, OvertakeCandidate>();
    for (const c of [...remoteA, ...remoteB, ...localCandidates]) {
      const existing = map.get(c.unionId);
      if (!existing || (existing.daily_avg === 0 && c.daily_avg !== 0)) {
        map.set(c.unionId, c);
      }
    }
    return map;
  }, [localCandidates, remoteA, remoteB]);

  const unionA = unionAId !== null ? allById.get(unionAId) ?? null : null;
  const unionB = unionBId !== null ? allById.get(unionBId) ?? null : null;

  const optionsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return localCandidates.slice(0, 80);
    const merged = new Map<number, OvertakeCandidate>();
    for (const c of [...localCandidates, ...remoteA]) {
      if (c.name.toLowerCase().includes(q) || String(c.unionId).includes(q)) {
        merged.set(c.unionId, c);
      }
    }
    if (unionA) merged.set(unionA.unionId, unionA);
    return Array.from(merged.values()).slice(0, 60);
  }, [localCandidates, remoteA, searchA, unionA]);

  const optionsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return localCandidates.slice(0, 80);
    const merged = new Map<number, OvertakeCandidate>();
    for (const c of [...localCandidates, ...remoteB]) {
      if (c.name.toLowerCase().includes(q) || String(c.unionId).includes(q)) {
        merged.set(c.unionId, c);
      }
    }
    if (unionB) merged.set(unionB.unionId, unionB);
    return Array.from(merged.values()).slice(0, 60);
  }, [localCandidates, remoteB, searchB, unionB]);

  if (!open) return null;

  const speedA =
    customSpeedA.trim() !== '' && Number.isFinite(Number(customSpeedA))
      ? Number(customSpeedA)
      : unionA?.daily_avg ?? 0;

  const speedB =
    customSpeedB.trim() !== '' && Number.isFinite(Number(customSpeedB))
      ? Number(customSpeedB)
      : unionB?.daily_avg ?? 0;

  const gap = unionA && unionB ? unionB.total_contribution - unionA.total_contribution : 0;
  const speedDiff = speedA - speedB;

  let statusType: 'ahead' | 'overtake' | 'cannot' = 'cannot';
  let daysNeeded: number | null = null;
  let targetDate: string | null = null;

  if (unionA && unionB) {
    if (gap <= 0) {
      statusType = 'ahead';
    } else if (speedDiff > 0) {
      statusType = 'overtake';
      daysNeeded = Math.ceil(gap / speedDiff);
      targetDate = daysNeeded <= 3650 ? shiftDate(getCstDateStr(0), daysNeeded) : null;
    } else {
      statusType = 'cannot';
    }
  }

  return (
    <UnionDialog title="赶超测算" icon={Target} onClose={onClose} wide>
      {/* 选择两支对比军团 */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 items-end">
        <div className="min-w-0 space-y-1.5">
          <label className="block text-xs font-semibold text-ink-secondary">
            追赶方（如：我方军队）
          </label>
          <input
            type="text"
            value={searchA}
            onChange={e => setSearchA(e.target.value)}
            placeholder="搜索全服名称/ID..."
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none focus:border-[#D36D3F]"
          />
          <select
            value={unionAId ?? ''}
            onChange={e => {
              const id = Number(e.target.value);
              setUnionAId(id);
              setCustomSpeedA('');
              hydrateCandidate(id);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-strong bg-surface-raised font-semibold text-ink"
          >
            {optionsA.map(u => (
              <option key={u.unionId} value={u.unionId}>
                #{u.today_rank} {u.name} (#{u.unionId})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setUnionAId(unionBId);
            setUnionBId(unionAId);
            setCustomSpeedA(customSpeedB);
            setCustomSpeedB(customSpeedA);
          }}
          title="互换双方"
          className="mx-auto mb-1 p-2 rounded-xl border border-border-strong bg-surface-raised hover:bg-surface text-ink-secondary shadow-xs transition cursor-pointer"
        >
          <ArrowRightLeft className="w-4 h-4" />
        </button>

        <div className="min-w-0 space-y-1.5">
          <label className="block text-xs font-semibold text-ink-secondary">
            目标方（想要反超的对手）
          </label>
          <input
            type="text"
            value={searchB}
            onChange={e => setSearchB(e.target.value)}
            placeholder="搜索全服名称/ID..."
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none focus:border-[#D36D3F]"
          />
          <select
            value={unionBId ?? ''}
            onChange={e => {
              const id = Number(e.target.value);
              setUnionBId(id);
              setCustomSpeedB('');
              hydrateCandidate(id);
            }}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-strong bg-surface-raised font-semibold text-ink"
          >
            {optionsB.map(u => (
              <option key={u.unionId} value={u.unionId}>
                #{u.today_rank} {u.name} (#{u.unionId})
              </option>
            ))}
          </select>
        </div>
      </div>

      {unionA && unionB && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-surface p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-ink truncate">{unionA.name}</span>
                <span className="text-xs font-semibold text-[#AD4823] tabular-nums shrink-0">
                  总榜 #{unionA.today_rank}
                </span>
              </div>
              <div className="text-xs text-ink-muted tabular-nums">
                当前总贡献：<span className="font-semibold text-ink">{formatExactNumber(unionA.total_contribution)}</span>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-ink-muted">
                  追赶日均贡献（可改写模拟冲刺）
                </label>
                <input
                  type="number"
                  value={customSpeedA !== '' ? customSpeedA : String(speedA)}
                  onChange={e => setCustomSpeedA(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl border border-border-strong bg-surface-raised shadow-inner text-ink tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-surface p-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-ink truncate">{unionB.name}</span>
                <span className="text-xs font-semibold text-ink-secondary tabular-nums shrink-0">
                  总榜 #{unionB.today_rank}
                </span>
              </div>
              <div className="text-xs text-ink-muted tabular-nums">
                当前总贡献：<span className="font-semibold text-ink">{formatExactNumber(unionB.total_contribution)}</span>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-ink-muted">
                  对手日均贡献（默认本段/7日日均）
                </label>
                <input
                  type="number"
                  value={customSpeedB !== '' ? customSpeedB : String(speedB)}
                  onChange={e => setCustomSpeedB(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl border border-border-strong bg-surface-raised shadow-inner text-ink tabular-nums"
                />
              </div>
            </div>
          </div>

          <div
            className={`rounded-2xl p-4 border-l-4 ${
              statusType === 'overtake'
                ? 'bg-[#FFE5B0] border-[#D9782F]'
                : statusType === 'ahead'
                ? 'bg-[#FFE3D4] border-[#CD6037]'
                : 'bg-surface border-[#D7A06F]'
            }`}
          >
            {statusType === 'ahead' ? (
              <div className="text-center space-y-1">
                <div className="text-sm font-semibold text-[#973E1C]">
                  {unionA.name} 当前已领先 {unionB.name} {formatCompactNumber(Math.abs(gap))} 贡献
                </div>
                <div className="text-xs text-[#973E1C]">
                  可点击中间互换按钮，测算对方追上我方需要多少天
                </div>
              </div>
            ) : statusType === 'overtake' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B4018]">
                    <Flame className="w-4 h-4" />
                    按当前日均速度优势 (+{formatCompactNumber(speedDiff)}/天)
                  </div>
                  <div className="text-xs text-ink-secondary tabular-nums">
                    当前总贡献差距 <span className="font-semibold text-ink">{formatCompactNumber(gap)}</span>（精确 {formatExactNumber(gap)}）
                  </div>
                </div>
                <div className="text-left sm:text-right shrink-0 tabular-nums">
                  <div className="text-2xl font-semibold text-[#8B4018]">
                    约 {daysNeeded} 天反超
                  </div>
                  {targetDate && (
                    <div className="text-xs text-[#8B4018] mt-0.5">
                      预计日期：{targetDate}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-center">
                <div className="text-sm font-semibold text-ink">
                  当前增速尚无法追赶（日均差 {formatCompactNumber(speedDiff)}/天）
                </div>
                <div className="text-xs text-ink-muted tabular-nums">
                  总贡献差距 {formatCompactNumber(gap)}，追赶方日均需超过{' '}
                  <span className="font-semibold text-ink">{formatCompactNumber(speedB)}</span> 才能缩小差距
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </UnionDialog>
  );
}
