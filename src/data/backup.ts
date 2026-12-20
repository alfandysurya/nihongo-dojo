// Backup export/import and reset. Import and reset start a new generation (see TSD Device sync).
import { z } from 'zod';
import type { SyncedTable } from '../domain/model';
import { db, ensureLocal, keyOf, SYNCED_TABLES } from './db';
import { startNewGeneration } from './sync';

const num = z.number();
const str = z.string();
const nul = <T extends z.ZodType>(t: T) => z.union([t, z.null()]);

const schemas = {
  cards: z.looseObject({
    id: str, itemId: str, facet: z.enum(['recognize', 'meaning', 'reading', 'write']), stage: z.number().int().min(0).max(4), dueAt: num,
    lapses: num, correct: num, wrong: num, lastSeenAt: nul(num), orphaned: z.boolean(), updatedAt: num,
  }),
  lessons: z.looseObject({ lessonId: str, completedAt: num, accuracy: num, perfect: z.boolean(), updatedAt: num }),
  activity: z.looseObject({
    id: str, date: str, tz: str, deviceId: str, lessonXp: num, reviewsCorrect: num, reviews: num, answered: num, correct: num, newItems: num, updatedAt: num,
  }),
  answers: z.looseObject({ id: str, cardId: str, at: num, correct: z.boolean(), given: str, expected: str, ms: num, updatedAt: num }),
  freezes: z.looseObject({ week: str, date: str, updatedAt: num }),
  vocabOfDay: z.looseObject({ date: str, wordId: str, action: z.enum(['', 'added', 'known']), actedAt: nul(num), updatedAt: num }),
  bank: z.looseObject({
    id: str, type: z.enum(['kanji', 'word']), written: str, reading: str, meanings: z.array(str), note: str, example: str, tags: z.array(str),
    source: z.enum(['lookup', 'manual', 'csv']), datasetRef: nul(str), createdAt: num, updatedAt: num, deletedAt: nul(num),
  }),
  overrides: z.looseObject({
    itemId: str, meanings: z.array(str).optional(), reading: str.optional(), note: str.optional(), example: str.optional(), updatedAt: num, deletedAt: nul(num),
  }),
  achievements: z.looseObject({ id: str, earnedAt: num, updatedAt: num }),
  settings: z.looseObject({
    id: z.literal('settings'), goal: num, newPerDay: num, examDate: nul(str), placementDone: z.boolean(), speedTapBest: num, lastRecapWeek: nul(str), updatedAt: num,
  }),
} satisfies Record<SyncedTable, z.ZodType>;

const backupSchema = z.object({
  app: z.literal('nihongo-dojo'),
  version: z.literal(1),
  exportedAt: str,
  tables: z.object(Object.fromEntries(Object.entries(schemas).map(([k, v]) => [k, z.array(v)])) as { [K in SyncedTable]: z.ZodArray<(typeof schemas)[K]> }),
});

type Tables = Record<SyncedTable, Record<string, unknown>[]>;

function dateStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function backupFileName(now = new Date()): string {
  return `jlpt-backup-${dateStamp(now)}.json`;
}

export async function exportBackup(): Promise<Blob> {
  const tables = {} as Tables;
  for (const t of SYNCED_TABLES) tables[t] = (await db.syncedTable(t).toArray()) as Record<string, unknown>[];
  const body = { app: 'nihongo-dojo', version: 1, exportedAt: new Date().toISOString(), tables };
  await db.transaction('rw', db.local, async () => {
    const l = await ensureLocal();
    await db.local.put({ ...l, lastBackupAt: Date.now() });
  });
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

async function readText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsText(file);
  });
}

/** Replace every synced table with `tables` under a fresh generation, stamping and enqueuing every row. */
async function replaceAll(tables: Tables): Promise<void> {
  await startNewGeneration(); // throws when signed in but offline: nothing has changed yet
  await db.transaction('rw', db.tables, async () => {
    const local = await ensureLocal();
    const stamp = Math.max(Date.now(), local.lastServerMs + 1);
    for (const t of SYNCED_TABLES) await db.syncedTable(t).clear();
    await db.outbox.clear();
    for (const t of SYNCED_TABLES) {
      const rows = tables[t].map((r) => ({ ...r, updatedAt: stamp }));
      if (!rows.length) continue;
      await db.syncedTable(t).bulkPut(rows);
      await db.outbox.bulkPut(rows.map((r) => ({ table: t, key: keyOf(t, r) })));
    }
  });
}

/** Validate with zod; returns a summary to confirm, and an apply() that restores. Bad files change nothing. */
export async function readBackup(file: File): Promise<{ summary: Record<string, number>; apply(): Promise<void> }> {
  let json: unknown;
  try { json = JSON.parse(await readText(file)); } catch { throw new Error('This file is not a valid backup (not JSON).'); }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`This file is not a valid Nihongo Dojo backup (${issue.path.join('.') || 'root'}: ${issue.message}).`);
  }
  const tables = parsed.data.tables as unknown as Tables;
  const summary: Record<string, number> = {};
  for (const t of SYNCED_TABLES) summary[t] = tables[t].length;
  return { summary, apply: () => replaceAll(tables) };
}

/** Wipe progress (keeps settings) under a new generation. */
export async function resetProgress(): Promise<void> {
  const empty = Object.fromEntries(SYNCED_TABLES.map((t) => [t, []])) as unknown as Tables;
  const settings = await db.settings.get('settings');
  if (settings) empty.settings = [settings as unknown as Record<string, unknown>];
  await replaceAll(empty);
}
