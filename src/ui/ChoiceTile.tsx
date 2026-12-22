import type { ReactNode } from 'react';

export type ChoiceState = 'idle' | 'selected' | 'correct' | 'wrong';
const styles: Record<ChoiceState, string> = {
  idle: 'border-border bg-surface text-text hover:bg-surface-2',
  selected: 'border-blue bg-blue/10 text-text',
  correct: 'border-primary bg-success-bg text-primary-text',
  wrong: 'border-danger bg-danger-bg text-danger-dark',
};

/** One answer tile for multiple choice. index (1-based) shows the keyboard shortcut (fine pointers only). */
export function ChoiceTile({ index, state = 'idle', lang, disabled, onClick, children }: { index?: number; state?: ChoiceState; lang?: 'ja' | 'en' | 'romaji'; disabled?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={state === 'selected'}
      data-state={state}
      onClick={onClick}
      className={`flex min-h-14 w-full scroll-my-2 md:min-h-20 md:px-4 md:text-xl items-center gap-3 rounded-xl border-2 border-b-4 px-3 py-2 text-left text-lg font-bold transition-transform focus-visible:outline-3 focus-visible:outline-blue active:translate-y-[2px] active:border-b-2 disabled:cursor-default ${styles[state]}`}
    >
      {index !== undefined ? (
        <span aria-hidden className="hidden h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-current text-sm font-extrabold opacity-70 [@media(hover:hover)_and_(pointer:fine)]:grid">
          {index}
        </span>
      ) : null}
      <span lang={lang === 'ja' ? 'ja' : undefined} className={`flex-1 ${lang === 'ja' ? 'text-2xl' : ''}`}>
        {children}
      </span>
      {state === 'correct' ? <span aria-label="Correct answer" role="img">✓</span> : null}
      {state === 'wrong' ? <span aria-label="Wrong answer" role="img">✕</span> : null}
    </button>
  );
}
