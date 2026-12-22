import { describe, expect, it } from 'vitest';
import { romaji } from './romaji';

describe('romaji', () => {
  it('converts hiragana and katakana', () => {
    expect(romaji('ひ')).toBe('hi');
    expect(romaji('ニチ')).toBe('nichi');
    expect(romaji('ジツ')).toBe('jitsu');
  });
  it('strips okurigana dots and hyphens', () => {
    expect(romaji('た.べる')).toBe('taberu');
    expect(romaji('-さん')).toBe('san');
  });
});

describe('the particle は', () => {
  it('reads wa at the end of set words, and ha or ba everywhere else', () => {
    expect(romaji('じつは')).toBe('jitsuwa');
    expect(romaji('それはいけませんね')).toBe('sorewaikemasenne');
    expect(romaji('はさみ')).toBe('hasami');
    expect(romaji('はは')).toBe('haha');
  });
});

describe('romaji for several readings', () => {
  it('keeps readings apart instead of running them together', () => {
    expect(romaji('いち・いつ・ひと・ひとつ')).toBe('ichi · itsu · hito · hitotsu');
    expect(romaji('イチ・ひと.つ')).toBe('ichi · hitotsu');
  });
});
