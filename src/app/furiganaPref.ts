import { createContext, useContext } from 'react';
import { localPref } from './localPref';

/** Furigana (small kana over kanji): always, hidden only in quiz questions, or never. Stored per device. */
export type FuriganaPref = 'always' | 'quiz' | 'never';

export const furiganaPref = localPref<FuriganaPref>(
  'nd-furigana',
  'always',
  (raw) => (raw === 'quiz' || raw === 'never' ? raw : 'always'),
  (v) => v,
);

/** True inside quiz questions (the session player turns it on for every question that is not a study card). */
export const QuizModeContext = createContext(false);

/** Whether ruby should be hidden here, given the saved preference and whether this is a quiz question. */
export function hideFurigana(pref: FuriganaPref, inQuiz: boolean): boolean {
  return pref === 'never' || (pref === 'quiz' && inQuiz);
}

export function useFuriganaHidden(): boolean {
  return hideFurigana(furiganaPref.use(), useContext(QuizModeContext));
}
