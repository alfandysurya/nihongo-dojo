// The streak is derived: count back from today over days where the goal was met or a freeze covers it.
// Today does not break the streak until it ends.
import { addDays, isoWeek } from './time';

export function computeStreak(metDates: Set<string>, freezeDates: Set<string>, today: string): number {
  const covered = (d: string) => metDates.has(d) || freezeDates.has(d);
  let count = 0;
  let d = today;
  if (covered(d)) count++;
  d = addDays(today, -1);
  while (covered(d)) {
    count++;
    d = addDays(d, -1);
  }
  return count;
}

/** When exactly one day (yesterday) was missed, the streak before it was > 0 and this ISO week has no freeze yet,
 *  return the date to freeze (yesterday), else null. */
export function autoFreezeDate(metDates: Set<string>, freezeDates: Set<string>, freezeWeeks: Set<string>, today: string): string | null {
  const yesterday = addDays(today, -1);
  if (metDates.has(yesterday) || freezeDates.has(yesterday)) return null;
  if (computeStreak(metDates, freezeDates, addDays(today, -2)) <= 0) return null;
  if (freezeWeeks.has(isoWeek(yesterday))) return null;
  return yesterday;
}
