import { describe, expect, it } from 'vitest';
import type { Card } from './model';
import { gainExtra, levelProgress, losePoints, pointsOf, stageFromPoints } from './points';
import { ladder } from './srs';
import { DAY_MS } from './time';

const now = Date.UTC(2026, 11, 20, 5);
const card = (stage: 0 | 1 | 2 | 3 | 4, over: Partial<Card> = {}): Card => ({ ...ladder.introduce('kanji:曜', 'reading', now - DAY_MS, stage), ...over });

describe('skill points', () => {
  it('old cards without points start at their level floor; points stay inside the level', () => {
    expect(pointsOf({ stage: 2 })).toBe(100);
    expect(pointsOf({ stage: 4 })).toBe(300);
    expect(pointsOf({ stage: 2, points: 999 })).toBe(199);
    expect(pointsOf({ stage: 0, points: 50 })).toBe(0);
    expect(stageFromPoints(0)).toBe(1);
    expect(stageFromPoints(199)).toBe(2);
    expect(stageFromPoints(400)).toBe(4);
  });
  it('bar progress inside the level', () => {
    expect(levelProgress({ stage: 2, points: 140 })).toMatchObject({ into: 40, size: 100, ratio: 0.4 });
    expect(levelProgress({ stage: 4, points: 400 }).ratio).toBe(1);
  });
  it('level shield: first loss stops at the floor, a second loss in a row drops', () => {
    expect(losePoints({ stage: 2, points: 110 }, 30)).toEqual({ stage: 2, points: 100, delta: -10, shield: true });
    expect(losePoints({ stage: 2, points: 100, lastDelta: -10 }, 30)).toEqual({ stage: 1, points: 70, delta: -30, shield: false });
    expect(losePoints({ stage: 2, points: 100, lastDelta: 100 }, 30)).toMatchObject({ stage: 2, points: 100, shield: true });
  });
  it('extra right answers: +10, 30 a day per skill, never past the top of the level', () => {
    let c = card(2);
    const deltas: number[] = [];
    for (let i = 0; i < 4; i++) { const g = gainExtra(c, now); c = g.card; deltas.push(g.delta) }
    expect(deltas).toEqual([10, 10, 10, 0]);
    expect(c.points).toBe(130);
    expect(gainExtra(c, now + DAY_MS).delta).toBe(10);
    expect(gainExtra(card(2, { points: 195 }), now).delta).toBe(4);
    expect(gainExtra(card(0), now).delta).toBe(0);
  });
});
