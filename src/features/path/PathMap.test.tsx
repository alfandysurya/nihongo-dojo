import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LessonRow } from '../../domain/model';

const lessons = (ids: string[]) => ({ id: 'kana', contentVersion: '1', units: [{ id: 'u1', title: 'Unit 1', skillIds: ['s1'] }], skills: [{ id: 's1', title: 'Vowels', kind: 'kana', unitId: 'u1', lessonIds: ids, itemIds: [] }], lessons: ids.map((id) => ({ id, kind: 'kana', title: `Lesson ${id}`, skillId: 's1', newItemIds: [], itemIds: [] })) });
const empty = { id: 'n5', contentVersion: '1', units: [], skills: [], lessons: [], kanji: [], words: [] };
const base = lessons(['l1', 'l2', 'l3']);
const finished = lessons(['l0']);
const kana = {
  ...base,
  units: [{ id: 'u1', title: 'Unit 1', skillIds: ['s0', 's1'] }],
  skills: [{ ...finished.skills[0]!, id: 's0', title: 'Basics' }, ...base.skills],
  lessons: [...finished.lessons, ...base.lessons],
  kana: [],
};
const grammar = { ...lessons(['g-l1']), id: 'grammar', lessons: [{ id: 'g-l1', kind: 'grammar', title: 'Who you are', skillId: 's1', newItemIds: ['g1', 'g2'], itemIds: [] }] };
const word = (written: string, reading: string, meaning: string) => ({ kind: 'word', data: { written, reading, meaning, meanings: [meaning.toLowerCase()] } });
const words: Record<string, unknown> = {
  w1: word('三', 'さん', 'three'), w2: word('韓国', 'かんこく', 'South Korea, Korea'), w3: word('カード', 'カード', 'card (credit card, etc.)'),
  w4: word('四', 'よん', 'four'), w5: word('七', 'なな', 'seven'),
};
vi.mock('../../content/load', () => ({ useContent: () => ({ kana, n5: empty, n4: { ...empty, id: 'n4' }, grammar, item: (id: string) => words[id], grammarById: new Map([['g1', { meaning: 'X is Y' }], ['g2', { meaning: 'X is not Y' }]]), skillById: new Map() }) }));
vi.mock('../../domain/srs', () => ({ skillStrength: () => 3 }));
vi.mock('../../data/queries', () => ({
  useCards: () => [],
  useDoneLessons: () => new Map<string, LessonRow>(['l0', 'l1'].map((id) => [id, { lessonId: id, completedAt: 1, accuracy: 1, perfect: true, updatedAt: 1 }])),
  useToday: () => ({ date: '2026-12-08', xp: 0, goal: 20, goalMet: false, streak: 0, due: 60, waiting: 90, newToday: 0 }),
}));

import PathMap from './PathMap';

afterEach(cleanup);

describe('PathMap', () => {
  it('shows done, current and locked nodes and the paused-lessons banner', () => {
    render(<MemoryRouter><PathMap /></MemoryRouter>);
    expect(screen.getByLabelText('Lesson l1, completed')).toBeTruthy();
    expect(screen.getByLabelText('Lesson l2, start')).toBeTruthy();
    expect(screen.getByLabelText('Lesson l3, locked')).toBeTruthy();
    expect(screen.getByText(/New lessons are paused/)).toBeTruthy();
    expect([...document.querySelectorAll('[data-line]')].map((l) => l.getAttribute('data-line'))).toEqual(['done', 'done', 'done', 'next']);
    expect(screen.getByRole('button', { name: /Memory strength 0 of 5/ })).toBeTruthy();
  });

  it('the Grammar tab names the patterns of a lesson and has no level test', () => {
    render(<MemoryRouter initialEntries={['/learn?track=grammar']}><PathMap /></MemoryRouter>);
    expect(screen.getByRole('tab', { name: 'Grammar' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('link', { name: 'X is Y, X is not Y, start' })).toBeTruthy();
    expect(screen.queryByText(/level test/)).toBeNull();
  });

  it('folds a finished group and expands it on click', () => {
    render(<MemoryRouter><PathMap /></MemoryRouter>);
    expect(screen.queryByLabelText('Lesson l0, completed')).toBeNull();
    const row = screen.getByRole('button', { name: /Basics/ });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(row);
    expect(screen.getByLabelText('Lesson l0, completed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Basics/ }));
    expect(screen.queryByLabelText('Lesson l0, completed')).toBeNull();
  });

  it('the group you are working on starts open and folds the same way', () => {
    render(<MemoryRouter><PathMap /></MemoryRouter>);
    const row = screen.getByRole('button', { name: /Vowels/ });
    expect(row.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(row);
    expect(row.isConnected).toBe(true); // the same button, so focus and the arrow stay
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByLabelText('Lesson l2, start')).toBeNull();
  });

  it('shows only Japanese beside a word lesson, and romaji and English from the info button', () => {
    const lesson = base.lessons[1]!;
    Object.assign(lesson, { newItemIds: Object.keys(words) });
    try {
      render(<MemoryRouter><PathMap /></MemoryRouter>);
      expect(screen.getByRole('link', { name: 'three, South Korea, card (credit card, etc.), four, seven, start' })).toBeTruthy();
      expect(screen.getByText('韓国')).toBeTruthy();
      expect(screen.queryByText('South Korea')).toBeNull();
      expect(screen.queryByText('kankoku')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /Romaji and meaning/ }));
      expect(screen.getByRole('dialog').textContent).toContain('韓国kankokuSouth Korea');
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      Object.assign(lesson, { newItemIds: [] });
    }
  });
});
