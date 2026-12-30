// Fixed 5-stage ladder behind a Scheduler interface (FSRS can replace it later).
import type { Card, Facet, Stage } from './model';
import type { Rng } from './rng';
import { POINTS, gainReview, levelFloor, losePoints, pointsOf } from './points';
import { SRS } from './srs.config';
import { DAY_MS, dueCutoff, startOfNextStudyDay, startOfStudyDay } from './time';

export interface Scheduler {
  /** New card for an item facet, at `stage` (default 1), due at the start of the next study day (stage 0: due now). */
  introduce(itemId: string, facet: Facet, now: number, stage?: Stage): Card;
  /** Apply a first-in-session answer. Right: stage+1 (max 4), due = startOfStudyDay(now) + interval (+jitter).
   *  Wrong: lose skill points (domain/points.ts, level shield), min stage 1, lapses+1, due = start of next study day. Updates counters, lastSeenAt, updatedAt. */
  answer(card: Card, correct: boolean, now: number, rng?: Rng): Card;
  /** Raise a card to at least `stage` (used by placement, "Got it", lesson completion). Never lowers. */
  raiseTo(card: Card, stage: Stage, now: number): Card;
}

export function cardId(itemId: string, facet: Facet): string { return `${itemId}#${facet}` }
/** The reverse of cardId. Splits at the last '#', because some word ids contain one themselves ("word:A95yiv24#q"). */
export function splitCardId(id: string): { itemId: string; facet: string } {
  const at = id.lastIndexOf('#');
  return at < 0 ? { itemId: id, facet: '' } : { itemId: id.slice(0, at), facet: id.slice(at + 1) };
}

/** dueAt of a card that waits for its lesson: it never comes up in reviews until something raises it. */
export const NOT_SCHEDULED = Number.MAX_SAFE_INTEGER;

function dueFor(stage: Stage, now: number): number {
  return stage === 0 ? now : startOfNextStudyDay(now);
}

export const ladder: Scheduler = {
  introduce(itemId, facet, now, stage = 1) {
    return {
      id: cardId(itemId, facet),
      itemId,
      facet,
      stage,
      points: levelFloor(stage),
      dueAt: dueFor(stage, now),
      lapses: 0,
      correct: 0,
      wrong: 0,
      lastSeenAt: null,
      orphaned: false,
      updatedAt: now,
    };
  },
  answer(card, correct, now, rng) {
    if (correct) {
      const g = gainReview(card);
      const days = SRS.intervalDays[g.stage];
      let interval = days * DAY_MS;
      if (rng && days >= SRS.jitterFromDays) interval = Math.round(interval * (1 + (rng() * 2 - 1) * SRS.jitter));
      return { ...card, stage: g.stage, points: g.points, lastDelta: g.delta, lastShield: false, dueAt: startOfStudyDay(now) + interval, correct: card.correct + 1, lastSeenAt: now, updatedAt: now };
    }
    // A miss costs points, not a whole level: see losePoints (level shield). Back tomorrow either way.
    const l = losePoints(card, POINTS.miss);
    return { ...card, stage: Math.max(1, l.stage) as Stage, points: l.points, lastDelta: l.delta, lastShield: l.shield, dueAt: startOfNextStudyDay(now), lapses: card.lapses + 1, wrong: card.wrong + 1, lastSeenAt: now, updatedAt: now };
  },
  raiseTo(card, stage, now) {
    if (card.stage >= stage) return card;
    return { ...card, stage, points: Math.max(pointsOf(card), levelFloor(stage)), dueAt: startOfStudyDay(now) + SRS.intervalDays[stage] * DAY_MS, updatedAt: now };
  },
};

/** Apply a self rating (1 Forgot .. 5 Mastered) on top of an already-recorded answer. 3 (Okay) changes nothing.
 *  Gentle by design: Forgot takes 50 skill points (with the level shield, due now), Hard keeps the level and brings it back tomorrow.
 *  `missedFrom` = the stage the card had before a miss just recorded in this review (the card passed in is after the miss):
 *  then Forgot/Hard/Okay add nothing on top of the miss, and Good/Mastered mean "it was a slip": the level before the miss
 *  comes back, but the card is still checked again tomorrow. */
