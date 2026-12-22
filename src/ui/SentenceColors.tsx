import { Fragment, type ReactNode } from 'react';
import type { ExampleSentence } from '../content/load';

/** Soft text colours that read in light and dark mode. The kanji you're studying keeps its own blue box. */
export const PALETTE = ['#e8800c', '#9b5de5', '#2f9e44', '#e0457b', '#0c8599'];
const MAIN = 'rounded bg-blue/20 px-0.5 font-extrabold text-blue-dark';

/** Karaoke: the words of this line and the one being said (-1 = not playing). */
export interface Glow { words: [start: number, end: number][]; active: number }

const sungState = (i: number, active: number) => (i === active ? 'now' : i < active ? 'done' : 'next');

/** Furigana over [from, to) goes along with the word below it. */
function rubyState(from: number, to: number, glow: Glow | undefined): string | undefined {
  if (!glow || glow.active < 0) return undefined;
  const over = glow.words.flatMap(([a, b], i) => (a < to && b > from ? [i] : []));
  if (!over.length) return undefined;
  return over.includes(glow.active) ? 'done' : sungState(over[0]!, glow.active);
}

/** Text cut at the words of the karaoke line, so the word being said can be marked inside its colour or box. */
function sung(text: string, from: number, glow: Glow | undefined): ReactNode {
  if (!glow || glow.active < 0) return text;
  const out: ReactNode[] = [];
  let pos = from;
  const end = from + text.length;
  glow.words.forEach(([a, b], i) => {
    const x = Math.max(a, pos), y = Math.min(b, end);
    if (x >= y) return;
    if (x > pos) out.push(text.slice(pos - from, x - from));
    out.push(<span key={i} className="sung" data-sung={sungState(i, glow.active)}>{text.slice(x - from, y - from)}</span>);
    pos = y;
  });
  if (pos < end) out.push(text.slice(pos - from));
  return out;
}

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

function wrap(key: string | number, text: ReactNode, color: string | 'main' | undefined): ReactNode {
  if (!color) return <span key={key}>{text}</span>;
  if (color === 'main') return <mark key={key} className={MAIN}>{text}</mark>;
  return <span key={key} className="font-bold" style={{ color }}>{text}</span>;
}

/** Plain text (romaji or English) with coloured spans. */
export function ColoredText({ text, spans, glow }: { text: string; spans: Span[]; glow?: Glow }) {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const out: ReactNode[] = [];
  let pos = 0;
  sorted.forEach(([a, b, color], i) => {
    if (a < pos || b > text.length) return;
    if (a > pos) out.push(<Fragment key={`t${i}`}>{sung(text.slice(pos, a), pos, glow)}</Fragment>);
    out.push(wrap(i, sung(text.slice(a, b), a, glow), color));
    pos = b;
  });
  out.push(<Fragment key="end">{sung(text.slice(pos), pos, glow)}</Fragment>);
  return <>{out}</>;
}

/** Furigana sentence with coloured words. The main word gets one box across its characters (even when its furigana is
 *  split over several kanji), and `strong(ch)` underlines the characters you're studying inside it. */
export function ColoredRuby({ f, spans, strong, furigana = true, glow }: { f: ExampleSentence['f']; spans: Span[]; strong?: (ch: string) => boolean; furigana?: boolean; glow?: Glow }) {
  const spanAt = (i: number) => spans.find(([a, b]) => i >= a && i < b)
  let pos = 0
  return (
    <span lang="ja" className="text-lg leading-[2]">
      {f.map(([t, r], si) => {
        const start = pos
        pos += t.length
        // Runs of characters that share a colour, so a word inside one furigana block stays one piece.
        const runs: { from: number; text: string; span?: Span; strong: boolean }[] = []
        ;[...t].forEach((ch, j) => {
          const span = spanAt(start + j)
          const st = !!strong?.(ch) && (!span || span[2] === 'main')
          const last = runs[runs.length - 1]
          if (last && last.span === span && last.strong === st) last.text += ch
          else runs.push({ from: start + j, text: ch, span, strong: st })
        })
        const pieces = runs.map(({ from, text, span, strong: st }, j) => {
          const under = st ? ' underline decoration-blue decoration-2 underline-offset-4' : ''
          if (span?.[2] === 'main' || (st && !span)) {
            const [a, b] = span ?? [from, from + text.length]
            const left = from === a ? 'rounded-l pl-0.5' : ''
            const right = from + text.length === b ? 'rounded-r pr-0.5' : ''
            return <mark key={j} className={`bg-blue/20 font-extrabold text-blue-dark ${left} ${right}${under}`}>{sung(text, from, glow)}</mark>
          }
          return wrap(j, sung(text, from, glow), span?.[2])
        })
        return r && furigana ? <ruby key={si}>{pieces}<rt className="sung text-[0.45em] font-normal" data-sung={rubyState(start, start + t.length, glow)}>{r}</rt></ruby> : <span key={si}>{pieces}</span>
      })}
    </span>
  )
}
