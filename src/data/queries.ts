// Read hooks over Dexie liveQuery. Panels re-render as soon as data changes.
import type { ActivityRow, AnswerRow, BankRow, Card, Item, LessonRow, SettingsRow, VocabOfDayRow, AchievementRow } from '../domain/model';

export function useSettings(): SettingsRow { throw new Error('TODO') }
export function useCards(): Card[] | undefined { throw new Error('TODO') }
export function useCardMap(): Map<string, Card> | undefined { throw new Error('TODO') }
export function useDueCards(now: number): Card[] | undefined { void now; throw new Error('TODO') }
export function useLessons(): Map<string, LessonRow> | undefined { throw new Error('TODO') }
export function useActivity(): ActivityRow[] | undefined { throw new Error('TODO') }
export function useAnswers(sinceMs: number): AnswerRow[] | undefined { void sinceMs; throw new Error('TODO') }
export function useBank(): BankRow[] | undefined { throw new Error('TODO') }
export function useAchievements(): AchievementRow[] | undefined { throw new Error('TODO') }
export function useVocabOfDayHistory(): VocabOfDayRow[] | undefined { throw new Error('TODO') }

export interface Today { date: string; xp: number; goal: number; goalMet: boolean; streak: number; due: number; newToday: number }
export function useToday(now: number): Today | undefined { void now; throw new Error('TODO') }
/** Total XP (all days) and level info. */
export function useTotalXp(): { xp: number; level: number; progress: number; intoLevel: number; levelSize: number } | undefined { throw new Error('TODO') }
/** Item lookup that also resolves bank:… ids and applies overrides. */
export function useItemResolver(): ((id: string) => Item | undefined) | undefined { throw new Error('TODO') }
