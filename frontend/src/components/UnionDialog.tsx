import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  icon: LucideIcon;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function UnionDialog({ title, icon: Icon, wide, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const viewport = window.visualViewport;
    const overflow = document.body.style.overflow;
    // 手机键盘弹出时，可视区域可能比布局视口更短且有偏移。
    const fit = () => {
      if (!viewport) return;
      dialog.style.height = viewport.height + 'px';
      dialog.style.top = viewport.offsetTop + 'px';
    };
    fit();
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, []);

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-x-0 top-0 bottom-auto m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-3 text-[#512F1C] open:flex open:items-center open:justify-center backdrop:bg-[#30190D]/50 sm:p-5">
      <div className={`flex max-h-full min-w-0 w-full flex-col overflow-hidden rounded-3xl border border-[#F0CCA2] bg-[#FFFAF2] shadow-2xl ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
        <header className="flex shrink-0 items-center gap-2.5 border-b border-[#EFCFA9] bg-[#FFF0D9] px-4 py-2.5 sm:px-5">
          <Icon size={21} className="shrink-0 text-[#B64C21]" />
          <h2 className="flex-1 text-base font-extrabold">{title}</h2>
          <button type="button" aria-label="关闭" onClick={onClose}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[#CC6033] text-white shadow-sm transition hover:bg-[#AE4723] active:scale-95">
            <X size={22} />
          </button>
        </header>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:space-y-5 sm:p-6
          [--color-ink:#512F1C] [--color-ink-secondary:#734522] [--color-ink-muted:#886046]
          [--color-surface:#FFF0DD] [--color-surface-raised:#FFFFFF] [--color-border-strong:#EBC497]
          [&_input]:min-w-0 [&_input]:rounded-xl [&_input]:text-base sm:[&_input]:text-sm
          [&_select]:rounded-xl [&_select]:text-base sm:[&_select]:text-sm
          [&_input:focus]:border-[#D36D3F] [&_input:focus]:ring-2 [&_input:focus]:ring-[#FFDBAD]">
          {children}
        </div>
      </div>
    </dialog>
  );
}
