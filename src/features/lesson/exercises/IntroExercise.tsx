import { lazy, Suspense, useEffect, useImperativeHandle, useRef, useState, type ComponentProps } from 'react';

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
import { StrokeOrder } from '../../../ui/StrokeOrder';
import { ExampleSentences } from '../../../ui/ExampleSentences';
import { loadKanaStrokes, useContent } from '../../../content/load';
import type { Word } from '../../../content/types';
import { KanjiPartsHint } from '../../../ui/KanjiParts';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak, spokenReading } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';
import { KanjiSentences } from '../../../ui/KanjiSentences';
import { StoryText, useKanjiStudy } from '../../../ui/KanjiStory';
import { useKanjiStudy as useAllKanjiStudy } from '../../kanji/useKanjiStudy';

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
    <div className="w-full space-y-2">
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

/** Title row: "日 (day)" + speaker (+ rating meter). For kanji it stays pinned (frosted) while the card scrolls; the rating dropdown hangs from its bottom border. */
function TitleRow({ char, meaning, say, rateId, sticky }: { char: string; meaning: string; say: string; rateId?: string | null; sticky?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <div ref={ref} className={sticky ? 'glass sticky top-[-0.5rem] z-10 -mx-4 w-[calc(100%+2rem)] border-b-2 border-border/60 px-4 py-2 md:top-[var(--float-top,0px)]' : ''} style={sticky ? { background: 'color-mix(in srgb, var(--color-surface) 90%, transparent)' } : undefined}>
      <div className="flex items-center justify-center gap-2">
        <h2 className="text-2xl font-extrabold"><span lang="ja">{char}</span> ({meaning})</h2>
        <SpeakButton text={say} size="sm" />
        {rateId ? <RatingMeterButton itemId={rateId} open={open} onToggle={() => setOpen((v) => !v)} /> : null}
      </div>
      {rateId && open ? (
        <div
          className="glass absolute inset-x-0 top-full z-20 border-b-2 border-border/60 px-4 py-3 shadow-lg anim-fade-up"
          style={{ background: 'color-mix(in srgb, var(--color-surface) 86%, transparent)' }}
        >
          <RatingButtons itemId={rateId} onPick={() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 250); }} />
        </div>
      ) : null}
    </div>
  );
}

const block = 'min-w-0 space-y-2 rounded-2xl border-2 border-border bg-surface p-3';
const h3 = 'text-center text-sm font-extrabold';

function useKanaStrokes() {
  const [strokes, setStrokes] = useState<Record<string, string[]> | null>(null);
  useEffect(() => { let on = true; loadKanaStrokes().then((d) => { if (on) setStrokes(d); }).catch(() => {}); return () => { on = false; }; }, []);
  return strokes;
}

/** Top of a word card: the word with its speaker, reading, meaning, and stroke order for its course kanji.
 *  A word that is just one kanji (風) shows the stroke drawing in place of the big character, like the kanji card. */
