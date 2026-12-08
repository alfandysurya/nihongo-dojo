// The ONLY place learner data is written. Every write sets updatedAt and enqueues the row in the outbox
// inside the same Dexie transaction, so the sync engine sees every change. Screens call these functions.
import type { Lesson } from '../content/types';
import type { BankRow, Card, OverrideRow, SettingsRow, Stage } from '../domain/model';

export interface AnswerInput { cardId: string; correct: boolean; given: string; expected: string; ms: number }

export interface LessonResult {
  accuracy: number; // first-try right / asked
  perfect: boolean;
  combos: number;
  answers: AnswerInput[]; // first-try answers, logged (cards of new items may not exist yet: logged anyway)
  isLevelTest?: boolean;
  passed?: boolean; // level test only
}

/** Creates cards (stage 1, due tomorrow) for newItemIds facets if absent (never lowers), writes lessons row
 *  (earliest completedAt, best accuracy), adds XP to today's activity row, logs answers. Returns XP earned. */
export async function completeLesson(lesson: Lesson, r: LessonResult, now: number): Promise<{ xp: number; newAchievements: string[] }> { void lesson; void r; void now; throw new Error('TODO') }

/** First-in-session review answer: scheduler.answer, answers log, activity (reviews, reviewsCorrect). */
export async function recordReview(card: Card, a: AnswerInput, now: number): Promise<Card> { void card; void a; void now; throw new Error('TODO') }

/** Practice answer that should only be logged (retries, speed tap): answers log + activity.answered/correct. */
export async function logAnswer(a: AnswerInput, now: number): Promise<void> { void a; void now; throw new Error('TODO') }

/** Mini-game finished: +5 XP (+5 when a new speed-tap best). Returns XP. */
export async function recordMiniGame(game: 'speed-tap' | 'duel', score: number, now: number): Promise<number> { void game; void score; void now; throw new Error('TODO') }

/** Ensure cards exist for the given items' facets at least at `stage` (placement, "Got it", vocab add at 0). */
export async function ensureCards(itemIds: string[], stage: Stage, now: number): Promise<void> { void itemIds; void stage; void now; throw new Error('TODO') }

export async function saveSettings(patch: Partial<SettingsRow>): Promise<void> { void patch; throw new Error('TODO') }

/** Today's vocab of the day row, choosing and storing one on first call of the study day. */
export async function getOrPickVocabOfDay(now: number): Promise<{ date: string; itemId: string | null; action: '' | 'added' | 'known' }> { void now; throw new Error('TODO') }
/** 'added': cards at stage 0 (+5 XP once a day); 'known': cards at stage 2. */
export async function actOnVocabOfDay(action: 'added' | 'known', now: number): Promise<void> { void action; void now; throw new Error('TODO') }

export async function saveBankItem(row: Omit<BankRow, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string }): Promise<string> { void row; throw new Error('TODO') }
export async function deleteBankItem(id: string): Promise<void> { void id; throw new Error('TODO') }
export async function saveOverride(o: Omit<OverrideRow, 'updatedAt' | 'deletedAt'>): Promise<void> { void o; throw new Error('TODO') }

/** On app open: apply auto-freeze if needed (returns true when a freeze was written -> "Streak saved"). */
export async function checkStreakFreeze(now: number): Promise<boolean> { void now; throw new Error('TODO') }
/** After a session: evaluate achievements, store new ones, return their ids. */
export async function checkAchievements(now: number): Promise<string[]> { void now; throw new Error('TODO') }

/** Mark cards whose item no longer exists as orphaned (on contentVersion change). */
export async function reconcileContent(validItemIds: Set<string>, now: number): Promise<void> { void validItemIds; void now; throw new Error('TODO') }
