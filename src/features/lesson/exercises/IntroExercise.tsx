import { useEffect, useImperativeHandle, useState } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { Ruby } from '../../../ui/Ruby';
import { KanjiPartsHint } from '../../../ui/KanjiParts';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak, spokenReading } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';
import { markGotIt, useGotIt } from '../../../app/gotIt';

const clean = (r: string) => r.replace(/^-|-$/g, '').replace(/\./g, '');
const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** How a kanji is read inside a word: its own furigana, or 'special' when the word has a whole-word reading (明日 あした). */
function readingInWord(furi: [string, string?][], char: string, readings: string[] = []): string | 'special' | null {
  const own = furi.find(([t]) => t === char);
  if (own?.[1]) return own[1];
  // One ruby over the whole compound (一日 いちにち): if the kanji sits at an end and the reading there matches one of its readings, use it.
  const seg = furi.find(([t]) => t.includes(char) && t.length > 1);
  if (!seg) return null;
  const [t, r = ''] = seg;
  const rs = [...new Set(readings.map((x) => toHira(clean(x))))].sort((a, b) => b.length - a.length);
  const hit = t.endsWith(char) ? rs.find((x) => r.endsWith(x) && r.length > x.length) : t.startsWith(char) ? rs.find((x) => r.startsWith(x) && r.length > x.length) : undefined;
  return hit ?? 'special';
}

/** One reading line: label, then the readings your words use (blue). The rest hide behind "+N more". */
function ReadingRow({ title, hint, list, quiz, showAll }: { title: string; hint: string; list: string[]; quiz: Set<string>; showAll: boolean }) {
  const all = [...new Set(list.map(clean))].sort((a, b) => Number(quiz.has(b)) - Number(quiz.has(a)));
  const used = all.filter((r) => quiz.has(r));
  const shown = showAll || !used.length ? all : used;
  return (
    <div className="flex items-baseline gap-3 text-left">
      <p className="w-24 shrink-0 text-sm font-extrabold">{title} <span className="text-xs font-semibold text-muted">{hint}</span></p>
      <p className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5">
        {shown.map((r) => (
          <span key={r} className={quiz.has(r) ? 'font-extrabold text-blue-dark' : 'text-muted'}>
            <span lang="ja" className="text-lg">{r}</span> <span className="text-xs">{romaji(r)}</span>
          </span>
        ))}
      </p>
    </div>
  );
}


