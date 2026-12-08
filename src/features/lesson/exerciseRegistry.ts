import { ChoiceExercise } from './exercises/ChoiceExercise';
import { IntroExercise } from './exercises/IntroExercise';
import { MatchExercise } from './exercises/MatchExercise';
import { MeaningExercise, ReadingExercise, RomajiExercise } from './exercises/TextExercises';
import type { ExerciseRegistry } from './exercises/types';

/** Exercise type -> component. Grammar types plug in by adding an entry (and an Exercise union member). */
export const exerciseRegistry: ExerciseRegistry = {
  intro: IntroExercise,
  choice: ChoiceExercise,
  reading: ReadingExercise,
  meaning: MeaningExercise,
  romaji: RomajiExercise,
  match: MatchExercise,
};
