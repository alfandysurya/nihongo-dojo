import { beforeEach, describe, expect, it, vi } from 'vitest';

const { server, rpc, from } = vi.hoisted(() => {
const server = { gen: 0, rows: [] as { tbl: string; key: string; data: Record<string, unknown>; updated_at: number; seq: number }[], seq: 0 };
const rpc = vi.fn(async (name: string, args?: { rows: { tbl: string; key: string; data: Record<string, unknown>; updated_at: number }[] }) => {
  if (name === 'push_rows') {
    for (const r of args!.rows) {
      const ex = server.rows.find((x) => x.tbl === r.tbl && x.key === r.key);
      if (ex) { ex.data = r.data; ex.updated_at = r.updated_at; ex.seq = ++server.seq; } else server.rows.push({ ...r, seq: ++server.seq });
    }
    return { data: { rejected: [], server_ms: 5_000, generation: server.gen }, error: null };
  }
  return { data: null, error: null };
});
const from = (t: string) => {
  if (t === 'account') return { select: () => ({ maybeSingle: async () => ({ data: { generation: server.gen }, error: null }) }) };
  let gt = 0;
  const q = {
    select: () => q, gt: (_c: string, v: number) => { gt = v; return q; }, order: () => q,
    limit: async () => ({ data: server.rows.filter((r) => r.seq > gt), error: null }),
  };
  return q;
};
return { server, rpc, from };
});
vi.mock('./supabase', () => ({
  supabase: { rpc, from, auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
  supabaseConfigured: true,
}));

import { db } from './db';
import { saveSettings } from './repo';
import { syncNow } from './sync';

beforeEach(async () => {
  for (const t of db.tables) await t.clear();
  server.gen = 0; server.rows = []; server.seq = 0; rpc.mockClear();
});

describe('sync', () => {
  it('pushes outbox then clears it, and pulls remote rows', async () => {
    await saveSettings({ goal: 30 });
    server.rows.push({ tbl: 'freezes', key: '2026-W50', data: { week: '2026-W50', date: '2026-12-07', updatedAt: 3 }, updated_at: 3, seq: ++server.seq });
    await syncNow();
    expect(server.rows.some((r) => r.tbl === 'settings')).toBe(true);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.freezes.get('2026-W50')).toBeTruthy();
    expect((await db.local.get('local'))!.lastServerMs).toBe(5_000);
    expect((await db.local.get('local'))!.cursor).toBeGreaterThan(0);
  });

  it('rows it already has are left alone without a write transaction, and newer or missing ones are still taken', async () => {
    const row = (week: string, date: string, updatedAt: number) => ({ tbl: 'settings', key: 'settings', data: { id: 'settings', goal: Number(week), date, updatedAt }, updated_at: updatedAt, seq: ++server.seq });
    server.rows.push(row('30', 'a', 3));
    await syncNow();
    const tx = vi.spyOn(db, 'transaction');
    const wide = () => tx.mock.calls.filter(([, t]) => Array.isArray(t) && t.length === db.tables.length).length;
    await syncNow();
    expect(wide()).toBe(0);
    server.rows = [row('40', 'b', 9), { tbl: 'freezes', key: '2026-W51', data: { week: '2026-W51', date: '2026-12-14', updatedAt: 3 }, updated_at: 3, seq: ++server.seq }];
    await syncNow();
    expect(wide()).toBe(1);
    expect((await db.settings.get('settings'))!.goal).toBe(40);
    expect(await db.freezes.get('2026-W51')).toBeTruthy();
    expect(await db.outbox.count()).toBe(0);
    tx.mockRestore();
  });

  it('a higher server generation clears local synced tables and outbox, then full pull', async () => {
    await saveSettings({ goal: 30 });
    server.gen = 2;
    server.rows.push({ tbl: 'freezes', key: '2026-W50', data: { week: '2026-W50', date: '2026-12-07', updatedAt: 3 }, updated_at: 3, seq: ++server.seq });
    await syncNow();
    expect(await db.settings.count()).toBe(0);
    expect(server.rows.some((r) => r.tbl === 'settings')).toBe(false);
    expect(await db.freezes.count()).toBe(1);
    expect((await db.local.get('local'))!.generation).toBe(2);
  });
});
