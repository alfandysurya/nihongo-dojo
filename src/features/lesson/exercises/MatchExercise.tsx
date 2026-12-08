import { useEffect, useImperativeHandle } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { MatchGrid } from '../../../ui/MatchGrid';
import type { ExerciseViewProps } from './types';

export function MatchExercise({ exercise: ex, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'match' }>>) {
  useEffect(() => onCanCheck(false), [onCanCheck]);
  useImperativeHandle(handle, () => ({ check: () => {} }));
  const pairs = ex.pairs.map((p) => ({ id: p.itemId, left: p.left, right: p.right }));
  return (
    <div className="flex min-h-full flex-col gap-4 pt-2">
      <p className="text-lg font-extrabold">Tap the matching pairs</p>
      <div className="mt-auto">
        <MatchGrid pairs={pairs} onDone={(m) => onResult({ correct: m === 0, given: String(m), expected: '0' })} />
      </div>
    </div>
  );
}
