import { describe, expect, it } from 'vitest';
import n4 from '../../public/content/n4.json';
import n5 from '../../public/content/n5.json';
import { N5_EXAMS } from '../content/exams/n5';
import { findWord } from '../features/exam/exams';
import { bandOf, clock, EXAM_PARTS, parseStem, prepareQuestion, scorePart, stemRomaji } from './exam';

describe('N5 exam content', () => {
  it.each(N5_EXAMS.map((e, i) => [i + 1, e.vocab!] as const))('exam %i matches the real vocabulary part', (_, qs) => {
    expect(qs).toHaveLength(EXAM_PARTS.n5[0]!.questions);
    const count = (t: string) => qs.filter((q) => q.type === t).length;
    expect(['kanji', 'spelling', 'context', 'paraphrase'].map(count)).toEqual([7, 5, 6, 3]);
  });
  const all = N5_EXAMS.flatMap((e) => e.vocab!);
  it.each(all.map((q) => [q.ja, q] as const))('%s is well formed', (_, q) => {
    expect(new Set(q.options).size).toBe(4);
    const { target } = parseStem(q.ja);
    if (q.type === 'context') { expect(target).toBe('gap'); expect(q.r).toContain('___'); }
    else if (q.type === 'paraphrase') { expect(target).toBeNull(); expect(q.optionsR).toHaveLength(4); }
    else {
      expect(q.r).toMatch(/\{[^}]+\}/);
      expect(target && target !== 'gap' && (q.type === 'kanji' ? target.reading : target.written)).toBe(q.options[0]);
    }
    expect(findWord({ n5, n4 } as never, q.word), q.word).toBeTruthy();
  });
  it('never asks the same word twice', () => {
    expect(new Set(all.map((q) => q.word)).size).toBe(all.length);
  });
});

describe('exam rules', () => {
  const src = N5_EXAMS[0]!.vocab![0]!;
  it('mixes options the same way every time and keeps the answer', () => {
    const a = prepareQuestion(src);
    expect(prepareQuestion(src)).toEqual(a);
    expect(a.options[a.answer]).toBe(src.options[0]);
  });
  it('hides the romaji of a kanji being read until it is answered', () => {
    expect(stemRomaji(src)).toBe('Kono ___ wa tsumetai desu.');
    expect(stemRomaji(src, true)).toBe('Kono mizu wa tsumetai desu.');
  });
  it('counts unanswered questions as wrong and lists the weakest type first', () => {
    const qs = N5_EXAMS[0]!.vocab!.map(prepareQuestion);
    const s = scorePart(qs, qs.map((q) => (q.type === 'context' ? null : q.answer)));
    expect([s.right, s.total]).toEqual([15, 21]);
    expect(s.byType[0]).toEqual({ type: 'context', right: 0, total: 6 });
  });
  it('estimates and formats', () => {
    expect([bandOf(14, 21), bandOf(11, 21), bandOf(10, 21)]).toEqual(['on-track', 'close', 'not-yet']);
    expect([clock(1200), clock(125), clock(-3)]).toEqual(['20:00', '2:05', '0:00']);
  });
});
