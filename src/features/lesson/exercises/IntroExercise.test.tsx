import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntroExercise } from './IntroExercise';

vi.mock('../../../ui/KanjiParts', () => ({ KanjiPartsHint: () => null }));

afterEach(cleanup);

const kanji = { id: 'kanji:日', char: '日', level: 'n5', meanings: ['day', 'sun'], primaryMeaning: 'day', on: ['ジツ', 'ニチ'], kun: ['-か', '-び', 'ひ'], quizReadings: ['にち', 'ひ'], strokes: 4, freq: 1, wordIds: ['word:a', 'word:b'] };
const word = (id: string, written: string, reading: string, meaning: string, furigana: [string, string?][]) => ({ kind: 'word', id, data: { id, written, reading, meaning, furigana } });
const items: Record<string, unknown> = {
  'kanji:日': { kind: 'kanji', id: 'kanji:日', data: kanji },
  'word:a': word('word:a', '毎日', 'まいにち', 'every day', [['毎', 'まい'], ['日', 'にち']]),
  'word:b': word('word:b', '明日', 'あした', 'tomorrow', [['明日', 'あした']]),
};
const strokes = { 毎: { strokes: ['M1,1', 'M2,2'] }, 日: { strokes: ['M3,3'] }, 風: { strokes: ['M4,4'] } };
vi.mock('../../kanji/useKanjiStudy', () => ({ useKanjiStudy: () => strokes }));
items['word:c'] = word('word:c', '風', 'かぜ', 'wind, breeze', [['風', 'かぜ']]);
items['word:d'] = word('word:d', '暖かい', 'あたたかい', 'warm', [['暖', 'あたた'], ['かい']]);
const env = { getItem: (id: string) => items[id], showRuby: () => true } as never;

describe('new kanji card', () => {
  it('explains readings in plain words and shows how the kanji reads in each word', () => {
    render(<IntroExercise exercise={{ type: 'intro', key: 'k', itemId: 'kanji:日' } as never} env={env} locked={false} onResult={() => {}} onCanCheck={() => {}} handle={{ current: null }} />);
    expect(screen.getByText('New kanji')).toBeTruthy();
    expect(screen.getByText('Japanese')).toBeTruthy();
    expect(screen.getByText('Chinese')).toBeTruthy();
    expect(screen.queryByText(/-か/)).toBeNull(); // no confusing dash markers
    expect(screen.getByText('special reading', { exact: false })).toBeTruthy();
    expect(screen.getAllByText('にち').some((el) => el.className.includes('text-blue-dark'))).toBe(true);
  });
});

describe('word card', () => {
  const show = (itemId: string) => render(<IntroExercise exercise={{ type: 'intro', key: 'k', itemId, gotIt: true } as never} env={env} locked={false} onResult={() => {}} onCanCheck={() => {}} handle={{ current: null }} />);

  it('a one-kanji word shows the stroke drawing in place of the big character', () => {
    show('word:c');
    expect(screen.getByRole('img', { name: '風 strokes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /stroke order/i })).toBeTruthy();
    expect(screen.queryByText('風')).toBeNull();
  });
  it('a longer word shows one drawing per kanji', () => {
    show('word:a');
    expect(screen.getAllByRole('img', { name: / strokes$/ }).map((e) => e.getAttribute('aria-label'))).toEqual(['毎 strokes', '日 strokes']);
  });
  it('kanji outside the course get no drawing', () => {
    show('word:d');
    expect(screen.queryByRole('img', { name: / strokes$/ })).toBeNull();
  });
});
