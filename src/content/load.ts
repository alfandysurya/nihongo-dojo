// Content loading: fetches /content/*.json once, caches in memory, merges overrides and bank items.
import { useSyncExternalStore } from 'react';
import { grammarSpans, romajiLine, sentenceFuri } from '../domain/grammar';
import type { GrammarContent, GrammarPattern, GrammarSentence, TapWord, KanaContent, LevelContent, Level, Kana, Kanji, Word, Lesson, Skill, Unit, TypedSpan } from './types';
import type { Item } from '../domain/model';

export { shardBucket, kanjiShardUrl, wordShardUrl } from './shard';

const cache = new Map<string, Promise<unknown>>();

function getJson<T>(file: string): Promise<T> {
  let p = cache.get(file) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}content/${file}.json`).then(res => {
      if (!res.ok) throw new Error(`Could not load content/${file}.json (HTTP ${res.status})`);
      return res.json() as Promise<T>;
    });
    // a failed load must not be cached, so a retry can succeed
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}

export interface KanjiPart { c: string; m: string; role?: 'meaning' | 'sound' }
export interface KanjiParts { parts: KanjiPart[]; sound: { c: string; reading: string } | null; family: { c: string; on: string; m: string; app: boolean }[] }
/** Parts and sound families for every app kanji (scripts/content/kanji-parts.ts). */
export function loadKanjiParts(): Promise<Record<string, KanjiParts>> {
  return getJson<Record<string, KanjiParts>>('kanji-parts');
}

export interface KanjiPartNode { e?: string; m?: string; pos?: string; s: number[]; c?: KanjiPartNode[] }
export interface KanjiStudy {
  /** Heisig keyword (Remembering the Kanji). */
  kw: string | null;
  /** KanjiVG stroke paths in stroke order (viewBox 0 0 109 109). */
  strokes: string[];
  /** Part tree: root = the kanji, children = its parts, and so on (layer by layer). */
  tree: KanjiPartNode;
  /** Original Heisig-style story built from the parts. */
  story?: string;
  /** Plain-English explanation and how the kanji is used. */
  def?: string;
}
/** Keyword, strokes, part tree and story for every app kanji (scripts/content/kanji-study.ts). */
export function loadKanjiStudy(): Promise<Record<string, KanjiStudy>> {
  return getJson<Record<string, KanjiStudy>>('kanji-study');
}

/** KanjiVG stroke paths (viewBox 0 0 109 109, in stroke order) of every single kana character (scripts/content/kana-strokes.ts). */
export function loadKanaStrokes(): Promise<Record<string, string[]>> {
  return getJson<Record<string, string[]>>('kana-strokes');
}

/** a: word colours, [jaStart, jaEnd, romajiStart, romajiEnd, enStart, enEnd] (scripts/content/sentence-align.ts).
 *  g: its verbs, particles and adjectives. t: what each word is. own: written for this app; at: where its studied word starts. */
export interface ExampleSentence { f: [string, string?][]; en: string; r?: string; a?: [number, number, number, number, number, number][]; g?: TypedSpan[]; t?: TapWord[]; own?: true; at?: number }

/** Our own sentences for a word, at its level: short, with words and grammar already met (scripts/content/word-sentences.ts). */
export function loadWordSentences(): Promise<Record<string, GrammarSentence[]>> {
  return getJson<Record<string, GrammarSentence[]>>('word-sentences');
}

/** One of our own sentences in the shape of the Tatoeba ones. A word with no English of its own gets an empty range. */
export function toExample(s: GrammarSentence): ExampleSentence {
  const { ja, r, en } = grammarSpans(s);
  const a = ja.map(([j0, j1, word], i): [number, number, number, number, number, number] => {
    const e = en.find((x) => x[2] === word);
    return [j0, j1, r[i]![0], r[i]![1], e?.[0] ?? 0, e?.[1] ?? 0];
  });
  return { f: sentenceFuri(s), r: romajiLine(s), en: s.en, a, g: s.g, t: s.t, own: true, at: ja.find((x) => x[3])?.[0] };
}

let sentences: Promise<Record<string, ExampleSentence[]>> | undefined;
/** Up to 2 example sentences per N5/N4 word, keyed by word id: our own where we have them, else Tatoeba's (scripts/content/sentences.ts). */
export function loadSentences(): Promise<Record<string, ExampleSentence[]>> {
  sentences ??= Promise.all([getJson<Record<string, ExampleSentence[]>>('sentences'), loadWordSentences()])
    .then(([tatoeba, own]) => ({ ...tatoeba, ...Object.fromEntries(Object.entries(own).map(([id, list]) => [id, list.map(toExample)])) }));
  sentences.catch(() => { sentences = undefined; });
  return sentences;
}

/** Words of the example sentences that are not in the course: [written, reading, meaning] (scripts/content/sentence-words.ts). */
export function loadGlossary(): Promise<Record<string, [string, string, string]>> {
  return getJson<Record<string, [string, string, string]>>('glossary');
}

export function loadKana(): Promise<KanaContent> {
  return getJson<KanaContent>('kana');
}
export function loadLevel(level: Level): Promise<LevelContent> {
  return getJson<LevelContent>(level);
}
interface AllContent { kana: KanaContent; n5: LevelContent; n4: LevelContent; grammar: GrammarContent }
/** Loads kana, n5, n4 and grammar (all small). */
export async function loadAll(): Promise<AllContent> {
  const [kana, n5, n4, grammar] = await Promise.all([loadKana(), loadLevel('n5'), loadLevel('n4'), getJson<GrammarContent>('grammar')]);
  return { kana, n5, n4, grammar };
}

/** Synchronous index over loaded content (after loadAll resolved). */
export interface ContentIndex {
  kana: KanaContent;
  n5: LevelContent;
  n4: LevelContent;
  grammar: GrammarContent;
  kanaById: Map<string, Kana>;
  kanjiById: Map<string, Kanji>; // kanji:<char>
  kanjiByChar: Map<string, Kanji>;
  wordById: Map<string, Word>;
  grammarById: Map<string, GrammarPattern>;
  lessonById: Map<string, Lesson>;
  skillById: Map<string, Skill>;
  unitById: Map<string, Unit>;
  /** Built-in item (kana, kanji, word, grammar pattern) as an Item. Bank items are resolved in data/ (they live in IndexedDB). */
  item(id: string): Item | undefined;
}

export function buildIndex(c: AllContent): ContentIndex {
  const kanaById = new Map<string, Kana>();
  const kanjiById = new Map<string, Kanji>();
  const kanjiByChar = new Map<string, Kanji>();
  const wordById = new Map<string, Word>();
  const grammarById = new Map(c.grammar.patterns.map((p) => [p.id, p]));
  const lessonById = new Map<string, Lesson>();
  const skillById = new Map<string, Skill>();
  const unitById = new Map<string, Unit>();
  for (const k of c.kana.kana) kanaById.set(k.id, k);
  for (const t of [c.kana, c.n5, c.n4, c.grammar]) {
    for (const l of t.lessons) lessonById.set(l.id, l);
    for (const s of t.skills) skillById.set(s.id, s);
    for (const u of t.units) unitById.set(u.id, u);
  }
  for (const t of [c.n5, c.n4]) {
    for (const k of t.kanji) {
      kanjiById.set(k.id, k);
      kanjiByChar.set(k.char, k);
    }
    for (const w of t.words) wordById.set(w.id, w);
  }
  return {
    ...c,
    kanaById,
    kanjiById,
    kanjiByChar,
    wordById,
    grammarById,
    lessonById,
    skillById,
    unitById,
    item(id: string): Item | undefined {
      const kana = kanaById.get(id);
      if (kana) return { kind: 'kana', id, data: kana };
      const kanji = kanjiById.get(id);
      if (kanji) return { kind: 'kanji', id, data: kanji };
      const word = wordById.get(id);
      if (word) return { kind: 'word', id, data: word };
      const grammar = grammarById.get(id);
      if (grammar) return { kind: 'grammar', id, data: grammar };
      return undefined;
    },
  };
}

// ---- React hook: module-level promise + useSyncExternalStore ----
let snapshot: ContentIndex | null = null;
let started = false;
const listeners = new Set<() => void>();

function start() {
  if (started) return;
  started = true;
  loadAll().then(
    all => {
      snapshot = buildIndex(all);
      listeners.forEach(l => l());
    },
    err => {
      started = false; // allow a later mount to retry
      console.error('Content failed to load', err);
    },
  );
}

function subscribe(l: () => void) {
  listeners.add(l);
  start();
  return () => {
    listeners.delete(l);
  };
}

/** React hook: the content index, or null while loading. */
export function useContent(): ContentIndex | null {
  return useSyncExternalStore(subscribe, () => snapshot, () => null);
}
