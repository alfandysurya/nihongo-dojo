// Content loading: fetches /content/*.json once, caches in memory, merges overrides and bank items.
import type { KanaContent, LevelContent, Level, Kana, Kanji, Word, Lesson, Skill, Unit } from './types';
import type { Item } from '../domain/model';

export function loadKana(): Promise<KanaContent> { throw new Error('TODO') }
export function loadLevel(level: Level): Promise<LevelContent> { throw new Error('TODO: ' + level) }
/** Loads kana, n5, n4 (all small). */
export function loadAll(): Promise<{ kana: KanaContent; n5: LevelContent; n4: LevelContent }> { throw new Error('TODO') }

/** Synchronous index over loaded content (after loadAll resolved). */
export interface ContentIndex {
  kana: KanaContent;
  n5: LevelContent;
  n4: LevelContent;
  kanaById: Map<string, Kana>;
  kanjiById: Map<string, Kanji>; // kanji:<char>
  kanjiByChar: Map<string, Kanji>;
  wordById: Map<string, Word>;
  lessonById: Map<string, Lesson>;
  skillById: Map<string, Skill>;
  unitById: Map<string, Unit>;
  /** Built-in item (kana, kanji, word) as an Item. Bank items are resolved in data/ (they live in IndexedDB). */
  item(id: string): Item | undefined;
}
export function buildIndex(c: { kana: KanaContent; n5: LevelContent; n4: LevelContent }): ContentIndex { void c; throw new Error('TODO') }

/** React hook: the content index, or null while loading. */
export function useContent(): ContentIndex | null { throw new Error('TODO') }
