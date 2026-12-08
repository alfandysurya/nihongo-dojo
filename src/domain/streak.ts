// The streak is derived: count back from today over days where the goal was met or a freeze covers it.
// Today does not break the streak until it ends.
export function computeStreak(metDates: Set<string>, freezeDates: Set<string>, today: string): number { void metDates; void freezeDates; void today; throw new Error('TODO') }
/** When exactly one day (yesterday) was missed, the streak before it was > 0 and this ISO week has no freeze yet,
 *  return the date to freeze (yesterday), else null. */
export function autoFreezeDate(metDates: Set<string>, freezeDates: Set<string>, freezeWeeks: Set<string>, today: string): string | null { void metDates; void freezeDates; void freezeWeeks; void today; throw new Error('TODO') }
