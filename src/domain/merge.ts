// Pure merge rules used when pulled rows meet local rows. Returns the row to keep.
import type { SyncedTable } from './model';
/** cards: later lastSeenAt (tie: later updatedAt); answers/activity: remote (no conflicts by design);
 *  lessons: earliest completedAt, best accuracy, perfect = either; achievements, vocabOfDay, freezes: first write wins
 *  (earlier earnedAt/updatedAt; vocabOfDay keeps an action if either has one); bank, overrides, settings: later updatedAt. */
export function merge<T>(table: SyncedTable, local: T | undefined, remote: T): T { void table; void local; void remote; throw new Error('TODO') }
/** Primary key of a row in a table (lessonId, week, date, itemId, id...). */
export function rowKey(table: SyncedTable, row: unknown): string { void table; void row; throw new Error('TODO') }
