// Exercises produced by the session builder and rendered by the lesson player.
// Each type maps to one component in features/lesson/exercises (exerciseRegistry), so grammar types plug in later.
import type { Furi, GrammarPattern, GrammarSentence } from '../content/types';
import type { Facet } from './model';

export interface Prompt {
  text: string;
  lang: 'ja' | 'en' | 'romaji';
  furigana?: Furi[]; // shown when shouldShowFurigana says so
  hint?: string; // e.g. 'suffix', 'katakana', 'reading', 'meaning'
}

interface Base {
  key: string; // unique within a session
  cardId: string | null; // null for intro/match
  itemId: string;
  facet: Facet | null;
}

export type Exercise =
  /** Study card. gotIt: show an "I got it" button (weak-item practice). */
  | (Base & { type: 'intro'; gotIt?: boolean; title?: string })
  /** Pick one of 4 options. */
  | (Base & { type: 'choice'; prompt: Prompt; options: string[]; optionLang: 'ja' | 'en' | 'romaji'; answer: number; ask?: string; romajiOptions?: boolean; note?: AnswerNote })
  /** Type a reading in romaji (auto kana). script picks hiragana/katakana IME. */
  | (Base & { type: 'reading'; prompt: Prompt; script: 'h' | 'k'; accepted: string[]; other: string[] })
  /** Type an English meaning. */
  | (Base & { type: 'meaning'; prompt: Prompt; accepted: string[] })
  /** Kana -> type romaji. */
  | (Base & { type: 'romaji'; prompt: Prompt })
  /** Hear a word (audio only), pick its written form. options are written forms; optionRomaji (words) sits under each. */
  | (Base & { type: 'listen-choice'; audio: string; options: string[]; optionRomaji?: string[]; answer: number; note?: AnswerNote })
  /** Hear a word (audio only), type its reading in romaji (turns into kana). */
  | (Base & { type: 'listen-type'; audio: string; script: 'h' | 'k'; accepted: string[]; other: string[]; note?: AnswerNote })
  /** Draw a kana or kanji stroke by stroke. Prompt never shows the character; reading (kanji) is shown beside the meaning.
   *  tries (reviews): the wrong try that makes the answer wrong, counted down on screen. Unset: the lesson limits, not shown. */
  | (Base & { type: 'write'; char: string; strokes: string[]; prompt: Prompt; reading?: string; mode?: WriteMode; tries?: number })
  /** Grammar study card: how to build the pattern, a tip and examples. */
  | (Base & { type: 'grammar-intro'; pattern: GrammarPattern })
  /** Pick the word that goes in the blank (chunk `blank` of the sentence). why: one line shown with the result.
   *  A word can be asked this way too: then the result shows the word itself. */
  | (Base & { type: 'grammar-fill'; sentence: GrammarSentence; blank: number; options: { f: Furi[]; r: string }[]; answer: number; why: string })
  /** Put the words in order. tiles = chunk indexes in the order shown. */
  | (Base & { type: 'grammar-order'; sentence: GrammarSentence; tiles: number[] })
  /** Read the sentence, pick what it means. */
  | (Base & { type: 'grammar-meaning'; sentence: GrammarSentence; options: string[]; answer: number })
  /** Tap 5 pairs (left ja, right en/romaji). itemId = first pair's item. */
  | (Base & { type: 'match'; pairs: { itemId: string; left: string; right: string }[] });

/** 'stroke': each stroke is checked as it is drawn (lessons, reviews, practice). 'end': draw it all, then Check (the Writing game's other choice). */
export type WriteMode = 'stroke' | 'end';

export type ExerciseType = Exercise['type'];

/** Result reported by an exercise component back to the player. */
export interface ExerciseResult {
  correct: boolean;
  soft?: 'soft-other' | 'soft-near'; // soft: no penalty, one retry
  given: string;
  expected: string;
  /** Romaji of `expected`, for answers the player cannot convert itself (は = wa). */
  expectedRomaji?: string;
}

/** Shown with the result of a choice question so you learn the answer: written form, hiragana reading, meaning. */
export interface AnswerNote { ja: string; reading?: string; en?: string }
