import type { HTMLAttributes } from 'react';
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`min-w-0 rounded-2xl border-2 border-border bg-surface p-4 ${className}`} />;
}