export function applyRating(card: Card, r: number, now: number, missedFrom?: Stage, missedPoints?: number): Card {
  if (missedFrom !== undefined) {
    if (r < 4) return card;
    const stage = Math.max(card.stage, missedFrom) as Stage;
    const before = pointsOf(card);
    const points = Math.max(before, missedPoints ?? levelFloor(stage), levelFloor(stage));
    return { ...card, stage, points, lastDelta: points - before, lastShield: false, dueAt: startOfNextStudyDay(now), updatedAt: now };
  }
  switch (r) {
    case 1: {
      const l = losePoints(card, POINTS.forgot);
      return { ...card, stage: Math.max(1, l.stage) as Stage, points: l.points, lastDelta: l.delta, lastShield: l.shield, dueAt: now, lapses: card.lapses + 1, updatedAt: now };
    }
    case 2: return { ...card, dueAt: Math.min(card.dueAt, startOfNextStudyDay(now)), updatedAt: now };
    case 4: {
      const days = Math.max(1, Math.round(SRS.intervalDays[card.stage] * 1.5));
      return { ...card, dueAt: startOfStudyDay(now) + days * DAY_MS, updatedAt: now };
    }
    case 5: return { ...card, stage: 4, points: Math.max(pointsOf(card), levelFloor(4)), dueAt: startOfStudyDay(now) + SRS.intervalDays[4] * DAY_MS, updatedAt: now };
    default: return card;
  }
}

export function isDue(card: Card, now: number): boolean { return !card.orphaned && card.dueAt <= dueCutoff(now) }
/** Is this card served in reviews and counted as due? Write cards only while writing questions are on (they stay stored). */
export function isServed(card: Card, writing: boolean): boolean { return writing || card.facet !== 'write' }
/** Overdue time divided by the card's current interval (higher = more urgent). */
export function overdueRatio(card: Card, now: number): number {
  const days = SRS.intervalDays[card.stage] || 1;
  return (now - card.dueAt) / (days * DAY_MS);
}
/** Today's share of the due cards: the most overdue ones, up to the daily limit less the reviews already done today.
 *  `waiting` = due cards left for another day. The order is total, so answering a card never swaps another one out. */
export function todaysReviews(cards: Card[], now: number, limit: number, doneToday: number): { today: Card[]; waiting: number } {
  const due = cards.filter((c) => isDue(c, now));
  const left = Math.max(0, limit - doneToday);
  if (due.length <= left) return { today: due, waiting: 0 };
  const today = due.map((c) => ({ c, r: overdueRatio(c, now) })).sort((a, b) => b.r - a.r || (a.c.id < b.c.id ? -1 : 1)).slice(0, left).map((x) => x.c);
  return { today, waiting: due.length - left };
}
/** Due cards, most overdue first, with the two facets of one item never back to back (when avoidable). Limit applied. */
export function orderDue(cards: Card[], now: number, limit?: number): Card[] {
  const rest = cards
    .filter((c) => isDue(c, now))
    .map((c) => ({ c, r: overdueRatio(c, now) }))
    .sort((a, b) => b.r - a.r)
    .map((x) => x.c);
  const out: Card[] = [];
  while (rest.length) {
    const last = out[out.length - 1];
    let i = last ? rest.findIndex((c) => c.itemId !== last.itemId) : 0;
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return limit === undefined ? out : out.slice(0, limit);
}
/** Skill strength 0..5 = round(avg stage of cards / 4 * 5), minus 1 when more than a third are overdue. Cards absent count as 0. */
export function skillStrength(cards: Card[], itemCount: number, now: number): number {
  const n = Math.max(itemCount, cards.length);
  if (n === 0 || cards.length === 0) return 0;
  const avg = cards.reduce((s, c) => s + c.stage, 0) / n;
  let strength = Math.round((avg / 4) * 5);
  const overdue = cards.filter((c) => isDue(c, now)).length;
  if (overdue > cards.length / 3) strength -= 1;
  return Math.max(0, Math.min(5, strength));
}
