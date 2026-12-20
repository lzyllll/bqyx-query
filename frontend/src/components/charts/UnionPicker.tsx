import { useEffect, useRef, useState } from 'react';
import { Plus, Search, Shield, X } from 'lucide-react';
import { fetchChartUnionNames, searchUnionsApi } from '../../api/client';
import { cachedUnionName, matchCachedUnions, type UnionName as Army } from '../../api/unionNames';

const LIMIT = 20;

interface PickerProps {
  mode: 'id' | 'name';
  value: string;
  onChange: (ids: string) => void;
  myUnionId?: number;
  favoriteIds: number[];
}

function parseIds(value: string) {
  return [...new Set(value.split(/[,，\s]+/).map(Number)
    .filter(n => Number.isInteger(n) && n > 0 && n <= 2147483647))];
}

async function findOptions(mode: PickerProps['mode'], keyword: string, shortcuts: string, signal: AbortSignal): Promise<Army[]> {
  if (!keyword) return shortcuts ? fetchChartUnionNames(parseIds(shortcuts), signal) : [];
  if (mode === 'name') {
    const rows = await searchUnionsApi(keyword, 50, signal);
    // The shared search also returns partial ID matches for numeric names.
    return rows.filter(row => row.name.toLowerCase().includes(keyword.toLowerCase()));
  }
  const ids = parseIds(keyword);
  if (/^[\d,，\s]+$/.test(keyword) && ids.length > 1) {
    return fetchChartUnionNames(ids.slice(0, LIMIT), signal);
  }
  const rows = await searchUnionsApi(keyword, LIMIT, signal);
  const id = ids[0];
  if (/^\d+$/.test(keyword) && id && !rows.some(row => row.unionId === id)) {
    return [...rows, { unionId: id, name: null }];
  }
  return rows;
}

