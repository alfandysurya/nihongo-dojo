import type { ReactNode } from 'react';
import type { ExampleSentence } from '../content/load';

/** Soft text colours that read in light and dark mode. The kanji you're studying keeps its own blue box. */
const PALETTE = ['#e8800c', '#9b5de5', '#2f9e44', '#e0457b', '#0c8599'];
const MAIN = 'rounded bg-blue/20 px-0.5 font-extrabold text-blue-dark';

export type Span = [start: number, end: number, color: string | 'main'];

/** Colour spans for a sentence: one colour per matched word, shared by its Japanese, romaji and English.
 *  mainAt: a character offset in the Japanese text; the word holding it is drawn as the main highlight. */
export function sentenceSpans(s: ExampleSentence, mainAt = -1): { ja: Span[]; r: Span[]; en: Span[] } {
  const ja: Span[] = [], r: Span[] = [], en: Span[] = [];
  let c = 0;
  for (const [ja0, ja1, r0, r1, e0, e1] of s.a ?? []) {
    const color = mainAt >= ja0 && mainAt < ja1 ? 'main' : PALETTE[c++ % PALETTE.length]!;
    ja.push([ja0, ja1, color]); r.push([r0, r1, color]); en.push([e0, e1, color]);
  }
  return { ja, r, en };
}

function wrap(key: string | number, text: string, color: string | 'main' | undefined): ReactNode {
  if (!color) return <span key={key}>{text}</span>;
  if (color === 'main') return <mark key={key} className={MAIN}>{text}</mark>;
  return <span key={key} className="font-bold" style={{ color }}>{text}</span>;
}

/** Plain text (romaji or English) with coloured spans. */
export function ColoredText({ text, spans }: { text: string; spans: Span[] }) {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const out: ReactNode[] = [];
  let pos = 0;
  sorted.forEach(([a, b, color], i) => {
    if (a < pos || b > text.length) return;
    if (a > pos) out.push(text.slice(pos, a));
    out.push(wrap(i, text.slice(a, b), color));
    pos = b;
  });
  out.push(text.slice(pos));
  return <>{out}</>;
}

/** Furigana sentence with coloured words. `strong(ch)` marks single characters with the main highlight (the kanji). */
export function ColoredRuby({ f, spans, strong }: { f: ExampleSentence['f']; spans: Span[]; strong?: (ch: string) => boolean }) {
  const colorAt = (i: number) => spans.find(([a, b]) => i >= a && i < b)?.[2];
  let pos = 0;
  return (
    <span lang="ja" className="text-lg leading-[2]">
      {f.map(([t, r], si) => {
        const start = pos;
        pos += t.length;
        const pieces = [...t].map((ch, j) => {
          if (strong?.(ch)) return <mark key={j} className={`${MAIN} underline decoration-blue decoration-2 underline-offset-4`}>{ch}</mark>;
          const color = colorAt(start + j);
          return wrap(j, ch, color === 'main' ? undefined : color);
        });
        return r ? <ruby key={si}>{pieces}<rt className="text-[0.45em] font-normal">{r}</rt></ruby> : <span key={si}>{pieces}</span>;
      })}
    </span>
  );
}
