// XP rules (PRD). Pure functions; a day's XP is computed from the merged activity rows of that date.
import type { ActivityRow } from './model';

export const XP = {
  lesson: 10,
  perfect: 5,
  combo: 2, // each 5 right in a row inside a lesson
  comboEvery: 5,
  review: 1,
  reviewDailyCap: 20,
  miniGame: 5,
  speedTapBest: 5,
  levelTest: 50,
  vocabOfDay: 5,
} as const;

/** XP of one finished lesson. */
export function lessonXp(r: { perfect: boolean; combos: number; isLevelTest?: boolean; firstPass?: boolean }): number { void r; throw new Error('TODO') }
/** Count of +2 combos in a sequence of first-try answers (every 5 in a row). */
export function countCombos(firstTry: boolean[]): number { void firstTry; throw new Error('TODO') }
/** XP for one date from all devices' rows: sum(lessonXp) + min(20, sum(reviewsCorrect)) + (vocabActed ? 5 : 0). */
export function dayXp(rows: ActivityRow[], vocabActed: boolean): number { void rows; void vocabActed; throw new Error('TODO') }
/** Total XP needed to reach level L: 50 * L * (L - 1). */
export function xpForLevel(level: number): number { void level; throw new Error('TODO') }
/** Level for a total: floor((1 + sqrt(1 + xp / 12.5)) / 2). */
export function levelFromXp(xp: number): number { void xp; throw new Error('TODO') }
/** { level, intoLevel, levelSize, progress 0..1 } */
export function levelProgress(xp: number): { level: number; intoLevel: number; levelSize: number; progress: number } { void xp; throw new Error('TODO') }
