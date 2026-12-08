import { kanjiShardUrl, wordShardUrl } from '../content/shard';
// My bank lookups (online shards) and CSV import/export.
import Papa from 'papaparse';
import type { LookupKanji, LookupWord } from '../content/types';
import { db } from './db';
import { saveBankItems } from './repo';

export function shardUrl(kind: 'k' | 'w', char: string): string {
  return kind === 'k' ? kanjiShardUrl(char) : wordShardUrl(char);
}

const shardCache = new Map<string, Promise<unknown>>();
async function fetchShard(url: string): Promise<unknown> {
  let p = shardCache.get(url);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`Lookup failed (${r.status})`); return r.json(); });
    shardCache.set(url, p);
    p.catch(() => shardCache.delete(url));
  }
  return p;
}

export async function lookupKanji(char: string): Promise<LookupKanji | null> {
  const c = [...char.trim()][0];
  if (!c) return null;
  const shard = await fetchShard(shardUrl('k', c));
  if (Array.isArray(shard)) return (shard as LookupKanji[]).find((k) => k.c === c) ?? null;
  return ((shard as Record<string, LookupKanji>)?.[c]) ?? null;
}

/** Words whose written form or reading equals q (common words). */
export async function lookupWord(q: string): Promise<LookupWord[]> {
  const t = q.trim();
  const c = [...t][0];
  if (!c) return [];
  const shard = await fetchShard(shardUrl('w', c));
  const all: LookupWord[] = Array.isArray(shard) ? (shard as LookupWord[]) : Object.values((shard ?? {}) as Record<string, LookupWord | LookupWord[]>).flat();
  return all.filter((w) => w.w === t || w.r === t);
}

export interface CsvPreviewRow { line: number; status: 'new' | 'duplicate' | 'needs-reading'; type: 'kanji' | 'word'; written: string; reading: string; meanings: string[]; tags: string[] }

const split = (s: string | undefined, sep: string) => (s ?? '').split(sep).map((x) => x.trim()).filter(Boolean);
const pairKey = (w: string, r: string) => `${w}\u0000${r}`;

export async function previewCsv(text: string): Promise<CsvPreviewRow[]> {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim().toLowerCase(),
  });
  const bank = (await db.bank.toArray()).filter((b) => !b.deletedAt);
  const seen = new Set(bank.map((b) => pairKey(b.written, b.reading)));
  const out: CsvPreviewRow[] = [];
  let i = 0;
  for (const raw of parsed.data) {
    const line = 2 + i++;
    const written = (raw.written ?? '').trim();
    if (!written) continue;
    const t = (raw.type ?? '').trim().toLowerCase();
    const type: 'kanji' | 'word' = t === 'kanji' || t === 'word' ? t : [...written].length === 1 && /[㐀-鿿]/.test(written) ? 'kanji' : 'word';
    let reading = (raw.reading ?? '').trim();
    let meanings = split(raw.meaning ?? raw.meanings, ';');
    const tags = split(raw.tags, '|').map((x) => x.toLowerCase());
    if (!reading || !meanings.length) {
      try {
        if (type === 'word') {
          const hit = (await lookupWord(written)).find((w) => w.w === written) ?? (await lookupWord(written))[0];
          if (hit) { reading ||= hit.r; if (!meanings.length) meanings = hit.g.slice(0, 3); }
        } else {
          const hit = await lookupKanji(written);
          if (hit) { reading ||= [...hit.on, ...hit.kun].join('・'); if (!meanings.length) meanings = hit.m; }
        }
      } catch { /* offline or shard missing: fall through */ }
    }
    let status: CsvPreviewRow['status'] = 'new';
    if (seen.has(pairKey(written, reading))) status = 'duplicate';
    else if (!reading) status = 'needs-reading';
    else seen.add(pairKey(written, reading));
    out.push({ line, status, type, written, reading, meanings, tags });
  }
  return out;
}

/** Saves the rows with status 'new'; returns how many were added. */
export async function importCsvRows(rows: CsvPreviewRow[]): Promise<number> {
  const good = rows.filter((r) => r.status === 'new');
  if (!good.length) return 0;
  await saveBankItems(good.map((r) => ({
    type: r.type, written: r.written, reading: r.reading, meanings: r.meanings, note: '', example: '', tags: r.tags, source: 'csv' as const, datasetRef: null,
  })));
  return good.length;
}

/** UTF-8 with BOM: type,written,reading,meaning,tags,stage_meaning,stage_reading,created_at */
export async function exportBankCsv(): Promise<Blob> {
  const [bank, cards] = await Promise.all([db.bank.toArray(), db.cards.toArray()]);
  const stage = new Map(cards.map((c) => [c.id, c.stage]));
  const rows = bank.filter((b) => !b.deletedAt).sort((a, b) => a.createdAt - b.createdAt).map((b) => ({
    type: b.type, written: b.written, reading: b.reading, meaning: b.meanings.join('; '), tags: b.tags.join('|'),
    stage_meaning: stage.get(`${b.id}#meaning`) ?? '', stage_reading: stage.get(`${b.id}#reading`) ?? '', created_at: new Date(b.createdAt).toISOString(),
  }));
  const csv = Papa.unparse({ fields: ['type', 'written', 'reading', 'meaning', 'tags', 'stage_meaning', 'stage_reading', 'created_at'], data: rows.map((r) => Object.values(r)) });
  return new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
}
