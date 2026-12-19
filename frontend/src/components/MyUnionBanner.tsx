/**
 * Constraint brief (Refactoring UI):
 * - Raised white card with left primary accent (§8.2) instead of a heavy black banner (§2.4.a).
 * - Label-value hierarchy (§2.5.3): muted small label above semibold dark figure.
 * - Actions ranked as secondary (outlined) & tertiary (link) so page primary CTA stays singular (§2.8).
 */
import {
  BarChart3,
  Crosshair,
  Eye,
  Flame,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MyUnionBinding, RankBoardItem, RankingMode } from '../types/api';
import {
  formatCompactNumber,
  formatExactNumber,
} from '../utils/format';

interface MyUnionBannerProps {
  myUnion: MyUnionBinding | null;
  myItem: RankBoardItem | null;
  myBoardRank: number | null;
  rankingMode: RankingMode;
  growthLabel: string;
  onOpenBindModal: () => void;
  onLocateInTable: () => void;
  onOpenDetail: (unionId: number) => void;
  onJumpToChart: (unionId: number) => void;
  onOpenOvertake: (unionId: number) => void;
}

export function MyUnionBanner({
  myUnion,
  myItem,
  myBoardRank,
  rankingMode,
  growthLabel,
  onOpenBindModal,
  onLocateInTable,
  onOpenDetail,
  onJumpToChart,
  onOpenOvertake,
}: MyUnionBannerProps) {
  if (!myUnion) return null;

  const displayName = myItem?.name || myUnion.name || `军队 #${myUnion.unionId}`;
  const boardTitle = rankingMode === 'total' ? '总贡献排名' : `${growthLabel}排名`;

  return (
    <section className="relative overflow-hidden rounded-tl-[36px] rounded-tr-[20px] rounded-b-[20px] bg-[#FFF4E4] border border-[#F0DAC2] shadow-[0_10px_24px_-12px_rgba(141,75,40,0.2)] px-5 py-4 pr-14 sm:pr-16">
      {/* 右上角焦糖陶红盾牌挂签 */}
      <div className="absolute top-0 right-4 px-2 pt-2 pb-2.5 rounded-b-xl bg-[#D87245] text-[#FFF7EA] shadow-[0_4px_10px_-4px_rgba(141,75,40,0.34)] flex items-center justify-center select-none">
        <ShieldCheck className="w-4 h-4" />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Identity & Ranked Metrics */}
        <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-x-8 gap-y-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFE6A8] text-[#8D4B28] shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D87245]" />
                我的军队
              </span>
              <h2 className="text-base font-extrabold text-[#4A2E1B] truncate">
                {displayName}
              </h2>
              <span className="text-xs font-semibold text-[#8C6B53] tabular-nums shrink-0">
                #{myUnion.unionId}
              </span>
            </div>
          </div>

          {myItem ? (
            <div className="flex items-baseline flex-wrap gap-x-6 gap-y-2 tabular-nums">
              <div>
                <div className="text-xs font-medium text-[#8C6B53]">{boardTitle}</div>
                <div className="text-lg font-extrabold text-[#D87245] leading-tight mt-0.5">
                  #{myBoardRank ?? myItem.today_rank}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#8C6B53]">总贡献</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    className="text-base font-extrabold text-[#4A2E1B]"
                    title={formatExactNumber(myItem.total_contribution)}
                  >
                    {formatCompactNumber(myItem.total_contribution)}
                  </span>
                  {myItem.rank_change !== null && myItem.rank_change !== 0 && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                        myItem.rank_change > 0 ? 'text-[#146C43]' : 'text-[#C82848]'
                      }`}
                    >
                      {myItem.rank_change > 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {Math.abs(myItem.rank_change)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#8C6B53]">{growthLabel}</div>
                <div
                  className="text-base font-extrabold text-[#B85420] mt-0.5"
                  title={formatExactNumber(myItem.growth)}
                >
                  {myItem.growth !== null ? `+${formatCompactNumber(myItem.growth)}` : '-'}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#8C6B53]">距前一名</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-sm font-bold text-[#4A2E1B]">
                    {myItem.today_rank === 1 ? '全服榜首' : formatCompactNumber(myItem.gap_to_prev_total)}
                  </span>
                  {myItem.overtake_days !== null && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFE6A8] text-[#8D4B28] text-xs font-bold">
                      <Flame className="w-3 h-3 text-[#D87245]" />
                      {myItem.overtake_days}天反超
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#8C6B53]">
              当前时段前 2000 榜中暂未匹配到该军队，可直接查看档案或走势。
            </p>
          )}
        </div>

        {/* Actions: Soft cream-white pill buttons */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {myItem && (
            <button
              type="button"
              onClick={onLocateInTable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#5C3618] border border-[#EED8BE] hover:bg-[#FFFBF5] shadow-[0_3px_10px_-4px_rgba(141,75,40,0.18)] transition cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#D87245]" />
              定位
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenDetail(myUnion.unionId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#5C3618] border border-[#EED8BE] hover:bg-[#FFFBF5] shadow-[0_3px_10px_-4px_rgba(141,75,40,0.18)] transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#D87245]" />
            档案
          </button>
          <button
            type="button"
            onClick={() => onJumpToChart(myUnion.unionId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#5C3618] border border-[#EED8BE] hover:bg-[#FFFBF5] shadow-[0_3px_10px_-4px_rgba(141,75,40,0.18)] transition cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#D87245]" />
            走势
          </button>
          {myItem && (
            <button
              type="button"
              onClick={() => onOpenOvertake(myUnion.unionId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#5C3618] border border-[#EED8BE] hover:bg-[#FFFBF5] shadow-[0_3px_10px_-4px_rgba(141,75,40,0.18)] transition cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-[#D87245]" />
              赶超
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBindModal}
            className="px-2 py-1.5 text-xs font-semibold text-[#8C6B53] hover:text-[#4A2E1B] hover:underline transition cursor-pointer"
          >
            切换
          </button>
        </div>
      </div>
    </section>
  );
}
