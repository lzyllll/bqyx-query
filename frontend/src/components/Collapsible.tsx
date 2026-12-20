import type { ReactNode } from 'react';

export function Collapsible({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="ui-fold" inert={!open}>
      <div className="min-h-0 overflow-clip">{children}</div>
    </div>
  );
}
