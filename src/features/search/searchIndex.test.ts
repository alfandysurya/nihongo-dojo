import { describe, expect, it } from 'vitest';
import type { Kana, Kanji, Word } from '../../content/types';
import { buildSearchIndex, searchIndex } from './searchIndex';

const kanji = (char: string, primaryMeaning: string, on: string[], kun: string[], meanings = [primaryMeaning]): Kanji => ({
  id: `kanji:${char}`, char, level: 'n5', meanings, primaryMeaning, on, kun, quizReadings: [], strokes: 1, freq: null, wordIds: [],
});
const word = (id: string, written: string, reading: string, meaning: string): Word => ({
  id, level: 'n5', written, reading, forms: [written], readings: [reading], meaning, meanings: [meaning.toLowerCase()],
  kanaOnly: false, affix: '', kanjiIds: [], furigana: [], theme: '',
});
const kana = (id: string, char: string, romaji: string): Kana => ({
  id, char, script: id.split(':')[1] as 'h' | 'k', romaji, alt: [], group: 'basic', row: romaji[0] ?? '', col: 0, twinId: '', lookAlikes: [],
});

const index = buildSearchIndex({
  kanji: [
    kanji('休', 'rest', ['キュウ'], ['やす.む', 'やす.まる', 'やす.める'], ['rest', 'day off']),
    kanji('食', 'eat', ['ショク'], ['た.べる'], ['eat', 'food']),
    kanji('日', 'day', ['ニチ', 'ジツ'], ['ひ', 'か']),
    kanji('森', 'forest', ['シン'], ['もり']),
    kanji('安', 'restful', ['アン'], ['やす.い']),
    kanji('仕', 'arrest', ['シ'], ['つか.える']),
  ],
  words: [
    word('word:taberu', '食べる', 'たべる', 'to eat'),
    word('word:yasumi', '休み', 'やすみ', 'rest, day off'),
  ],
  kana: [kana('kana:h:a', 'あ', 'a'), kana('kana:k:a', 'ア', 'a'), kana('kana:h:ka', 'か', 'ka'), kana('kana:k:ka', 'カ', 'ka'), kana('kana:h:kya', 'きゃ', 'kya')],
});

describe('searchIndex', () => {
  it('finds 休 by romaji reading stem', () => {
    expect(searchIndex(index, 'yasumi').kanji[0]?.char).toBe('休');
  });

  it('finds 休 by English keyword', () => {
    expect(searchIndex(index, 'rest').kanji[0]?.char).toBe('休');
  });

  it('finds 食べる by romaji reading', () => {
    expect(searchIndex(index, 'taberu').words[0]?.written).toBe('食べる');
  });

  it('finds kanji by the character itself and by hiragana kun reading', () => {
    expect(searchIndex(index, '休').kanji[0]?.char).toBe('休');
    expect(searchIndex(index, 'たべる').words[0]?.written).toBe('食べる');
  });

  it('ranks exact matches before prefix and contains matches', () => {
    // "rest": 休 is exact; 安 ("restful") is a prefix; 森 ("forest") and 仕 ("arrest") only contain it, in order.
    const chars = searchIndex(index, 'rest').kanji.map((k) => k.char);
    expect(chars).toEqual(['休', '安', '森', '仕']);
  });

  it('converts katakana on readings from romaji', () => {
    expect(searchIndex(index, 'nichi').kanji.map((k) => k.char)).toContain('日');
  });

  it('finds kana by romaji, and both scripts when they share a romaji', () => {
    expect(searchIndex(index, 'ka').kana.map((k) => k.char)).toEqual(['か', 'カ']);
    expect(searchIndex(index, 'kya').kana.map((k) => k.char)).toEqual(['きゃ']);
  });

  it('returns nothing for an empty or unmatched query', () => {
    expect(searchIndex(index, '   ')).toEqual({ kanji: [], words: [], kana: [] });
    expect(searchIndex(index, 'zzzqqq')).toEqual({ kanji: [], words: [], kana: [] });
  });

  it('caps each section at the limit', () => {
    const many = buildSearchIndex({
      kanji: Array.from({ length: 30 }, (_, i) => kanji(String.fromCodePoint(0x4e00 + i), 'thing', [], [])),
      words: [],
      kana: [],
    });
    expect(searchIndex(many, 'thing').kanji).toHaveLength(20);
  });
});
