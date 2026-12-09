import { describe, expect, it } from 'vitest';
import { sentenceRomaji } from './ExampleSentences';

describe('sentenceRomaji', () => {
  it('spaces particles and reads は as wa', () => {
    expect(sentenceRomaji([['私', 'わたし'], ['は'], ['マユコ'], ['と'], ['会', 'あ'], ['う'], ['約束', 'やくそく'], ['を'], ['した。']])).toBe('Watashi wa mayuko to au yakusoku o shita.');
  });
});

describe('sentenceRomaji spacing', () => {
  it('keeps okurigana with its kanji', () => {
    expect(sentenceRomaji([['明', 'あか'], ['るい'], ['色', 'いろ'], ['が'], ['好', 'す'], ['き。']])).toBe('Akarui iro ga suki.');
  });
});
