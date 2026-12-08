// Achievements: a list of predicates over a summary. Adding one = one entry.
export interface AchievementSummary {
  hiraganaBasicAtLeast2: number; // of 46
  hiraganaMastered: number; // of 104
  katakanaMastered: number; // of 104
  streak: number;
  kanjiLearned: number; // both facets at stage >= 1
  kanjiTotal: number; // n5 + n4
  wordsLearned: number; // meaning facet at stage >= 1
  wordsTotal: number;
  n5TestPassed: boolean;
  n4TestPassed: boolean;
  perfectLessons: number;
  bankItems: number;
}
export interface Achievement { id: string; title: string; description: string; icon: string; earned(s: AchievementSummary): boolean }
export const ACHIEVEMENTS: Achievement[] = [];
/** Ids newly earned (not in `have`). */
export function newlyEarned(s: AchievementSummary, have: Set<string>): string[] { void s; void have; throw new Error('TODO') }
