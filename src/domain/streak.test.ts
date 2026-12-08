import { describe, expect, it } from 'vitest';
import { autoFreezeDate, computeStreak } from './streak';

const S = (...d: string[]) => new Set(d);

describe('streak', () => {
  it('counts consecutive met days including today', () => {
    expect(computeStreak(S('2026-12-06', '2026-12-07', '2026-12-08'), S(), '2026-12-08')).toBe(3);
  });
  it('today not yet met does not break it', () => {
    expect(computeStreak(S('2026-12-06', '2026-12-07'), S(), '2026-12-08')).toBe(2);
  });
  it('a missed yesterday breaks it', () => {
    expect(computeStreak(S('2026-12-05', '2026-12-06'), S(), '2026-12-08')).toBe(0);
  });
  it('a freeze covers a missed day, with today not yet met', () => {
    expect(computeStreak(S('2026-12-05', '2026-12-06', '2026-12-08'), S('2026-12-07'), '2026-12-08')).toBe(4);
    expect(computeStreak(S('2026-12-05', '2026-12-06'), S('2026-12-07'), '2026-12-08')).toBe(3);
  });
  it('autoFreezeDate: one missed day, streak before > 0, week free', () => {
    // 2026-12-08 is Tuesday (W50); yesterday Monday 12-07 same week
    expect(autoFreezeDate(S('2026-12-05', '2026-12-06'), S(), S(), '2026-12-08')).toBe('2026-12-07');
  });
  it('autoFreezeDate: null when week used, two days missed, or yesterday met', () => {
    expect(autoFreezeDate(S('2026-12-05', '2026-12-06'), S(), S('2026-W50'), '2026-12-08')).toBeNull();
    expect(autoFreezeDate(S('2026-12-04'), S(), S(), '2026-12-08')).toBeNull();
    expect(autoFreezeDate(S('2026-12-06', '2026-12-07'), S(), S(), '2026-12-08')).toBeNull();
    expect(autoFreezeDate(S(), S(), S(), '2026-12-08')).toBeNull();
  });
});
