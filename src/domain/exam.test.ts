import { describe, expect, it } from 'vitest';
import n4 from '../../public/content/n4.json';
import n5 from '../../public/content/n5.json';
import { N5_EXAMS } from '../content/exams/n5';
import { findWord } from '../features/exam/exams';
import grammar from '../../public/content/grammar.json';
import { answeredRomaji, bandOf, clock, EXAM_PARTS, optionRomaji, parseStem, prepareQuestion, scorePart, stemRomaji } from './exam';

describe('N5 exam content', () => {
  it.each(N5_EXAMS.map((e, i) => [i + 1, e.vocab!] as const))('exam %i matches the real vocabulary part', (_, qs) => {
    expect(qs).toHaveLength(EXAM_PARTS.n5[0]!.questions);
    const count = (t: string) => qs.filter((q) => q.type === t).length;
    expect(['kanji', 'spelling', 'context', 'paraphrase'].map(count)).toEqual([7, 5, 6, 3]);
  });
  const all = N5_EXAMS.flatMap((e) => e.vocab!);
  it.each(all.map((q) => ['ja' in q ? q.ja : '', q] as const))('%s is well formed', (_, q) => {
    if (!('word' in q)) throw new Error('vocabulary questions name a word');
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
    expect(new Set(all.map((q) => 'word' in q && q.word)).size).toBe(all.length);
  });
});

describe('N5 grammar and reading content', () => {
  const parts = N5_EXAMS.map((e) => e.grammar!);
  it.each(parts.map((p, i) => [i + 1, p] as const))('exam %i matches the real part', (_, qs) => {
    expect(qs).toHaveLength(EXAM_PARTS.n5[1]!.questions);
    const count = (t: string) => qs.filter((q) => q.type === t).length;
    expect(['form', 'order', 'text', 'short', 'medium', 'notice'].map(count)).toEqual([9, 4, 4, 2, 2, 1]);
  });
  const patterns = new Set(grammar.patterns.filter((p) => p.level === 'n5').map((p) => p.id));
  const strip = (r: string) => r.toLowerCase().replace(/[^a-z]/g, '');
  it.each(parts.flat().map((q) => [q.type === 'text' ? `${q.passage.title!.ja} ${q.gap}` : q.ja, q] as const))('%s is well formed', (_, src) => {
    const q = prepareQuestion(src);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.answer]).toBe(src.type === 'order' ? src.order[2] : src.options[0]);
    if ('grammar' in src) expect(patterns.has(src.grammar), src.grammar).toBe(true);
    if (src.type === 'form') { expect(src.ja).toContain('＿＿'); expect(src.r).toContain('___'); }
    if (src.type === 'order') expect(src.ja.includes('◇') && src.r.includes('◇')).toBe(true);
    if (src.type === 'text') expect(q.r).toContain(`［${src.gap}］`);
    expect(answeredRomaji(q)).not.toMatch(/[ぁ-んァ-ヶ◇{}]/);
    expect(strip(answeredRomaji(q)).length).toBeGreaterThan(5);
  });
});

describe('exam rules', () => {
  it('spaces option romaji like the lessons do', () => {
    expect(['は', 'たべませんか', 'たべませんでした', 'つくりたいです', 'して います', 'ひと'].map(optionRomaji)).toEqual(['wa', 'tabemasen ka', 'tabemasen deshita', 'tsukuritai desu', 'shite imasu', 'hito']);
  });
  const src = N5_EXAMS[0]!.vocab![0]!;
  it('mixes options the same way every time and keeps the answer', () => {
    const a = prepareQuestion(src);
    expect(prepareQuestion(src)).toEqual(a);
    expect(a.options[a.answer]).toBe('みず');
  });
  it('hides the romaji of a kanji being read until it is answered', () => {
    expect(stemRomaji(prepareQuestion(src))).toBe('Kono ___ wa tsumetai desu.');
    expect(answeredRomaji(prepareQuestion(src))).toBe('Kono mizu wa tsumetai desu.');
  });
  it('counts unanswered questions as wrong and lists the weakest type first', () => {
    const qs = N5_EXAMS[0]!.vocab!.map((q) => prepareQuestion(q));
    const s = scorePart(qs, qs.map((q) => (q.type === 'context' ? null : q.answer)));
    expect([s.right, s.total]).toEqual([15, 21]);
    expect(s.byType[0]).toEqual({ type: 'context', right: 0, total: 6 });
  });
  it('estimates and formats', () => {
    expect([bandOf(14, 21), bandOf(11, 21), bandOf(10, 21)]).toEqual(['on-track', 'close', 'not-yet']);
    expect([clock(1200), clock(125), clock(-3)]).toEqual(['20:00', '2:05', '0:00']);
  });
});
