// Pure merge rules used when pulled rows meet local rows. Returns the row to keep.
import type { AchievementRow, Card, FreezeRow, LessonRow, SyncedTable, VocabOfDayRow } from './model';

/** cards: later lastSeenAt (tie: later updatedAt); answers/activity: remote (no conflicts by design);
 *  lessons: earliest completedAt, best accuracy, perfect = either; achievements, vocabOfDay, freezes: first write wins
 *  (earlier earnedAt/updatedAt; vocabOfDay keeps an action if either has one); bank, overrides, settings: later updatedAt. */
export function merge<T>(table: SyncedTable, local: T | undefined, remote: T): T {
  if (local === undefined || local === null) return remote;
  switch (table) {
    case 'cards': {
      const l = local as unknown as Card;
      const r = remote as unknown as Card;
      const ls = l.lastSeenAt ?? -1;
      const rs = r.lastSeenAt ?? -1;
      if (ls !== rs) return (ls > rs ? local : remote);
      return l.updatedAt > r.updatedAt ? local : remote;
    }
    case 'answers':
    case 'activity':
      return remote;
    case 'lessons': {
      const l = local as unknown as LessonRow;
      const r = remote as unknown as LessonRow;
      const base = r.completedAt < l.completedAt ? r : l;
      return {
        ...base,
        completedAt: Math.min(l.completedAt, r.completedAt),
        accuracy: Math.max(l.accuracy, r.accuracy),
        perfect: l.perfect || r.perfect,
        updatedAt: Math.max(l.updatedAt, r.updatedAt),
      } as unknown as T;
    }
    case 'achievements': {
      const l = local as unknown as AchievementRow;
      const r = remote as unknown as AchievementRow;
      return r.earnedAt < l.earnedAt ? remote : local;
    }
    case 'freezes': {
      const l = local as unknown as FreezeRow;
      const r = remote as unknown as FreezeRow;
      return r.updatedAt < l.updatedAt ? remote : local;
    }
    case 'vocabOfDay': {
      const l = local as unknown as VocabOfDayRow;
      const r = remote as unknown as VocabOfDayRow;
      const la = l.action !== '';
      const ra = r.action !== '';
      if (la && !ra) return local;
      if (ra && !la) return remote;
      return r.updatedAt < l.updatedAt ? remote : local;
    }
    case 'bank':
    case 'overrides':
    case 'settings': {
      const l = local as unknown as { updatedAt: number };
      const r = remote as unknown as { updatedAt: number };
      return l.updatedAt > r.updatedAt ? local : remote;
    }
  }
}

/** Primary key of a row in a table (lessonId, week, date, itemId, id...). */
export function rowKey(table: SyncedTable, row: unknown): string {
  const r = row as Record<string, unknown>;
  switch (table) {
    case 'lessons': return String(r.lessonId);
    case 'freezes': return String(r.week);
    case 'vocabOfDay': return String(r.date);
    case 'overrides': return String(r.itemId);
    default: return String(r.id);
  }
}
