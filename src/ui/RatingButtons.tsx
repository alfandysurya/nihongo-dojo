import { rate, useRating } from '../app/rating';

const LEVELS = [
  { r: 1, label: 'Forgot', emoji: '😵', color: '#ff4b4b' },
  { r: 2, label: 'Hard', emoji: '😕', color: '#ff9600' },
  { r: 3, label: 'Okay', emoji: '🙂', color: '#ffc800' },
  { r: 4, label: 'Good', emoji: '😄', color: '#58cc02' },
  { r: 5, label: 'Mastered', emoji: '🏆', color: '#ce82ff' },
] as const;

/** Self rating, 1 (Forgot) to 5 (Mastered), in one row. 3+ counts as "got it" for the weakest-items list. */
export function RatingButtons({ itemId, className = '' }: { itemId: string; className?: string }) {
  const current = useRating()[itemId]?.r;
  return (
    <div role="group" aria-label="How well do you know it?" className={`grid w-full grid-cols-5 gap-1.5 ${className}`}>
      {LEVELS.map((l) => {
        const on = current === l.r;
        return (
          <button key={l.r} type="button" aria-pressed={on} onClick={() => rate(itemId, l.r)}
            style={on ? { borderColor: l.color, backgroundColor: `${l.color}33` } : { borderBottomColor: l.color }}
            className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl border-2 border-b-4 px-0.5 py-1 text-[11px] font-extrabold leading-tight transition active:translate-y-[2px] active:border-b-2 ${on ? 'text-text' : 'border-border bg-surface text-muted hover:bg-surface-2'}`}>
            <span aria-hidden className="text-lg leading-none">{l.emoji}</span>
            <span className="mt-0.5 max-w-full truncate">{l.label}</span>
          </button>
        );
      })}
    </div>
  );
}
