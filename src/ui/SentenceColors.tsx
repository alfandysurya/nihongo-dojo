import { Fragment, type ReactNode } from 'react';
import type { ExampleSentence } from '../content/load';
import type { GrammarSentence, TapWord, TypedSpan, WordType } from '../content/types';
import { grammarSpans } from '../domain/grammar';

/** Each kind of word has one colour, everywhere. Other words stay plain. */
const COLOR: Record<WordType, string> = { v: 'text-word-verb', p: 'text-word-particle', a: 'text-word-adjective' };
/** What you're studying (a word, a kanji or a grammar pattern) sits in a blue box and keeps its word colour. */
const BOX = 'bg-blue/20 font-extrabold';
const look = (s: Span | undefined) => (s?.type ? COLOR[s.type] : 'text-text');

/** What the colours mean, shown once under a list of sentences. */
export function WordColorKey() {
  return (
    <p className="flex flex-wrap justify-center gap-x-4 text-xs font-extrabold" aria-label="Word colours">
      <span className={COLOR.v}>Verb</span><span className={COLOR.p}>Particle</span><span className={COLOR.a}>Adjective</span><span className="font-semibold text-muted">Tap a word for its meaning</span>
    </p>
  );
}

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

type Range = [start: number, end: number];
/** A stretch of one colour; `box` = the whole boxed word it is part of. */
export interface Span { a: number; b: number; type?: WordType; box?: Range }
export interface SentenceSpans { ja: Span[]; r: Span[]; en: Span[] }

/** Colours and boxes in one list: a word is cut where a box starts or ends. */
export function paint(types: [number, number, WordType | undefined][], boxes: Range[]): Span[] {
  const cuts = [...new Set([...types.flatMap(([a, b]) => [a, b]), ...boxes.flat()])].sort((a, b) => a - b);
  return cuts.slice(1).flatMap((b, i) => {
    const a = cuts[i]!;
    const type = types.find(([x, y]) => x <= a && y >= b)?.[2];
    const box = boxes.find(([x, y]) => x <= a && y >= b);
    return type || box ? [{ a, b, type, box }] : [];
  });
}

/** The colour of the English for a stretch of Japanese: what most of it is (早く起きる = a verb). */
function mostly(g: TypedSpan[], from: number, to: number): WordType | undefined {
  const n = { v: 0, a: 0, p: 0 };
  for (const [a, b, , , type] of g) n[type] += Math.max(0, Math.min(b, to) - Math.max(a, from));
  const [type, most] = (Object.entries(n) as [WordType, number][]).reduce((x, y) => (y[1] > x[1] ? y : x));
  return most * 2 >= to - from ? type : undefined;
}

const jaTypes = (g: TypedSpan[]): [number, number, WordType][] => g.map(([a, b, , , t]) => [a, b, t]);
const rTypes = (g: TypedSpan[]): [number, number, WordType][] => g.map(([, , a, b, t]) => [a, b, t]);

/** Colours of an example sentence. mainAt: a character offset in the Japanese text; the word holding it is boxed in all
 *  three lines. When the build found no English for it, `find` says where to put the boxes. */
export function sentenceSpans(s: ExampleSentence, mainAt = -1, find?: () => { r: Range[]; en: Range[] }): SentenceSpans {
  const g = s.g ?? [];
  const main = s.a?.find(([a, b]) => mainAt >= a && mainAt < b);
  const boxes = main ? { r: [[main[2], main[3]] as Range], en: [[main[4], main[5]] as Range] } : find?.() ?? { r: [], en: [] };
  return {
    ja: paint(jaTypes(g), main ? [[main[0], main[1]]] : []),
    r: paint(rTypes(g), boxes.r),
    en: paint((s.a ?? []).map(([a, b, , , x, y]) => [x, y, mostly(g, a, b)]), boxes.en),
  };
}

/** Colours of a grammar sentence, with the pattern boxed. */
export function grammarColors(s: GrammarSentence): SentenceSpans {
  const g = s.g ?? [], at = grammarSpans(s);
  const boxes = (list: typeof at.ja) => list.flatMap(([a, b, , main]): Range[] => (main ? [[a, b]] : []));
  const typeOf = new Map(at.ja.map(([a, b, word]) => [word, mostly(g, a, b)]));
  return { ja: paint(jaTypes(g), boxes(at.ja)), r: paint(rTypes(g), boxes(at.r)), en: paint(at.en.map(([a, b, word]) => [a, b, typeOf.get(word)]), boxes(at.en)) };
}

