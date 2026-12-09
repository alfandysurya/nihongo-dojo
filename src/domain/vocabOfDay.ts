// Vocab of the day pick. Pure: seeded by a hash of the date.
import { hashString, makeRng, pick } from './rng';

export interface VocabPickInput {
  date: string;
  dayIndex: number; // days since epoch of the date
  unlearnedAtLevel: string[]; // word ids at the learner's current level with no cards, not shown in the last 14 days
  unlearnedBank: string[]; // bank item ids with no cards, not shown in the last 14 days
}
/** Always a word you haven't started: every 7th day with unlearned bank items a bank item, else a seeded pick
 *  from the level's unlearned words. (A "most-missed word" day was dropped: it showed words already in review.) */
export function pickVocabOfDay(i: VocabPickInput): string | null {
  const rng = makeRng(hashString(i.date));
  if (i.dayIndex % 7 === 0 && i.unlearnedBank.length) return pick(i.unlearnedBank, rng);
  if (i.unlearnedAtLevel.length) return pick(i.unlearnedAtLevel, rng);
  if (i.unlearnedBank.length) return pick(i.unlearnedBank, rng);
  return null;
}

/** Keep a stored pick for today unless you never acted on it and it is no longer new: it already has review cards
 *  (added some other way, e.g. a skipped word of the day put into review) or it was shown in the last 14 days. */
export function keepStoredPick(row: { wordId: string; action: string }, hasCards: boolean, shownRecently: boolean): boolean {
  return !!row.action || (!hasCards && !shownRecently);
}
