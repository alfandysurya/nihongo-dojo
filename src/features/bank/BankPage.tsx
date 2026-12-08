import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { exportBankCsv } from '../../data/bankio';
import { useBank, useCards } from '../../data/queries';
import type { BankRow, Card as CardRow } from '../../domain/model';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { StageChip, STAGE_NAMES } from '../../ui/StageChip';
import { downloadBlob } from './download';

type Sort = 'new' | 'weak';
interface Entry { row: BankRow; stage: 0 | 1 | 2 | 3 | 4; meaning?: CardRow; reading?: CardRow; wrong: number }

export default function BankPage() {
  const bank = useBank();
  const cards = useCards();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'kanji' | 'word'>('all');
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
      (!needle || [row.written, row.reading, row.meanings.join(' '), row.tags.join(' ')].some((t) => t.toLowerCase().includes(needle))),
    );
    return list.sort(sort === 'new' ? (a, b) => b.row.createdAt - a.row.createdAt : (a, b) => a.stage - b.stage || b.wrong - a.wrong || b.row.createdAt - a.row.createdAt);
  }, [entries, q, type, tag, stage, sort]);

  if (!bank) return <div className="p-4 text-muted">Loading…</div>;
  const sel = 'min-h-10 rounded-xl border-2 border-border bg-surface px-2 text-sm font-bold';

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">My bank</h1>
        <span className="text-sm text-muted">{entries.length} items</span>
      </div>
      <div className="grid grid-cols-3 gap-2 md:max-w-md">
        <Link to="/bank/new" className="rounded-xl border-2 border-b-4 border-primary-dark bg-primary p-2 text-center text-sm font-extrabold uppercase text-white">Add</Link>
        <Link to="/bank/import" className="rounded-xl border-2 border-b-4 border-border p-2 text-center text-sm font-extrabold uppercase">Import</Link>
        <button className="rounded-xl border-2 border-b-4 border-border p-2 text-sm font-extrabold uppercase" onClick={async () => downloadBlob(await exportBankCsv(), 'my-bank.csv')}>Export</button>
      </div>

      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search written form, reading, meaning, tag" aria-label="Search" className="w-full rounded-xl border-2 border-border bg-surface-2 px-3 py-2" />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Type" className={sel} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="all">All types</option><option value="kanji">Kanji</option><option value="word">Words</option>
        </select>
        <select aria-label="Tag" className={sel} value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">All tags</option>{tags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
        <select aria-label="Stage" className={sel} value={stage} onChange={(e) => setStage(e.target.value as typeof stage)}>
          <option value="all">All stages</option>{STAGE_NAMES.map((n, i) => <option key={n} value={String(i)}>{n}</option>)}
        </select>
        <select aria-label="Sort" className={sel} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="new">Newest first</option><option value="weak">Weakest first</option>
        </select>
      </div>
      {tag && <Link to={`/review?tag=${encodeURIComponent(tag)}`} className="block text-sm font-bold text-blue">Study #{tag} as a session</Link>}

      {entries.length === 0 ? (
        <Card className="text-center"><p className="font-bold">Your bank is empty.</p><p className="mb-3 text-sm text-muted">Add your own kanji and words, or import a CSV.</p><Link to="/bank/new"><Button>Add an item</Button></Link></Card>
      ) : shown.length === 0 ? (
        <p className="text-center text-muted">Nothing matches.</p>
      ) : (
        <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {shown.map(({ row, meaning, reading }) => (
            <li key={row.id} className="min-w-0">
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
