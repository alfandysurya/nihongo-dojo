import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const words = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `word:${n}`, written: `語${n}`, reading: 'ご', meaning: `meaning ${n}` }));
const kanji = { char: '語', primaryMeaning: 'word', meanings: ['word'], on: ['ゴ'], kun: ['かた.る'], quizReadings: ['ご'], strokes: 14, level: 'n5', wordIds: words.map((w) => w.id) };
const content = { kanjiByChar: new Map([['語', kanji]]), wordById: new Map(words.map((w) => [w.id, w])) };

vi.mock('../../content/load', () => ({ useContent: () => content }));
vi.mock('../../data/queries', () => ({
  useCardMap: () => new Map([['word:7#meaning', { stage: 1 }]]),
  useItemResolver: () => undefined,
}));
vi.mock('../../data/repo', () => ({ saveBankItem: vi.fn() }));
vi.mock('../../app/writingPref', () => ({ writingPref: { use: () => false } }));
vi.mock('../../app/kanjiStory', () => ({ setOwnStory: vi.fn(), useOwnStories: () => ({}) }));
vi.mock('./useOverride', () => ({ useOverride: () => undefined }));
vi.mock('./ItemEditor', () => ({ ItemEditor: () => null }));
vi.mock('../../ui/KanjiStory', () => ({ StoryText: () => null, useKanjiStudy: () => undefined }));
vi.mock('../../ui/KanjiParts', () => ({ KanjiPartsSection: () => null }));
vi.mock('../../ui/KanjiStructure', () => ({ KanjiStructure: () => null }));
vi.mock('../../ui/KanjiSentences', () => ({ KanjiSentences: () => null }));
vi.mock('../../ui/FacetProgress', () => ({ FacetProgress: () => null }));
vi.mock('../../ui/RatingButtons', () => ({ RatingButtons: () => null }));
vi.mock('../../ui/SpeakButton', () => ({ SpeakButton: () => null }));

import KanjiDetail from './KanjiDetail';

describe('KanjiDetail', () => {
  afterEach(cleanup);

  it('shows 5 words, learned first, until "Show all"', () => {
    render(<MemoryRouter><KanjiDetail char="語" /></MemoryRouter>);
    const list = within(screen.getByRole('region', { name: 'Words with this kanji' }));
    expect(list.getAllByRole('listitem')).toHaveLength(5);
    expect(list.getAllByRole('listitem')[0].textContent).toContain('meaning 7');
    const more = screen.getByRole('button', { name: 'Show all 7 words' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    expect(list.getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Show fewer' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('puts Readings before Story', () => {
    render(<MemoryRouter><KanjiDetail char="語" /></MemoryRouter>);
    const readings = screen.getByRole('region', { name: 'Readings' });
    const story = screen.getByRole('region', { name: 'Story' });
    expect(readings.compareDocumentPosition(story) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
