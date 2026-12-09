import { describe, expect, it } from 'vitest';
import { addDays, dueCutoff, isoWeek, startOfStudyDay, studyDate } from './time';

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('time', () => {
  it('study day rolls over at midnight local', () => {
    expect(studyDate(at(2026, 12, 7, 23, 59))).toBe('2026-12-07');
    expect(studyDate(at(2026, 12, 8, 0, 0))).toBe('2026-12-08');
    expect(studyDate(at(2026, 12, 8, 1, 0))).toBe('2026-12-08');
  });
  it('startOfStudyDay is midnight local', () => {
    expect(startOfStudyDay(at(2026, 12, 8, 0, 30))).toBe(at(2026, 12, 8, 0));
    expect(startOfStudyDay(at(2026, 12, 8, 15))).toBe(at(2026, 12, 8, 0));
  });
  it('addDays crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('isoWeek', () => {
    expect(isoWeek('2026-12-08')).toBe('2026-W50');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(isoWeek('2024-12-30')).toBe('2025-W01');
  });
});

describe('dueCutoff', () => {
  it('opens everything scheduled for today at midnight, even cards stored with the old 04:00 time', () => {
    const justAfterMidnight = new Date(2026, 11, 10, 0, 5).getTime();
    const old4am = new Date(2026, 11, 10, 4, 0).getTime();
    const tomorrow = new Date(2026, 11, 11, 0, 0).getTime();
    expect(old4am <= dueCutoff(justAfterMidnight)).toBe(true);
    expect(tomorrow <= dueCutoff(justAfterMidnight)).toBe(false);
  });
});
