import { useEffect, useImperativeHandle, useMemo, useState } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { chunkText, grammarSpans, orderIsRight, romajiLine, sentenceFuri, sentenceKana, sentenceText, type GrammarSpan } from '../../../domain/grammar';
import type { Furi, GrammarPart, GrammarSentence } from '../../../content/types';
import { ChoiceTile, type ChoiceState } from '../../../ui/ChoiceTile';
import { Ruby } from '../../../ui/Ruby';
import { ColoredRuby, ColoredText, PALETTE, type Span } from '../../../ui/SentenceColors';
import { SpeakButton } from '../../../ui/SpeakButton';
import { autoSpeak } from '../../../ui/speak';
import type { ExerciseViewProps } from './types';

type Props<T extends Exercise['type']> = ExerciseViewProps<Extract<Exercise, { type: T }>>;

const block = 'min-w-0 space-y-2 rounded-2xl border-2 border-border bg-surface p-3';
const h3 = 'text-center text-sm font-extrabold';
const paint = (spans: GrammarSpan[]): Span[] => spans.map(([a, b, c]) => [a, b, c === 'main' ? 'main' : PALETTE[c % PALETTE.length]!]);

function Example({ s }: { s: GrammarSentence }) {
  const sp = grammarSpans(s);
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-left">
      <div className="min-w-0 flex-1">
        <ColoredRuby f={sentenceFuri(s)} spans={paint(sp.ja)} />
        <p className="text-sm font-bold text-muted"><ColoredText text={romajiLine(s)} spans={paint(sp.r)} /></p>
        <p className="text-sm text-muted"><ColoredText text={s.en} spans={paint(sp.en)} /></p>
      </div>
      <SpeakButton text={sentenceKana(s)} size="sm" />
    </div>
  );
}

const plain = (f: Furi[]) => f.map(([t]) => t).join('');

/** Japanese with its furigana always on: study cards teach the reading. */
const Ja = ({ f, className }: { f: Furi[]; className?: string }) => <Ruby segments={f} showRuby={() => true} className={className} />;

function Form({ f, r, main = false }: { f: Furi[]; r: string; main?: boolean }) {
  return (
    <span className="min-w-0">
      <Ja f={f} className={`font-bold ${main ? 'text-blue-dark' : ''}`} />
      <span className="block text-xs font-bold text-muted">{r}</span>
    </span>
  );
}

/** Split "how to build it" into its lines: some patterns can be built in two or three ways. */
function ways(parts: GrammarPart[]): Exclude<GrammarPart, 'or'>[][] {
  const out: Exclude<GrammarPart, 'or'>[][] = [[]];
  for (const x of parts) {
    if (x === 'or') out.push([]);
    else out[out.length - 1]!.push(x);
  }
  return out;
}

