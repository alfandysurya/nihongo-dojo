// Grammar sentences are written as chunks (word by word). One source gives the text, its furigana, the romaji, the
// matching colours, the blank of a fill-in question and the tiles of a sentence-order question.
import type { Furi, GrammarChunk, GrammarSentence } from '../content/types.ts';

/** word: its place in the sentence, the same in all three lines. main: part of the pattern being taught. */
export type GrammarSpan = [start: number, end: number, word: number, main: boolean];

const text = (f: Furi[]) => f.map(([t]) => t).join('');
export const chunkText = (c: GrammarChunk) => text(c.f);
export const sentenceFuri = (s: GrammarSentence): Furi[] => [...s.c.flatMap((c) => c.f), [s.asks ? '？' : '。']];
export const sentenceText = (s: GrammarSentence) => text(sentenceFuri(s));
/** Kana only: the safest input for the device voice. */
export const sentenceKana = (s: GrammarSentence) => sentenceFuri(s).map(([t, r]) => r ?? t).join('');

export const romajiLine = (s: GrammarSentence) => {
  const t = s.c.map((c) => c.r).join(' ');
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${s.asks ? '?' : '.'}`;
};

/** Where `words` stands in `en` as whole words ("is" is not the end of "This") outside `taken`, or -1. */
function findWords(en: string, words: string, taken: GrammarSpan[]): number {
  const letter = (ch: string | undefined) => !!ch && /[a-z0-9]/i.test(ch);
  const hay = en.toLowerCase(), needle = words.toLowerCase();
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + 1)) {
    const end = i + needle.length;
    if (letter(hay[i - 1]) && letter(needle[0])) continue;
    if (letter(hay[end]) && letter(needle.at(-1))) continue;
    if (taken.some(([a, b]) => i < b && end > a)) continue;
    return i;
  }
  return -1;
}

/** Where the words with an English match, and the pattern itself, stand in all three lines. */
export function grammarSpans(s: GrammarSentence): { ja: GrammarSpan[]; r: GrammarSpan[]; en: GrammarSpan[] } {
  const ja: GrammarSpan[] = [], r: GrammarSpan[] = [], en: GrammarSpan[] = [];
  let j = 0, k = 0;
  s.c.forEach((c, n) => {
    const j1 = j + chunkText(c).length, k1 = k + c.r.length;
    const at = c.en ? findWords(s.en, c.en, en) : -1;
    if (c.main || at >= 0) {
      const main = !!c.main;
      ja.push([j, j1, n, main]);
      r.push([k, k1, n, main]);
      if (at >= 0) en.push([at, at + c.en!.length, n, main]);
    }
    j = j1;
    k = k1 + 1;
  });
  return { ja, r, en };
}

/** Is this word order right? Japanese lets the parts before the verb trade places: `groups` holds the size of each part,
 *  the last one stays last. */
export function orderIsRight(s: GrammarSentence, given: number[]): boolean {
  const words = s.c.map(chunkText);
  const said = given.map((i) => words[i]).join('|');
  let at = 0;
  const parts = (s.groups ?? [s.c.length]).map((n) => words.slice(at, (at += n)));
  const last = parts.pop()!;
  const tries = (left: string[][], done: string[]): boolean =>
    left.length === 0 ? [...done, ...last].join('|') === said : left.some((p, i) => tries(left.filter((_, x) => x !== i), [...done, ...p]));
  return given.length === words.length && tries(parts, []);
}
