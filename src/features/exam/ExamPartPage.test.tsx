import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const saveExamPart = vi.hoisted(() => vi.fn(async () => ({ xp: 10, newAchievements: ['perfect-10'] })));
vi.mock('../../data/repo', () => ({ saveExamPart }));
vi.mock('../../content/load', () => ({ useContent: () => null }));

import { examRomajiPref } from '../../app/examPref';
import { examQuestions } from './exams';
import ExamPartPage from './ExamPartPage';

const qs = examQuestions('n5', 1, 'vocab')!;
const open = () => render(<MemoryRouter initialEntries={['/exam/n5/1/vocab']}><Routes><Route path="/exam/:level/:exam/:part" element={<ExamPartPage />} /><Route path="/exam/:level" element={<p>home</p>} /></Routes></MemoryRouter>);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const answer = (i: number, right = true) => fireEvent.click(screen.getByRole('group', { name: 'Answers' }).querySelectorAll('button')[right ? qs[i]!.answer : (qs[i]!.answer + 1) % 4]!);

beforeEach(() => { localStorage.clear(); saveExamPart.mockClear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('ExamPartPage', () => {
  it('gives no feedback while answering, then scores the part, with a skipped question as wrong', async () => {
    open();
    answer(0, false);
    expect(document.querySelector('[data-state="wrong"], [data-state="correct"]')).toBeNull();
    tap('Next');
    tap('Skip for now');
    for (let i = 2; i < qs.length; i++) { answer(i); tap('Next'); }
    expect(screen.getByText('1 not answered yet')).toBeTruthy();
    await act(async () => tap('Finish and see results'));
    expect(screen.getByText('19 of 21')).toBeTruthy();
    expect(saveExamPart).toHaveBeenCalledTimes(1);
    expect(saveExamPart).toHaveBeenCalledWith('exam:n5:1:vocab', 19, 21, 20, expect.any(Number));
    expect(localStorage.getItem('nd-exam-runs')).toBe('{}');
    expect(screen.getByText(/Perfectionist/)).toBeTruthy();
  });

  it('saves nothing when no question was answered', async () => {
    open();
    tap(/^Question 1 of/);
    await act(async () => tap('Finish and see results'));
    expect(screen.getByText('No questions answered')).toBeTruthy();
    expect(saveExamPart).not.toHaveBeenCalled();
  });

  it('leaves focus where it is in the quit dialog while the clock ticks', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    open();
    tap('Quit this part');
    const stop = screen.getByRole('button', { name: 'Stop and drop my answers' });
    stop.focus();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(document.activeElement).toBe(stop);
  });

  it('shows romaji only with the easier difficulty, and never the answer', () => {
    open();
    expect(screen.queryByText(/tsumetai/)).toBeNull();
    act(() => examRomajiPref.set(true));
    expect(screen.getByText('Kono ___ wa tsumetai desu.')).toBeTruthy();
  });

  it('keeps the clock running while closed and picks up the answers', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const first = open();
    answer(0); tap('Next');
    first.unmount();
    vi.setSystemTime(Date.now() + 5 * 60_000);
    const second = open();
    expect(screen.getByText('Question 2 of 21')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('15:00');
    second.unmount();
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await act(async () => { open(); });
    expect(saveExamPart).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 of 21')).toBeTruthy();
  });
});
