import { describe, expect, it } from 'vitest';
import { averageStage, itemMasteryFromCards, kanaMastery, kanjiMastery } from './mastery';

const get = (m: Record<string, number>) => (id: string) => (id in m ? { stage: m[id] as 0 | 1 | 2 | 3 | 4 } : undefined);

describe('mastery', () => {
  it('averageStage rounds to the nearest stage, halves down', () => {
    expect(averageStage([])).toBe(0);
    expect(averageStage([4, 4, 4])).toBe(4);
    expect(averageStage([4, 4, 3])).toBe(4); // 3.67
    expect(averageStage([4, 4, 2])).toBe(3); // 3.33
    expect(averageStage([4, 4, 0])).toBe(3); // 2.67
    expect(averageStage([2, 3])).toBe(2); // 2.5 -> 2
    expect(averageStage([1, 2])).toBe(1); // 1.5 -> 1
    expect(averageStage([4, 3])).toBe(3); // 3.5 -> 3: Mastered needs more than that
    expect(averageStage([0, 0, 1])).toBe(0);
  });

  it('kanji: average of meaning, reading and write; a missing card is New', () => {
    const k = 'kanji:日';
    expect(kanjiMastery(get({ [`${k}#meaning`]: 4, [`${k}#reading`]: 4 }), k, true)).toBe(3); // 8/3 = 2.67
    expect(kanjiMastery(get({ [`${k}#meaning`]: 4, [`${k}#reading`]: 4, [`${k}#write`]: 4 }), k, true)).toBe(4);
    expect(kanjiMastery(get({ [`${k}#meaning`]: 3, [`${k}#reading`]: 2, [`${k}#write`]: 1 }), k, true)).toBe(2);
    expect(kanjiMastery(get({}), k, true)).toBe(0);
  });

  it('kanji: writing off averages meaning and reading only', () => {
    const k = 'kanji:日';
    expect(kanjiMastery(get({ [`${k}#meaning`]: 4, [`${k}#reading`]: 4 }), k, false)).toBe(4);
    expect(kanjiMastery(get({ [`${k}#meaning`]: 4, [`${k}#reading`]: 4, [`${k}#write`]: 0 }), k, false)).toBe(4);
    expect(kanjiMastery(get({ [`${k}#meaning`]: 3, [`${k}#reading`]: 2 }), k, false)).toBe(2);
  });

  it('kana: recognize and write', () => {
    const a = 'kana:h:a';
    expect(kanaMastery(get({ [`${a}#recognize`]: 4 }), a, true)).toBe(2);
    expect(kanaMastery(get({ [`${a}#recognize`]: 4, [`${a}#write`]: 3 }), a, true)).toBe(3);
    expect(kanaMastery(get({ [`${a}#recognize`]: 4 }), a, false)).toBe(4);
  });

  it('itemMasteryFromCards: kanji and kana average, words take the lowest quiz card', () => {
    expect(itemMasteryFromCards('kanji:日', [{ facet: 'meaning', stage: 4 }, { facet: 'reading', stage: 4 }, { facet: 'write', stage: 1 }], true)).toBe(3);
    expect(itemMasteryFromCards('kanji:日', [{ facet: 'meaning', stage: 4 }, { facet: 'reading', stage: 4 }, { facet: 'write', stage: 1 }], false)).toBe(4);
    expect(itemMasteryFromCards('kana:h:kya', [{ facet: 'recognize', stage: 3 }], true)).toBe(3); // no write card: quiz only
    expect(itemMasteryFromCards('word:1', [{ facet: 'meaning', stage: 3 }, { facet: 'reading', stage: 2 }], true)).toBe(2);
    expect(itemMasteryFromCards('word:1', [], true)).toBe(0);
  });
});
