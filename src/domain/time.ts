// Study-day helpers. A study day starts at midnight local time (DAY_START_HOUR). All functions take `now` (ms).
export const DAY_START_HOUR = 0; // midnight (Alfandy chose 2026-12-10; was 04:00)
export const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** Local study date 'YYYY-MM-DD' for a moment (shifted back 4 h, so 01:00 counts for yesterday). */
export function studyDate(now: number): string {
  const d = new Date(now - DAY_START_HOUR * 3_600_000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** ms of DAY_START_HOUR local on the study date that contains `now`. */
export function startOfStudyDay(now: number): number {
  const [y, m, d] = parts(studyDate(now));
  return new Date(y, m - 1, d, DAY_START_HOUR, 0, 0, 0).getTime();
}
/** ms of DAY_START_HOUR local on the study day after the one containing `now`. */
export function startOfNextStudyDay(now: number): number {
  const [y, m, d] = parts(studyDate(now));
  return new Date(y, m - 1, d + 1, DAY_START_HOUR, 0, 0, 0).getTime();
}
/** Latest dueAt that counts as due now: everything scheduled for today's study date opens at midnight,
 *  whatever hour it was stored with (cards scheduled before the switch from 04:00 still carry 04:00). */
export function dueCutoff(now: number): number {
  return startOfNextStudyDay(now) - 1;
}
/** 'YYYY-MM-DD' plus n days. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
/** Days since epoch of a date (UTC arithmetic, stable). */
export function dayIndex(date: string): number {
  const [y, m, d] = parts(date);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}
/** ISO week id of a date, e.g. '2026-W50'. */
export function isoWeek(date: string): string {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d));
  const dow = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dow); // Thursday of this week
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((t.getTime() - yearStart) / DAY_MS + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(week)}`;
}
/** The device time zone name. */
export function localTz(): string { return Intl.DateTimeFormat().resolvedOptions().timeZone }
