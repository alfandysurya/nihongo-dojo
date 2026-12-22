import { useEffect, useImperativeHandle, useMemo, useState } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { chunkText, grammarSpans, romajiLine, sentenceKana, sentenceText, type GrammarChunk, type GrammarSentence, type GrammarSpan } from '../../../domain/grammar';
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
        <ColoredRuby f={[...s.chunks.flatMap((c) => c.f), [s.end]]} spans={paint(sp.ja)} />
        <p className="text-sm font-bold text-muted"><ColoredText text={romajiLine(s.chunks)} spans={paint(sp.r)} /></p>
        <p className="text-sm text-muted"><ColoredText text={s.en} spans={paint(sp.en)} /></p>
      </div>
      <SpeakButton text={sentenceKana(s)} size="sm" />
    </div>
  );
}

/** Study card for one pattern: what it means, how to build it, one tip, two examples. */
export function GrammarIntro({ exercise: { pattern: p }, onResult, onCanCheck, handle }: Props<'grammar-intro'>) {
  useEffect(() => onCanCheck(true), [onCanCheck]);
  useImperativeHandle(handle, () => ({ check: () => onResult({ correct: true, given: '', expected: '' }) }));
  const first = p.examples[0];
  useEffect(() => { if (first) autoSpeak(sentenceKana(first), 150); }, [first]);
  return (
    <div className="space-y-3">
      <p className="text-center text-xs font-extrabold uppercase tracking-wide text-muted">New grammar</p>
      <h2 className="text-center text-2xl font-extrabold">{p.meaning}</h2>
      <div className="space-y-3 rounded-2xl border-2 border-border bg-surface-2 px-3 py-3">
      <div className="flex flex-wrap items-start justify-center gap-1.5" role="group" aria-label="How to build it">
        {p.parts.map((x, i) => 'slot' in x ? (
          <span key={i} className="grid h-11 min-w-11 place-items-center rounded-xl border-2 border-dashed border-muted px-2 text-lg font-extrabold text-muted">{x.slot}</span>
        ) : (
          <span key={i} className="flex flex-col items-center">
            <span lang="ja" className="grid h-11 place-items-center rounded-xl bg-blue/20 px-2.5 text-xl font-bold text-blue-dark">{x.ja}</span>
            <span className="text-sm font-bold text-muted">{x.r}</span>
          </span>
        ))}
      </div>
      <p className="text-center text-sm font-semibold leading-snug">{p.tip}</p>
      </div>
      <section className={block} aria-label="In a sentence">
        <h3 className={h3}>In a sentence</h3>
        {p.examples.map((s, i) => <Example key={i} s={s} />)}
      </section>
    </div>
  );
}

/** A word with its romaji underneath. */
function Word({ c, showRuby, className = '' }: { c: GrammarChunk; showRuby: (t: string) => boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-col items-center justify-end ${className}`}>
      <Ruby segments={c.f} showRuby={showRuby} className="text-2xl font-bold leading-[1.6]" />
      <span className="text-xs font-bold text-muted">{c.r}</span>
    </span>
  );
}

/** Pick the word for the blank. */
export function GrammarFill({ exercise: ex, env, locked, onResult, onCanCheck, handle }: Props<'grammar-fill'>) {
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => onCanCheck(sel !== null), [sel, onCanCheck]);
  const right = ex.options[ex.answer]!;
  useImperativeHandle(handle, () => ({
    check: () => {
      if (sel === null || locked) return;
      onResult({ correct: sel === ex.answer, given: ex.options[sel]!.ja, expected: right.ja, expectedRomaji: right.r });
    },
  }));
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= ex.options.length) setSel(n - 1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, ex.options.length]);
  const state = (i: number): ChoiceState => (locked ? (i === ex.answer ? 'correct' : i === sel ? 'wrong' : 'idle') : i === sel ? 'selected' : 'idle');
  const shown = locked ? right : sel === null ? null : ex.options[sel]!;
  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="space-y-2 pt-2">
        <p className="text-lg font-extrabold md:text-2xl">Fill in the blank</p>
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-surface-2 px-3 py-6 text-center">
          <div className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-2">
            {ex.sentence.chunks.map((c, i) => i !== ex.blank ? <Word key={i} c={c} showRuby={env.showRuby} /> : (
              <span key={i} className="inline-flex min-w-12 flex-col items-center">
                <span lang="ja" className={`w-full border-b-4 px-1 text-2xl font-bold leading-[1.6] ${locked ? 'border-primary text-primary-text' : 'border-blue text-blue-dark'}`}>{shown?.ja ?? '\u00a0'}</span>
                <span className="text-xs font-bold text-muted">{shown?.r ?? '\u00a0'}</span>
              </span>
            ))}
          </div>
          <p className="font-bold text-muted">{ex.sentence.en}</p>
        </div>
      </div>
      <div className="mt-auto grid grid-cols-2 gap-3" role="group" aria-label="Answers">
        {ex.options.map((o, i) => (
          <ChoiceTile key={o.ja} index={i + 1} lang="ja" state={state(i)} disabled={locked} onClick={() => setSel(i)}>
            {o.ja}<span lang="en" className="ml-2 text-sm font-semibold text-muted">{o.r}</span>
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
  const { chunks } = ex.sentence;
  useEffect(() => onCanCheck(picked.length === chunks.length), [picked, chunks.length, onCanCheck]);
  const want = useMemo(() => chunks.map(chunkText).join(''), [chunks]);
  const given = picked.map((i) => chunkText(chunks[i]!)).join('');
  useImperativeHandle(handle, () => ({
    check: () => {
      if (locked || picked.length !== chunks.length) return;
      onResult({ correct: given === want, given, expected: sentenceText(ex.sentence), expectedRomaji: romajiLine(chunks) });
    },
  }));
  const answerStyle = !locked ? 'border-blue bg-blue/10' : given === want ? 'border-primary bg-success-bg' : 'border-danger bg-danger-bg';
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
