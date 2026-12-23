// Background sync: push outbox -> push_rows(), pull seq > cursor - 500, merge(), generations.
import { useSyncExternalStore } from 'react';
import type { SyncedTable } from '../domain/model';
import { merge } from '../domain/merge';
import { db, ensureLocal, keyOf, SYNCED_TABLES, type LocalRow } from './db';
import { supabase } from './supabase';

export type SyncStatus = 'off' | 'synced' | 'syncing' | 'offline' | 'signin';

const BATCH = 500;
const PULL_PAGE = 1000;
const OVERLAP = 500;
const ANSWER_KEEP_MS = 90 * 86_400_000;
const INTERVAL_MS = 5 * 60_000;

interface ServerRow { tbl: string; key: string; data: Record<string, unknown>; updated_at: number; generation?: number; seq?: number }
interface PushResult { rejected: ServerRow[]; server_ms: number; generation: number }

// ---- status store ----
let snapshot: { status: SyncStatus; lastSyncedAt: number | null } = { status: supabase ? 'signin' : 'off', lastSyncedAt: null };
const listeners = new Set<() => void>();
function setSnapshot(p: Partial<typeof snapshot>) {
  snapshot = { ...snapshot, ...p };
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function useSyncStatus(): { status: SyncStatus; lastSyncedAt: number | null } {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}

// ---- helpers ----
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x as Record<string, unknown>).filter(([k]) => k !== 'updatedAt').sort(([a], [b]) => (a < b ? -1 : 1)))
    : x));
}
const isTable = (t: string): t is SyncedTable => (SYNCED_TABLES as string[]).includes(t);
const updatedAtOf = (row: unknown): number => Number((row as { updatedAt?: number }).updatedAt ?? 0);

async function patchLocal(p: Partial<LocalRow>): Promise<LocalRow> {
  return db.transaction('rw', db.local, async () => {
    const cur = await ensureLocal();
    const next = { ...cur, ...p };
    await db.local.put(next);
    return next;
  });
}

/** Drop all synced data and the outbox and adopt a generation (used when the server is ahead). */
export async function resetLocalToGeneration(generation: number): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const cur = await ensureLocal();
    for (const t of SYNCED_TABLES) await db.syncedTable(t).clear();
    await db.outbox.clear();
    await db.local.put({ ...cur, generation, cursor: 0 });
  });
}

/** Called by backup import / reset: raises the account generation on the server. Returns null when not signed in. */
export async function startNewGeneration(): Promise<number | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  const { data, error } = await supabase.rpc('start_generation');
  if (error) throw new Error('Could not reach the sync server: ' + error.message + '. Go online and try again.');
  const gen = Number(data);
  await patchLocal({ generation: gen, cursor: 0 });
  return gen;
}

/** The pulled rows this device does not have yet. Every pull starts OVERLAP rows back, so most are already here: they are
 *  sorted out with plain reads, because the write transaction below makes the rest of the app wait for its data. */
async function onlyNew(rows: ServerRow[]): Promise<ServerRow[]> {
  const known = rows.filter((r) => isTable(r.tbl));
  const have = new Map<string, unknown>();
  for (const t of new Set(known.map((r) => r.tbl as SyncedTable))) {
    const keys = known.filter((r) => r.tbl === t).map((r) => r.key);
    (await db.syncedTable(t).bulkGet(keys)).forEach((row, i) => { if (row) have.set(`${t}/${keys[i]}`, row); });
  }
  return known.filter((r) => {
    const mine = have.get(`${r.tbl}/${r.key}`);
    return !mine || updatedAtOf(mine) !== Number(r.updated_at);
  });
}

async function applyRemote(pulled: ServerRow[]): Promise<void> {
  const cutoff = Date.now() - ANSWER_KEEP_MS;
  const rows = (await onlyNew(pulled)).filter((r) => r.tbl !== 'answers' || Number((r.data as { at?: number }).at ?? 0) >= cutoff);
  if (!rows.length) return;
  await db.transaction('rw', db.tables, async () => {
    const local = await ensureLocal();
    const stamp = Math.max(Date.now(), local.lastServerMs + 1);
    for (const r of rows) {
      if (!isTable(r.tbl)) continue;
      const remote = r.data;
      const tbl = db.syncedTable(r.tbl);
      const mine = await tbl.get(r.key);
      if (mine && updatedAtOf(mine) === Number(r.updated_at)) continue;
      let merged = merge(r.tbl, mine, remote) as Record<string, unknown>;
      if (mine && stable(merged) !== stable(remote)) {
        merged = { ...merged, updatedAt: Math.max(stamp, updatedAtOf(mine), Number(r.updated_at) + 1) };
        await tbl.put(merged);
        await db.outbox.put({ table: r.tbl, key: keyOf(r.tbl, merged) });
      } else {
        await tbl.put(merged);
      }
    }
  });
}

