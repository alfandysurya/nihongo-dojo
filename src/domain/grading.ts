// Answer checking. Readings are always compared in hiragana; meanings after normalising.
import type { Kana, Kanji } from '../content/types';

export type ReadingVerdict = 'right' | 'soft-other' | 'soft-near' | 'wrong';

/** toHiragana(NFKC, trim) with long-vowel mark kept, katakana -> hiragana. */
export function normReading(s: string): string { void s; throw new Error('TODO') }
/** Final conversion of a KanaInput value: wanakana.toKana (trailing n -> ん). hasLatin=true when letters remain. */
export function finalizeKanaInput(value: string, script: 'h' | 'k'): { kana: string; hasLatin: boolean } { void value; void script; throw new Error('TODO') }
/** Grade a typed reading. `otherReadings` = other real readings of the kanji -> 'soft-other'.
 *  Differs only by long vowel (う/い/ー vs vowel), small っ or ん -> 'soft-near'. */
export function gradeReading(given: string, accepted: string[], otherReadings?: string[]): ReadingVerdict { void given; void accepted; void otherReadings; throw new Error('TODO') }
/** Lower-case, drop bracketed text, strip punctuation, leading a/an/the and "to ". */
export function normMeaning(s: string): string { void s; throw new Error('TODO') }
/** Split a source gloss into answer meanings: drop brackets, split ';' then ','. */
export function splitGloss(gloss: string): string[] { void gloss; throw new Error('TODO') }
/** Right if it matches any accepted meaning after normMeaning; one typo (Damerau-Levenshtein 1) allowed when length > 4. */
export function gradeMeaning(given: string, accepted: string[]): boolean { void given; void accepted; throw new Error('TODO') }
/** Romaji answer for a kana prompt: standard spelling or variants (si, ti, tu, hu, zi...). */
export function gradeRomaji(given: string, kana: Kana): boolean { void given; void kana; throw new Error('TODO') }
/** Accepted readings when a kanji is asked alone: quizReadings, plus kun stems and stem+okurigana, all hiragana. */
export function acceptedKanjiReadings(k: Kanji): string[] { void k; throw new Error('TODO') }
/** All on/kun readings in hiragana that are NOT accepted (for soft-other). */
export function otherKanjiReadings(k: Kanji): string[] { void k; throw new Error('TODO') }
export function damerauLevenshtein(a: string, b: string): number { void a; void b; throw new Error('TODO') }
