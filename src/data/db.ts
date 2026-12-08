// Dexie schema and the single transactional write helper. Synced tables hold learner rows; `local` and `outbox` never leave the device.
import Dexie, { type Table } from 'dexie';
import type {
  AchievementRow, ActivityRow, AnswerRow, BankRow, Card, FreezeRow, LessonRow, OverrideRow, SettingsRow, SyncedTable, VocabOfDayRow,
} from '../domain/model';

export interface LocalRow {
  id: 'local';
  deviceId: string;
  cursor: number; // last server seq pulled
  lastServerMs: number;
  generation: number;
  lastBackupAt: number | null;
  lastSyncedAt?: number | null;
}
export interface OutboxRow { table: SyncedTable; key: string }

export const SYNCED_TABLES: SyncedTable[] = [
  'cards', 'lessons', 'activity', 'answers', 'freezes', 'vocabOfDay', 'bank', 'overrides', 'achievements', 'settings',
];

export const KEY_FIELD: Record<SyncedTable, string> = {
  cards: 'id', lessons: 'lessonId', activity: 'id', answers: 'id', freezes: 'week',
  vocabOfDay: 'date', bank: 'id', overrides: 'itemId', achievements: 'id', settings: 'id',
};

export function keyOf(table: SyncedTable, row: unknown): string {
  return String((row as Record<string, unknown>)[KEY_FIELD[table]]);
}

export class DojoDB extends Dexie {
  cards!: Table<Card, string>;
  lessons!: Table<LessonRow, string>;
  activity!: Table<ActivityRow, string>;
  answers!: Table<AnswerRow, string>;
  freezes!: Table<FreezeRow, string>;
  vocabOfDay!: Table<VocabOfDayRow, string>;
  bank!: Table<BankRow, string>;
  overrides!: Table<OverrideRow, string>;
  achievements!: Table<AchievementRow, string>;
  settings!: Table<SettingsRow, string>;
  local!: Table<LocalRow, string>;
  outbox!: Table<OutboxRow, [string, string]>;

  constructor(name = 'nihongo-dojo') {
    super(name);
    this.version(1).stores({
      cards: 'id, itemId, dueAt, stage',
      lessons: 'lessonId',
      activity: 'id, date',
      answers: 'id, at, cardId',
      freezes: 'week',
      vocabOfDay: 'date',
      bank: 'id, type',
      overrides: 'itemId',
      achievements: 'id',
      settings: 'id',
      local: 'id',
      outbox: '[table+key]',
    });
  }

  syncedTable(name: SyncedTable): Table<Record<string, unknown>, string> {
    return this.table(name) as unknown as Table<Record<string, unknown>, string>;
  }
}

export const db = new DojoDB();

export function uuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

/** Reads the local row, creating it (with a device id) on first run. Must run inside a transaction touching `local` for atomicity. */
export async function ensureLocal(): Promise<LocalRow> {
  const have = await db.local.get('local');
  if (have) return have;
  const row: LocalRow = { id: 'local', deviceId: uuid(), cursor: 0, lastServerMs: 0, generation: 0, lastBackupAt: null, lastSyncedAt: null };
  await db.local.put(row);
  try { void navigator.storage?.persist?.(); } catch { /* ignore */ }
  return row;
}

export interface WriteCtx {
  /** updatedAt used by this transaction: max(Date.now(), lastServerMs + 1). */
  stamp: number;
  deviceId: string;
  /** Stamp updatedAt, save, and enqueue in the outbox. Returns the stored row. */
  put<T extends object>(table: SyncedTable, row: T): Promise<T>;
}

/** One Dexie rw transaction over everything; every put also lands in the outbox. */
export async function writeTx<T>(fn: (ctx: WriteCtx) => Promise<T>): Promise<T> {
  return db.transaction('rw', db.tables, async () => {
    const local = await ensureLocal();
    const stamp = Math.max(Date.now(), local.lastServerMs + 1);
    const ctx: WriteCtx = {
      stamp,
      deviceId: local.deviceId,
      async put<R extends object>(table: SyncedTable, row: R): Promise<R> {
        const stamped = { ...row, updatedAt: stamp } as R;
        await db.syncedTable(table).put(stamped as unknown as Record<string, unknown>);
        await db.outbox.put({ table, key: keyOf(table, stamped) });
        return stamped;
      },
    };
    return fn(ctx);
  });
}
