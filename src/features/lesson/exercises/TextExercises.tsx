import { useEffect, useImperativeHandle, useRef } from 'react';
import type { Exercise, ExerciseResult } from '../../../domain/exercise';
import { gradeMeaning, gradeReading, gradeRomaji } from '../../../domain/grading';
import { KanaInput, type KanaInputHandle } from '../../../ui/KanaInput';
import { PromptView } from './PromptView';
import type { ExerciseViewProps } from './types';

function PlainInput({ locked, onValue, onEnter, label, inputRef, lang }: { locked: boolean; onValue: (has: boolean) => void; onEnter: () => void; label: string; inputRef: React.RefObject<HTMLInputElement | null>; lang?: string }) {
  return (
    <input
      ref={inputRef}
      type="text"
      lang={lang}
      aria-label={label}
      autoFocus
      readOnly={locked}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      autoComplete="off"
      enterKeyHint="done"
      onInput={(e) => onValue(e.currentTarget.value.trim().length > 0)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !locked) {
          e.preventDefault();
          onEnter();
        }
      }}
      className="w-full rounded-xl border-2 border-border bg-surface-2 px-4 py-3 text-center text-[24px] font-bold text-text outline-none focus-visible:border-blue focus-visible:outline-3 focus-visible:outline-blue/40"
    />
  );
}

export function ReadingExercise({ exercise: ex, env, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'reading' }>>) {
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
      <PromptView prompt={ex.prompt} showRuby={env.showRuby} instruction="Type the reading" />
      <div className="mt-auto space-y-2 md:mt-0">
        <KanaInput script={ex.script} handle={input} autoFocus disabled={locked} onChange={onCanCheck} onSubmit={submit} />
        <p className="text-center text-xs font-semibold text-muted short:hidden">Type in romaji, it turns into kana</p>
      </div>
    </div>
  );
}

export function MeaningExercise({ exercise: ex, env, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'meaning' }>>) {
  const input = useRef<HTMLInputElement>(null);
  const check = () => {
    const v = input.current?.value ?? '';
    if (!v.trim() || locked) return;
    onResult({ correct: gradeMeaning(v, ex.accepted), given: v.trim(), expected: ex.accepted[0] ?? '' });
  };
  useImperativeHandle(handle, () => ({ check }));
  return (
    <div className="flex min-h-full flex-col gap-6 short:gap-3">
      <PromptView prompt={ex.prompt} showRuby={env.showRuby} instruction="Type the meaning in English" />
      <div className="mt-auto md:mt-0">
        <PlainInput inputRef={input} locked={locked} onValue={onCanCheck} onEnter={check} label="Type the meaning in English" />
      </div>
    </div>
  );
}

export function RomajiExercise({ exercise: ex, env, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'romaji' }>>) {
  const input = useRef<HTMLInputElement>(null);
  const item = env.getItem(ex.itemId);
  const check = () => {
    const v = input.current?.value ?? '';
    if (!v.trim() || locked || item?.kind !== 'kana') return;
    onResult({ correct: gradeRomaji(v.trim().toLowerCase(), item.data), given: v.trim(), expected: item.data.romaji });
  };
  useImperativeHandle(handle, () => ({ check }));
  useEffect(() => onCanCheck(false), [onCanCheck]);
  return (
    <div className="flex min-h-full flex-col gap-6 short:gap-3">
      <PromptView prompt={ex.prompt} showRuby={env.showRuby} instruction="Type the romaji" />
      <div className="mt-auto md:mt-0">
        <PlainInput inputRef={input} locked={locked} onValue={onCanCheck} onEnter={check} label="Type the romaji" />
      </div>
    </div>
  );
}
