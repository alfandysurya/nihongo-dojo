import { useEffect, useImperativeHandle } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { Ruby } from '../../../ui/Ruby';
import type { ExerciseViewProps } from './types';

type P = ExerciseViewProps<Extract<Exercise, { type: 'intro' }>>;

export function IntroExercise({ exercise, env, onResult, onCanCheck, handle }: P) {
  useEffect(() => onCanCheck(true), [onCanCheck]);
  useImperativeHandle(handle, () => ({ check: () => onResult({ correct: true, given: '', expected: '' }) }));
  const item = env.getItem(exercise.itemId);
  if (!item) return <p className="p-4 text-muted">Item not found.</p>;

  let body;
  if (item.kind === 'kana') {
    const twin = env.getItem(item.data.twinId);
    body = (
      <>
        <div lang="ja" className="text-[96px] font-bold leading-none">{item.data.char}</div>
        <div className="text-3xl font-extrabold text-primary-text">{item.data.romaji}</div>
        {twin?.kind === 'kana' ? (
          <p className="text-sm font-semibold text-muted">
            {item.data.script === 'h' ? 'Katakana' : 'Hiragana'} twin: <span lang="ja" className="text-lg font-bold text-text">{twin.data.char}</span>
          </p>
        ) : null}
      </>
    );
  } else if (item.kind === 'kanji') {
    const k = item.data;
    const words = k.wordIds.slice(0, 3).map((id) => env.getItem(id)).filter((i) => i?.kind === 'word');
    body = (
      <>
        <div lang="ja" className="text-[96px] font-bold leading-none">{k.char}</div>
        <div className="text-2xl font-extrabold">{k.primaryMeaning}</div>
        <div className="space-y-1 text-base font-semibold">
          {k.on.length ? <p><span className="text-muted">On </span><span lang="ja">{k.on.join('、')}</span></p> : null}
          {k.kun.length ? <p><span className="text-muted">Kun </span><span lang="ja">{k.kun.join('、')}</span></p> : null}
        </div>
        {words.length ? (
          <ul className="w-full space-y-1 text-left">
            {words.map((w) =>
              w?.kind === 'word' ? (
                <li key={w.id} className="flex items-baseline justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                  <span lang="ja" className="text-lg font-bold">{w.data.written}<span className="ml-2 text-sm font-semibold text-muted">{w.data.reading}</span></span>
                  <span className="text-sm font-semibold">{w.data.meaning}</span>
                </li>
              ) : null,
            )}
          </ul>
        ) : null}
      </>
    );
  } else {
    const w = item.data;
    body = (
      <>
        {w.furigana.length ? <Ruby segments={w.furigana} showRuby={env.showRuby} className="text-5xl font-bold leading-[1.6]" /> : <div lang="ja" className="text-5xl font-bold">{w.written}</div>}
        <div lang="ja" className="text-xl font-bold text-muted">{w.reading}</div>
        <div className="text-2xl font-extrabold">{w.meaning}</div>
      </>
    );
  }
  return (
    <div className="space-y-3 pt-2">
      <p className="text-lg font-extrabold">New</p>
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 text-center md:py-10">{body}</div>
    </div>
  );
}
