// Write cards for items learned before writing had its own card. Pure: the caller reads cards and writes the result.
import type { Card } from './model';
import { ladder } from './srs';
import { DAY_MS, startOfStudyDay } from './time';

/** New write cards per study day when backfilling. */
export const BACKFILL_PER_DAY = 10;

/** Quiz card that says an item was learned: kana recognize, kanji meaning. */
const ANCHOR: Record<'kana' | 'kanji', string> = { kana: 'recognize', kanji: 'meaning' };

/** Stage 0 write cards for every learned kana / kanji that lacks one, due 10 per study day from today, in the order the
 *  items were learned (earliest lastSeenAt, then updatedAt, then id). `canWrite(itemId)`: the item can have a write card
 *  (single kana or kanji, with stroke data). Ids are `${itemId}#write`, so two devices produce the same card; a second run
 *  returns []. */
export function planWriteBackfill(cards: Card[], canWrite: (itemId: string) => boolean, now: number): Card[] {
  const have = new Set(cards.filter((c) => c.facet === 'write').map((c) => c.itemId));
  const todo = cards
    .filter((c) => !c.orphaned && !have.has(c.itemId) && (c.itemId.startsWith('kana:') || c.itemId.startsWith('kanji:')))
    .filter((c) => c.facet === ANCHOR[c.itemId.startsWith('kana:') ? 'kana' : 'kanji'] && canWrite(c.itemId))
    .sort((a, b) => (a.lastSeenAt ?? a.updatedAt) - (b.lastSeenAt ?? b.updatedAt) || a.updatedAt - b.updatedAt || (a.id < b.id ? -1 : 1));
  const today = startOfStudyDay(now);
  return todo.map((c, i) => {
    const day = Math.floor(i / BACKFILL_PER_DAY);
    // +12h so a daylight-saving change cannot push the day boundary onto the wrong date
    const dueAt = startOfStudyDay(today + day * DAY_MS + DAY_MS / 2);
    return { ...ladder.introduce(c.itemId, 'write', now, 0), dueAt };
  });
}