/** On/kun readings in one compact card. Readings used in this course's words are blue; others fold away. */
function KanjiReadings({ on, kun, quiz }: { on: string[]; kun: string[]; quiz: string[] }) {
  const [showAll, setShowAll] = useState(false);
  const [why, setWhy] = useState(false);
  const q = new Set<string>();
  for (const r of [...on, ...kun]) if (quiz.includes(toHira(clean(r)))) q.add(clean(r));
  const total = new Set([...on, ...kun].map(clean)).size;
  const hidden = total - q.size;
  return (
    <div className="w-full space-y-2 rounded-xl bg-surface px-3 py-2">
      {kun.length ? <ReadingRow title="Japanese" hint="kun" list={kun} quiz={q} showAll={showAll} /> : null}
      {on.length ? <ReadingRow title="Chinese" hint="on" list={on} quiz={q} showAll={showAll} /> : null}
      <div className="flex items-center gap-3 text-xs font-semibold text-muted">
        <span className="flex-1 text-left"><span className="font-extrabold text-blue-dark">Blue</span> = in your words</span>
        <button type="button" className="font-extrabold text-blue" aria-expanded={why} onClick={() => setWhy((v) => !v)}>Why 2 kinds?</button>
        {hidden > 0 && q.size > 0 ? (
          <button type="button" className="font-extrabold text-blue" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Less' : `+${hidden} more`}</button>
        ) : null}
      </div>
      {why ? (
        <p className="anim-fade-up text-left text-xs font-semibold text-muted">
          A kanji has more than one reading and the word decides which one. <b className="text-text">Japanese (kun)</b>: the kanji alone or with hiragana after it (大きい = <b>おお</b>きい). <b className="text-text">Chinese (on)</b>: in words of 2+ kanji (大学 = <b>だい</b>がく).
        </p>
      ) : null}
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
        {/* Stays pinned while the details scroll underneath. */}
        <div className="sticky top-0 md:top-[var(--float-top,0px)] z-10 -mx-4 -mt-4 flex w-[calc(100%+2rem)] items-center gap-4 rounded-t-2xl border-b-2 border-border/60 bg-surface-2/75 px-4 py-3 backdrop-blur-md md:-mt-6">
          <div lang="ja" className="text-[72px] font-bold leading-none">{k.char}</div>
          <div className="min-w-0 flex-1 text-left">
            <div className="text-2xl font-extrabold leading-tight">{k.primaryMeaning}</div>
            {k.meanings.length > 1 ? <div className="truncate text-sm font-semibold text-muted">{k.meanings.slice(1, 4).join(', ')}</div> : null}
          </div>
          <SpeakButton text={say} size="sm" />
        </div>
        <KanjiPartsHint char={k.char} />
        <KanjiReadings on={k.on} kun={k.kun} quiz={k.quizReadings} />
        {words.length ? (
          <div className="w-full space-y-1 text-left">
            <p className="text-sm font-extrabold">Words with <span lang="ja">{k.char}</span></p>
            <ul className="divide-y-2 divide-border/50 rounded-xl bg-surface">
              {words.map((w) => {
                if (w?.kind !== 'word') return null;
                const here = readingInWord(w.data.furigana, k.char, [...k.on, ...k.kun]);
                return (
                  <li key={w.id} className="px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span lang="ja" className="text-lg font-bold">{w.data.written}<span className="ml-2 text-sm font-semibold text-muted">{w.data.reading}</span></span>
                      <span className="truncate text-right text-sm font-semibold">{w.data.meaning}</span>
                    </div>
                    <p className="text-xs font-semibold text-muted">
                      {romaji(w.data.reading)}
                      {here === 'special' ? <> · special reading</> : here ? <> · <span lang="ja">{k.char}</span> = <span lang="ja" className="font-bold text-blue-dark">{here}</span></> : null}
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
      <div className="flex items-center gap-3">
        <p className="flex-1 text-lg font-extrabold">{exercise.title ?? (exercise.gotIt ? 'Remember this one' : item.kind === 'kanji' ? 'New kanji' : item.kind === 'kana' ? 'New character' : 'New word')}</p>
        {/* Up top so it is visible without scrolling, even when the card is tall. */}
        {exercise.gotIt ? <GotItButton itemId={item.id} /> : null}
      </div>
      <div className={`relative flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 text-center ${item.kind === 'kanji' ? 'pt-4 pb-4 md:pt-6' : 'py-6 md:py-10'}`}>
        {body}
        {item.kind !== 'kanji' ? <SpeakButton text={say} className="mt-1" /> : null}
      </div>
    </div>
  );
}

/** Weak-item practice: tell the app you understand this item now, so it leaves "Weakest items" until you miss it again. */
function GotItButton({ itemId }: { itemId: string }) {
  const got = useGotIt();
  const [at] = useState(() => Date.now());
  const done = (got[itemId] ?? 0) >= at;
  return (
    <button type="button" onClick={() => markGotIt(itemId)} disabled={done} aria-pressed={done}
      className={`shrink-0 min-h-11 rounded-xl border-2 border-b-4 px-3 text-sm font-extrabold uppercase tracking-wide transition ${done ? 'border-primary bg-success-bg text-primary-text' : 'border-border text-text hover:bg-surface-2 active:translate-y-[2px] active:border-b-2'}`}>
      {done ? '✓ Got it' : '👍 I got it'}
    </button>
  );
}
