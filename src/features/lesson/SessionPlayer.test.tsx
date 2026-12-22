import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Exercise } from '../../domain/exercise';
import { SessionPlayer } from './SessionPlayer';

vi.mock('../../domain/xp', () => ({ countCombos: (a: boolean[]) => Math.floor(a.filter(Boolean).length / 5) }));

afterEach(cleanup);

const choice = (key: string, answer = 1): Exercise => ({
  type: 'choice', key, cardId: `kanji:${key}#meaning`, itemId: `kanji:${key}`, facet: 'meaning',
  prompt: { text: '日', lang: 'ja' }, options: ['moon', 'sun', 'tree', 'fire'], optionLang: 'en', answer,
});
const env = { getItem: () => undefined, showRuby: () => false };

function setup(exercises: Exercise[], onFinish = vi.fn(async (_s: unknown) => ({ xp: 10 })), onAnswer = vi.fn()) {
  render(<MemoryRouter><SessionPlayer exercises={exercises} env={env} onAnswer={onAnswer} onFinish={onFinish} onQuit={() => {}} onContinue={() => {}} /></MemoryRouter>);
  return { onFinish, onAnswer };
}

describe('SessionPlayer', () => {
  it('right answer shows success banner then summary', async () => {
    const { onFinish, onAnswer } = setup([choice('a')]);
    fireEvent.click(screen.getByText('sun'));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByRole('status').textContent).toContain('!');
    expect(onAnswer).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen.getByText('+10')).toBeTruthy());
    expect(onFinish.mock.calls[0]![0]).toMatchObject({ total: 1, right: 1, perfect: true });
  });

  it('wrong answer shows correct answer, re-queues once, and only the first answer counts', async () => {
    const { onFinish, onAnswer } = setup([choice('a')]);
    fireEvent.click(screen.getByText('moon'));
    fireEvent.keyDown(window, { key: 'Enter' }); // check
    expect(screen.getByRole('alert').textContent).toContain('sun');
    fireEvent.keyDown(window, { key: 'Enter' }); // continue -> requeued copy
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: 'Enter' });
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![0]).toMatchObject({ total: 1, right: 0, perfect: false });
  });

  it('tells the caller about every first try, also when one card is asked twice or the question has no card', () => {
    const onFirstTry = vi.fn(), onAnswer = vi.fn();
    const again = { ...choice('a'), key: 'a2' } as Exercise;
    render(<MemoryRouter><SessionPlayer exercises={[choice('a'), again, { ...choice('b'), cardId: null } as Exercise]} env={env} onAnswer={onAnswer} onFirstTry={onFirstTry} onFinish={() => {}} onQuit={() => {}} onContinue={() => {}} /></MemoryRouter>);
    for (const pick of ['sun', 'moon', 'moon']) {
      fireEvent.click(screen.getByText(pick));
      fireEvent.click(screen.getByRole('button', { name: 'Check' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    }
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onFirstTry.mock.calls.map((c) => c[1])).toEqual([true, false, false]);
  });

  it('counts the questions left, missed ones that come back included, and shows the quit note', () => {
    render(<MemoryRouter><SessionPlayer exercises={[choice('a'), choice('b')]} env={env} headerRight={(n) => `${n} left`} quitNote="Answers so far are saved." onFinish={() => {}} onQuit={() => {}} onContinue={() => {}} /></MemoryRouter>);
    expect(screen.getByText('2 left')).toBeTruthy();
    fireEvent.click(screen.getByText('moon'));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('2 left')).toBeTruthy(); // b, then a again
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByText('sun'));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('1 left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quit session' }));
    expect(screen.getByText('Answers so far are saved.')).toBeTruthy();
  });
});
