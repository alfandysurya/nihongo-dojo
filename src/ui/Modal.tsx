import { useEffect, useRef, type ReactNode } from 'react';

/** Simple accessible modal dialog. Esc and backdrop click call onClose. */
export function Modal({ open, title, onClose, children, actions }: { open: boolean; title: string; onClose: () => void; children?: ReactNode; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, [href], input')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 sm:place-items-center" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-5 shadow-xl">
        <h2 className="text-xl font-extrabold">{title}</h2>
        {children ? <div className="text-[15px] font-semibold text-muted">{children}</div> : null}
        {actions ? <div className="flex flex-col gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
