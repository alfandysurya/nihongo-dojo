import { useEffect, useImperativeHandle, useState } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { ChoiceTile, type ChoiceState } from '../../../ui/ChoiceTile';
import { PromptView } from './PromptView';
import type { ExerciseViewProps } from './types';

type P = ExerciseViewProps<Extract<Exercise, { type: 'choice' }>>;

export function ChoiceExercise({ exercise: ex, env, locked, onResult, onCanCheck, handle }: P) {
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => onCanCheck(sel !== null), [sel, onCanCheck]);
  // Tapping a tile grades it at once; Enter on a selection still works.
  const grade = (i: number) => {
    if (locked) return;
    onResult({ correct: i === ex.answer, given: ex.options[i]!, expected: ex.options[ex.answer]! });
  };
  useImperativeHandle(
    handle,
    () => ({
      check: () => {
        if (sel === null || locked) return;
        onResult({ correct: sel === ex.answer, given: ex.options[sel]!, expected: ex.options[ex.answer]! });
      },
    }),
    [sel, locked, ex, onResult],
  );
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= ex.options.length && !(e.target instanceof HTMLInputElement)) { setSel(n - 1); grade(n - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, ex.options.length, onResult]);

  const state = (i: number): ChoiceState => {
    if (locked) return i === ex.answer ? 'correct' : i === sel ? 'wrong' : 'idle';
    return i === sel ? 'selected' : 'idle';
  };
  const showRomaji = ex.optionLang === 'ja' && (ex.facet === 'reading' || !!ex.romajiOptions);
  return (
    <div className="flex min-h-full flex-col gap-6">
      <PromptView prompt={ex.prompt} showRuby={env.showRuby} instruction={ex.ask ?? 'Choose the right answer'} />
      <div className="mt-auto grid gap-3 md:grid-cols-2" role="group" aria-label="Answers">
        {ex.options.map((o, i) => (
          <ChoiceTile key={i} index={i + 1} lang={ex.optionLang} state={state(i)} disabled={locked} onClick={() => { setSel(i); grade(i); }}>
            {o}
            {showRomaji ? <span className="block text-sm font-semibold text-muted">{romaji(o)}</span> : null}
          </ChoiceTile>
        ))}
      </div>
    </div>
  );
}
