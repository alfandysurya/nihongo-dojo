import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toRomaji } from 'wanakana';
import { asSaid } from '../../domain/romaji';
import { useContent } from '../../content/load';
import { exportBankCsv } from '../../data/bankio';
import { useBank, useCards } from '../../data/queries';
import type { BankRow, Card as CardRow } from '../../domain/model';
import { itemMasteryFromCards } from '../../domain/mastery';
import { writingPref } from '../../app/writingPref';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { StageChip, STAGE_NAMES } from '../../ui/StageChip';
import { downloadBlob } from './download';

type Sort = 'new' | 'weak';
type Stage = 0 | 1 | 2 | 3 | 4;
interface Entry { row: BankRow; stage: Stage; meaning?: CardRow; reading?: CardRow; wrong: number }
/** An item learned in the course (it has review cards). */
interface Learned { id: string; type: 'kana' | 'kanji' | 'word'; written: string; reading: string; meaning: string; stage: Stage; wrong: number; seenAt: number; to: string; search: string }

/** The lists can hold hundreds of rows: phones only lay out and draw the ones near the screen. */
const ROW = 'min-w-0 max-md:[content-visibility:auto] max-md:[contain-intrinsic-size:auto_81px]';

const hasKana = (s: string) => /[\u3041-\u30ff]/.test(s);
const romaji = (s: string) => (hasKana(s) ? toRomaji(asSaid(s.replace(/[.-]/g, ''))) : '');

function useLearned(content: ReturnType<typeof useContent>): Learned[] | undefined {
  const cards = useCards();
  const writing = writingPref.use();
  return useMemo(() => {
    if (!content || !cards) return undefined;
    const byItem = new Map<string, CardRow[]>();
    for (const c of cards) {
      if (c.itemId.startsWith('bank:') || c.orphaned) continue;
      byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), c]);
    }
    const out: Learned[] = [];
    for (const [id, cs] of byItem) {
      const item = content.item(id);
      if (!item || item.kind === 'grammar') continue; // a list of characters and words
      const base = { id, stage: itemMasteryFromCards(id, cs, writing), wrong: cs.reduce((n, c) => n + c.wrong, 0), seenAt: Math.max(0, ...cs.map((c) => c.lastSeenAt ?? 0)) };
      let e: Omit<Learned, 'search'>;
      if (item.kind === 'kanji') {
        const k = item.data;
        e = { ...base, type: 'kanji', written: k.char, reading: [...k.kun, ...k.on].map((r) => r.replace(/^-|-$/g, '').replace(/\./g, '')).join('・'), meaning: k.meanings.join('; '), to: `/kanji/${encodeURIComponent(k.char)}` };
      } else if (item.kind === 'word') {
        const w = item.data;
        e = { ...base, type: 'word', written: w.written, reading: w.reading, meaning: w.meaning, to: `/word/${encodeURIComponent(w.id)}` };
      } else {
        const k = item.data;
        e = { ...base, type: 'kana', written: k.char, reading: k.romaji, meaning: k.script === 'h' ? 'hiragana' : 'katakana', to: '/kana' };
      }
      const roma = e.reading.split('・').map(romaji).join(' ');
      out.push({ ...e, search: [e.written, e.reading, roma, e.meaning].join(' ').toLowerCase() });
    }
    return out;
  }, [content, cards, writing]);
}

