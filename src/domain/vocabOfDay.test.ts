import { describe, expect, it } from 'vitest';
import { keepStoredPick, pickVocabOfDay, type VocabPickInput } from './vocabOfDay';

const base: VocabPickInput = { date: '2026-12-08', dayIndex: 1, unlearnedAtLevel: ['w1', 'w2', 'w3'], unlearnedBank: ['b1'] };

describe('vocabOfDay', () => {
  it('is deterministic per date and from unlearned', () => {
    const a = pickVocabOfDay(base);
    expect(a).toBe(pickVocabOfDay(base));
    expect(['w1', 'w2', 'w3']).toContain(a);
  });
  it('every 7th day with bank items picks bank', () => {
    expect(pickVocabOfDay({ ...base, dayIndex: 14 })).toBe('b1');
    expect(['w1', 'w2', 'w3']).toContain(pickVocabOfDay({ ...base, dayIndex: 14, unlearnedBank: [] }));
  });
  it('never picks outside the unlearned lists, and nothing yields null', () => {
    for (let d = 0; d < 30; d++) expect(['w1', 'w2', 'w3', 'b1']).toContain(pickVocabOfDay({ ...base, dayIndex: d }));
    expect(pickVocabOfDay({ ...base, unlearnedAtLevel: [], unlearnedBank: [] })).toBeNull();
  });
  it('different dates can differ', () => {
    const picks = new Set(Array.from({ length: 20 }, (_, i) => pickVocabOfDay({ ...base, date: `2026-12-${10 + i}`, dayIndex: 1 })));
    expect(picks.size).toBeGreaterThan(1);
  });
  it('re-picks a stored word that is already in review or was shown recently, unless you acted on it today', () => {
    expect(keepStoredPick({ wordId: 'w', action: '' }, false, false)).toBe(true);
    expect(keepStoredPick({ wordId: 'w', action: '' }, true, false)).toBe(false);
    expect(keepStoredPick({ wordId: 'w', action: '' }, false, true)).toBe(false);
    expect(keepStoredPick({ wordId: 'w', action: 'added' }, true, true)).toBe(true);
  });
});
