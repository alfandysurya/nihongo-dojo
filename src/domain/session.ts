// Builds lesson and review sessions. Pure: takes items, cards and an rng.
import type { Lesson } from '../content/types';
import type { Exercise } from './exercise';
import type { Card, Facet, Item, Stage } from './model';
import type { Rng } from './rng';

/** Facets an item has: kana -> recognize; kanji -> meaning, reading; word -> meaning (+ reading unless kanaOnly or affix). */
export function facetsFor(item: Item): Facet[] { void item; throw new Error('TODO') }

export interface SessionContext {
  getItem(id: string): Item | undefined;
  /** Pool for distractors: same kind and level as the item. */
  pool(item: Item): Item[];
  /** Merged overrides already applied by getItem. */
}

/** Lesson: intro cards for newItemIds, then ~12 exercises from choice to typing; for kana: kana->romaji choice,
 *  romaji->kana choice, romaji typing; kanji: meaning choice, reading choice, reading typing, reverse meaning, match;
 *  words: same, kana-only words / affixes meaning only. Items missed are re-asked by the player (not here). */
export function buildLesson(lesson: Lesson, ctx: SessionContext, rng: Rng): Exercise[] { void lesson; void ctx; void rng; throw new Error('TODO') }

/** Review question for one card: choice at stage <= 1, reading typing from stage 2 (reading facet),
 *  meaning typing from stage 3 (meaning facet), kana: choice at 1, romaji typing from 2. */
export function buildReviewExercise(card: Card, ctx: SessionContext, rng: Rng): Exercise | null { void card; void ctx; void rng; throw new Error('TODO') }

/** 3-question mini lesson for one item (vocab of the day "Add", bank items). */
export function buildMiniLesson(item: Item, ctx: SessionContext, rng: Rng): Exercise[] { void item; void ctx; void rng; throw new Error('TODO') }

/** Level test: 30 questions sampled across a level's kanji and words. Pass = 80%. */
export function buildLevelTest(items: Item[], ctx: SessionContext, rng: Rng): Exercise[] { void items; void ctx; void rng; throw new Error('TODO') }
export const LEVEL_TEST_PASS = 0.8;

/** Stage given to cards created by completing a lesson. */
export const LESSON_STAGE: Stage = 1;
