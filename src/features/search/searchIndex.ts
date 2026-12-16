// Pure search over kanji, words and kana. No React, no IndexedDB: easy to unit test.
import { toHiragana, toKatakana, toRomaji } from 'wanakana';
import type { Kana, Kanji, Word } from '../../content/types';
import { romaji } from '../../domain/romaji';

export interface KanjiEntry {
  char: string;
  keyword: string;
  meanings: string[];
  on: string[];
  kun: string[];
  /** Lowercase English: keyword and every meaning. */
  english: string[];
  /** On readings as katakana, separators removed. */
  onKey: string[];
  /** Kun readings as hiragana, separators removed. */
  kunKey: string[];
  /** Kun readings' stems (the part before the okurigana dot), so 休 (やす.む) answers to yasumi. */
  kunStem: string[];
}

export interface WordEntry {
  id: string;
  written: string;
  forms: string[];
  reading: string;
  romaji: string;
  meaning: string;
  english: string[];
  readingKey: string;
}

export interface KanaEntry {
  id: string;
  char: string;
  romaji: string;
  alt: string[];
}

export interface SearchIndex {
  kanji: KanjiEntry[];
  words: WordEntry[];
  kana: KanaEntry[];
}

export interface SearchResults {
  kanji: KanjiEntry[];
  words: WordEntry[];
  kana: KanaEntry[];
}

export interface SearchSource {
  kanji: Kanji[];
  words: Word[];
  kana: Kana[];
  /** kanjiStudy, keyed by char. Optional: without it the keyword is the primary meaning. */
  study?: Record<string, { kw: string | null; tree?: { c?: { e?: string }[] } }>;
}

const strip = (s: string) => s.replace(/[.\-．・]/g, '');
const lower = (xs: string[]) => xs.map((x) => x.toLowerCase());

export function buildSearchIndex(src: SearchSource): SearchIndex {
  const kanji: KanjiEntry[] = src.kanji.map((k) => {
    const keyword = src.study?.[k.char]?.kw ?? k.primaryMeaning;
    // Only readings with okurigana have a stem (やす.む -> やす); a bare reading like や has none.
    const kunStem = k.kun.map((r) => (r.includes('.') ? strip(r.split('.')[0]!) : ''));
    return {
      char: k.char,
      keyword,
      meanings: k.meanings,
      on: k.on,
      kun: k.kun,
      english: lower([keyword, ...k.meanings]),
      onKey: k.on.map((r) => toKatakana(strip(r))),
      kunKey: k.kun.map((r) => toHiragana(strip(r))),
      kunStem: kunStem.map((s) => toHiragana(s)),
    };
  });
  const words: WordEntry[] = src.words.map((w) => ({
    id: w.id,
    written: w.written,
    forms: w.forms,
    reading: w.reading,
    romaji: romaji(w.reading).toLowerCase(),
    meaning: w.meaning,
    english: lower(w.meanings.length ? w.meanings : [w.meaning]),
    readingKey: toHiragana(strip(w.reading)),
  }));
  const kanaEntries: KanaEntry[] = src.kana.map((k) => ({
    id: k.id,
    char: k.char,
    romaji: k.romaji.toLowerCase(),
    alt: lower(k.alt),
  }));
  return { kanji, words, kana: kanaEntries };
}

/** A conjugated form of a kun reading: やすみ for やす.む. Same stem, then a kana from the same row as the
 *  okurigana (み and む are both m-), and not much longer than the dictionary form. */
function okuriMatch(full: string, stem: string, q: string): boolean {
  if (!stem || !q.startsWith(stem) || q.length <= stem.length || q.length > full.length + 2) return false;
  const a = toRomaji(q[stem.length]!), b = toRomaji(full[stem.length] ?? '');
  return !!a && !!b && a[0] === b[0];
}

/** 0 = exact, 1 = prefix, 2 = contains. Undefined = no match. */
export type Rank = 0 | 1 | 2;

function textRank(hay: string, needle: string): Rank | undefined {
  if (!hay || !needle) return undefined;
  if (hay === needle) return 0;
  if (hay.startsWith(needle)) return 1;
  if (hay.includes(needle)) return 2;
  return undefined;
}

/** English glosses: a word inside a gloss ("to eat" for "eat") counts as a prefix match. */
function englishRank(glosses: string[], needle: string): Rank | undefined {
  let best: Rank | undefined;
  for (const g of glosses) {
    const r = textRank(g, needle) ?? (g.split(/[\s,()/]+/).some((w) => w.startsWith(needle)) ? 1 : undefined);
    if (r === 0) return 0;
    if (r !== undefined && (best === undefined || r < best)) best = r;
  }
  return best;
}

function best(...rs: (Rank | undefined)[]): Rank | undefined {
  let b: Rank | undefined;
  for (const r of rs) if (r !== undefined && (b === undefined || r < b)) b = r;
  return b;
}

function rankAll<T>(items: T[], rankOf: (t: T) => Rank | undefined, limit: number): T[] {
  const scored: { item: T; score: Rank; i: number }[] = [];
  items.forEach((item, i) => {
    const score = rankOf(item);
    if (score !== undefined) scored.push({ item, score, i });
  });
  scored.sort((a, b) => a.score - b.score || a.i - b.i);
  return scored.slice(0, limit).map((s) => s.item);
}

/** Finds anything by romaji, English, kana or kanji. Exact matches first, then prefix, then contains. */
export function searchIndex(index: SearchIndex, query: string, limit = 20): SearchResults {
  const q = query.trim().toLowerCase();
  if (!q) return { kanji: [], words: [], kana: [] };
  // Romaji input becomes hiragana (matched against kun and word readings) and katakana (matched against on readings).
  const hira = toHiragana(q);
  const kata = toKatakana(q);

  const kanji = rankAll(index.kanji, (k) => best(
    textRank(k.char, q),
    englishRank(k.english, q),
    ...k.onKey.map((r) => textRank(r, kata)),
    ...k.kunKey.map((r, i) => best(textRank(r, hira), okuriMatch(r, k.kunStem[i] ?? '', hira) ? 1 : undefined)),
  ), limit);

  const words = rankAll(index.words, (w) => best(
    ...w.forms.map((f) => textRank(f, q)),
    textRank(w.readingKey, hira),
    textRank(w.romaji, q),
    englishRank(w.english, q),
  ), limit);

  const kana = rankAll(index.kana, (k) => best(
    textRank(k.char, q),
    textRank(k.romaji, q),
    ...k.alt.map((a) => textRank(a, q)),
  ), limit);

  return { kanji, words, kana };
}
