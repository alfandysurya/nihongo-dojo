import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Exercise, ExerciseResult } from '../../../domain/exercise';
import { gradeReading } from '../../../domain/grading';
import { ChoiceTile, type ChoiceState } from '../../../ui/ChoiceTile';
import { KanaInput, type KanaInputHandle } from '../../../ui/KanaInput';
import { speak } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';

const SLOW_RATE = 0.5;

/** Audio-only prompt: a big play button that plays once when the question appears, with replay and a slower replay. */
function ListenPrompt({ audio, instruction }: { audio: string; instruction: string }) {
  useEffect(() => {
    const t = setTimeout(() => speak(audio), 300);
    return () => clearTimeout(t);
  }, [audio]);
  return (
    <div className="space-y-2 pt-2 short:space-y-1 short:pt-0">
      <p className="text-lg font-extrabold text-text md:text-2xl short:text-base">{instruction}</p>
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 md:py-10 short:gap-2 short:py-3">
        <button
          type="button"
          aria-label="Play the word"
          onClick={() => speak(audio)}
          className="grid h-24 w-24 place-items-center rounded-full border-2 border-b-4 border-blue-dark bg-blue text-white active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue/40 md:h-28 md:w-28 short:h-16 short:w-16"
        >
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
        </button>
        <button type="button" onClick={() => speak(audio, SLOW_RATE)} className="rounded-full border-2 border-border px-4 py-1.5 text-sm font-extrabold text-muted hover:bg-surface focus-visible:outline-3 focus-visible:outline-blue">
          Play slowly
        </button>
      </div>
    </div>
  );
}

export function ListenChoiceExercise({ exercise: ex, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'listen-choice' }>>) {
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => onCanCheck(sel !== null), [sel, onCanCheck]);
  // Tapping a tile grades it at once; Enter on a selection still works.
  const grade = (i: number) => {
    if (locked) return;
    onResult({ correct: i === ex.answer, given: ex.options[i]!, expected: ex.options[ex.answer]! });
  };
  useImperativeHandle(handle, () => ({
    check: () => {
      if (sel === null || locked) return;
      onResult({ correct: sel === ex.answer, given: ex.options[sel]!, expected: ex.options[ex.answer]! });
    },
  }), [sel, locked, ex, onResult]);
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
  const state = (i: number): ChoiceState => (locked ? (i === ex.answer ? 'correct' : i === sel ? 'wrong' : 'idle') : i === sel ? 'selected' : 'idle');
  return (
    <div className="flex min-h-full flex-col gap-6">
      <ListenPrompt audio={ex.audio} instruction="Which word did you hear?" />
      <div className="mt-auto grid gap-3 md:grid-cols-2" role="group" aria-label="Answers">
        {ex.options.map((o, i) => (
          <ChoiceTile key={i} index={i + 1} lang="ja" state={state(i)} disabled={locked} onClick={() => { setSel(i); grade(i); }}>
            {o}
            {ex.optionRomaji?.[i] ? <span className="block text-sm font-semibold text-muted">{ex.optionRomaji[i]}</span> : null}
          </ChoiceTile>
        ))}
      </div>
    </div>
  );
}

export function ListenTypeExercise({ exercise: ex, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'listen-type' }>>) {
  const input = useRef<KanaInputHandle>(null);
  useImperativeHandle(handle, () => ({ check: () => input.current?.submit() }));
  const submit = (kana: string) => {
    if (locked) return;
    const v = gradeReading(kana, ex.accepted, ex.other);
    const r: ExerciseResult = { correct: v === 'right', given: kana, expected: ex.accepted[0] ?? '' };
    if (v === 'soft-other' || v === 'soft-near') r.soft = v;
    onResult(r);
  };
  return (
    <div className="flex min-h-full flex-col gap-6 short:gap-3">
      <ListenPrompt audio={ex.audio} instruction="Type what you hear" />
      <div className="mt-auto space-y-2 md:mt-0">
        <KanaInput script={ex.script} handle={input} autoFocus disabled={locked} onChange={onCanCheck} onSubmit={submit} />
        <p className="text-center text-xs font-semibold text-muted short:hidden">Type in romaji, it turns into kana</p>
      </div>
    </div>
  );
}
