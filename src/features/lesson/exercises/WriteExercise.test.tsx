import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import type { Exercise } from '../../../domain/exercise';
import type { ExerciseHandle } from './types';
import { WriteExercise } from './WriteExercise';

afterEach(cleanup);

type Write = Extract<Exercise, { type: 'write' }>;
const make = (over: Partial<Write> = {}): Write => ({
  type: 'write', key: 'w', cardId: 'kana:h:ni#write', itemId: 'kana:h:ni', facet: 'write', char: 'x', mode: 'stroke', tries: 3,
  strokes: ['M20,30L90,30', 'M20,80L90,80'], prompt: { text: 'x', lang: 'romaji' }, ...over,
});

function setup(exercise: Write) {
  const onResult = vi.fn(), onCanCheck = vi.fn(), handle = createRef<ExerciseHandle>();
  render(<WriteExercise exercise={exercise} locked={false} env={{ getItem: () => undefined, showRuby: () => false }} onResult={onResult} onCanCheck={onCanCheck} handle={handle} />);
  const box = screen.getByRole('img', { name: 'Drawing area' });
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 109, height: 109 }) as DOMRect;
  (box as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
  const draw = (x1: number, y1: number, x2: number, y2: number) => {
    const at = (t: number) => ({ clientX: x1 + (x2 - x1) * t, clientY: y1 + (y2 - y1) * t, pointerId: 1, button: 0 });
    fireEvent(box, new MouseEvent('pointerdown', { bubbles: true, ...at(0) }));
    for (let i = 1; i <= 10; i++) fireEvent(box, new MouseEvent('pointermove', { bubbles: true, ...at(i / 10) }));
    fireEvent(box, new MouseEvent('pointerup', { bubbles: true, ...at(1) }));
  };
  return { onResult, onCanCheck, handle, draw, wrong: () => draw(55, 10, 55, 100) };
}

describe('writing in reviews', () => {
  it('takes right strokes one by one without using tries, and waits for Check', () => {
    const { draw, onResult, onCanCheck, handle } = setup(make());
    expect(screen.getByText('3 tries left')).toBeTruthy();
    draw(20, 30, 90, 30);
    expect(screen.getByText(/Stroke 2 of 2/)).toBeTruthy();
    expect(screen.getByText('3 tries left')).toBeTruthy();
    draw(20, 80, 90, 80);
    expect(onCanCheck).toHaveBeenLastCalledWith(true);
    expect(onResult).not.toHaveBeenCalled();
    handle.current!.check();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ correct: true }));
  });

  it('counts down, stays right with one try left, and is wrong at none, when Check opens early', () => {
    const { wrong, onResult, onCanCheck, handle } = setup(make());
    wrong();
    expect(screen.getByText('2 tries left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    expect(screen.getByText('1 try left')).toBeTruthy();
    expect(onCanCheck).toHaveBeenLastCalledWith(false);
    wrong();
    expect(screen.getByText('No tries left')).toBeTruthy();
    expect(onCanCheck).toHaveBeenLastCalledWith(true);
    expect(onResult).not.toHaveBeenCalled();
    handle.current!.check();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ correct: false }));
  });

  it('with one try left, finishing the strokes still counts as right', () => {
    const { wrong, draw, onResult, handle } = setup(make());
    wrong(); wrong();
    draw(20, 30, 90, 30); draw(20, 80, 90, 80);
    handle.current!.check();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ correct: true }));
  });

  it('with one try, the first wrong stroke makes it wrong', () => {
    const { wrong, onResult, handle } = setup(make({ tries: 1 }));
    expect(screen.getByText('1 try left')).toBeTruthy();
    wrong();
    handle.current!.check();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ correct: false }));
  });

  it('five tries: four wrong strokes still count as right; lessons show no count', () => {
    const { wrong, draw, onResult, handle } = setup(make({ itemId: 'kanji:二', tries: 5 }));
    wrong(); wrong(); wrong(); wrong();
    draw(20, 30, 90, 30); draw(20, 80, 90, 80);
    handle.current!.check();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ correct: true }));
    cleanup();
    setup(make({ tries: undefined }));
    expect(screen.queryByText(/tries left/)).toBeNull();
  });
});
