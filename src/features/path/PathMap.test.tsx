import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { LessonRow } from '../../domain/model';

const lessons = (ids: string[]) => ({ id: 'kana', contentVersion: '1', units: [{ id: 'u1', title: 'Unit 1', skillIds: ['s1'] }], skills: [{ id: 's1', title: 'Vowels', kind: 'kana', unitId: 'u1', lessonIds: ids, itemIds: [] }], lessons: ids.map((id) => ({ id, kind: 'kana', title: `Lesson ${id}`, skillId: 's1', newItemIds: [], itemIds: [] })) });
const empty = { id: 'n5', contentVersion: '1', units: [], skills: [], lessons: [], kanji: [], words: [] };
const kana = { ...lessons(['l1', 'l2', 'l3']), kana: [] };
vi.mock('../../content/load', () => ({ useContent: () => ({ kana, n5: empty, n4: { ...empty, id: 'n4' }, skillById: new Map() }) }));
vi.mock('../../domain/srs', () => ({ skillStrength: () => 3 }));
vi.mock('../../data/queries', () => ({
  useCards: () => [],
  useLessons: () => new Map<string, LessonRow>([['l1', { lessonId: 'l1', completedAt: 1, accuracy: 1, perfect: true, updatedAt: 1 }]]),
  useToday: () => ({ date: '2026-12-08', xp: 0, goal: 20, goalMet: false, streak: 0, due: 150, newToday: 0 }),
}));

import PathMap from './PathMap';

describe('PathMap', () => {
  it('shows done, current and locked nodes and the review-first banner', () => {
    render(<MemoryRouter><PathMap /></MemoryRouter>);
    expect(screen.getByLabelText('Lesson l1, completed')).toBeTruthy();
    expect(screen.getByLabelText('Lesson l2, start')).toBeTruthy();
    expect(screen.getByLabelText('Lesson l3, locked')).toBeTruthy();
    expect(screen.getByText(/Review first/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Memory strength 0 of 5/ })).toBeTruthy();
  });
});