async function pushAll(sb: NonNullable<typeof supabase>): Promise<'ok' | 'reset'> {
  for (;;) {
    const local = await ensureLocal();
    const entries = await db.outbox.limit(BATCH).toArray();
    if (!entries.length) return 'ok';
    const sent: { table: SyncedTable; key: string; updatedAt: number }[] = [];
    const payload: ServerRow[] = [];
    const dead: [string, string][] = [];
    for (const e of entries) {
      const row = await db.syncedTable(e.table).get(e.key);
      if (!row) { dead.push([e.table, e.key]); continue; }
      sent.push({ table: e.table, key: e.key, updatedAt: updatedAtOf(row) });
      payload.push({ tbl: e.table, key: e.key, data: row, updated_at: updatedAtOf(row), generation: local.generation });
    }
    if (dead.length) await db.outbox.bulkDelete(dead);
    if (!payload.length) continue;
    const { data, error } = await sb.rpc('push_rows', { rows: payload });
    if (error) throw error;
    const res = data as PushResult;
    if (res.generation > local.generation) { await resetLocalToGeneration(res.generation); return 'reset'; }
    await patchLocal({ lastServerMs: Math.max(local.lastServerMs, Number(res.server_ms) || 0) });
    if (res.rejected?.length) await applyRemote(res.rejected);
    // Clear only entries that were not rewritten while the push was in flight.
    await db.transaction('rw', db.tables, async () => {
      for (const s of sent) {
        const now = await db.syncedTable(s.table).get(s.key);
        if (!now || updatedAtOf(now) === s.updatedAt) await db.outbox.delete([s.table, s.key]);
      }
    });
  }
}

async function pullAll(sb: NonNullable<typeof supabase>): Promise<void> {
  const local = await ensureLocal();
  let from = Math.max(0, local.cursor - OVERLAP);
  let maxSeq = local.cursor;
  for (;;) {
    const { data, error } = await sb.from('rows').select('tbl,key,data,updated_at,generation,seq').gt('seq', from).order('seq', { ascending: true }).limit(PULL_PAGE);
    if (error) throw error;
    const page = (data ?? []) as ServerRow[];
    if (page.length) {
      await applyRemote(page);
      from = Number(page[page.length - 1].seq ?? from);
      maxSeq = Math.max(maxSeq, from);
    }
    if (page.length < PULL_PAGE) break;
  }
  if (maxSeq !== local.cursor) await patchLocal({ cursor: maxSeq });
}

async function pruneAnswers(): Promise<void> {
  await db.answers.where('at').below(Date.now() - ANSWER_KEEP_MS).delete();
}

async function syncOnce(sb: NonNullable<typeof supabase>): Promise<void> {
  let local = await ensureLocal();
  const acct = await sb.from('account').select('generation').maybeSingle();
  if (acct.error) throw acct.error;
  const serverGen = Number((acct.data as { generation?: number } | null)?.generation ?? 0);
  if (serverGen > local.generation) await resetLocalToGeneration(serverGen);
  const r = await pushAll(sb);
  if (r === 'reset') await pushAll(sb);
  await pullAll(sb);
  await pruneAnswers();
  local = await patchLocal({ lastSyncedAt: Date.now() });
  setSnapshot({ status: 'synced', lastSyncedAt: local.lastSyncedAt ?? null });
}

function classify(e: unknown): SyncStatus {
  const err = e as { status?: number; code?: string; message?: string } | undefined;
  const msg = String(err?.message ?? '');
  if (err?.status === 401 || err?.status === 403 || err?.code === 'PGRST301' || /jwt|not authenticated|refresh token/i.test(msg)) return 'signin';
  return 'offline';
}

let running: Promise<void> | null = null;
/** Runs one sync (push, pull). Concurrent calls share the running one. */
export function syncNow(): Promise<void> {
  if (running) return running;
  running = (async () => {
    if (!supabase) { setSnapshot({ status: 'off' }); return; }
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setSnapshot({ status: 'signin' }); return; }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) { setSnapshot({ status: 'offline' }); return; }
      setSnapshot({ status: 'syncing' });
      await syncOnce(supabase);
    } catch (e) {
      const status = classify(e);
      if (status === 'offline') console.warn('sync failed', e);
      setSnapshot({ status });
    }
  })().finally(() => { running = null; });
  return running;
}

let started = false;
/** Starts listeners (open, visibility hidden, online, every 5 min). Idempotent. */
export function startSync(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  if (!supabase) { setSnapshot({ status: 'off' }); return; }
  void ensureLocal().then((l) => setSnapshot({ lastSyncedAt: l.lastSyncedAt ?? null }));
  void syncNow();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void syncNow(); });
  window.addEventListener('online', () => { void syncNow(); });
  window.setInterval(() => { void syncNow(); }, INTERVAL_MS);
  supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN') void syncNow(); });
}
