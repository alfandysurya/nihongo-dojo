// Shared content types: used by the content pipeline (scripts/) and the app.
// Content is read-only data shipped as JSON. Learner data points at it by id.

export type Level = 'n5' | 'n4';
export type Script = 'h' | 'k';
export type KanaGroup = 'basic' | 'dakuten' | 'combo';

export interface Kana {
  id: string; // kana:h:shi
  char: string;
  script: Script;
  romaji: string; // standard (Hepburn) spelling
  alt: string[]; // accepted romaji variants (si, ti, tu, hu, zi...)
  group: KanaGroup;
  row: string; // gojuon row key: a, k, s, ... or the combo base (ky, sh...)
  col: number; // column in the chart
  twinId: string; // the same sound in the other script
  lookAlikes: string[]; // ids of easily confused kana
}

export interface Kanji {
  id: string; // kanji:曜
  char: string;
  level: Level;
  meanings: string[]; // display, best first
  primaryMeaning: string;
  on: string[]; // katakana
  kun: string[]; // hiragana, with . for okurigana
  quizReadings: string[]; // hiragana, the readings used in this level's words
  strokes: number;
  freq: number | null;
  wordIds: string[];
}

/** One segment of a word: text with an optional reading above it. */
export type Furi = [text: string, ruby?: string];

export interface Word {
  id: string; // word:<guid>
  level: Level;
  written: string; // main form (first form of the source row)
  reading: string; // main reading (kana)
  forms: string[]; // every written form, main first
  readings: string[]; // every accepted reading, main first
  meaning: string; // full gloss, for display
  meanings: string[]; // normalised glosses for answer matching
  kanaOnly: boolean;
  affix: '' | 'prefix' | 'suffix';
  kanjiIds: string[]; // kanji of the main form that exist in content
  furigana: Furi[];
  theme: string;
  /** Set when the main form has a kanji not taught earlier in the path: always show furigana. */
  showFurigana?: boolean;
}

/** Words added from the textbook that are not on the JLPT word lists have ids that start with this. */
export const BOOK_WORD_PREFIX = 'word:book:';

export type LessonKind = 'kana' | 'kanji' | 'vocab' | 'grammar';

export interface Lesson {
  id: string; // lesson:n5:0042
  kind: LessonKind;
  title: string;
  skillId: string;
  newItemIds: string[]; // items introduced (cards created on completion)
  itemIds: string[]; // items asked in the lesson (new + practice)
}

export interface Skill {
  id: string;
  title: string;
  kind: LessonKind;
  unitId: string;
  lessonIds: string[];
  itemIds: string[];
}

export interface Unit {
  id: string;
  title: string;
  skillIds: string[];
}

export interface Track {
  id: 'kana' | 'grammar' | Level;
  contentVersion: string;
  units: Unit[];
  skills: Skill[];
  lessons: Lesson[];
}

export interface KanaContent extends Track {
  id: 'kana';
  kana: Kana[];
  tips: Record<string, string>; // how to tell look-alike pairs apart, keyed by the two chars sorted and joined
}

export interface LevelContent extends Track {
  id: Level;
  kanji: Kanji[];
  words: Word[];
}

/** Words with their own colour in example sentences: verb, particle, adjective. */
export type WordType = 'v' | 'p' | 'a';
/** [jaStart, jaEnd, romajiStart, romajiEnd, type]: character offsets (scripts/content/wordTypes.ts). */
export type TypedSpan = [number, number, number, number, WordType];

/** A word you can tap: [jaStart, jaEnd, word, ...grammar patterns ("n5:te-imasu")]. word = a course word id, a key of
 *  glossary.json, or "p:は" for a particle (scripts/content/sentenceWords.ts). */
export type TapWord = [number, number, string, ...string[]];

/** One word (or fixed ending) of a grammar sentence. */
export interface GrammarChunk {
  f: Furi[];
  r: string; // romaji as spoken: the particle は is "wa"
  en?: string; // the words of the English sentence it stands for
  main?: true; // part of the pattern being taught: boxed in blue
  wrong?: { f: Furi[]; r: string }[]; // it can be the blank of a fill-in question, with these wrong options
}

export interface GrammarSentence {
  en: string;
  c: GrammarChunk[];
  asks?: true; // a question asked by tone alone (no か): it ends in ？, not 。
  order?: true; // can be asked as "put the words in order"
  g?: TypedSpan[]; // its verbs, particles and adjectives
  t?: TapWord[]; // what each word is
  groups?: number[]; // sizes of the parts that may trade places (the last stays last); absent = one fixed order
}

/** One piece of "how to build it": a slot to fill ("noun"), fixed Japanese, or a line break between two ways. */
export type GrammarPart = { slot: string } | { f: Furi[]; r: string } | 'or';

export interface GrammarPattern {
  id: string; // grammar:n5:wa-desu
  level: Level;
  meaning: string;
  parts: GrammarPart[];
  tip: string; // the first sentence stands alone: it is shown with the answer
  forms?: { from: { f: Furi[]; r: string }; to: { f: Furi[]; r: string } }[];
  s: GrammarSentence[];
}

/** Grammar, in Minna no Nihongo order: units = the two books, skills = the book's lessons. */
export interface GrammarContent extends Track {
  id: 'grammar';
  patterns: GrammarPattern[];
}

export interface Manifest {
  contentVersion: string;
  builtAt: string;
  counts: Record<string, number>;
  files: Record<string, string>;
}

/** Lookup entries for My bank (online only shards). */
export interface LookupKanji {
  c: string;
  m: string[];
  on: string[];
  kun: string[];
  s: number;
}
export interface LookupWord {
  w: string;
  r: string;
  g: string[];
}
