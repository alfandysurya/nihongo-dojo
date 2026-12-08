import { describe, expect, it } from 'vitest';
import { pickVocabOfDay, type VocabPickInput } from './vocabOfDay';

const base: VocabPickInput = { date: '2026-12-08', dayIndex: 1, unlearnedAtLevel: ['w1', 'w2', 'w3'], mostMissed30d: 'm', unlearnedBank: ['b1'] };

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
  it('every 4th day picks most missed', () => {
    expect(pickVocabOfDay({ ...base, dayIndex: 8 })).toBe('m');
    expect(['w1', 'w2', 'w3']).toContain(pickVocabOfDay({ ...base, dayIndex: 8, mostMissed30d: null }));
  });
  it('7 beats 4 (day 28) and nothing yields null', () => {
    expect(pickVocabOfDay({ ...base, dayIndex: 28 })).toBe('b1');
    expect(pickVocabOfDay({ ...base, unlearnedAtLevel: [], mostMissed30d: null, unlearnedBank: [] })).toBeNull();
  });
  it('different dates can differ', () => {
    const picks = new Set(Array.from({ length: 20 }, (_, i) => pickVocabOfDay({ ...base, date: `2026-12-${10 + i}`, dayIndex: 1 })));
    expect(picks.size).toBeGreaterThan(1);
  });
});
