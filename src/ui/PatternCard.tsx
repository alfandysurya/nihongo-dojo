import { useMemo } from 'react';
import type { Furi, GrammarPart, GrammarPattern, GrammarSentence } from '../content/types';
import { romajiLine, sentenceFuri } from '../domain/grammar';
import { Ruby } from './Ruby';
import { grammarColors, WordColorKey } from './SentenceColors';
import { SentenceRow } from './SentenceRow';

const block = 'min-w-0 space-y-2 rounded-2xl border-2 border-border bg-surface p-3';
const h3 = 'text-center text-sm font-extrabold';

function Example({ s }: { s: GrammarSentence }) {
  const { f, spans } = useMemo(() => ({ f: sentenceFuri(s), spans: grammarColors(s) }), [s]);
  return <SentenceRow f={f} romaji={romajiLine(s)} en={s.en} spans={spans} words={s.t} className="items-center px-3 py-2 text-left" />;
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

/** One pattern: what it means, how to build it, one tip, and up to `max` examples. */
export function PatternCard({ pattern: p, max }: { pattern: GrammarPattern; max?: number }) {
  return (
    <>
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
        {p.s.slice(0, max).map((s, i) => <Example key={i} s={s} />)}
        <WordColorKey />
      </section>
    </>
  );
}
