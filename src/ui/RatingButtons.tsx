import { useState } from 'react';
import { rate, useRating } from '../app/rating';
import type { Facet } from '../domain/model';
import { rateCard } from '../data/repo';

export const LEVELS = [
  { r: 1, label: 'Forgot', color: '#ff4b4b' },
  { r: 2, label: 'Hard', color: '#ff9600' },
  { r: 3, label: 'Okay', color: '#ffc800' },
  { r: 4, label: 'Good', color: '#58cc02' },
  { r: 5, label: 'Mastered', color: '#ce82ff' },
] as const;

/**
 * Self rating, 1 (Forgot) to 5 (Mastered), as one segmented strength meter. 3+ counts as "got it" for the weakest-items list, and the rating reschedules the item's cards.
 * `scope`: 'quiz' (default) reschedules the item's meaning / reading cards; 'write' only its write card (after a writing question).
 * `facet` narrows it to the one card just asked (after a question). `fresh` starts with nothing picked (after a question,
 * so last time's rating does not look like an answer already given).
 * `floating` adds the frosted glass look for hovering above the Continue button.
 */
export function RatingButtons({ itemId, className = '', floating = false, onPick, scope = 'quiz', facet, fresh = false }: { itemId: string; className?: string; floating?: boolean; onPick?: (r: number) => void; scope?: 'quiz' | 'write'; facet?: Facet; fresh?: boolean }) {
  const saved = useRating()[itemId]?.r ?? 0;
  const [local, setLocal] = useState(0);
  const current = fresh ? local : saved;
  const pick = (r: number) => {
    rate(itemId, r);
    setLocal(r);
    onPick?.(r);
    void rateCard(itemId, r, Date.now(), scope, facet); // the rating also drives the review schedule
  };
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, (current || (d > 0 ? 0 : 6)) + d));
    pick(next);
    (e.currentTarget.querySelector(`[data-r="${next}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label="How well do you know it?"
      onKeyDown={onKey}
      style={floating ? { background: 'color-mix(in srgb, var(--color-surface) 86%, transparent)' } : undefined}
      className={`flex h-11 w-full items-stretch gap-0.5 rounded-full border border-border p-0.5 ${floating ? 'glass shadow-lg' : 'bg-surface-2'} ${className}`}
    >
      {LEVELS.map((l) => {
        const on = current === l.r;
        const lit = current >= l.r;
        return (
          <button
            key={l.r}
            type="button"
            role="radio"
            aria-checked={on}
            data-r={l.r}
            tabIndex={on || (!current && l.r === 1) ? 0 : -1}
            onClick={() => pick(l.r)}
            style={on ? { backgroundColor: `${l.color}33`, color: `color-mix(in srgb, ${l.color} 70%, var(--color-text))` } : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0 text-[12px] font-extrabold leading-none tracking-tight transition-colors focus-visible:outline-3 focus-visible:outline-blue ${on ? '' : 'text-muted hover:text-text'}`}
          >
            <span>{l.label}</span>
            <span aria-hidden className="h-1 w-6 rounded-full transition-colors" style={{ backgroundColor: lit ? l.color : `${l.color}59` }} />
          </button>
        );
      })}
    </div>
  );
}
