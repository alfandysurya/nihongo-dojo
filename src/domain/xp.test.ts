import { describe, expect, it } from 'vitest';
import type { ActivityRow } from './model';
import { countCombos, dayXp, levelFromXp, levelProgress, lessonXp, xpForLevel } from './xp';

const row = (device: string, over: Partial<ActivityRow>): ActivityRow => ({
  id: `2026-12-08:${device}`, date: '2026-12-08', tz: 'UTC', deviceId: device, lessonXp: 0, reviewsCorrect: 0,
  reviews: 0, answered: 0, correct: 0, newItems: 0, updatedAt: 0, ...over,
});

describe('xp', () => {
  it('lessonXp', () => {
    expect(lessonXp({ perfect: false, combos: 0 })).toBe(10);
    expect(lessonXp({ perfect: true, combos: 2 })).toBe(19);
    expect(lessonXp({ perfect: true, combos: 1, isLevelTest: true, firstPass: true })).toBe(50);
    expect(lessonXp({ perfect: true, combos: 1, isLevelTest: true, firstPass: false })).toBe(0);
  });
  it('countCombos', () => {
    expect(countCombos([true, true, true, true, true])).toBe(1);
    expect(countCombos(Array(10).fill(true))).toBe(2);
    expect(countCombos([true, true, true, true, false, true, true, true, true, true])).toBe(1);
    expect(countCombos([])).toBe(0);
  });
  it('dayXp caps review XP at 20 summed across two devices', () => {
    const rows = [row('a', { lessonXp: 12, reviewsCorrect: 15 }), row('b', { lessonXp: 10, reviewsCorrect: 15 })];
    expect(dayXp(rows, false)).toBe(22 + 20);
    expect(dayXp(rows, true)).toBe(22 + 20 + 5);
    expect(dayXp([row('a', { reviewsCorrect: 7 })], false)).toBe(7);
  });
  it('levels', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(1000)).toBe(5);
    expect(levelFromXp(4499)).toBe(9);
    expect(levelFromXp(4500)).toBe(10);
    expect(xpForLevel(10)).toBe(4500);
    for (let l = 1; l < 60; l++) { expect(levelFromXp(xpForLevel(l))).toBe(l); expect(levelFromXp(xpForLevel(l + 1) - 1)).toBe(l) }
  });
  it('levelProgress', () => {
    expect(levelProgress(150)).toEqual({ level: 2, intoLevel: 50, levelSize: 200, progress: 0.25 });
    expect(levelProgress(0).progress).toBe(0);
  });
});
