// Fixed 5-stage ladder behind a Scheduler interface (FSRS can replace it later).
import type { Card, Facet, Stage } from './model';
import type { Rng } from './rng';

export interface Scheduler {
  /** New card for an item facet, at `stage` (default 1), due at the start of the next study day (stage 0: due now). */
  introduce(itemId: string, facet: Facet, now: number, stage?: Stage): Card;
  /** Apply a first-in-session answer. Right: stage+1 (max 4), due = startOfStudyDay(now) + interval (+jitter).
   *  Wrong: drop per SRS.drop, min 1, lapses+1, due = start of next study day. Updates counters, lastSeenAt, updatedAt. */
  answer(card: Card, correct: boolean, now: number, rng?: Rng): Card;
  /** Raise a card to at least `stage` (used by placement, "Got it", lesson completion). Never lowers. */
  raiseTo(card: Card, stage: Stage, now: number): Card;
}

export const ladder: Scheduler = {
  introduce() { throw new Error('TODO') },
  answer() { throw new Error('TODO') },
  raiseTo() { throw new Error('TODO') },
};

export function cardId(itemId: string, facet: Facet): string { return `${itemId}#${facet}` }
export function isDue(card: Card, now: number): boolean { void card; void now; throw new Error('TODO') }
/** Overdue time divided by the card's current interval (higher = more urgent). */
export function overdueRatio(card: Card, now: number): number { void card; void now; throw new Error('TODO') }
/** Due cards, most overdue first, with the two facets of one item never back to back. Limit applied. */
export function orderDue(cards: Card[], now: number, limit?: number): Card[] { void cards; void now; void limit; throw new Error('TODO') }
/** Skill strength 0..5 = round(avg stage of cards / 4 * 5), minus 1 when more than a third are overdue. Cards absent count as 0. */
export function skillStrength(cards: Card[], itemCount: number, now: number): number { void cards; void itemCount; void now; throw new Error('TODO') }
