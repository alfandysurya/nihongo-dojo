// Learner data shapes. Pure types: domain/ imports nothing from data/, content loaders or UI.
// Every synced row has updatedAt (ms). Soft deletes use deletedAt.
import type { GrammarPattern, Kana, Kanji, Word } from '../content/types';

/** write: draw a kana or kanji from memory (its own card, so its own stage and schedule). Not a quiz facet: see facetsFor. */
export type Facet = 'recognize' | 'meaning' | 'reading' | 'write';
export type Stage = 0 | 1 | 2 | 3 | 4;

export interface Card {
  id: string; // `${itemId}#${facet}`
  itemId: string;
  facet: Facet;
  stage: Stage;
  dueAt: number; // ms; orphaned cards get Number.MAX_SAFE_INTEGER
  lapses: number;
  correct: number;
  wrong: number;
  lastSeenAt: number | null;
  orphaned: boolean;
  schedulerState?: unknown; // FSRS later
  /** Skill points 0..400, 100 per level from Learning (see domain/points.ts). Absent on old cards: derived from stage. */
  points?: number;
  /** Net points change of the latest answer or rating, and whether the level shield caught a miss. */
  lastDelta?: number;
  lastShield?: boolean;
  /** Points from answers outside reviews today (capped per day): the study date and the total. */
  extraDate?: string;
  extraToday?: number;
  updatedAt: number;
}

export interface LessonRow {
  lessonId: string;
  completedAt: number;
  accuracy: number; // 0..1, best
  perfect: boolean;
  /** The lesson already counted as done (what it teaches was learned) when it was first finished (see domain/lessonDone.ts). */
  known?: boolean;
  updatedAt: number;
}

/** One row per study date per device: raw counts only. Daily totals are summed at read time. */
export interface ActivityRow {
  id: string; // `${date}:${deviceId}`
  date: string; // YYYY-MM-DD study date (day starts at DAY_START_HOUR local, midnight)
  tz: string;
  deviceId: string;
  lessonXp: number; // lessons, perfect bonus, combos, mini-games, level tests
  reviewsCorrect: number; // first-try right review answers (capped to 20 XP per summed day)
  reviews: number;
  answered: number;
  correct: number;
  newItems: number; // items introduced (new cards) today on this device
  updatedAt: number;
}

export interface AnswerRow {
  id: string; // uuid
  cardId: string;
  at: number;
  correct: boolean;
  given: string;
  expected: string;
  ms: number;
  /** Skill points this answer added or took away, where it happened, and whether the level shield caught it. */
  delta?: number;
  src?: 'review' | 'lesson' | 'practice';
  shield?: boolean;
  updatedAt: number;
}

export interface FreezeRow {
  week: string; // ISO week, e.g. 2026-W50
  date: string; // study date it covers
  updatedAt: number;
}

export interface VocabOfDayRow {
  date: string;
  wordId: string; // word:… or bank:…
  action: '' | 'added' | 'known';
  actedAt: number | null;
  updatedAt: number;
}

export interface BankRow {
  id: string; // bank:<uuid>
  type: 'kanji' | 'word';
  written: string;
  reading: string; // kana (for kanji: main readings joined by ・)
  meanings: string[];
  note: string;
  example: string;
  tags: string[]; // lower-case
  source: 'lookup' | 'manual' | 'csv';
  datasetRef: string | null; // e.g. kanji:曜 / word:<guid> when it mirrors a dataset entry
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface OverrideRow {
  itemId: string;
  meanings?: string[];
  reading?: string;
  note?: string;
  example?: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface AchievementRow {
  id: string;
  earnedAt: number;
  updatedAt: number;
}

export interface SettingsRow {
  id: 'settings';
  goal: 10 | 20 | 30 | 50;
  newPerDay: number; // default 15
  reviewsPerDay?: number; // unset (rows saved before the limit existed): SRS.reviewsPerDay
  examDate: string | null; // YYYY-MM-DD
  placementDone: boolean;
  speedTapBest: number;
  lastRecapWeek: string | null;
  updatedAt: number;
}

export const DEFAULT_SETTINGS: SettingsRow = {
  id: 'settings',
  goal: 20,
  newPerDay: 15,
  examDate: null,
  placementDone: false,
  speedTapBest: 0,
  lastRecapWeek: null,
  updatedAt: 0,
};

/** Anything that can be studied. Bank items are shaped as Kanji/Word with ids `bank:<uuid>`. */
export type Item =
  | { kind: 'kana'; id: string; data: Kana }
  | { kind: 'kanji'; id: string; data: Kanji }
  | { kind: 'word'; id: string; data: Word }
  /** Has one card, stored under the 'meaning' facet (so older app versions and backups can hold it). */
  | { kind: 'grammar'; id: string; data: GrammarPattern };

export type SyncedTable =
  | 'cards'
  | 'lessons'
  | 'activity'
  | 'answers'
  | 'freezes'
  | 'vocabOfDay'
  | 'bank'
  | 'overrides'
  | 'achievements'
  | 'settings';
