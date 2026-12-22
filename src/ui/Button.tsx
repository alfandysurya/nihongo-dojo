import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'blue' | 'danger' | 'ghost' | 'outline' | 'warning';
const styles: Record<Variant, string> = {
  primary: 'bg-primary-fill text-white border-primary-edge',
  secondary: 'bg-secondary-fill text-white border-secondary-edge',
  blue: 'bg-blue-fill text-white border-blue-edge',
  danger: 'bg-danger text-white border-danger-dark',
  outline: 'bg-surface text-text border-border hover:bg-surface-2',
  warning: 'bg-warning text-text border-warning-dark',
  ghost: 'bg-transparent text-blue border-transparent hover:bg-blue/10',
};

/** Lingo 3D button: thick bottom border that collapses when pressed. */
export function Button({ variant = 'primary', className = '', block, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  return (
    <button
      {...rest}
      className={`${styles[variant]} ${block ? 'w-full' : ''} min-h-12 rounded-xl border-2 border-b-4 px-5 py-2.5 text-[15px] font-extrabold uppercase tracking-wide transition hover:brightness-105 hover:-translate-y-px active:translate-y-[2px] active:border-b-2 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:brightness-100 disabled:border-border disabled:bg-border disabled:text-muted ${className}`}
    />
  );
}
