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