export function UnionPicker({ mode, value, onChange, myUnionId, favoriteIds }: PickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [names, setNames] = useState<Record<number, string | null>>({});
  const [draft, setDraft] = useState<number[] | null>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Army[] | null>([]);
  const [failed, setFailed] = useState(false);
  const ids = parseIds(value).slice(0, LIMIT);
  const selected = draft ?? ids;
  const open = draft !== null;
  const keyword = search.trim();
  const shortcuts = [...new Set([...(myUnionId ? [myUnionId] : []), ...favoriteIds])]
    .slice(0, LIMIT).join(',');

  function remember(rows: Army[]) {
    setNames(prev => ({ ...prev, ...Object.fromEntries(rows.map(row => [row.unionId, row.name])) }));
  }

  // IDs may also arrive from a leaderboard comparison or a saved selection.
  useEffect(() => {
    if (!value) return;
    const controller = new AbortController();
    fetchChartUnionNames(parseIds(value).slice(0, LIMIT), controller.signal)
      .then(rows => { if (!controller.signal.aborted) remember(rows); })
      .catch(() => { /* Keep the IDs usable if the name lookup is unavailable. */ });
    return () => controller.abort();
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const cached = keyword ? matchCachedUnions(keyword, mode) : [];
    setResults(cached.length ? cached : null);
    setFailed(false);
    const timer = window.setTimeout(async () => {
      try {
        const rows = await findOptions(mode, keyword, shortcuts, controller.signal);
        if (controller.signal.aborted) return;
        remember(rows);
        setResults(rows);
      } catch {
        if (!controller.signal.aborted && !cached.length) setFailed(true);
      }
    }, keyword ? 280 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [mode, keyword, open, shortcuts]);

  function toggle(id: number) {
    setDraft(current => {
      if (!current) return current;
      if (current.includes(id)) return current.filter(n => n !== id);
      return current.length < LIMIT ? [...current, id] : current;
    });
  }

  return (
    <div className="min-w-0 @container">
      <div className="mb-1 text-xs font-semibold text-ink-secondary">{mode === 'name' ? '军队名称' : '军队 ID'}（最多 {LIMIT} 支）</div>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`选择军队，已选 ${ids.length} 支`}
        title={ids.map(id => `${cachedUnionName(id) || names[id] || '军队'} #${id}`).join('、')}
        onClick={() => {
          setDraft(ids);
          setSearch('');
          dialog.current?.showModal();
          input.current?.focus();
        }}
        className="w-full min-h-9.5 sm:h-9.5 flex items-center gap-1.5 rounded-xl border border-border-strong bg-white px-2 py-1 shadow-inner hover:border-primary-400 cursor-pointer"
      >
        <span className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-1 min-w-0 text-xs">
          {!ids.length && <span className="px-1 text-ink-muted text-sm">{mode === 'name' ? '搜索并选择军队' : '点击添加军队'}</span>}
          {ids.map((id, index) => (
            <span key={id} className={`inline-flex min-w-0 max-w-full items-center gap-1 bg-surface rounded-lg px-2 py-1 ${
              index === 0 ? '' : index === 1 ? 'sm:@max-[340px]:hidden' : 'sm:hidden'
            }`}>
              <strong className="truncate text-ink">{cachedUnionName(id) || names[id] || '军队'}</strong>
              <span className="shrink-0 text-ink-muted">#{id}</span>
            </span>
          ))}
          {ids.length > 1 && (
            <span className="hidden sm:inline-flex shrink-0 rounded-lg bg-primary-100 px-1.5 py-1 font-bold text-primary-700 @min-[340px]:hidden">
              … +{ids.length - 1}
            </span>
          )}
          {ids.length > 2 && (
            <span className="hidden sm:@min-[340px]:inline-flex shrink-0 rounded-lg bg-primary-100 px-1.5 py-1 font-bold text-primary-700">
              … +{ids.length - 2}
            </span>
          )}
        </span>
        <Plus size={20} className="text-primary-500 shrink-0" />
      </button>

      <dialog ref={dialog} aria-label="选择军队" onClose={() => setDraft(null)}
        className="m-auto w-[min(32rem,94vw)] max-w-none rounded-3xl bg-[#FFFCF6] text-ink shadow-xl backdrop:bg-[#321C12]/40 backdrop:backdrop-blur-xs">
        <div className="flex flex-col max-h-[85dvh]">
          <header className="flex items-center gap-2 bg-linear-to-r from-[#FFE5AF] to-[#FFF3D9] px-5 py-4">
            <Shield size={20} className="text-primary-500" />
            <h3 className="font-extrabold">{mode === 'name' ? '按名称选择军队' : '选择军队'}</h3>
            <button type="button" aria-label="关闭" className="ml-auto cursor-pointer p-1" onClick={() => dialog.current?.close()}><X size={18} /></button>
          </header>
          <div className="px-4 pt-4">
            <div className="flex items-center gap-2 rounded-xl border border-border-strong focus-within:border-primary-500 bg-white px-3">
              <Search size={16} className="text-primary-500" />
              <input ref={input} type="search" aria-label="搜索军队" placeholder={mode === 'name' ? '输入军队名称或关键词' : '搜索名称或 ID，多个 ID 用逗号隔开'}
                className="flex-1 py-3 text-sm outline-none" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <div className="flex items-center justify-between text-xs font-bold mt-4 mb-2">
              <span aria-live="polite">已选 {selected.length} / {LIMIT} 支</span>
              <button type="button" disabled={!selected.length} onClick={() => setDraft([])}
                className="text-primary-500 disabled:opacity-40 cursor-pointer">清空</button>
            </div>
            <div className="flex flex-wrap gap-1.5 overflow-y-auto max-h-[14dvh]">
              {selected.map(id => (
                <button type="button" key={id} onClick={() => toggle(id)} aria-label={`移除 ${id}`}
                  className="inline-flex items-center max-w-full gap-1 rounded-lg px-2 py-1.5 text-xs bg-primary-100 text-primary-700 cursor-pointer">
                  <strong className="truncate">{cachedUnionName(id) || names[id]}</strong>#{id}<X size={13} />
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-y-auto px-4 py-3 min-h-20" aria-live="polite">
            <p className="text-xs text-ink-muted mb-2">
              {failed ? '无法加载军队，请更换关键词或稍后重试。' :
                !results ? '正在查找…' :
                !keyword ? shortcuts ? '我的军队与关注' : '搜索后勾选军队，换关键词可继续添加。' :
                !results.length ? '没有匹配的军队，请换个关键词。' :
                selected.length >= LIMIT ? '已达上限，移除后可继续添加。' : '搜索结果'}
            </p>
            {results?.map(({ unionId, name }) => {
              const checked = selected.includes(unionId);
              return (
                <label key={unionId} className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm cursor-pointer ${checked ? 'bg-surface' : 'hover:bg-[#FFF6E7]'}`}>
                  <input type="checkbox" className="size-4 shrink-0" checked={checked}
                    disabled={!checked && selected.length >= LIMIT} onChange={() => toggle(unionId)} />
                  <strong className="truncate">{name || '未查到名称'}</strong>
                  <span className="ml-auto text-xs text-ink-muted">#{unionId}</span>
                </label>
              );
            })}
          </div>
          <footer className="flex items-center justify-end gap-3 px-4 py-3 bg-[#FFEDCF] text-sm font-bold">
            <button type="button" className="cursor-pointer px-4 py-2" onClick={() => dialog.current?.close()}>取消</button>
            <button type="button" className="rounded-full bg-primary-500 text-white px-6 py-2 cursor-pointer hover:bg-primary-600"
              onClick={() => { onChange(selected.join(',')); dialog.current?.close(); }}>
              确认选择
            </button>
          </footer>
        </div>
      </dialog>
    </div>
  );
}
