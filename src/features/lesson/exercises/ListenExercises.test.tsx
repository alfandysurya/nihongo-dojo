import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../../domain/exercise';
import { ListenChoiceExercise } from './ListenExercises';
import type { ExerciseHandle } from './types';

const speak = vi.hoisted(() => vi.fn());
vi.mock('../../../ui/speak', () => ({ speak }));

const ex: Extract<Exercise, { type: 'listen-choice' }> = {
  type: 'listen-choice', key: 'k', cardId: 'word:2#reading', itemId: 'word:2', facet: 'reading', audio: 'みず',
  options: ['水', '犬'], optionRomaji: ['mizu', 'inu'], answer: 0,
};
const env = { getItem: () => undefined, showRuby: () => true };

describe('ListenChoiceExercise', () => {
  beforeEach(() => { speak.mockClear(); vi.useFakeTimers(); });
  it('plays once on its own, replays on tap and slowly, and grades the pick', () => {
    const onResult = vi.fn();
    const handle = createRef<ExerciseHandle>();
    render(<ListenChoiceExercise exercise={ex} locked={false} env={env} onResult={onResult} onCanCheck={() => {}} handle={handle} />);
    vi.advanceTimersByTime(400);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith('みず');
    fireEvent.click(screen.getByLabelText('Play the word'));
    expect(speak).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText('Play slowly'));
    expect(speak).toHaveBeenLastCalledWith('みず', 0.5);
    expect(screen.getByText('mizu')).toBeTruthy();
    fireEvent.click(screen.getByText('犬'));
    handle.current?.check();
    expect(onResult).toHaveBeenCalledWith({ correct: false, given: '犬', expected: '水' });
    vi.useRealTimers();
  });
});
