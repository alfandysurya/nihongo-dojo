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

/** XP of one finished lesson. A level test gives 50 on first pass only (firstPass === false gives 0). */
export function lessonXp(r: { perfect: boolean; combos: number; isLevelTest?: boolean; firstPass?: boolean }): number {
  if (r.isLevelTest) return r.firstPass === false ? 0 : XP.levelTest;
  return XP.lesson + (r.perfect ? XP.perfect : 0) + r.combos * XP.combo;
}
/** Count of +2 combos in a sequence of first-try answers (every 5 in a row). */
export function countCombos(firstTry: boolean[]): number {
  let run = 0;
  let combos = 0;
  for (const ok of firstTry) {
    if (!ok) { run = 0; continue }
    run++;
    if (run % XP.comboEvery === 0) combos++;
  }
  return combos;
}
/** XP for one date from all devices' rows: sum(lessonXp) + min(20, sum(reviewsCorrect)) + (vocabActed ? 5 : 0). */
export function dayXp(rows: ActivityRow[], vocabActed: boolean): number {
  const lessons = rows.reduce((s, r) => s + r.lessonXp, 0);
  const reviews = Math.min(XP.reviewDailyCap, rows.reduce((s, r) => s + r.reviewsCorrect * XP.review, 0));
  return lessons + reviews + (vocabActed ? XP.vocabOfDay : 0);
}
/** Total XP needed to reach level L: 50 * L * (L - 1). */
export function xpForLevel(level: number): number { return 50 * level * (level - 1) }
/** Level for a total: floor((1 + sqrt(1 + xp / 12.5)) / 2). */
export function levelFromXp(xp: number): number {
  const level = Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 12.5)) / 2);
  // guard against float error at exact boundaries
  return xpForLevel(level + 1) <= xp ? level + 1 : level;
}
/** { level, intoLevel, levelSize, progress 0..1 } */
export function levelProgress(xp: number): { level: number; intoLevel: number; levelSize: number; progress: number } {
  const total = Math.max(0, xp);
  const level = levelFromXp(total);
  const intoLevel = total - xpForLevel(level);
  const levelSize = xpForLevel(level + 1) - xpForLevel(level);
  return { level, intoLevel, levelSize, progress: intoLevel / levelSize };
}
