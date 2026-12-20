import { lazy, Suspense, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

const KanjiDetail = lazy(() => import('../../detail/KanjiDetail'));

/** The full kanji page as a panel over the lesson, so you can read everything and come back to the same card. */
function KanjiDetailsPanel({ char, onClose }: { char: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  // Portal: the question slides in with a transform, which would trap a fixed panel inside the card.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${char} details`} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-surface pb-[env(safe-area-inset-bottom)]">
      <Suspense fallback={<p className="p-4 font-bold text-muted">Loading…</p>}>
        <KanjiDetail char={char} onClose={onClose} />
      </Suspense>
    </div>,
    document.body,
  );
}
import { useRating } from '../../../app/rating';
import { LEVELS, RatingButtons } from '../../../ui/RatingButtons';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { Ruby } from '../../../ui/Ruby';
import { KanjiPartsHint } from '../../../ui/KanjiParts';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak, spokenReading } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';
import { KanjiSentences } from '../../../ui/KanjiSentences';
import { StoryText, useKanjiStudy } from '../../../ui/KanjiStory';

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

/** Round meter button: 5 small bars lit up to the current rating, in that level's colour. */
function RatingMeterButton({ itemId, open, onToggle }: { itemId: string; open: boolean; onToggle: () => void }) {
  const cur = useRating()[itemId]?.r ?? 0;
  const color = LEVELS.find((l) => l.r === cur)?.color;
  return (
    <button
      type="button"
      aria-label="How well do you know it?"
      title="How well do you know it?"
      aria-expanded={open}
      onClick={onToggle}
      className={`inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-border bg-surface focus-visible:outline-3 focus-visible:outline-blue/40 ${open ? 'bg-surface-2' : ''}`}
    >
      <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => {
          const h = 4 + i * 2.4;
          const lit = cur >= i;
          return <rect key={i} x={(i - 1) * 4} y={17 - h} width="3" height={h} rx="1.2" fill={lit ? color : 'none'} stroke={lit ? color : 'currentColor'} strokeOpacity={lit ? 1 : 0.4} strokeWidth="1.2" />;
        })}
      </svg>
    </button>
  );
}

/** Sticky kanji header: shrinks once the card is scrolled, and (when `rateId` is set) hosts the rating dropdown on its bottom border. */
function KanjiHeader({ k, say, rateId }: { k: { char: string; primaryMeaning: string; meanings: string[] }; say: string; rateId: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const sc = ref.current?.closest('main');
    if (!sc) return;
    const on = () => setSmall((s) => (s ? sc.scrollTop > 8 : sc.scrollTop > 24)); // hysteresis avoids flicker at the threshold
    on();
    sc.addEventListener('scroll', on, { passive: true });
    return () => sc.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const t = 'transition-[font-size,padding,margin,opacity,max-height] duration-200 ease-out motion-reduce:transition-none';
  return (
    <div ref={ref} className={`sticky top-[-0.5rem] md:top-[var(--float-top,0px)] z-10 -mx-[18px] -mt-4 flex w-[calc(100%+36px)] items-center gap-4 rounded-t-2xl border-b-2 border-border/60 bg-surface-2/75 px-[18px] backdrop-blur-md md:-mt-6 ${t} ${small ? 'py-1.5' : 'py-3'}`}>
      <div lang="ja" className={`font-bold leading-none ${t}`} style={{ fontSize: small ? 40 : 72 }}>{k.char}</div>
      <div className="min-w-0 flex-1 text-left">
        <div className={`font-extrabold leading-tight ${t} ${small ? 'text-lg' : 'text-2xl'}`}>{k.primaryMeaning}</div>
        {k.meanings.length > 1 ? <div className={`truncate text-sm font-semibold text-muted ${t} ${small ? 'max-h-0 opacity-0' : 'max-h-6 opacity-100'}`}>{k.meanings.slice(1, 4).join(', ')}</div> : null}
      </div>
      <SpeakButton text={say} size="sm" />
      {rateId ? <RatingMeterButton itemId={rateId} open={open} onToggle={() => setOpen((v) => !v)} /> : null}
      {rateId && open ? (
        <div
          className="glass absolute inset-x-0 top-full z-20 border-b-2 border-border/60 px-[18px] py-3 shadow-lg anim-fade-up"
          style={{ background: 'color-mix(in srgb, var(--color-surface) 86%, transparent)' }}
        >
          <RatingButtons itemId={rateId} onPick={() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 250); }} />
        </div>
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
  const study = useKanjiStudy(item?.kind === 'kanji' ? item.data.char : '');
  const [details, setDetails] = useState(false);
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
        <KanjiHeader k={k} say={say} rateId={exercise.gotIt ? exercise.itemId : null} />
        {study?.kw && study.kw.toLowerCase() !== k.primaryMeaning.toLowerCase() ? <p className="w-full text-left text-sm font-bold text-muted">Keyword: <span className="font-extrabold text-text">{study.kw}</span></p> : null}
        {study?.story ? <StoryText text={study.story} className="w-full text-left text-sm font-semibold leading-snug" /> : null}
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
        <KanjiSentences char={k.char} wordIds={k.wordIds} max={1} compact />
        <button type="button" onClick={() => setDetails(true)}
          className="flex min-h-11 items-center rounded-xl border-2 border-b-4 border-border bg-surface px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue">
          See details
        </button>
        {details ? <KanjiDetailsPanel char={k.char} onClose={() => setDetails(false)} /> : null}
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
    <div className="space-y-3">
      <div>
        <p className="text-lg font-extrabold">{exercise.title ?? (exercise.gotIt ? 'Remember this one' : item.kind === 'kanji' ? 'New kanji' : item.kind === 'kana' ? 'New character' : 'New word')}</p>
      </div>
      <div className={`relative flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-4 text-center ${item.kind === 'kanji' ? 'pt-4 pb-4 md:pt-6' : 'py-6 md:py-10'}`}>
        {body}
        {item.kind !== 'kanji' ? <SpeakButton text={say} className="mt-1" /> : null}
      </div>
      {/* Kanji carry the rating in their header; words and kana get it under the card. */}
      {exercise.gotIt && item.kind !== 'kanji' ? (
        <div className="space-y-1.5">
          <p className="text-sm font-extrabold text-muted">How well do you know it? Okay or better takes it off your weakest items.</p>
          <RatingButtons itemId={exercise.itemId} />
        </div>
      ) : null}
    </div>
  );
}
