import { describe, expect, it } from 'vitest';
import type { Card } from '../../domain/model';
import type { ContentIndex } from '../../content/load';
import { upcomingDue, weakestCards, accuracyByFacet, examPace, bestStageByItem, computeCoverage } from './stats';

const card = (itemId: string, stage: 0 | 1 | 2 | 3 | 4, dueAt: number): Card => ({ id: `${itemId}#meaning`, itemId, facet: 'meaning', stage, dueAt, lapses: 0, correct: 0, wrong: 0, lastSeenAt: null, orphaned: false, updatedAt: 0 });
const ans = (cardId: string, correct: boolean, at: number) => ({ id: cardId + at, cardId, at, correct, given: '', expected: '', ms: 0, updatedAt: at });

describe('dashboard stats', () => {
  it('coverage counts grammar, so the exam pace compares like with like', () => {
    const none = { kana: { kana: [] }, n5: { kanji: [], words: [] }, n4: { kanji: [], words: [] } };
    const c = { ...none, grammar: { patterns: [{ id: 'grammar:n5:a', level: 'n5' }, { id: 'grammar:n5:b', level: 'n5' }, { id: 'grammar:n4:c', level: 'n4' }] } } as unknown as ContentIndex;
    const rows = computeCoverage(c, new Map([['grammar:n5:a', 1]])).filter((r) => r.key.endsWith('g'));
    expect(rows.map((r) => [r.label, r.learned, r.total])).toEqual([['N5 grammar', 1, 2], ['N4 grammar', 0, 1]]);
  });

  it('counts only the JLPT word list, not the extra textbook words', () => {
    const level = (ids: string[]) => ({ kanji: [], words: ids.map((id) => ({ id })) });
    const c = { kana: { kana: [] }, n5: level(['word:1', 'word:2', 'word:book:桜:さくら']), n4: level([]), grammar: { patterns: [] } } as never;
    const row = computeCoverage(c, new Map([['word:1', 1], ['word:book:桜:さくら', 1]])).find((r) => r.key === 'n5w');
    expect(row).toMatchObject({ learned: 1, total: 2 });
  });
  it('buckets upcoming reviews by day, overdue into today', () => {
    const D = 86_400_000;
    expect(upcomingDue([card('a', 1, -5), card('b', 1, 10), card('c', 1, D + 1), card('d', 1, 20 * D)], 0, 7)).toEqual([2, 1, 0, 0, 0, 0, 0]);
  });
  it('ranks weakest cards by misses', () => {
    const now = 1e12;
    const w = weakestCards([ans('x#meaning', false, now), ans('x#meaning', false, now), ans('y#reading', false, now), ans('z#reading', true, now)], now);
    expect(w.map((r) => r.cardId)).toEqual(['x#meaning', 'y#reading']);
  });
  it('keeps the whole word id when the id itself contains a #', () => {
    const now = 1e12;
    const misses = [ans('word:A95yiv24#q#reading', false, now)];
    expect(weakestCards(misses, now)[0]).toMatchObject({ itemId: 'word:A95yiv24#q', facet: 'reading' });
    expect(weakestCards(misses, now, 30, 10, { 'word:A95yiv24#q': now })).toEqual([]);
  });
  it('splits accuracy by facet and window', () => {
    const now = 1e12;
    const a = accuracyByFacet([ans('x#meaning', true, now), ans('x#meaning', false, now), ans('y#reading', true, now - 20 * 86_400_000)], now, 7);
    expect(a.meaning).toEqual({ right: 1, total: 2 });
    expect(a.reading.total).toBe(0);
  });
  it('flags pace', () => {
    expect(examPace('2027-01-10', '2026-12-31', 100, []).onPace).toBe(false);
    expect(bestStageByItem([card('a', 1, 0), card('a', 3, 0)]).get('a')).toBe(3);
  });
  it('ignores misses from before "I got it", so the item comes back only after a new miss', () => {
    const now = Date.UTC(2026, 11, 10);
    const got = { x: now - 1000 };
    expect(weakestCards([ans('x#meaning', false, now - 5000)], now, 30, 10, got)).toEqual([]);
    expect(weakestCards([ans('x#meaning', false, now - 5000), ans('x#meaning', false, now)], now, 30, 10, got).map((w) => w.wrong)).toEqual([1]);
  });
});
