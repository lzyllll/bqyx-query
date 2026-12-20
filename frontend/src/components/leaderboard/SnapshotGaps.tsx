import { useEffect, useRef, useState } from 'react';
import { CalendarSearch, RefreshCw, X } from 'lucide-react';
import { fetchSnapshotGaps, type SnapshotGapReport } from '../../api/client';

type Day = SnapshotGapReport['days'][number];
const reasons = { missing: '无批次', failed: '采集失败', running: '未完成' };
const time = (h: number) => String(h).padStart(2, '0') + ':00';

function intervals(day: Day) {
  const groups: { first: number; last: number; status: keyof typeof reasons }[] = [];
  for (const { hour, status } of day.gaps) {
    const prev = groups[groups.length - 1];
    if (prev && prev.last + 1 === hour && prev.status === status) prev.last = hour;
    else groups.push({ first: hour, last: hour, status });
  }
  return groups;
}

function Report({ days }: { days: Day[] }) {
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [from, setFrom] = useState(days[0].date);
  const [to, setTo] = useState(days[days.length - 1].date);
  const min = days[0].date;
  const max = days[days.length - 1].date;
  const range = days.filter(d => d.date >= from && d.date <= to);
  const expected = range.reduce((sum, d) => sum + d.last - d.first + 1, 0);
  const gaps = range.filter(d => d.gaps.length).reverse();
  const missing = gaps.reduce((sum, d) => sum + d.gaps.length, 0);
  const blank = gaps.filter(d => d.gaps.length === 24 && d.gaps.every(g => g.status === 'missing')).length;
  const visible = onlyGaps ? gaps : [...range].reverse();
  const rate = expected ? Math.floor(1000 * (expected - missing) / expected) / 10 : 0;
  const input = 'block w-full min-w-0 mt-1 rounded-xl border border-[#EDCFAB] bg-white px-1.5 py-2 text-sm text-[#59361F]';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5">
        {[7, 30, 90, 0].map(n => {
          const start = n ? days[Math.max(0, days.length - n)].date : min;
          const active = to === max && from === start && (!n || n < days.length);
          return <button key={n} type="button" aria-pressed={active}
            className={`cursor-pointer rounded-xl py-2 font-bold transition ${active ? 'bg-[#D26B3C] text-white' : 'bg-[#FFEBCF] text-[#794420] hover:bg-[#FFDEAC]'}`}
            onClick={() => { setFrom(start); setTo(max); }}>
            {n ? '近' + n + '天' : '全部'}
          </button>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 text-[#805539]">
        <label className="min-w-0">开始日期<input type="date" min={min} max={max} value={from}
          onChange={e => setFrom(e.target.value)} className={input} /></label>
        <label className="min-w-0">结束日期<input type="date" min={min} max={max} value={to}
          onChange={e => setTo(e.target.value)} className={input} /></label>
      </div>
      {!expected || !to || from < min || to > max ? (
        <p role="alert">请选择有效日期，开始日期不能晚于结束日期。</p>
      ) : <>
        <div className="grid grid-cols-3 rounded-2xl bg-[#FFF0D9] py-3 text-center divide-x divide-[#F2D4AD]" aria-live="polite">
          {([['成功率', rate], ['成功', expected - missing], ['未成功', missing]] as const).map(([label, value], i) =>
            <div key={label}>
              <div className="text-[#825536]">{label}</div>
              <strong className={`text-xl tabular-nums ${i === 0 ? 'text-[#B94720]' : ''}`}>{value.toLocaleString()}</strong>{i === 0 ? '%' : ' 小时'}
            </div>
          )}
        </div>
        {blank > 0 && <p className="rounded-xl bg-[#FFE5D6] px-3 py-2 text-[#913715]">
          其中 {blank} 天整日无批次（{blank * 24} 小时），可能尚未迁入。
        </p>}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-sm">每日采集 · {visible.length} 天</h3>
          <label className="inline-flex cursor-pointer items-center gap-1.5 py-1">
            <input type="checkbox" className="accent-[#C55A2F]" checked={onlyGaps}
              onChange={e => setOnlyGaps(e.target.checked)} />仅看未成功
          </label>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[#775339]">
          {[['#EDAB43','成功'],['#CA4A2A','未成功'],['#EAE4DB','不计入']].map(([color,label]) =>
            <span key={label} className="inline-flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: color }} />{label}
            </span>
          )}
        </div>
        {visible.length === 0 ? <p className="py-4 text-center font-bold">所选时段全部采集成功</p> :
          <div className="space-y-2">
            {visible.map(d => {
              const total = d.last - d.first + 1;
              return (
                <article key={d.date} className="rounded-xl border border-[#F0D9BC] bg-white p-3">
                  <div className="mb-2 flex items-center justify-between font-bold">
                    <time className="text-sm">{d.date}</time>
                    <span className={d.gaps.length ? 'text-[#B94720]' : 'text-[#865226]'}>
                      成功 {total - d.gaps.length} / {total} 小时
                    </span>
                  </div>
                  <div className="flex gap-[2px] sm:gap-1" aria-label="各小时采集状态">
                    {Array.from({ length: 24 }, (_, h) => {
                      const gap = d.gaps.find(g => g.hour === h);
                      const skipped = h < d.first || h > d.last;
                      const label = time(h) + ' ' + (skipped ? '不计入' : gap ? reasons[gap.status] : '成功');
                      return <span key={h} role="img" aria-label={label} title={label}
                        className="h-4 flex-1 rounded-[3px]"
                        style={{ backgroundColor: skipped ? '#EAE4DB' : gap ? '#CA4A2A' : '#EDAB43' }} />;
                    })}
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] tabular-nums text-[#886348]">
                    <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
                  </div>
                  {d.gaps.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">
                    {intervals(d).map(({ first, last, status }) => (
                      <span key={first} className="rounded-lg bg-[#FFE9DC] px-2 py-1 tabular-nums text-[#9E361C]">
                        {first === 0 && last === 23 ? '全天' : time(first) + (last === first ? '' : ' 至 ' + time(last))}
                        <span className="ml-1.5">{reasons[status]}</span>
                      </span>
                    ))}
                  </div>}
                </article>
              );
            })}
          </div>}
      </>}
    </div>
  );
}

function GapDialog({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [report, setReport] = useState<SnapshotGapReport>();
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const saved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = saved; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchSnapshotGaps(controller.signal)
      .then(res => { if (!controller.signal.aborted) setReport(res); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);
  return (
    <dialog ref={ref} aria-labelledby="gap-heading" onCancel={close}
      onClick={e => { if (e.target === ref.current) close(); }}
      className="m-auto w-[min(94vw,540px)] max-w-none rounded-3xl bg-[#FFFAF2] p-0 text-left text-xs text-[#532F1B] shadow-2xl backdrop:bg-[#30190D]/45">
      <div className="flex max-h-[88dvh] flex-col">
        <header className="flex items-center gap-2 border-b border-[#EED5B6] bg-[#FFF0D9] px-4 py-3">
          <CalendarSearch size={19} className="text-[#B94D23]" />
          <h2 id="gap-heading" className="flex-1 text-base font-extrabold">采集完整性</h2>
          <button type="button" disabled={loading} aria-label="刷新记录" onClick={() => setRefresh(n => n + 1)}
            className="cursor-pointer rounded-full bg-white p-2.5"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
          <button type="button" aria-label="关闭采集完整性" onClick={close} className="cursor-pointer rounded-full bg-[#D26B3C] p-2 text-white"><X size={20} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
          {error && <p role="alert" className="mb-3 text-[#AA3616]">{error}，请刷新重试。</p>}
          {report?.days.length ? <>
            <p className="mb-3 leading-5 text-[#86583C]">北京时间 · {report.start} 至 {report.end}<br />
              每个整点按采集状态统计。当前整点仍在采集时暂不计入。
            </p>
            <Report key={report.start + '/' + report.end} days={report.days} />
          </> : !error && <p className="p-4 text-center">{loading ? '正在核对采集批次…' : '暂无可核对的历史批次'}</p>}
        </div>
      </div>
    </dialog>
  );
}

export function SnapshotGaps() {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#CB6135] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#AE4723]">
      <CalendarSearch size={14} />采集完整性
    </button>
    {open && <GapDialog close={() => setOpen(false)} />}
  </>;
}
