import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IntroExercise } from './IntroExercise';

vi.mock('../../../ui/KanjiParts', () => ({ KanjiPartsHint: () => null }));

const kanji = { id: 'kanji:日', char: '日', level: 'n5', meanings: ['day', 'sun'], primaryMeaning: 'day', on: ['ジツ', 'ニチ'], kun: ['-か', '-び', 'ひ'], quizReadings: ['にち', 'ひ'], strokes: 4, freq: 1, wordIds: ['word:a', 'word:b'] };
const word = (id: string, written: string, reading: string, meaning: string, furigana: [string, string?][]) => ({ kind: 'word', id, data: { id, written, reading, meaning, furigana } });
const items: Record<string, unknown> = {
  'kanji:日': { kind: 'kanji', id: 'kanji:日', data: kanji },
  'word:a': word('word:a', '毎日', 'まいにち', 'every day', [['毎', 'まい'], ['日', 'にち']]),
  'word:b': word('word:b', '明日', 'あした', 'tomorrow', [['明日', 'あした']]),
};
const env = { getItem: (id: string) => items[id], showRuby: () => true } as never;

describe('new kanji card', () => {
  it('explains readings in plain words and shows how the kanji reads in each word', () => {
    render(<IntroExercise exercise={{ type: 'intro', key: 'k', itemId: 'kanji:日' } as never} env={env} locked={false} onResult={() => {}} onCanCheck={() => {}} handle={{ current: null }} />);
    expect(screen.getByText('New kanji')).toBeTruthy();
    expect(screen.getByText('Japanese reading')).toBeTruthy();
    expect(screen.getByText('Chinese reading')).toBeTruthy();
    expect(screen.queryByText(/-か/)).toBeNull(); // no confusing dash markers
    expect(screen.getByText('Special reading: learn this word as a whole.')).toBeTruthy();
    expect(screen.getByText('reads', { exact: false }).textContent).toContain('にち');
  });
});
