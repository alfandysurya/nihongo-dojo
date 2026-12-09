import { useEffect, useImperativeHandle } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { Ruby } from '../../../ui/Ruby';
import { KanjiPartsHint } from '../../../ui/KanjiParts';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak, spokenReading } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';

const clean = (r: string) => r.replace(/^-|-$/g, '').replace(/\./g, '');

/** How a kanji is read inside a word: its own furigana, or 'special' when the word has a whole-word reading (明日 あした). */
function readingInWord(furi: [string, string?][], char: string): string | 'special' | null {
  const own = furi.find(([t]) => t === char);
  if (own?.[1]) return own[1];
  return furi.some(([t]) => t.includes(char) && t.length > 1) ? 'special' : null;
}

/** One reading row: a plain-English label, then the readings (the ones you'll be quizzed on first and highlighted). */
function ReadingRow({ title, hint, list, quiz }: { title: string; hint: string; list: string[]; quiz: Set<string> }) {
  const sorted = [...new Set(list.map(clean))].sort((a, b) => Number(quiz.has(b)) - Number(quiz.has(a)));
  return (
    <div className="rounded-xl bg-surface px-3 py-2 text-left">
      <p className="text-sm font-extrabold">{title} <span className="text-xs font-semibold text-muted">{hint}</span></p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        {sorted.map((r) => (
          <span key={r} className={quiz.has(r) ? 'font-extrabold text-blue-dark' : 'text-muted'}>
            <span lang="ja" className="text-lg">{r}</span> <span className="text-sm">{romaji(r)}</span>
          </span>
        ))}
      </p>
    </div>
  );
}

/** On/kun readings explained in plain words. Readings used in this course's words are shown first, in blue. */
function KanjiReadings({ on, kun, quiz }: { on: string[]; kun: string[]; quiz: string[] }) {
  // quizReadings are hiragana; on readings are katakana, so compare both ways.
  const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const q = new Set<string>();
  for (const r of [...on, ...kun]) if (quiz.includes(toHira(clean(r)))) q.add(clean(r));
  return (
    <div className="w-full space-y-2">
      <p className="text-xs font-semibold text-muted">A kanji has more than one reading. The word decides which one. <span className="font-extrabold text-blue-dark">Blue</span> = used in your words.</p>
      {kun.length ? <ReadingRow title="Japanese reading" hint="(kun) · on its own or with hiragana" list={kun} quiz={q} /> : null}
      {on.length ? <ReadingRow title="Chinese reading" hint="(on) · in words of 2+ kanji" list={on} quiz={q} /> : null}
    </div>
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
        <KanjiReadings on={k.on} kun={k.kun} quiz={k.quizReadings} />
        {words.length ? (
          <div className="w-full space-y-1 text-left">
            <p className="text-sm font-extrabold">Words with <span lang="ja">{k.char}</span> you'll learn</p>
            <ul className="space-y-1">
              {words.map((w) => {
                if (w?.kind !== 'word') return null;
                const here = readingInWord(w.data.furigana, k.char);
                return (
                  <li key={w.id} className="rounded-xl bg-surface px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span lang="ja" className="text-lg font-bold">{w.data.written}<span className="ml-2 text-sm font-semibold text-muted">{w.data.reading} <span lang="en" className="text-xs">({romaji(w.data.reading)})</span></span></span>
                      <span className="text-right text-sm font-semibold">{w.data.meaning}</span>
                    </div>
                    <p className="text-xs font-semibold text-muted">
                      {here === 'special' ? <>Special reading: learn this word as a whole.</> : here ? <><span lang="ja">{k.char}</span> reads <span lang="ja" className="font-bold text-blue-dark">{here}</span> ({romaji(here)}) here</> : null}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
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
      <p className="text-lg font-extrabold">{item.kind === 'kanji' ? 'New kanji' : item.kind === 'kana' ? 'New character' : 'New word'}</p>
      <div className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 text-center md:py-10">
        {body}
        <SpeakButton text={say} className="mt-1" />
      </div>
    </div>
  );
}
