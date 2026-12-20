import { describe, expect, it } from 'vitest';
import type { Card } from './model';
import { isServed, ladder } from './srs';
import { DAY_MS, startOfStudyDay } from './time';
import { BACKFILL_PER_DAY, planWriteBackfill } from './writeBackfill';

const now = new Date(2026, 11, 20, 15, 0).getTime();
const seen = (id: string, facet: Card['facet'], lastSeenAt: number | null, extra: Partial<Card> = {}): Card =>
  ({ ...ladder.introduce(id, facet, 0, 2), lastSeenAt, updatedAt: lastSeenAt ?? 1, ...extra });
const all = () => true;

describe('write backfill', () => {
  it('creates a stage 0 write card per learned kana (recognize) and kanji (meaning), none for words or reading cards', () => {
    const cards = [seen('kana:h:a', 'recognize', 5), seen('kanji:日', 'meaning', 6), seen('kanji:日', 'reading', 6), seen('word:1', 'meaning', 7), seen('bank:x', 'meaning', 8)];
    const out = planWriteBackfill(cards, all, now);
    expect(out.map((c) => c.id).sort()).toEqual(['kana:h:a#write', 'kanji:日#write']);
    for (const c of out) expect(c).toMatchObject({ facet: 'write', stage: 0, lapses: 0, correct: 0, wrong: 0, lastSeenAt: null, orphaned: false });
  });

  it('spreads 10 per study day from today, earliest learned first', () => {
    const cards = Array.from({ length: 25 }, (_, i) => seen(`kanji:k${String(i).padStart(2, '0')}`, 'meaning', 1000 - i)); // k24 learned first
    const out = planWriteBackfill(cards, all, now);
    expect(out).toHaveLength(25);
    expect(out[0]!.itemId).toBe('kanji:k24');
    const today = startOfStudyDay(now);
    out.forEach((c, i) => expect(c.dueAt).toBe(today + Math.floor(i / BACKFILL_PER_DAY) * DAY_MS));
    expect(out.filter((c) => c.dueAt === today)).toHaveLength(10);
    expect(isServed(out[0]!, true)).toBe(true);
  });

  it('is idempotent and skips items that already have a write card or cannot be written', () => {
    const cards = [seen('kana:h:a', 'recognize', 5), seen('kana:h:i', 'recognize', 6), seen('kanji:日', 'meaning', 7)];
    const first = planWriteBackfill(cards, (id) => id !== 'kanji:日', now);
    expect(first.map((c) => c.itemId)).toEqual(['kana:h:a', 'kana:h:i']);
    expect(planWriteBackfill([...cards, ...first], (id) => id !== 'kanji:日', now)).toEqual([]);
    expect(planWriteBackfill([...cards, seen('kana:h:a', 'write', 9)], all, now).map((c) => c.itemId)).toEqual(['kana:h:i', 'kanji:日']);
  });

  it('skips orphaned items and is deterministic (same ids, same order) for the same cards', () => {
    const cards = [seen('kana:h:a', 'recognize', 5, { orphaned: true }), seen('kana:h:i', 'recognize', 5), seen('kana:h:u', 'recognize', 5)];
    const a = planWriteBackfill(cards, all, now);
    const b = planWriteBackfill([...cards].reverse(), all, now);
    expect(a.map((c) => c.id)).toEqual(['kana:h:i#write', 'kana:h:u#write']);
    expect(b.map((c) => [c.id, c.dueAt])).toEqual(a.map((c) => [c.id, c.dueAt]));
  });
});

describe('isServed', () => {
  it('write cards are served only while writing is on', () => {
    const w = ladder.introduce('kana:h:a', 'write', now, 0);
    expect(isServed(w, true)).toBe(true);
    expect(isServed(w, false)).toBe(false);
    expect(isServed(ladder.introduce('kana:h:a', 'recognize', now, 1), false)).toBe(true);
  });
});
