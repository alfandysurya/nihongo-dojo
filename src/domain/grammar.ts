// Grammar sentences are written as chunks (word by word). One source gives the text, its furigana, the romaji, the
// matching colours, the blank of a fill-in question and the tiles of a sentence-order question.
import type { Furi } from '../content/types';

export interface GrammarChunk {
  f: Furi[];
  /** Romaji as spoken: the particle は is "wa". */
  r: string;
  /** The words of `en` this chunk stands for, when it has a match there. */
  en?: string;
  /** Part of the pattern being taught: boxed in blue. */
  main?: boolean;
}

export interface GrammarSentence {
  en: string;
  chunks: GrammarChunk[];
  end: '。';
}

/** One piece of "how to build it": a slot to fill ("noun") or fixed Japanese. */
export type GrammarPart = { slot: string } | { ja: string; r: string };

export interface GrammarPattern {
  id: string; // grammar:n5:desu
  meaning: string;
  parts: GrammarPart[];
  /** One or two short sentences: what to remember. */
  tip: string;
  examples: GrammarSentence[];
}

export type GrammarSpan = [start: number, end: number, color: number | 'main'];

export const chunkText = (c: GrammarChunk) => c.f.map(([t]) => t).join('');
export const chunkKana = (c: GrammarChunk) => c.f.map(([t, r]) => r ?? t).join('');
export const sentenceText = (s: GrammarSentence) => s.chunks.map(chunkText).join('') + s.end;
/** Kana only: the safest input for the device voice. */
export const sentenceKana = (s: GrammarSentence) => s.chunks.map(chunkKana).join('') + s.end;

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const romajiLine = (chunks: GrammarChunk[]) => `${capital(chunks.map((c) => c.r).join(' '))}.`;

/** Where `words` stands in `en` as whole words ("is" is not the end of "This"), or -1. */
function findWords(en: string, words: string): number {
  const letter = (ch: string | undefined) => !!ch && /[a-z]/i.test(ch);
  for (let i = en.indexOf(words); i >= 0; i = en.indexOf(words, i + 1)) {
    if (!(letter(en[i - 1]) && letter(words[0])) && !(letter(en[i + words.length]) && letter(words.at(-1)))) return i;
  }
  return -1;
}

/** The same colour for a word in all three lines; the pattern itself is 'main'. Words with no English match stay plain. */
export function grammarSpans(s: GrammarSentence): { ja: GrammarSpan[]; r: GrammarSpan[]; en: GrammarSpan[] } {
  const ja: GrammarSpan[] = [], r: GrammarSpan[] = [], en: GrammarSpan[] = [];
  let j = 0, k = 0, n = 0;
  for (const c of s.chunks) {
    const j1 = j + chunkText(c).length, k1 = k + c.r.length;
    const at = c.en ? findWords(s.en, c.en) : -1;
    if (c.main || at >= 0) {
      const color = c.main ? 'main' : n++;
      ja.push([j, j1, color]);
      r.push([k, k1, color]);
      if (at >= 0) en.push([at, at + c.en!.length, color]);
    }
    j = j1;
    k = k1 + 1;
  }
  return { ja, r, en };
}
