import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, newlyEarned, type AchievementSummary } from './achievements';

const base: AchievementSummary = {
  hiraganaBasicAtLeast2: 0, hiraganaMastered: 0, katakanaMastered: 0, streak: 0, kanjiLearned: 0, kanjiTotal: 365,
  wordsLearned: 0, wordsTotal: 1386, n5TestPassed: false, n4TestPassed: false, perfectLessons: 0, bankItems: 0,
};

describe('achievements', () => {
  it('has the 16 ids with icons', () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([
      'hiragana-basic', 'hiragana-master', 'katakana-master', 'streak-7', 'streak-30', 'streak-100', 'kanji-50', 'kanji-100',
      'kanji-all', 'words-100', 'words-500', 'words-all', 'n5-complete', 'n4-complete', 'perfect-10', 'bank-25',
    ]);
    for (const a of ACHIEVEMENTS) { expect(a.icon).toBeTruthy(); expect(a.title).toBeTruthy(); expect(a.description).toBeTruthy() }
  });
  it('nothing earned at zero', () => { expect(newlyEarned(base, new Set())).toEqual([]) });
  it('thresholds', () => {
    expect(newlyEarned({ ...base, streak: 30 }, new Set())).toEqual(['streak-7', 'streak-30']);
    expect(newlyEarned({ ...base, hiraganaBasicAtLeast2: 46, perfectLessons: 10, bankItems: 25 }, new Set())).toEqual(['hiragana-basic', 'perfect-10', 'bank-25']);
    expect(newlyEarned({ ...base, kanjiLearned: 365 }, new Set())).toEqual(['kanji-50', 'kanji-100', 'kanji-all']);
    expect(newlyEarned({ ...base, wordsLearned: 1386 }, new Set())).toEqual(['words-100', 'words-500', 'words-all']);
    expect(newlyEarned({ ...base, n5TestPassed: true }, new Set())).toEqual(['n5-complete']);
  });
  it('skips already held', () => {
    expect(newlyEarned({ ...base, streak: 7 }, new Set(['streak-7']))).toEqual([]);
  });
});
