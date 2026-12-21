import { describe, expect, it } from 'vitest';
import { applyOverride, bankToItem, splitReadings } from './derive';
import { acceptedKanjiReadings, gradeReading } from '../domain/grading';
import type { BankRow, Item } from '../domain/model';

const row = (over: Partial<BankRow>): BankRow => ({
  id: 'bank:1', type: 'kanji', written: '一', reading: 'イチ・イツ・ひと-・ひと.つ', meanings: ['one'], note: '', example: '', tags: [], source: 'lookup', updatedAt: '', ...over,
} as BankRow);

describe('bank readings', () => {
  it('splits joined readings on ・ , 、 ; / and spaces', () => {
    expect(splitReadings('イチ・イツ・ひと-・ひと.つ')).toEqual(['イチ', 'イツ', 'ひと-', 'ひと.つ']);
    expect(splitReadings('いち, ひと、ひとつ / いつ')).toEqual(['いち', 'ひと', 'ひとつ', 'いつ']);
    expect(splitReadings('')).toEqual([]);
  });
  it('a saved kanji accepts each of its readings, not only the joined string', () => {
    const item = bankToItem(row({})) as Extract<Item, { kind: 'kanji' }>;
    const acc = acceptedKanjiReadings(item.data);
    expect(acc).toEqual(['いち', 'いつ', 'ひと', 'ひとつ']);
    for (const r of ['いち', 'いつ', 'ひと', 'ひとつ']) expect(gradeReading(r, acc)).toBe('right');
  });
  it('a saved word with two readings uses the first as main and accepts both', () => {
    const item = bankToItem(row({ type: 'word', written: '今日', reading: 'きょう・こんにち' })) as Extract<Item, { kind: 'word' }>;
    expect(item.data.reading).toBe('きょう');
    expect(item.data.readings).toEqual(['きょう', 'こんにち']);
    expect(item.data.furigana).toEqual([['今日', 'きょう']]);
  });
  it('a reading override with several readings is split too', () => {
    const item = bankToItem(row({ reading: '' }));
    const o = applyOverride(item, { itemId: 'bank:1', reading: 'いち・ひと', updatedAt: '' } as never) as Extract<Item, { kind: 'kanji' }>;
    expect(o.data.quizReadings).toEqual(['いち', 'ひと']);
  });
});