export default function BankPage() {
  const bank = useBank();
  const cards = useCards();
  const [q, setQ] = useState('');
  const content = useContent();
  const learned = useLearned(content);
  const [source, setSource] = useState<'learned' | 'mine'>('learned');
  const [type, setType] = useState<'all' | 'kanji' | 'word' | 'kana'>('all');
  const [tag, setTag] = useState('');
  const [stage, setStage] = useState<'all' | '0' | '1' | '2' | '3' | '4'>('all');
  const [sort, setSort] = useState<Sort>('new');

  const entries = useMemo<Entry[]>(() => {
    const byId = new Map<string, CardRow>();
    for (const c of cards ?? []) if (c.itemId.startsWith('bank:')) byId.set(c.id, c);
    return (bank ?? []).filter((r) => !r.deletedAt).map((row) => {
      const meaning = byId.get(`${row.id}#meaning`);
      const reading = byId.get(`${row.id}#reading`);
      const have = [meaning, reading].filter((c) => !!c);
      const stage = (have.length ? Math.min(...have.map((c) => c.stage)) : 0) as Entry['stage'];
      return { row, stage, meaning, reading, wrong: have.reduce((n, c) => n + c.wrong, 0) };
    });
  }, [bank, cards]);

  const tags = useMemo(() => [...new Set(entries.flatMap((e) => e.row.tags))].sort(), [entries]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = entries.filter(({ row, stage: s }) =>
      (type === 'all' || row.type === type) &&
      (!tag || row.tags.includes(tag)) &&
      (stage === 'all' || String(s) === stage) &&
      (!needle || [row.written, row.reading, romaji(row.reading), row.meanings.join(' '), row.tags.join(' ')].some((t) => t.toLowerCase().includes(needle))),
    );
    return list.sort(sort === 'new' ? (a, b) => b.row.createdAt - a.row.createdAt : (a, b) => a.stage - b.stage || b.wrong - a.wrong || b.row.createdAt - a.row.createdAt);
  }, [entries, q, type, tag, stage, sort]);

  const learnedShown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = (learned ?? []).filter((e) =>
      (type === 'all' ? e.type !== 'kana' : e.type === type) &&
      (stage === 'all' || String(e.stage) === stage) &&
      (!needle || e.search.includes(needle)),
    );
    return list.sort(sort === 'new' ? (a, b) => b.seenAt - a.seenAt : (a, b) => a.stage - b.stage || b.wrong - a.wrong);
  }, [learned, q, type, stage, sort]);
  /** Course kanji/words matching the search that aren't learned yet. */
  const upcoming = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!content || !learned || needle.length < 1 || type === 'kana') return [];
    const have = new Set(learned.map((e) => e.id));
    const out: { id: string; written: string; reading: string; meaning: string; to: string }[] = [];
    const hit = (...t: string[]) => t.some((x) => x.toLowerCase().includes(needle));
    for (const lv of [content.n5, content.n4]) {
      if (type !== 'word') for (const k of lv.kanji) {
        if (have.has(k.id)) continue;
        const rd = [...k.kun, ...k.on].map((r) => r.replace(/^-|-$/g, '').replace(/\./g, ''));
        if (hit(k.char, k.meanings.join(' '), ...rd, ...rd.map(romaji))) out.push({ id: k.id, written: k.char, reading: rd.join('・'), meaning: k.meanings.join('; '), to: `/kanji/${encodeURIComponent(k.char)}` });
      }
      if (type !== 'kanji') for (const w of lv.words) {
        if (have.has(w.id)) continue;
        if (hit(w.written, w.reading, romaji(w.reading), w.meaning)) out.push({ id: w.id, written: w.written, reading: w.reading, meaning: w.meaning, to: `/word/${encodeURIComponent(w.id)}` });
      }
    }
    return out.slice(0, 12);
  }, [content, learned, q, type]);
  const learnedCount = useMemo(() => {
    const n = { kanji: 0, word: 0, kana: 0 };
    for (const e of learned ?? []) n[e.type]++;
    return n;
  }, [learned]);

  if (!bank) return <div className="p-4 text-muted">Loading…</div>;
  const sel = 'min-h-10 rounded-xl border-2 border-border bg-surface px-2 text-sm font-bold';
  const tab = (on: boolean) => `flex-1 rounded-xl px-3 py-2 text-sm font-extrabold ${on ? 'bg-surface text-blue shadow-sm' : 'text-muted'}`;
  const mine = source === 'mine';
  const learnedTotal = learnedCount.kanji + learnedCount.word;

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <h1 className="text-2xl font-extrabold">My bank</h1>
      <div role="tablist" className="flex gap-1 rounded-2xl bg-surface-2 p-1 md:max-w-md">
        <button role="tab" aria-selected={!mine} className={tab(!mine)} onClick={() => setSource('learned')}>Learned ({learnedTotal})</button>
        <button role="tab" aria-selected={mine} className={tab(mine)} onClick={() => { setSource('mine'); if (type === 'kana') setType('all'); }}>Added by me ({entries.length})</button>
      </div>
      {mine ? (
        <div className="grid grid-cols-3 gap-2 md:max-w-md">
          <Link to="/bank/new" className="rounded-xl border-2 border-b-4 border-primary-dark bg-primary p-2 text-center text-sm font-extrabold uppercase text-white">Add</Link>
          <Link to="/bank/import" className="rounded-xl border-2 border-b-4 border-border p-2 text-center text-sm font-extrabold uppercase">Import</Link>
          <button className="rounded-xl border-2 border-b-4 border-border p-2 text-sm font-extrabold uppercase" onClick={async () => downloadBlob(await exportBankCsv(), 'my-bank.csv')}>Export</button>
        </div>
      ) : (
        <p className="text-sm text-muted">Every kanji and word you've learned in lessons is saved here automatically: {learnedCount.kanji} kanji, {learnedCount.word} words, {learnedCount.kana} kana.</p>
      )}

      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={mine ? 'Search written form, reading, meaning, tag' : 'Search kanji, reading, romaji or meaning'} aria-label="Search" className="w-full rounded-xl border-2 border-border bg-surface-2 px-3 py-2" />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Type" className={sel} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="all">{mine ? 'All types' : 'Kanji + words'}</option><option value="kanji">Kanji</option><option value="word">Words</option>{!mine && <option value="kana">Kana</option>}
        </select>
        {mine && (
          <select aria-label="Tag" className={sel} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>{tags.map((t) => <option key={t} value={t}>#{t}</option>)}
          </select>
        )}
        <select aria-label="Stage" className={sel} value={stage} onChange={(e) => setStage(e.target.value as typeof stage)}>
          <option value="all">All stages</option>{STAGE_NAMES.map((n, i) => <option key={n} value={String(i)}>{n}</option>)}
        </select>
        <select aria-label="Sort" className={sel} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="new">{mine ? 'Newest first' : 'Recently studied'}</option><option value="weak">Weakest first</option>
        </select>
      </div>
      {mine && tag && <Link to={`/review/session?tag=${encodeURIComponent(tag)}`} className="block text-sm font-bold text-blue">Study #{tag} as a session</Link>}

      {!mine ? (<>{
        !learned ? <p className="text-center text-muted">Loading…</p>
        : learned.length === 0 ? (
          <Card className="text-center"><p className="font-bold">Nothing learned yet.</p><p className="mb-3 text-sm text-muted">Finish a lesson and its kanji and words show up here.</p><Link to="/learn"><Button>Start learning</Button></Link></Card>
        ) : learnedShown.length === 0 ? (
          <p className="text-center text-muted">Not found in what you've learned yet.{entries.length > 0 && <> Check <button className="font-bold text-blue" onClick={() => setSource('mine')}>Added by me</button>.</>}</p>
        ) : (
          <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {learnedShown.map((e) => (
              <li key={e.id} className={ROW}>
                <Link to={e.to}>
                  <Card className="flex items-center gap-3">
                    <div lang="ja" className="min-w-14 text-center text-3xl">{e.written}</div>
                    <div className="min-w-0 flex-1">
                      <div lang="ja" className="truncate text-sm text-muted">{e.reading}</div>
                      <div className="truncate font-bold">{e.meaning}</div>
                    </div>
                    <StageChip stage={e.stage} />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {upcoming.length > 0 && (
          <div className="space-y-2 pt-2">
            <h2 className="font-extrabold">Not learned yet</h2>
            <p className="text-sm text-muted">In the course, coming up in later lessons. Tap to look.</p>
            <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
              {upcoming.map((e) => (
                <li key={e.id} className={ROW}>
                  <Link to={e.to}>
                    <Card className="flex items-center gap-3 opacity-80">
                      <div lang="ja" className="min-w-14 text-center text-3xl">{e.written}</div>
                      <div className="min-w-0 flex-1">
                        <div lang="ja" className="truncate text-sm text-muted">{e.reading}</div>
                        <div className="truncate font-bold">{e.meaning}</div>
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </>) : entries.length === 0 ? (
        <Card className="text-center"><p className="font-bold">Nothing added yet.</p><p className="mb-3 text-sm text-muted">Add your own kanji and words, or import a CSV.</p><Link to="/bank/new"><Button>Add an item</Button></Link></Card>
      ) : shown.length === 0 ? (
        <p className="text-center text-muted">Nothing matches.</p>
      ) : (
        <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {shown.map(({ row, meaning, reading }) => (
            <li key={row.id} className={ROW}>
              <Link to={`/bank/${encodeURIComponent(row.id)}`}>
                <Card className="flex items-center gap-3">
                  <div lang="ja" className="min-w-14 text-center text-3xl">{row.written}</div>
                  <div className="min-w-0 flex-1">
                    <div lang="ja" className="truncate text-sm text-muted">{row.reading}</div>
                    <div className="truncate font-bold">{row.meanings.join('; ')}</div>
                    {row.tags.length > 0 && <div className="truncate text-xs text-blue">{row.tags.map((t) => `#${t}`).join(' ')}</div>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StageChip stage={meaning?.stage ?? 0} />
                    {row.type === 'kanji' || reading ? <StageChip stage={reading?.stage ?? 0} /> : null}
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
