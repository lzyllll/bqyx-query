/**
 * 精简榜单亮点条（仅保留排名上升最多与扩编最多）。
 */
import { TrendingUp, UserPlus } from 'lucide-react';
import type { RankBoardSummary } from '../../types/api';

interface SummaryPodiumProps {
  summary: RankBoardSummary;
  onSelectUnion: (unionId: number) => void;
}

export function SummaryPodium({ summary, onSelectUnion }: SummaryPodiumProps) {
  if (!summary.biggestRiser && !summary.biggestMemberGain) {
    return null;
  }

  return (
    <section className="rounded-tl-[28px] rounded-tr-[18px] rounded-b-[18px] bg-[#FFF4E0] shadow-[0_8px_20px_-12px_rgba(186,112,32,0.22)] px-5 py-3 flex flex-wrap items-center gap-3 text-xs tabular-nums">
      {summary.biggestRiser && (
        <button
          type="button"
          onClick={() => onSelectUnion(summary.biggestRiser!.unionId)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E3F5EA] text-[#146C43] hover:bg-[#D5EFE0] transition cursor-pointer"
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>排名上升最多</span>
          <span className="max-w-[120px] truncate font-extrabold text-[#1E3F2E]">
            {summary.biggestRiser.name}
          </span>
          <span className="font-extrabold">↑ {summary.biggestRiser.rank_change}</span>
        </button>
      )}

      {summary.biggestMemberGain && (
        <button
          type="button"
          onClick={() => onSelectUnion(summary.biggestMemberGain!.unionId)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E1F0FF] text-[#145CA8] hover:bg-[#D2E7FF] transition cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>扩编最多</span>
          <span className="max-w-[120px] truncate font-extrabold text-[#163659]">
            {summary.biggestMemberGain.name}
          </span>
          <span className="font-extrabold">
            +{summary.biggestMemberGain.members_change}人
          </span>
        </button>
      )}
    </section>
  );
}
