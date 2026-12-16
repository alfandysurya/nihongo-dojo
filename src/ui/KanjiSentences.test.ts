import { describe, expect, it } from 'vitest';
import { englishTarget, romajiTarget } from './KanjiSentences';

describe('sentence highlights', () => {
  it('finds the romaji of the word holding the kanji', () => {
    expect(romajiTarget([['明日', 'あした'], ['は'], ['雨', 'あめ'], ['です。']], '日', 'Ashita wa ame desu.')).toBe('ashita');
    expect(romajiTarget([['私', 'わたし'], ['は'], ['彼女', 'かのじょ'], ['と'], ['会', 'あ'], ['う。']], '会', 'Watashi wa kanojo to au.')).toBe('au');
    expect(romajiTarget([['彼', 'かれ'], ['は'], ['一', 'いち'], ['日', 'にち'], ['を'], ['遊', 'あそ'], ['んで']], '日', 'Kare wa ichinichi o asonde sugoshita.')).toBe('ichinichi');
  });
  it('finds the English word', () => {
    expect(englishTarget('It will rain tomorrow.', ['tomorrow'])).toBe('tomorrow');
    expect(englishTarget('A big car drew up.', ['big', 'large'])).toBe('big');
    expect(englishTarget('I often run into her.', ['to meet'])).toBe(null);
  });
});
