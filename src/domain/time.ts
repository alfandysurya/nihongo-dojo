// Study-day helpers. A study day starts at 04:00 local time. All functions take `now` (ms).
export const DAY_START_HOUR = 4;
export const DAY_MS = 86_400_000;

/** Local study date 'YYYY-MM-DD' for a moment (shifted back 4 h, so 01:00 counts for yesterday). */
export function studyDate(now: number): string { void now; throw new Error('TODO') }
/** ms of 04:00 local on the study date that contains `now`. */
export function startOfStudyDay(now: number): number { void now; throw new Error('TODO') }
/** 'YYYY-MM-DD' plus n days. */
export function addDays(date: string, n: number): string { void date; void n; throw new Error('TODO') }
/** ISO week id of a date, e.g. '2026-W50'. */
export function isoWeek(date: string): string { void date; throw new Error('TODO') }
/** The device time zone name. */
export function localTz(): string { return Intl.DateTimeFormat().resolvedOptions().timeZone }
