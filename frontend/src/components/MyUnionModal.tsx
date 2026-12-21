import { useEffect, useState } from 'react';
import { Loader2, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { UnionDialog } from './UnionDialog';
import { searchUnionsApi } from '../api/client';
import type { MyUnionBinding, UnionSearchItem } from '../types/api';
import { formatCompactNumber } from '../utils/format';

interface MyUnionModalProps {
  open: boolean;
  myUnion: MyUnionBinding | null;
  onClose: () => void;
  onBind: (unionId: number, name?: string) => void;
  onUnbind: () => void;
}

export function MyUnionModal({
  open,
  myUnion,
  onClose,
  onBind,
  onUnbind,
}: MyUnionModalProps) {
  const [directId, setDirectId] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<UnionSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDirectId(myUnion ? String(myUnion.unionId) : '');
      setSearchKeyword('');
      setSearchResults([]);
      setError(null);
    }
  }, [open, myUnion]);

  useEffect(() => {
    if (!open) return;
    const kw = searchKeyword.trim();
    if (!kw) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setSearchResults([]);
    const timer = window.setTimeout(async () => {
      setError(null);
      try {
        const res = await searchUnionsApi(kw, 12, controller.signal);
        setSearchResults(res);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : '搜索失败');
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, searchKeyword]);

  if (!open) return null;

  const handleDirectBind = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(directId.trim());
    if (!Number.isInteger(id) || id <= 0) {
      setError('请输入有效的正整数军队 ID');
      return;
    }
    const matched = searchResults.find(item => item.unionId === id);
    onBind(id, matched?.name);
    onClose();
  };

  return (
    <UnionDialog title="绑定我的军队" icon={ShieldCheck} onClose={onClose}>
      <p className="text-xs text-ink-muted leading-relaxed">
        绑定后可在首页查看我军排名、贡献和赶超差距。仅保存在当前浏览器。
      </p>

      {/* 当前已绑定状态 */}
      {myUnion && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FFECCF] border-l-4 border-[#CD6037]">
          <div className="min-w-0">
            <div className="text-xs text-[#973E1C] font-semibold">当前已绑定</div>
            <div className="text-sm font-semibold text-ink truncate mt-0.5">
              {myUnion.name || `军队 #${myUnion.unionId}`}{' '}
              <span className="text-xs font-normal text-ink-muted tabular-nums">
                (ID: {myUnion.unionId})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onUnbind();
              onClose();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-danger-600 hover:bg-danger-100 transition shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            解除绑定
          </button>
        </div>
      )}

      {/* 方式 1：直接输入军队 ID */}
      <form onSubmit={handleDirectBind} className="space-y-1.5">
        <label htmlFor="bind-id" className="block text-sm font-bold text-ink-secondary">
          输入军队 ID
        </label>
        <div className="flex gap-2">
          <input
            id="bind-id" type="number" inputMode="numeric"
            min={1}
            value={directId}
            onChange={e => {
              setDirectId(e.target.value);
              setError(null);
            }}
            placeholder="例如：12345"
            className="flex-1 px-3 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none tabular-nums"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#C45528] hover:bg-[#AC4421] text-white shadow-sm active:shadow-none transition cursor-pointer shrink-0"
          >
            确认绑定
          </button>
        </div>
      </form>

      {/* 方式 2：按名称或 ID 搜索 */}
      <div className="space-y-1.5">
        <label htmlFor="bind-search" className="block text-sm font-bold text-ink-secondary">
          或搜索军队，点选即可绑定
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-[#AA7150] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="bind-search" type="text"
            value={searchKeyword}
            onChange={e => setSearchKeyword(e.target.value)}
            placeholder="输入军队名称关键词或 ID..."
            className="w-full pl-9 pr-9 py-2 text-sm rounded-xl border border-border-strong bg-surface-raised shadow-inner focus:outline-none"
          />
          {searching && (
            <Loader2 className="w-4 h-4 text-[#C45528] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {error && <div className="text-xs font-semibold text-danger-600 pt-1">{error}</div>}

        {searchKeyword.trim() && !searching && searchResults.length === 0 && !error && (
          <div className="text-xs text-ink-muted py-4 text-center bg-surface rounded-xl mt-2">
            未找到匹配的军队（你也可以在上方直接输入完整 ID 绑定）
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="rounded-xl border border-[#EBC497] divide-y divide-[#F4DDC4] bg-white mt-2">
            {searchResults.map(item => (
              <button
                key={item.unionId}
                type="button"
                onClick={() => {
                  onBind(item.unionId, item.name);
                  onClose();
                }}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FFECCF] transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-ink truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 mt-0.5 tabular-nums">
                    <span>#{item.unionId}</span>
                    <span>Lv.{item.level}</span>
                    <span>{item.members_num}人</span>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-xs font-semibold text-[#AD4823]">
                    {item.today_rank ? `总榜 #${item.today_rank}` : '榜外'}
                  </div>
                  <div className="text-xs text-ink-muted">
                    总贡 {formatCompactNumber(item.total_contribution)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </UnionDialog>
  );
}
