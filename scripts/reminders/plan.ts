// Pure decisions for the hourly reminder job (send.ts). Kept separate so it can be unit tested.

export interface Sub {
  endpoint: string;
  user_id: string;
  tz: string;
  vocab_hour: number | null;
  review_hour: number | null;
  last_vocab_date: string | null;
  last_review_date: string | null;
}

export interface UserState {
  /** Cards due by the end of the person's day (stage >= 1, not orphaned). */
  dueToday: number;
  /** Word of the day already added or marked known today. */
  vocabDoneToday: boolean;
}

export interface Reminder { kind: 'vocab' | 'review'; title: string; body: string; path: string; tag: string }

/** GitHub's cron can run late, so a reminder may go out up to this many hours after the chosen hour. */
export const LATE_HOURS = 3;

export function localNow(now: Date, tz: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** End of the local day in ms, used as the "due today" cut-off. */
export function endOfLocalDay(now: Date, tz: string): number {
  const { hour } = localNow(now, tz);
  const msLeftInHour = 3_600_000 - (now.getTime() % 3_600_000);
  return now.getTime() + msLeftInHour + (23 - hour) * 3_600_000;
}

const inWindow = (hour: number, target: number | null) => target !== null && hour >= target && hour < target + LATE_HOURS;

export function remindersFor(sub: Sub, state: UserState, now: Date): Reminder[] {
  const { date, hour } = localNow(now, sub.tz);
  const out: Reminder[] = [];
  if (inWindow(hour, sub.vocab_hour) && sub.last_vocab_date !== date && !state.vocabDoneToday) {
    out.push({ kind: 'vocab', title: 'Your word of the day is ready', body: 'Take 30 seconds to meet today’s new word.', path: '', tag: 'vocab-of-day' });
  }
  if (inWindow(hour, sub.review_hour) && sub.last_review_date !== date && state.dueToday > 0) {
    const n = state.dueToday;
    out.push({ kind: 'review', title: `${n} ${n === 1 ? 'review' : 'reviews'} due`, body: 'Review now, right before you’d forget, so it sticks.', path: 'review', tag: 'reviews' });
  }
  return out;
}
