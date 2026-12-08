// Answer checking. Readings are always compared in hiragana; meanings after normalising.
import { toHiragana, toKatakana, toRomaji } from 'wanakana';
import type { Kana, Kanji } from '../content/types';

export type ReadingVerdict = 'right' | 'soft-other' | 'soft-near' | 'wrong';

/** toHiragana(NFKC, trim) with long-vowel mark kept, katakana -> hiragana. */
export function normReading(s: string): string {
  return toHiragana(s.normalize('NFKC').trim(), { convertLongVowelMark: false });
}
/** Final conversion of a KanaInput value: wanakana kana conversion (trailing n -> ん). hasLatin=true when letters remain. */
export function finalizeKanaInput(value: string, script: 'h' | 'k'): { kana: string; hasLatin: boolean } {
  const v = value.normalize('NFKC').trim();
  const kana = script === 'k' ? toKatakana(v) : toHiragana(v, { convertLongVowelMark: false });
  return { kana, hasLatin: /[A-Za-z]/.test(kana) };
}

/** Reduce a hiragana reading to a long-vowel / small っ / ん insensitive skeleton. */
function skeleton(kana: string): string {
  let r = toRomaji(kana);
  r = r.replace(/([aiueo])[-ー]/g, '$1$1').replace(/[-ー]/g, '');
  r = r.replace(/n'/g, '').replace(/'/g, '');
  r = r.replace(/n(?![aiueoy])/g, '');
  r = r.replace(/([bcdfghjklmnpqrstvwxyz])\1/g, '$1');
  r = r.replace(/oo|ou/g, 'o').replace(/ee|ei/g, 'e').replace(/uu/g, 'u').replace(/aa/g, 'a').replace(/ii/g, 'i');
  return r;
}

/** Grade a typed reading. `otherReadings` = other real readings of the kanji -> 'soft-other'.
 *  Differs only by long vowel (う/い/ー vs vowel), small っ or ん -> 'soft-near'. */
export function gradeReading(given: string, accepted: string[], otherReadings: string[] = []): ReadingVerdict {
  const g = normReading(given);
  if (!g) return 'wrong';
  const acc = accepted.map(normReading);
  if (acc.includes(g)) return 'right';
  if (otherReadings.map(normReading).includes(g)) return 'soft-other';
  const sg = skeleton(g);
  if (acc.some((a) => skeleton(a) === sg)) return 'soft-near';
  return 'wrong';
}

function stripBrackets(s: string): string {
  return s.replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|［[^］]*］/g, ' ');
}
/** Lower-case, drop bracketed text, strip punctuation, leading a/an/the and "to ". */
export function normMeaning(s: string): string {
  const base = stripBrackets(s.normalize('NFKC')).toLowerCase()
    .replace(/[-‐-―]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  let r = base.replace(/^(a|an|the) /, '');
  r = r.replace(/^to /, '');
  return r || base;
}
/** Split a source gloss into answer meanings: drop brackets, split ';' then ','. */
export function splitGloss(gloss: string): string[] {
  return stripBrackets(gloss)
    .split(';')
    .flatMap((p) => p.split(','))
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
/** Right if it matches any accepted meaning after normMeaning; one typo (Damerau-Levenshtein 1) allowed when length > 4. */
export function gradeMeaning(given: string, accepted: string[]): boolean {
  const g = normMeaning(given);
  if (!g) return false;
  return accepted.some((a) => {
    const n = normMeaning(a);
    if (!n) return false;
    if (n === g) return true;
    return g.length > 4 && n.length > 4 && damerauLevenshtein(g, n) <= 1;
  });
}
/** Romaji answer for a kana prompt: standard spelling or variants (si, ti, tu, hu, zi...). */
export function gradeRomaji(given: string, kana: Kana): boolean {
  const g = given.normalize('NFKC').trim().toLowerCase();
  if (!g) return false;
  return [kana.romaji, ...kana.alt].some((r) => r.toLowerCase() === g);
}

function readingForms(kun: string): { stem: string; full: string } {
  const clean = kun.replace(/-/g, '');
  const [stem, rest = ''] = clean.split('.');
  return { stem: normReading(stem), full: normReading(stem + rest) };
}
/** Accepted readings when a kanji is asked alone: quizReadings, plus kun stems and stem+okurigana, all hiragana. */
export function acceptedKanjiReadings(k: Kanji): string[] {
  const set = new Set<string>();
  for (const q of k.quizReadings) set.add(normReading(q.replace(/[.-]/g, '')));
  for (const kun of k.kun) {
    const { stem, full } = readingForms(kun);
    if (k.quizReadings.some((q) => { const n = normReading(q.replace(/[.-]/g, '')); return n === stem || n === full; })) {
      set.add(stem);
      set.add(full);
    }
  }
  set.delete('');
  return [...set];
}
/** All on/kun readings in hiragana that are NOT accepted (for soft-other). */
export function otherKanjiReadings(k: Kanji): string[] {
  const accepted = new Set(acceptedKanjiReadings(k));
  const all = new Set<string>();
  for (const on of k.on) all.add(normReading(on.replace(/[.-]/g, '')));
  for (const kun of k.kun) {
    const { stem, full } = readingForms(kun);
    all.add(stem);
    all.add(full);
  }
  return [...all].filter((r) => r && !accepted.has(r));
}
/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). */
export function damerauLevenshtein(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
