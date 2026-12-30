// Read hooks over Dexie liveQuery. Panels re-render as soon as data changes.
import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useContent } from '../content/load';
import type { ActivityRow, AnswerRow, BankRow, Card, Item, LessonRow, SettingsRow, VocabOfDayRow, AchievementRow } from '../domain/model';
import { DEFAULT_SETTINGS } from '../domain/model';
import { writingPref } from '../app/writingPref';
import { dueCutoff, studyDate } from '../domain/time';
import { isServed, todaysReviews } from '../domain/srs';
import { SRS } from '../domain/srs.config';
import { withLearnedLessons } from '../domain/lessonDone';
import { computeStreak } from '../domain/streak';
import { levelProgress } from '../domain/xp';
import { applyOverride, bankToItem, metDates, xpByDate } from './derive';
import { db } from './db';

export function useSettings(): SettingsRow {
  return useLiveQuery(() => db.settings.get('settings'), []) ?? DEFAULT_SETTINGS;
}
/** Logged answers (reviews, lessons, practice, games; kept 90 days) for every card of one item, oldest first. */
export function useItemAnswers(itemId: string): AnswerRow[] | undefined {
  return useLiveQuery(() => db.answers.where('cardId').startsWith(`${itemId}#`).sortBy('at'), [itemId]);
}
export function useCards(): Card[] | undefined {
  return useLiveQuery(() => db.cards.toArray(), []);
}
export function useCardMap(): Map<string, Card> | undefined {
  const cards = useCards();
  return useMemo(() => (cards ? new Map(cards.map((c) => [c.id, c])) : undefined), [cards]);
}
const allDue = (now: number, writing: boolean) => db.cards.where('dueAt').belowOrEqual(dueCutoff(now)).filter((c) => !c.orphaned && isServed(c, writing)).toArray();
/** Due cards within the daily review limit (Settings), and how many wait for another day. */
export async function dueToday(now: number, writing: boolean): Promise<{ today: Card[]; waiting: number }> {
  const date = studyDate(now);
  const [due, activity, settings] = await Promise.all([allDue(now, writing), db.activity.filter((a) => a.date === date).toArray(), db.settings.get('settings')]);
  return todaysReviews(due, now, settings?.reviewsPerDay ?? SRS.reviewsPerDay, activity.reduce((n, a) => n + a.reviews, 0));
}
/** Cards to review now: today's share of the due cards, or every due card with `all` (reviewing one tag). */
export function useDueCards(now: number, all = false): Card[] | undefined {
  const writing = writingPref.use();
  return useLiveQuery(async () => (all ? allDue(now, writing) : (await dueToday(now, writing)).today), [now, writing, all]);
}
export function useLessons(): Map<string, LessonRow> | undefined {
  const rows = useLiveQuery(() => db.lessons.toArray(), []);
  return useMemo(() => (rows ? new Map(rows.map((l) => [l.lessonId, l])) : undefined), [rows]);
}
/** Finished lessons: the saved rows, plus N5 and N4 lessons whose items you had already learned (see domain/lessonDone.ts). */
export function useDoneLessons(): Map<string, LessonRow> | undefined {
  const content = useContent();
  const rows = useLessons();
  const cards = useCards();
  return useMemo(() => (content && rows && cards ? withLearnedLessons(rows, cards, [content.n5, content.n4], content.item) : undefined), [content, rows, cards]);
}
export function useActivity(): ActivityRow[] | undefined {
  return useLiveQuery(() => db.activity.toArray(), []);
}
export function useAnswers(sinceMs: number): AnswerRow[] | undefined {
  return useLiveQuery(() => db.answers.where('at').aboveOrEqual(sinceMs).toArray(), [sinceMs]);
}
export function useBank(): BankRow[] | undefined {
  return useLiveQuery(async () => (await db.bank.toArray()).filter((b) => !b.deletedAt), []);
}
export function useAchievements(): AchievementRow[] | undefined {
  return useLiveQuery(() => db.achievements.toArray(), []);
}
export function useVocabOfDayHistory(): VocabOfDayRow[] | undefined {
  return useLiveQuery(async () => (await db.vocabOfDay.toArray()).sort((a, b) => b.date.localeCompare(a.date)), []);
}

export interface Today { date: string; xp: number; goal: number; goalMet: boolean; streak: number; /** Reviews left in today's share. */ due: number; /** Due reviews over the daily limit. */ waiting: number; newToday: number }
/** Today's totals, summed over every device's activity rows of the study date. */
export function useToday(now: number): Today | undefined {
  const writing = writingPref.use();
  const date = studyDate(now);
  const minute = Math.floor(now / 60_000);
  return useLiveQuery(async () => {
    const [activity, vocab, freezes, settings, reviews] = await Promise.all([
      db.activity.toArray(), db.vocabOfDay.toArray(), db.freezes.toArray(), db.settings.get('settings'),
      dueToday(now, writing),
    ]);
    const goal = (settings ?? DEFAULT_SETTINGS).goal;
    const xpMap = xpByDate(activity, vocab);
    const xp = xpMap.get(date) ?? 0;
    const streak = computeStreak(metDates(xpMap, goal), new Set(freezes.map((f) => f.date)), date);
    const newToday = activity.filter((a) => a.date === date).reduce((s, a) => s + a.newItems, 0);
    return { date, xp, goal, goalMet: xp >= goal, streak, due: reviews.today.length, waiting: reviews.waiting, newToday };
  }, [date, minute, writing]);
}

/** Total XP (all days) and level info. */
export function useTotalXp(): { xp: number; level: number; progress: number; intoLevel: number; levelSize: number } | undefined {
  return useLiveQuery(async () => {
    const [activity, vocab] = await Promise.all([db.activity.toArray(), db.vocabOfDay.toArray()]);
    let xp = 0;
    for (const v of xpByDate(activity, vocab).values()) xp += v;
    const { level, progress, intoLevel, levelSize } = levelProgress(xp);
    return { xp, level, progress, intoLevel, levelSize };
  }, []);
}

/** Item lookup that also resolves bank:… ids and applies overrides. */
export function useItemResolver(): ((id: string) => Item | undefined) | undefined {
  const content = useContent();
  const bank = useLiveQuery(() => db.bank.toArray(), []);
  const overrides = useLiveQuery(() => db.overrides.toArray(), []);
  return useMemo(() => {
    if (!content || !bank || !overrides) return undefined;
    const bankMap = new Map(bank.filter((b) => !b.deletedAt).map((b) => [b.id, b]));
    const ov = new Map(overrides.map((o) => [o.itemId, o]));
    return (id: string): Item | undefined => {
      const b = bankMap.get(id);
      const base = b ? bankToItem(b) : id.startsWith('bank:') ? undefined : content.item(id);
      return base ? applyOverride(base, ov.get(id)) : undefined;
    };
  }, [content, bank, overrides]);
}
