import type { ComponentType, Ref } from 'react';
import type { Exercise, ExerciseResult, ExerciseType } from '../../../domain/exercise';
import type { Item } from '../../../domain/model';

/** Imperative handle each exercise exposes so the player's Check button can grade it. */
export interface ExerciseHandle { check(): void }

export interface ExerciseEnv {
  getItem: (id: string) => Item | undefined;
  showRuby: (char: string) => boolean;
}

export interface ExerciseViewProps<T extends Exercise = Exercise> {
  exercise: T;
  /** True while feedback is shown: no more input. */
  locked: boolean;
  env: ExerciseEnv;
  onResult: (r: ExerciseResult) => void;
  onCanCheck: (can: boolean) => void;
  handle: Ref<ExerciseHandle>;
}

export type ExerciseRegistry = { [K in ExerciseType]: ComponentType<ExerciseViewProps<Extract<Exercise, { type: K }>>> };
