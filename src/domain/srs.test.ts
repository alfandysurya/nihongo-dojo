import { describe, expect, it } from 'vitest';
import type { Card, Stage } from './model';
import { makeRng } from './rng';
import { SRS } from './srs.config';
import { applyRating, cardId, isDue, ladder, orderDue, overdueRatio, skillStrength, todaysReviews } from './srs';
import { DAY_MS, startOfNextStudyDay, startOfStudyDay } from './time';

const now = new Date(2026, 11, 8, 15, 0).getTime();
const card = (stage: Stage, over: Partial<Card> = {}): Card => ({ ...ladder.introduce('kanji:曜', 'meaning', now - 10 * DAY_MS, stage), ...over });

describe('srs', () => {
  it('introduce: stage 1 due next study day, stage 0 due now', () => {
    const c = ladder.introduce('kana:h:a', 'recognize', now);
    expect(c.id).toBe(cardId('kana:h:a', 'recognize'));
    expect(c.dueAt).toBe(startOfStudyDay(now) + DAY_MS);
    expect(ladder.introduce('x', 'meaning', now, 0).dueAt).toBe(now);
  });
  it('right: stage+1 and interval', () => {
    let c = card(1);
    c = ladder.answer(c, true, now);
    expect(c.stage).toBe(2);
    expect(c.dueAt).toBe(startOfStudyDay(now) + 3 * DAY_MS);
    expect(c.correct).toBe(1);
    expect(c.lastSeenAt).toBe(now);
    c = ladder.answer(ladder.answer(c, true, now), true, now);
    expect(c.stage).toBe(4);
    expect(ladder.answer(c, true, now).stage).toBe(4);
  });
  it('jitter only for >= 7 days and with rng, within 10%', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 50; i++) {
      const c = ladder.answer(card(3), true, now, rng);
      const d = (c.dueAt - startOfStudyDay(now)) / DAY_MS;
      expect(d).toBeGreaterThanOrEqual(30 * 0.9 - 1e-6);
      expect(d).toBeLessThanOrEqual(30 * 1.1 + 1e-6);
    }
    expect(ladder.answer(card(3), true, now).dueAt).toBe(startOfStudyDay(now) + 30 * DAY_MS);
    expect(ladder.answer(card(1), true, now, rng).dueAt).toBe(startOfStudyDay(now) + 3 * DAY_MS);
    const d7 = (ladder.answer(card(2), true, now, rng).dueAt - startOfStudyDay(now)) / DAY_MS;
    expect(d7).toBeGreaterThanOrEqual(7 * 0.9 - 1e-6);
    expect(d7).toBeLessThanOrEqual(7 * 1.1 + 1e-6);
  });
  it('a miss costs 30 points; the level shield keeps the level, a second miss in a row drops it; never below 1', () => {
    const w = ladder.answer(card(4), false, now);
    expect(w).toMatchObject({ stage: 4, points: 300, lastShield: true, lapses: 1, wrong: 1 });
    expect(w.dueAt).toBe(startOfStudyDay(now) + DAY_MS);
    expect(ladder.answer(w, false, now)).toMatchObject({ stage: 3, points: 270, lastDelta: -30, lastShield: false });
    expect(ladder.answer(card(3, { points: 250 }), false, now)).toMatchObject({ stage: 3, points: 220, lastDelta: -30 });
    expect(ladder.answer(card(1), false, now).stage).toBe(1);
    expect(ladder.answer(card(1, { lastDelta: -30 }), false, now)).toMatchObject({ stage: 1, points: 0 });
    expect(ladder.answer(card(0), false, now).stage).toBe(1);
  });
  it('five right then one miss keeps the level', () => {
    let c = card(1);
    for (let i = 0; i < 5; i++) c = ladder.answer(c, true, now);
    expect(c).toMatchObject({ stage: 4, points: 400 });
    expect(ladder.answer(c, false, now)).toMatchObject({ stage: 4, points: 370, lastDelta: -30 });
  });
  it('a right review answer adds 100 points, one level', () => {
    expect(ladder.answer(card(2, { points: 140 }), true, now)).toMatchObject({ stage: 3, points: 240, lastDelta: 100 });
    expect(ladder.answer(card(0), true, now)).toMatchObject({ stage: 1, points: 0 });
  });
  it('raiseTo never lowers', () => {
    expect(ladder.raiseTo(card(3), 2, now).stage).toBe(3);
    expect(ladder.raiseTo(card(1), 2, now).stage).toBe(2);
  });
  it('isDue / overdueRatio', () => {
    const c = card(2, { dueAt: now - 3 * DAY_MS });
    expect(isDue(c, now)).toBe(true);
    expect(isDue({ ...c, orphaned: true }, now)).toBe(false);
    expect(isDue({ ...c, dueAt: now + 1 }, now)).toBe(true); // later today counts: the whole day opens at midnight
    expect(isDue({ ...c, dueAt: startOfNextStudyDay(now) }, now)).toBe(false);
    expect(overdueRatio(c, now)).toBeCloseTo(1);
  });
  it('orderDue: most overdue first, no back-to-back facets of one item when avoidable, limit', () => {
    const mk = (item: string, facet: 'meaning' | 'reading', daysOver: number): Card =>
      ({ ...ladder.introduce(item, facet, now, 2), dueAt: now - daysOver * DAY_MS });
    const cards = [mk('a', 'meaning', 9), mk('a', 'reading', 8), mk('b', 'meaning', 2), mk('c', 'meaning', 1), mk('d', 'meaning', -1)];
    const out = orderDue(cards, now);
    expect(out.map((c) => c.id)).not.toContain('d#meaning');
    expect(out.map((c) => c.id)).toEqual(['a#meaning', 'b#meaning', 'a#reading', 'c#meaning']);
    for (let i = 1; i < out.length; i++) expect(out[i].itemId).not.toBe(out[i - 1].itemId);
    expect(orderDue(cards, now, 2)).toHaveLength(2);
  });
  it('orderDue falls back when unavoidable', () => {
    const a = { ...ladder.introduce('a', 'meaning', now, 2), dueAt: now - DAY_MS };
    const b = { ...ladder.introduce('a', 'reading', now, 2), dueAt: now - DAY_MS };
    expect(orderDue([a, b], now)).toHaveLength(2);
  });
  it('skillStrength', () => {
    const cs = [card(4, { dueAt: now + DAY_MS }), card(4, { id: 'x#meaning', itemId: 'x', dueAt: now + DAY_MS })];
    expect(skillStrength(cs, 2, now)).toBe(5);
    expect(skillStrength(cs, 4, now)).toBe(3); // avg 2 -> 2.5 -> round 3
    expect(skillStrength([], 5, now)).toBe(0);
    const overdue = [card(4, { dueAt: now - 1 }), card(4, { id: 'y#meaning', dueAt: now + DAY_MS })];
    expect(skillStrength(overdue, 2, now)).toBe(4); // 1 of 2 overdue is more than a third
  });
  it('config sanity', () => { expect(SRS.intervalDays[4]).toBe(30) });
});

