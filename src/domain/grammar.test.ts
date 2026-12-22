import { describe, expect, it } from 'vitest';
import { N5_GRAMMAR } from '../../curated/grammar/n5';
import { chunkText, grammarSpans, romajiLine, sentenceKana, sentenceText } from './grammar';

const water = N5_GRAMMAR[0]!.examples[1]!;

describe('grammar sentences', () => {
  it('builds text, kana and romaji from the same chunks', () => {
    expect(sentenceText(water)).toBe('これは水です。');
    expect(sentenceKana(water)).toBe('これはみずです。');
    expect(romajiLine(water.chunks)).toBe('Kore wa mizu desu.');
  });

  it('colours whole English words only ("is", not the end of "This")', () => {
    const { en } = grammarSpans(water);
    expect(en.map(([a, b]) => water.en.slice(a, b))).toEqual(['This', 'water', 'is']);
  });

  it('every pattern has two examples, a boxed pattern and English matches that exist', () => {
    for (const p of N5_GRAMMAR) {
      expect(p.examples.length, p.id).toBe(2);
      for (const s of p.examples) {
        expect(s.chunks.some((c) => c.main), sentenceText(s)).toBe(true);
        expect(grammarSpans(s).en.length, sentenceText(s)).toBe(s.chunks.filter((c) => c.en).length);
        expect(s.chunks.map(chunkText).every(Boolean)).toBe(true);
      }
    }
  });
});
