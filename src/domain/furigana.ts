// Single switch for furigana display (the next-phase toggle wraps this).
/** Show ruby over a kanji when the learner's meaning card for it is below stage 1 (or absent). */
export function shouldShowFurigana(char: string, kanjiMeaningStage: (char: string) => number): boolean {
  return kanjiMeaningStage(char) < 1;
}
