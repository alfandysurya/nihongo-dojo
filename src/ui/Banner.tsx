import type { ReactNode } from 'react';

export type BannerKind = 'success' | 'error' | 'hint' | 'info';

const styles: Record<BannerKind, { box: string; icon: string; label: string }> = {
  success: { box: 'bg-success-bg text-primary-text', icon: 'bg-primary-fill text-white', label: 'Correct' },
  error: { box: 'bg-danger-bg text-danger-dark', icon: 'bg-danger text-white', label: 'Incorrect' },
  hint: { box: 'bg-warning/20 text-text', icon: 'bg-warning text-text', label: 'Hint' },
  info: { box: 'bg-surface-2 text-text', icon: 'bg-blue-fill text-white', label: 'Info' },
};

function Icon({ kind }: { kind: BannerKind }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
  if (kind === 'success') return <svg {...common}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  if (kind === 'error') return <svg {...common}><path d="M6 6l12 12M18 6L6 18" /></svg>;
  if (kind === 'hint') return <svg {...common}><path d="M12 6v8M12 18.5v.01" /></svg>;
  return <svg {...common}><path d="M12 11v6M12 7v.01" /></svg>;
}

/** Feedback banner (`compact`: title and text run on in one line, for the panel under a question). Always pairs colour with an icon and a text title (never colour alone). */
export function Banner({ kind, title, children, className = '', compact = false }: { kind: BannerKind; title?: ReactNode; children?: ReactNode; className?: string; compact?: boolean }) {
  const s = styles[kind];
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} data-kind={kind} className={`flex items-start rounded-2xl ${compact ? 'gap-2.5 px-3 py-2' : 'gap-3 p-3'} ${s.box} ${className}`}>
      <span className={`${compact ? '' : 'mt-0.5'} grid h-7 w-7 shrink-0 place-items-center rounded-full ${s.icon}`} role="img" aria-label={s.label}>
        <Icon kind={kind} />
      </span>
      <div className="min-w-0 flex-1">
        {compact ? (
          <div className="py-0.5 text-[15px] font-semibold leading-normal">{title ? <span className="mr-1.5 text-base font-extrabold">{title}</span> : null}{children}</div>
        ) : (
          <>
            {title ? <div className="text-lg font-extrabold leading-tight">{title}</div> : null}
            {children ? <div className="text-[15px] font-semibold">{children}</div> : null}
          </>
        )}
      </div>
    </div>
  );
}