describe('todaysReviews', () => {
  const now = new Date(2026, 11, 30, 12).getTime();
  const pile = Array.from({ length: 10 }, (_, i) => ({ ...ladder.introduce(`w${i}`, 'meaning', now, 1), dueAt: startOfStudyDay(now) - i * DAY_MS }));
  it('serves the most overdue up to the limit, less what was done today, and counts the rest', () => {
    const r = todaysReviews(pile, now, 6, 2);
    expect(r.today.map((c) => c.itemId)).toEqual(['w9', 'w8', 'w7', 'w6']);
    expect(r.waiting).toBe(6);
    expect(todaysReviews(pile, now, 6, 9)).toEqual({ today: [], waiting: 10 });
    expect(todaysReviews(pile, now, 60, 0).waiting).toBe(0);
  });
  it('keeps serving the same cards while you answer them', () => {
    const first = todaysReviews(pile, now, 4, 0).today.map((c) => c.id);
    const after = todaysReviews(pile.map((c) => (c.id === first[0] ? ladder.answer(c, true, now) : c)), now, 4, 1).today.map((c) => c.id);
    expect(after).toEqual(first.slice(1));
  });
});

describe('applyRating', () => {
  it('1 Forgot: -50 points with the level shield (min 1), due now (shows in today\'s due list), lapses+1', () => {
    expect(applyRating(card(1), 1, now).stage).toBe(1);
    const c = applyRating(card(3, { dueAt: now + 9 * DAY_MS }), 1, now);
    expect(c).toMatchObject({ stage: 3, points: 200, lastShield: true });
    expect(applyRating(c, 1, now)).toMatchObject({ stage: 2, points: 150 });
    expect(applyRating(card(3, { points: 290 }), 1, now)).toMatchObject({ stage: 3, points: 240, lastDelta: -50 });
    expect(c.dueAt).toBe(now);
    expect(c.lapses).toBe(1);
    expect(isDue(c, now)).toBe(true);
    expect(c.updatedAt).toBe(now);
  });
  it('2 Hard: keeps the level, due tomorrow (never later than planned)', () => {
    const c = applyRating(card(3, { dueAt: now + 9 * DAY_MS }), 2, now);
    expect(c.stage).toBe(3);
    expect(c.dueAt).toBe(startOfNextStudyDay(now));
    expect(applyRating(card(1, { dueAt: now }), 2, now).dueAt).toBe(now);
  });
  it('after a miss: Forgot/Hard/Okay add nothing, Good/Mastered restore the level before the miss, due tomorrow', () => {
    const missed = ladder.answer(card(4), false, now);
    expect(applyRating(missed, 1, now, 4)).toBe(missed);
    expect(applyRating(missed, 2, now, 4)).toBe(missed);
    expect(applyRating(missed, 4, now, 4)).toMatchObject({ stage: 4, dueAt: startOfNextStudyDay(now) });
    expect(applyRating(missed, 5, now, 4)).toMatchObject({ stage: 4, dueAt: startOfNextStudyDay(now) });
    expect(applyRating(ladder.answer(card(1), false, now), 4, now, 1).stage).toBe(1);
    const slip = ladder.answer(card(3, { points: 250 }), false, now);
    expect(applyRating(slip, 4, now, 3, 250)).toMatchObject({ stage: 3, points: 250, lastDelta: 30 });
  });
  it('3 Okay: unchanged', () => {
    const c = card(2);
    expect(applyRating(c, 3, now)).toBe(c);
  });
  it('4 Good: same stage, interval x1.5 from start of today, min 1 day', () => {
    expect(applyRating(card(3), 4, now)).toMatchObject({ stage: 3, dueAt: startOfStudyDay(now) + 11 * DAY_MS, updatedAt: now });
    expect(applyRating(card(4), 4, now).dueAt).toBe(startOfStudyDay(now) + 45 * DAY_MS);
    expect(applyRating(card(1), 4, now).dueAt).toBe(startOfStudyDay(now) + 2 * DAY_MS);
  });
  it('5 Mastered: stage 4, due in 30 days', () => {
    const c = applyRating(card(1), 5, now);
    expect(c.stage).toBe(4);
    expect(c.dueAt).toBe(startOfStudyDay(now) + 30 * DAY_MS);
    expect(c.updatedAt).toBe(now);
  });
});