/** Makes a piece of text part of the tappable word `w`; the word's first piece is its button for the keyboard. */
const tap = (w: number, first: boolean, name: string) => (w < 0 ? {} : { 'data-w': w, ...(first ? { role: 'button', tabIndex: 0, 'aria-label': name } : {}) });

function wrap(key: string | number, text: ReactNode, span: Span | undefined, extra = '', props: object = {}): ReactNode {
  if (!span) return <span key={key} {...props}>{text}</span>;
  if (!span.box) return <span key={key} {...props} className={`font-bold ${look(span)}`}>{text}</span>;
  const left = span.a === span.box[0] ? 'rounded-l pl-0.5' : '', right = span.b === span.box[1] ? 'rounded-r pr-0.5' : '';
  return <mark key={key} {...props} className={`${BOX} ${look(span)} ${left} ${right}${extra}`}>{text}</mark>;
}

/** Plain text (romaji or English) with coloured spans. */
export function ColoredText({ text, spans, glow }: { text: string; spans: Span[]; glow?: Glow }) {
  const out: ReactNode[] = [];
  let pos = 0;
  spans.forEach((span, i) => {
    const { a, b } = span;
    if (a < pos || b > text.length) return;
    if (a > pos) out.push(<Fragment key={`t${i}`}>{sung(text.slice(pos, a), pos, glow)}</Fragment>);
    out.push(wrap(i, sung(text.slice(a, b), a, glow), span));
    pos = b;
  });
  out.push(<Fragment key="end">{sung(text.slice(pos), pos, glow)}</Fragment>);
  return <>{out}</>;
}

/** Furigana sentence with coloured words. The main word gets one box across its characters (even when its furigana is
 *  split over several kanji), and `strong(ch)` underlines the characters you're studying inside it. `words` can be tapped. */
export function ColoredRuby({ f, spans, strong, furigana = true, glow, words = [] }: { f: ExampleSentence['f']; spans: Span[]; strong?: (ch: string) => boolean; furigana?: boolean; glow?: Glow; words?: TapWord[] }) {
  const spanAt = (i: number) => spans.find(({ a, b }) => i >= a && i < b)
  const boxed = spans.some((s) => s.box)
  const sentence = f.map(([t]) => t).join('')
  let pos = 0
  return (
    <span lang="ja" className="text-lg leading-[2]">
      {f.map(([t, r], si) => {
        const start = pos
        pos += t.length
        // Runs of characters that share a colour, so a word inside one furigana block stays one piece.
        const runs: { from: number; text: string; span?: Span; strong: boolean; word: number }[] = []
        ;[...t].forEach((ch, j) => {
          const span = spanAt(start + j)
          const word = words.findIndex(([a, b]) => start + j >= a && start + j < b)
          // Studied again later in the sentence: marked too, unless it is in a coloured word of its own.
          const st = !!strong?.(ch) && (!boxed || !!span?.box || !span?.type)
          const last = runs[runs.length - 1]
          if (last && last.span === span && last.strong === st && last.word === word) last.text += ch
          else runs.push({ from: start + j, text: ch, span, strong: st, word })
        })
        const pieces = runs.map(({ from, text, span, strong: st, word }, j) => {
          const under = st ? ' underline decoration-blue decoration-2 underline-offset-4' : ''
          // No box from the build: the studied characters get one of their own.
          const own = st && !span?.box ? { a: from, b: from + text.length, type: span?.type, box: [from, from + text.length] as Range } : span
          // This piece can be only part of the span: round the box at its real ends.
          return wrap(j, sung(text, from, glow), own && { ...own, a: from, b: from + text.length }, under, tap(word, from === words[word]?.[0], sentence.slice(words[word]?.[0], words[word]?.[1])))
        })
        return r && furigana ? <ruby key={si}>{pieces}<rt className="sung text-[0.45em] font-normal" data-sung={rubyState(start, start + t.length, glow)}>{r}</rt></ruby> : <span key={si}>{pieces}</span>
      })}
    </span>
  )
}
