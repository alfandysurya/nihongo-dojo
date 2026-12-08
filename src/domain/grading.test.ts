import { describe, expect, it } from 'vitest';
import type { Kana, Kanji } from '../content/types';
import {
  acceptedKanjiReadings, damerauLevenshtein, finalizeKanaInput, gradeMeaning, gradeReading, gradeRomaji,
  normMeaning, normReading, otherKanjiReadings, splitGloss,
} from './grading';

const kanji = (o: Partial<Kanji>): Kanji => ({
  id: 'kanji:x', char: 'x', level: 'n5', meanings: [], primaryMeaning: '', on: [], kun: [], quizReadings: [], strokes: 1, freq: null, wordIds: [], ...o,
});

describe('normReading / finalizeKanaInput', () => {
  it('katakana to hiragana keeps ー', () => {
    expect(normReading(' コーヒー ')).toBe('こーひー');
    expect(normReading('ｶﾀｶﾅ')).toBe('かたかな');
  });
  it('trailing n becomes ん', () => {
    expect(finalizeKanaInput('shin', 'h')).toEqual({ kana: 'しん', hasLatin: false });
    expect(finalizeKanaInput('hon', 'h').kana).toBe('ほん');
    expect(finalizeKanaInput('ko-hi-', 'k').kana).toBe('コーヒー');
    expect(finalizeKanaInput('shiq', 'h').hasLatin).toBe(true);
  });
});

describe('gradeReading', () => {
  it('right in either script', () => {
    expect(gradeReading('にほん', ['にほん'])).toBe('right');
    expect(gradeReading('ニホン', ['にほん'])).toBe('right');
  });
  it('じゅう vs じゅー is soft-near', () => {
    expect(gradeReading('じゅー', ['じゅう'])).toBe('soft-near');
    expect(gradeReading('じゅう', ['じゅー'])).toBe('soft-near');
  });
  it('long vowel variants', () => {
    expect(gradeReading('せんせえ', ['せんせい'])).toBe('soft-near');
    expect(gradeReading('おばさん', ['おばあさん'])).toBe('soft-near');
    expect(gradeReading('おおきい', ['おおきい'])).toBe('right');
  });
  it('small っ: kitte -> きって, きて soft', () => {
    expect(finalizeKanaInput('kitte', 'h').kana).toBe('きって');
    expect(gradeReading('きって', ['きって'])).toBe('right');
    expect(gradeReading('きて', ['きって'])).toBe('soft-near');
    expect(gradeReading('きって', ['きて'])).toBe('soft-near');
  });
  it('ん differences', () => {
    expect(gradeReading('せせい', ['せんせい'])).toBe('soft-near');
  });
  it('soft-other and wrong', () => {
    expect(gradeReading('ひ', ['にち'], ['ひ', 'か'])).toBe('soft-other');
    expect(gradeReading('さけ', ['にち'], ['ひ'])).toBe('wrong');
    expect(gradeReading('', ['にち'])).toBe('wrong');
  });
});

describe('meanings', () => {
  it('normMeaning', () => {
    expect(normMeaning('To eat (food)')).toBe('eat');
    expect(normMeaning('The  Cat!')).toBe('cat');
    expect(normMeaning('an apple')).toBe('apple');
    expect(normMeaning('to')).toBe('to');
  });
  it('splitGloss', () => {
    expect(splitGloss('to eat (food); to have, to consume')).toEqual(['to eat', 'to have', 'to consume']);
  });
  it('"to eat" vs "eat"', () => {
    expect(gradeMeaning('eat', ['to eat'])).toBe(true);
    expect(gradeMeaning('to eat', ['eat'])).toBe(true);
  });
  it('one typo only above 4 letters; cat never passes for car', () => {
    expect(gradeMeaning('cat', ['car'])).toBe(false);
    expect(gradeMeaning('ca', ['cat'])).toBe(false);
    expect(gradeMeaning('teh', ['the'])).toBe(false);
    expect(gradeMeaning('mounain', ['mountain'])).toBe(true);
    expect(gradeMeaning('mountian', ['mountain'])).toBe(true);
    expect(gradeMeaning('moutian', ['mountain'])).toBe(false);
    expect(gradeMeaning('', ['mountain'])).toBe(false);
  });
  it('damerauLevenshtein', () => {
    expect(damerauLevenshtein('ab', 'ba')).toBe(1);
    expect(damerauLevenshtein('kitten', 'sitting')).toBe(3);
  });
});

describe('gradeRomaji', () => {
  const shi = { romaji: 'shi', alt: ['si'] } as Kana;
  it('standard and variants', () => {
    expect(gradeRomaji('shi', shi)).toBe(true);
    expect(gradeRomaji(' SI ', shi)).toBe(true);
    expect(gradeRomaji('ci', shi)).toBe(false);
  });
});

describe('kanji readings', () => {
  const k = kanji({ char: '食', on: ['ショク'], kun: ['た.べる', 'く.う'], quizReadings: ['しょく', 'た'] });
  it('accepted includes quiz readings plus kun stem and stem+okurigana', () => {
    const a = acceptedKanjiReadings(k);
    expect(a).toEqual(expect.arrayContaining(['しょく', 'た', 'たべる']));
    expect(a).not.toContain('く');
  });
  it('other is the rest', () => {
    const o = otherKanjiReadings(k);
    expect(o).toEqual(expect.arrayContaining(['く', 'くう']));
    expect(o).not.toContain('しょく');
    expect(o).not.toContain('た');
  });
  it('on quiz readings in katakana are normalised', () => {
    expect(acceptedKanjiReadings(kanji({ quizReadings: ['ニチ'] }))).toEqual(['にち']);
  });
});