function WordHead({ word: w, say, showRuby }: { word: Word; say: string; showRuby: ComponentProps<typeof Ruby>['showRuby'] }) {
  const study = useAllKanjiStudy();
  const drawn = [...new Set(w.written)].flatMap((c) => { const s = study?.[c]?.strokes; return s ? [{ c, s }] : []; });
  const single = drawn[0]?.c === w.written ? drawn[0] : null;
  return (
    <>
      <div className="flex items-center justify-center gap-2">
        {single ? <StrokeOrder strokes={single.s} label={single.c} sizeClass="w-40" />
          : w.furigana.length ? <Ruby segments={w.furigana} showRuby={showRuby} className="text-5xl font-bold leading-[1.6]" />
          : <div lang="ja" className="text-5xl font-bold">{w.written}</div>}
        <SpeakButton text={say} size="sm" />
      </div>
      <div className="text-xl font-bold text-muted"><span lang="ja">{w.reading}</span><div className="text-sm font-semibold">{romaji(w.reading)}</div></div>
      <div className="text-2xl font-extrabold">{w.meaning}</div>
      {!single && drawn.length ? (
        <div className="flex flex-wrap justify-center gap-3">
          {drawn.map(({ c, s }) => <StrokeOrder key={c} strokes={s} label={c} sizeClass="w-24" />)}
        </div>
      ) : null}
    </>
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
  const kanaStrokes = useKanaStrokes();
  const content = useContent();
  useEffect(() => { if (say) autoSpeak(say, 150); }, [say]);
  if (!item || item.kind === 'grammar') return <p className="p-4 text-muted">Item not found.</p>;

  let body;
  if (item.kind === 'kana') {
    const sel = item.data;
    const twin = env.getItem(sel.twinId);
    const looks = sel.lookAlikes.map((id) => env.getItem(id)).filter((i) => i?.kind === 'kana');
    const chars = [...sel.char];
    body = (
      <>
        <TitleRow char={sel.char} meaning={sel.romaji} say={say} />
        <div className="flex flex-wrap items-start justify-center gap-3">
          {chars.map((c, i) => {
            const paths = kanaStrokes?.[c];
            const small = 'ゃゅょャュョ'.includes(c);
            return paths ? (
              <StrokeOrder key={i} strokes={paths} label={c} sizeClass={chars.length > 1 ? 'w-28' : 'w-40'} className={small ? 'self-end scale-75 origin-bottom' : ''} />
            ) : (
              <div key={i} lang="ja" className="text-7xl font-bold">{c}</div>
            );
          })}
        </div>
        {twin?.kind === 'kana' ? (
          <p className="inline-flex items-center gap-1.5 self-center rounded-xl border-2 border-border px-3 py-1 text-sm font-extrabold">
            {sel.script === 'h' ? 'Katakana' : 'Hiragana'}: <span lang="ja" className="text-xl">{twin.data.char}</span>
          </p>
        ) : null}
        {looks.length ? (
          <section className={block} aria-label="Easy to mix up">
            <h3 className={h3}>Easy to mix up</h3>
            <ul className="flex flex-wrap justify-center gap-2">
              {looks.map((o) => o?.kind === 'kana' ? (
                <li key={o.id} className="flex min-w-16 flex-col items-center rounded-xl border-2 border-border px-3 py-1">
                  <span lang="ja" className="text-3xl font-bold leading-tight">{o.data.char}</span>
                  <span className="text-xs font-bold text-muted">{o.data.romaji}</span>
                </li>
              ) : null)}
            </ul>
            <ul className="space-y-1 text-left text-sm">
              {looks.map((o) => {
                if (o?.kind !== 'kana') return null;
                const tip = content?.kana.tips[[sel.char, o.data.char].sort().join('')];
                return tip ? <li key={o.id} className="rounded-lg bg-surface-2 px-2 py-1">{tip}</li> : null;
              })}
            </ul>
          </section>
        ) : null}
      </>
    );
  } else if (item.kind === 'kanji') {
    const k = item.data;
    const kw = study?.kw ?? k.primaryMeaning;
    const words = k.wordIds.slice(0, 3).map((id) => env.getItem(id)).filter((i) => i?.kind === 'word');
    body = (
      <>
        {/* Stays pinned while the details scroll underneath. */}
        <TitleRow char={k.char} meaning={kw} say={say} rateId={exercise.gotIt ? exercise.itemId : null} sticky />
        {study ? <StrokeOrder strokes={study.strokes} label={k.char} sizeClass="w-40" /> : <div lang="ja" className="text-[96px] leading-none">{k.char}</div>}
        {study?.story ? (
          <section className={block} aria-label="Story">
            <h3 className={h3}>Story</h3>
            <StoryText text={study.story} className="text-center text-sm font-semibold leading-snug" />
          </section>
        ) : null}
        <section className={block} aria-label="Readings">
          <h3 className={h3}>Readings</h3>
          <KanjiReadings on={k.on} kun={k.kun} quiz={k.quizReadings} />
          <KanjiPartsHint char={k.char} />
        </section>
        {words.length ? (
          <section className={block} aria-label="Words">
            <h3 className={h3}>Words with <span lang="ja">{k.char}</span></h3>
            <ul className="space-y-2">
              {words.map((w) => {
                if (w?.kind !== 'word') return null;
                const here = readingInWord(w.data.furigana, k.char, [...k.on, ...k.kun]);
                return (
                  <li key={w.id} className="rounded-xl border-2 border-border px-3 py-2 text-left">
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
          </section>
        ) : null}
        <section className={block} aria-label="In a sentence">
          <h3 className={h3}>In a sentence</h3>
          <KanjiSentences char={k.char} wordIds={k.wordIds} max={1} compact />
        </section>
        <button type="button" onClick={() => setDetails(true)}
          className="flex min-h-11 items-center self-center rounded-xl border-2 border-b-4 border-border bg-surface px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue">
          See details
        </button>
        {details ? <KanjiDetailsPanel char={k.char} onClose={() => setDetails(false)} /> : null}
      </>
    );
  } else {
    const w = item.data;
    body = (
      <>
        <WordHead key={w.id} word={w} say={say} showRuby={env.showRuby} />
        <ExampleSentences wordId={w.id} max={1} title="In a sentence" card />
      </>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-center text-xs font-extrabold uppercase tracking-wide text-muted">{exercise.title ?? (exercise.gotIt ? 'Remember this one' : item.kind === 'kanji' ? 'New kanji' : item.kind === 'kana' ? 'New character' : 'New word')}</p>
      <div className="relative flex flex-col gap-3 text-center">{body}</div>
      {/* Kanji carry the rating in their title row; words and kana get it under the card. */}
      {exercise.gotIt && item.kind !== 'kanji' ? (
        <div className="space-y-1.5">
          <p className="text-sm font-extrabold text-muted">How well do you know it? Okay or better takes it off your weakest items.</p>
          <RatingButtons itemId={exercise.itemId} />
        </div>
      ) : null}
    </div>
  );
}
