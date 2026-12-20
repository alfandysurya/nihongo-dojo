// Skill points: a 0..400 bar under each skill's level, 100 points per level (Learning 0-99, Familiar 100-199,
// Strong 200-299, Mastered 300-400). A right review answer adds 100 (one level, the same pace as the ladder). A miss
// takes 30, and the level shield stops a miss at the floor of the current level: only a second loss in a row (the
// latest change was already a loss) drops a level. Right answers outside reviews add 10, up to 30 a day per skill, and never cross into the next
// level (a review does that). The stage stays the source of truth for scheduling; points always sit inside its band.
import type { Card, Stage } from './model';
import { studyDate } from './time';

export const POINTS = {
  perLevel: 100,
  max: 400,
  reviewRight: 100,
  miss: 30,
  forgot: 50,
  extraRight: 10,
  extraDailyCap: 30,
} as const;

/** First point of a stage's band (New and Learning: 0). */
export function levelFloor(stage: Stage): number { return Math.max(0, stage - 1) * POINTS.perLevel }
/** Last point of a stage's band (Mastered: 400). */
export function levelTop(stage: Stage): number { return stage >= 4 ? POINTS.max : levelFloor(stage) + POINTS.perLevel - 1 }
/** Stage for a point total, for a card that has started (stage >= 1). */
export function stageFromPoints(p: number): Stage { return Math.min(4, 1 + Math.floor(Math.max(0, p) / POINTS.perLevel)) as Stage }

/** The card's points, clamped into its stage's band. Old cards without points start at their level's floor. */
export function pointsOf(card: Pick<Card, 'stage' | 'points'>): number {
  if (card.stage === 0) return 0;
  const p = card.points ?? levelFloor(card.stage);
  return Math.min(levelTop(card.stage), Math.max(levelFloor(card.stage), p));
}

/** Where the points sit inside the current level, 0..1 (for the bar). */
export function levelProgress(card: Pick<Card, 'stage' | 'points'>): { into: number; size: number; ratio: number } {
  if (card.stage === 0) return { into: 0, size: POINTS.perLevel, ratio: 0 };
  const floor = levelFloor(card.stage);
  const size = levelTop(card.stage) - floor + (card.stage >= 4 ? 0 : 1);
  const into = pointsOf(card) - floor;
  return { into, size, ratio: size ? into / size : 1 };
}

export interface PointsChange { stage: Stage; points: number; delta: number; shield: boolean }

/** Right in a review: +100 (one level up, Mastered stays and fills to 400). New (stage 0) starts at Learning, 0 points. */
export function gainReview(card: Pick<Card, 'stage' | 'points'>): PointsChange {
  if (card.stage === 0) return { stage: 1, points: 0, delta: 0, shield: false };
  const p = pointsOf(card);
  const points = Math.min(POINTS.max, p + POINTS.reviewRight);
  return { stage: stageFromPoints(points), points, delta: points - p, shield: false };
}

/** A miss (or a Forgot rating): lose `amount`, with the level shield: a loss that would cross below the level's floor
 *  stops at the floor, unless the latest change was already a loss (or a shielded one). Never below Learning 0; New stays New. */
export function losePoints(card: Pick<Card, 'stage' | 'points' | 'lastDelta' | 'lastShield'>, amount: number): PointsChange {
  if (card.stage === 0) return { stage: 0, points: 0, delta: 0, shield: false };
  const p = pointsOf(card);
  const floor = levelFloor(card.stage);
  if (p - amount >= floor) return { stage: card.stage, points: p - amount, delta: -amount, shield: false };
  const lostLast = Boolean(card.lastShield) || (card.lastDelta ?? 0) < 0;
  if (card.stage === 1 || !lostLast) return { stage: card.stage, points: floor, delta: floor - p, shield: true };
  const points = Math.max(0, p - amount);
  return { stage: stageFromPoints(points), points, delta: points - p, shield: false };
}

/** Right outside a review (lesson, practice, game): +10, up to 30 a day per skill, never past the top of the level. */
export function gainExtra(card: Card, now: number): { card: Card; delta: number } {
  if (card.stage === 0 || card.orphaned) return { card, delta: 0 };
  const today = studyDate(now);
  const used = card.extraDate === today ? (card.extraToday ?? 0) : 0;
  const p = pointsOf(card);
  const delta = Math.max(0, Math.min(POINTS.extraRight, POINTS.extraDailyCap - used, levelTop(card.stage) - p));
  if (!delta) return { card, delta: 0 };
  return {
    card: { ...card, points: p + delta, lastDelta: delta, lastShield: false, extraDate: today, extraToday: used + delta, updatedAt: now },
    delta,
  };
}
