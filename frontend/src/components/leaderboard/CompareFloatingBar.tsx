import { Flame, Trash2, Trophy, X } from 'lucide-react';
import type { ChartDataType, RankBoardItem } from '../../types/api';

interface CompareFloatingBarProps {
  selectedItems: RankBoardItem[];
  onRemove: (unionId: number) => void;
  onClear: () => void;
  onCompare: (unionIds: number[], type: ChartDataType) => void;
}

export function CompareFloatingBar({
  selectedItems,
  onRemove,
  onClear,
  onCompare,
}: CompareFloatingBarProps) {
  if (selectedItems.length === 0) return null;

  const ids = selectedItems.map(item => item.unionId);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl">
      <div className="ui-enter rounded-lg bg-neutral-900 text-white shadow-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-primary-200 shrink-0 mr-1">
            已选对比 ({selectedItems.length}/10):
          </span>
          {selectedItems.map(item => (
            <span
              key={item.unionId}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-neutral-800 text-xs text-neutral-100 max-w-[140px]"
            >
              <span className="truncate">{item.name}</span>
              <button
                type="button"
                onClick={() => onRemove(item.unionId)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCompare(ids, 'growth')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-primary-500 hover:bg-primary-400 text-white transition cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            对比贡献增长
          </button>
          <button
            type="button"
            onClick={() => onCompare(ids, 'total')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-neutral-100 transition cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-warning-400" />
            对比总贡献
          </button>
          <button
            type="button"
            onClick={onClear}
            title="清空已选"
            className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