/** Study card for one pattern: what it means, how to build it, one tip, two examples. */
export function GrammarIntro({ exercise: { pattern: p }, onResult, onCanCheck, handle }: Props<'grammar-intro'>) {
  useEffect(() => onCanCheck(true), [onCanCheck]);
  useImperativeHandle(handle, () => ({ check: () => onResult({ correct: true, given: '', expected: '' }) }));
  const first = p.s[0];
  useEffect(() => { if (first) autoSpeak(sentenceKana(first), 150); }, [first]);
  return (
    <div className="space-y-3">
      <p className="text-center text-xs font-extrabold uppercase tracking-wide text-muted">New grammar</p>
      <h2 className="text-center text-2xl font-extrabold">{p.meaning}</h2>
      <div className="space-y-3 rounded-2xl border-2 border-border bg-surface-2 px-3 py-3">
        <div className="space-y-2" role="group" aria-label="How to build it">
          {ways(p.parts).map((way, w) => (
            <div key={w} className="flex flex-wrap items-start justify-center gap-1.5">
              {way.map((x, i) => 'slot' in x ? (
                <span key={i} className="grid h-11 min-w-11 place-items-center rounded-xl border-2 border-dashed border-muted px-2 font-extrabold text-muted">{x.slot}</span>
              ) : (
                <span key={i} className="flex flex-col items-center">
                  <span className="grid h-11 place-items-center rounded-xl bg-blue/20 px-2.5 text-blue-dark"><Ja f={x.f} className="text-xl font-bold" /></span>
                  <span className="text-sm font-bold text-muted">{x.r}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
        <p className="text-center text-sm font-semibold leading-snug">{p.tip}</p>
        {p.forms ? (
          <ul aria-label="How the word changes" className={`grid gap-x-3 border-t-2 border-border pt-1 ${p.forms.length > 3 && p.forms.every((x) => plain([...x.from.f, ...x.to.f]).length <= 9) ? 'grid-cols-2' : ''}`}>
            {p.forms.map((x, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 py-1 text-center">
                <Form {...x.from} />
                <span aria-label="becomes" className="font-extrabold text-muted">→</span>
                <Form {...x.to} main />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <section className={block} aria-label="In a sentence">
        <h3 className={h3}>In a sentence</h3>
        {p.s.slice(0, 2).map((s, i) => <Example key={i} s={s} />)}
      </section>
    </div>
  );
}

/** A word with its romaji underneath. */
function Word({ c, showRuby, className = '' }: { c: { f: Furi[]; r: string }; showRuby: (t: string) => boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-col items-center justify-end ${className}`}>
      <Ruby segments={c.f} showRuby={showRuby} className="text-2xl font-bold leading-[1.6]" />
      <span className="text-xs font-bold text-muted">{c.r}</span>
    </span>
  );
}

/** The ？ of a question with no か, lined up with the words. */
const AsksMark = () => <Word c={{ f: [['？']], r: '\u00a0' }} showRuby={() => false} />;

/** 1, 2, 3 pick an answer on a keyboard. */
function useNumberKeys(count: number, locked: boolean, pick: (i: number) => void) {
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= count) pick(n - 1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, count, pick]);
}
const choiceState = (i: number, sel: number | null, answer: number, locked: boolean): ChoiceState =>
  locked ? (i === answer ? 'correct' : i === sel ? 'wrong' : 'idle') : i === sel ? 'selected' : 'idle';
/** Pick the word for the blank. */
export function GrammarFill({ exercise: ex, env, locked, onResult, onCanCheck, handle }: Props<'grammar-fill'>) {
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => onCanCheck(sel !== null), [sel, onCanCheck]);
  const right = ex.options[ex.answer]!;
  useImperativeHandle(handle, () => ({
    check: () => {
      if (sel === null || locked) return;
      onResult({ correct: sel === ex.answer, given: plain(ex.options[sel]!.f), expected: plain(right.f), expectedRomaji: right.r });
    },
  }));
  useNumberKeys(ex.options.length, locked, setSel);
  const shown = locked ? right : sel === null ? null : ex.options[sel]!;
  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="space-y-2 pt-2">
        <p className="text-lg font-extrabold md:text-2xl">Fill in the blank</p>
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-3 py-6 text-center">
          <div className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-2">
            {ex.sentence.c.map((c, i) => i !== ex.blank ? <Word key={i} c={c} showRuby={env.showRuby} /> : (
              <span key={i} className="inline-flex min-w-12 flex-col items-center">
                <span className={`w-full border-b-4 px-1 text-center ${locked ? 'border-primary text-primary-text' : 'border-blue text-blue-dark'}`}><Ruby segments={shown?.f ?? [['\u00a0']]} showRuby={env.showRuby} className="text-2xl font-bold leading-[1.6]" /></span>
                <span className="text-xs font-bold text-muted">{shown?.r ?? '\u00a0'}</span>
              </span>
            ))}
            {ex.sentence.asks ? <AsksMark /> : null}
          </div>
          <p className="font-bold text-muted">{ex.sentence.en}</p>
        </div>
      </div>
      <div className={`mt-auto grid gap-3 ${ex.options.some((o) => plain(o.f).length > 5) ? '' : 'grid-cols-2'}`} role="group" aria-label="Answers">
        {ex.options.map((o, i) => (
          <ChoiceTile key={i} index={i + 1} state={choiceState(i, sel, ex.answer, locked)} disabled={locked} onClick={() => setSel(i)}>
            <Ruby segments={o.f} showRuby={env.showRuby} className="mr-2 text-xl" /><span className="inline-block text-sm font-semibold text-muted">{o.r}</span>
          </ChoiceTile>
        ))}
      </div>
    </div>
  );
}

const tile = 'min-h-14 rounded-xl border-2 border-b-4 px-3 pb-1 focus-visible:outline-3 focus-visible:outline-blue active:translate-y-[2px] active:border-b-2 disabled:cursor-default';

/** Build the sentence: tap words to add them, tap them again to put them back. */
export function GrammarOrder({ exercise: ex, env, locked, onResult, onCanCheck, handle }: Props<'grammar-order'>) {
  const [picked, setPicked] = useState<number[]>([]);
  const chunks = ex.sentence.c;
  useEffect(() => onCanCheck(picked.length === chunks.length), [picked, chunks.length, onCanCheck]);
  const right = useMemo(() => orderIsRight(ex.sentence, picked), [ex.sentence, picked]);
  const given = picked.map((i) => chunkText(chunks[i]!)).join('');
  useImperativeHandle(handle, () => ({
    check: () => {
      if (locked || picked.length !== chunks.length) return;
      onResult({ correct: right, given, expected: sentenceText(ex.sentence), expectedRomaji: romajiLine(ex.sentence) });
    },
  }));
  const answerStyle = !locked ? 'border-blue bg-blue/10' : right ? 'border-primary bg-success-bg' : 'border-danger bg-danger-bg';
  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="space-y-2 pt-2">
        <p className="text-lg font-extrabold md:text-2xl">Put the words in order</p>
        <p className="rounded-2xl border-2 border-border bg-surface-2 px-4 py-4 text-center text-xl font-bold">{ex.sentence.en}</p>
      </div>
      <div role="group" aria-label="Your sentence" className="flex min-h-40 flex-wrap content-start items-start gap-2 border-y-2 border-border py-3">
        {picked.map((i) => (
          <button key={i} type="button" disabled={locked} onClick={() => setPicked((p) => p.filter((x) => x !== i))} className={`${tile} ${answerStyle}`}>
            <Word c={chunks[i]!} showRuby={env.showRuby} />
          </button>
        ))}
      </div>
      {locked ? null : <div role="group" aria-label="Words" className="mt-auto flex flex-wrap justify-center gap-2 pb-2">
        {ex.tiles.map((i) => {
          const used = picked.includes(i);
          return (
            <button key={i} type="button" disabled={locked || used} aria-hidden={used} onClick={() => setPicked((p) => [...p, i])}
              className={`${tile} border-border ${used ? 'bg-surface-2 [&>*]:invisible' : 'bg-surface hover:bg-surface-2'}`}>
              <Word c={chunks[i]!} showRuby={env.showRuby} />
            </button>
          );
        })}
      </div>}
    </div>
  );
}

/** Read the sentence, pick what it means. */
export function GrammarMeaning({ exercise: ex, env, locked, onResult, onCanCheck, handle }: Props<'grammar-meaning'>) {
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => onCanCheck(sel !== null), [sel, onCanCheck]);
  useImperativeHandle(handle, () => ({
    check: () => {
      if (sel === null || locked) return;
      onResult({ correct: sel === ex.answer, given: ex.options[sel]!, expected: ex.options[ex.answer]! });
    },
  }));
  useNumberKeys(ex.options.length, locked, setSel);
  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="space-y-2 pt-2">
        <p className="text-lg font-extrabold md:text-2xl">What does it mean?</p>
        <div className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-2 rounded-2xl border-2 border-border bg-surface-2 px-3 py-6">
          {ex.sentence.c.map((c, i) => <Word key={i} c={c} showRuby={env.showRuby} />)}
          {ex.sentence.asks ? <AsksMark /> : null}
        </div>
      </div>
      <div className="mt-auto grid gap-3" role="group" aria-label="Answers">
        {ex.options.map((o, i) => <ChoiceTile key={o} index={i + 1} state={choiceState(i, sel, ex.answer, locked)} disabled={locked} onClick={() => setSel(i)}>{o}</ChoiceTile>)}
      </div>
    </div>
  );
}
