// Achievements: a list of predicates over a summary. Adding one = one entry.
export interface AchievementSummary {
  hiraganaBasicAtLeast2: number; // of 46
  hiraganaMastered: number; // of 104
  katakanaMastered: number; // of 104
  streak: number;
  kanjiLearned: number; // both facets at stage >= 1
  kanjiTotal: number; // n5 + n4
  wordsLearned: number; // meaning facet at stage >= 1
  wordsTotal: number;
  n5TestPassed: boolean;
  n4TestPassed: boolean;
  perfectLessons: number;
  bankItems: number;
}
export interface Achievement { id: string; title: string; description: string; icon: string; earned(s: AchievementSummary): boolean }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'hiragana-basic', title: 'Hiragana basics', description: 'All 46 basic hiragana at Familiar or higher', icon: '\u{1F338}', earned: (s) => s.hiraganaBasicAtLeast2 >= 46 },
  { id: 'hiragana-master', title: 'Hiragana master', description: 'All 104 hiragana Mastered', icon: '\u{1F3EF}', earned: (s) => s.hiraganaMastered >= 104 },
  { id: 'katakana-master', title: 'Katakana master', description: 'All 104 katakana Mastered', icon: '\u{1F5FB}', earned: (s) => s.katakanaMastered >= 104 },
  { id: 'streak-7', title: 'One week streak', description: 'Study 7 days in a row', icon: '\u{1F525}', earned: (s) => s.streak >= 7 },
  { id: 'streak-30', title: 'One month streak', description: 'Study 30 days in a row', icon: '\u{1F4AA}', earned: (s) => s.streak >= 30 },
  { id: 'streak-100', title: '100 day streak', description: 'Study 100 days in a row', icon: '\u{1F451}', earned: (s) => s.streak >= 100 },
  { id: 'kanji-50', title: '50 kanji', description: 'Learn 50 kanji (meaning and reading)', icon: '\u{1F4D6}', earned: (s) => s.kanjiLearned >= 50 },
  { id: 'kanji-100', title: '100 kanji', description: 'Learn 100 kanji (meaning and reading)', icon: '\u{1F4DA}', earned: (s) => s.kanjiLearned >= 100 },
  { id: 'kanji-all', title: 'All the kanji', description: 'Learn every N5 and N4 kanji', icon: '\u{1F393}', earned: (s) => s.kanjiTotal > 0 && s.kanjiLearned >= s.kanjiTotal },
  { id: 'words-100', title: '100 words', description: 'Learn 100 words', icon: '\u{1F4AC}', earned: (s) => s.wordsLearned >= 100 },
  { id: 'words-500', title: '500 words', description: 'Learn 500 words', icon: '\u{1F5E3}️', earned: (s) => s.wordsLearned >= 500 },
  { id: 'words-all', title: 'All the words', description: 'Learn every N5 and N4 word', icon: '\u{1F3C6}', earned: (s) => s.wordsTotal > 0 && s.wordsLearned >= s.wordsTotal },
  { id: 'n5-complete', title: 'N5 complete', description: 'Pass the N5 level test', icon: '\u{1F947}', earned: (s) => s.n5TestPassed },
  { id: 'n4-complete', title: 'N4 complete', description: 'Pass the N4 level test', icon: '\u{1F48E}', earned: (s) => s.n4TestPassed },
  { id: 'perfect-10', title: 'Perfectionist', description: 'Finish 10 perfect lessons', icon: '⭐', earned: (s) => s.perfectLessons >= 10 },
  { id: 'bank-25', title: 'Word collector', description: 'Keep 25 items in My bank', icon: '\u{1F516}', earned: (s) => s.bankItems >= 25 },
];
/** Ids newly earned (not in `have`). */
export function newlyEarned(s: AchievementSummary, have: Set<string>): string[] {
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.earned(s)).map((a) => a.id);
}
