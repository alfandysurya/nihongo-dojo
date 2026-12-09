import { useEffect, useImperativeHandle } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { Ruby } from '../../../ui/Ruby';
import { KanjiPartsHint } from '../../../ui/KanjiParts';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak, spokenReading } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';

/** Kana readings joined with 、, each followed by its romaji in smaller muted text. */
function Readings({ list }: { list: string[] }) {
  return (
    <>
      {list.map((r, i) => (
        <span key={r}>
          {i > 0 ? '、' : null}
          <span lang="ja">{r.replace(/\./g, '')}</span> <span className="text-sm text-muted">({romaji(r)})</span>
        </span>
      ))}
    </>
  );
}

type P = ExerciseViewProps<Extract<Exercise, { type: 'intro' }>>;

export function IntroExercise({ exercise, env, onResult, onCanCheck, handle }: P) {
  useEffect(() => onCanCheck(true), [onCanCheck]);
  useImperativeHandle(handle, () => ({ check: () => onResult({ correct: true, given: '', expected: '' }) }));
  const item = env.getItem(exercise.itemId);
  const say = spokenReading(item);
  useEffect(() => { if (say) autoSpeak(say, 150); }, [say]);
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
        <KanjiPartsHint char={k.char} />
        <div className="space-y-1 text-base font-semibold">
          {k.on.length ? <p><span className="text-muted">On </span><Readings list={k.on} /></p> : null}
          {k.kun.length ? <p><span className="text-muted">Kun </span><Readings list={k.kun} /></p> : null}
        </div>
        {words.length ? (
          <ul className="w-full space-y-1 text-left">
            {words.map((w) =>
              w?.kind === 'word' ? (
                <li key={w.id} className="flex items-baseline justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                  <span lang="ja" className="text-lg font-bold">{w.data.written}<span className="ml-2 text-sm font-semibold text-muted">{w.data.reading} <span lang="en" className="text-xs">({romaji(w.data.reading)})</span></span></span>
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
        <div className="text-xl font-bold text-muted"><span lang="ja">{w.reading}</span><div className="text-sm font-semibold">{romaji(w.reading)}</div></div>
        <div className="text-2xl font-extrabold">{w.meaning}</div>
      </>
    );
  }
  return (
    <div className="space-y-3 pt-2">
      <p className="text-lg font-extrabold">New</p>
      <div className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 text-center md:py-10">
        {body}
        <SpeakButton text={say} className="mt-1" />
      </div>
    </div>
  );
}
