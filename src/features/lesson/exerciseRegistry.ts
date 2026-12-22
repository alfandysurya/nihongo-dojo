import { ChoiceExercise } from './exercises/ChoiceExercise';
import { IntroExercise } from './exercises/IntroExercise';
import { ListenChoiceExercise, ListenTypeExercise } from './exercises/ListenExercises';
import { MatchExercise } from './exercises/MatchExercise';
import { MeaningExercise, ReadingExercise, RomajiExercise } from './exercises/TextExercises';
import { WriteExercise } from './exercises/WriteExercise';
import { GrammarFill, GrammarIntro, GrammarMeaning, GrammarOrder } from './exercises/GrammarExercises';
import type { ExerciseRegistry } from './exercises/types';

/** Exercise type -> component. Grammar types plug in by adding an entry (and an Exercise union member). */
export const exerciseRegistry: ExerciseRegistry = {
  intro: IntroExercise,
  choice: ChoiceExercise,
  reading: ReadingExercise,
  meaning: MeaningExercise,
  romaji: RomajiExercise,
  'listen-choice': ListenChoiceExercise,
  'listen-type': ListenTypeExercise,
  match: MatchExercise,
  write: WriteExercise,
  'grammar-intro': GrammarIntro,
  'grammar-fill': GrammarFill,
  'grammar-order': GrammarOrder,
  'grammar-meaning': GrammarMeaning,
};
