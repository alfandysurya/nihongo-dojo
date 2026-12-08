import { useState } from 'react';
import Papa from 'papaparse';
import { Link } from 'react-router-dom';
import { exportBankCsv, importCsvRows, lookupKanji, lookupWord, previewCsv, type CsvPreviewRow } from '../../data/bankio';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { downloadBlob } from './download';

const STATUS: Record<CsvPreviewRow['status'], { label: string; cls: string }> = {
  new: { label: 'New', cls: 'bg-success-bg text-primary-text' },
  duplicate: { label: 'Duplicate', cls: 'bg-surface-2 text-muted' },
  'needs-reading': { label: 'Needs reading', cls: 'bg-danger-bg text-danger' },
};

/** Paste mode: one word or kanji per line; each is looked up, then classified like a CSV row. */
async function pasteToCsv(text: string): Promise<string> {
  const rows: string[][] = [];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if ([...line].length === 1 && /[一-鿿]/.test(line)) {
      const k = await lookupKanji(line).catch(() => null);
      rows.push(['kanji', line, k ? [...k.on, ...k.kun].join('・') : '', k ? k.m.join(';') : '', '']);
    } else {
      const w = (await lookupWord(line).catch(() => []))[0];
      rows.push(['word', w?.w ?? line, w?.r ?? '', w ? w.g.slice(0, 3).join(';') : '', '']);
    }
  }
  return Papa.unparse([['type', 'written', 'reading', 'meaning', 'tags'], ...rows]);
}

export default function BankImport() {
  const [mode, setMode] = useState<'csv' | 'paste'>('csv');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<CsvPreviewRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState('');

  const run = async (csv: string) => {
    setBusy(true); setErr(''); setDone(null);
    try {
      setRows(await previewCsv(csv));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read that.');
    } finally {
      setBusy(false);
    }
  };
  const fresh = rows?.filter((r) => r.status === 'new') ?? [];
  const field = 'w-full rounded-xl border-2 border-border bg-surface px-3 py-2 font-mono text-sm';

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:max-w-3xl lg:py-8">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Import</h1><Link to="/bank" className="text-sm font-bold text-blue">My bank</Link></div>
      <div role="tablist" className="grid grid-cols-2 gap-2">
        {(['csv', 'paste'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setRows(null); }} className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold uppercase ${mode === m ? 'border-blue-dark bg-blue text-white' : 'border-border'}`}>{m === 'csv' ? 'CSV' : 'Paste words'}</button>
        ))}
      </div>

      {mode === 'csv' ? (
        <>
          <p className="text-sm text-muted">Columns: <code>type,written,reading,meaning,tags</code>. Separate meanings with ; and tags with |.</p>
          <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const t = await f.text(); setText(t); await run(t); } }} />
          <textarea className={field} rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Or paste CSV here" aria-label="CSV text" />
          <Button disabled={busy || !text.trim()} onClick={() => run(text)}>Preview</Button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">One word or kanji per line. Each is looked up for its reading and meaning (needs a connection).</p>
          <textarea lang="ja" className={field} rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="Words" />
          <Button disabled={busy || !text.trim()} onClick={async () => { setBusy(true); try { await run(await pasteToCsv(text)); } finally { setBusy(false); } }}>Look up and preview</Button>
        </>
      )}
      {busy && <p className="text-muted">Working…</p>}
      {err && <p role="alert" className="font-bold text-danger">{err}</p>}

      {rows && (
        <Card>
          <h2 className="mb-2 font-extrabold">Preview: {fresh.length} new, {rows.filter((r) => r.status === 'duplicate').length} duplicates, {rows.filter((r) => r.status === 'needs-reading').length} need a reading</h2>
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {rows.map((r) => (
              <li key={r.line} className="flex items-center gap-2 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                <span lang="ja" className="text-lg">{r.written}</span>
                <span lang="ja" className="text-muted">{r.reading}</span>
                <span className="truncate">{r.meanings.join('; ')}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Nothing is saved until you confirm. Only new rows are imported.</p>
          <Button block className="mt-2" disabled={busy || fresh.length === 0} onClick={async () => { setDone(await importCsvRows(fresh)); setRows(null); setText(''); }}>Import {fresh.length} items</Button>
        </Card>
      )}
      {done !== null && <p role="status" className="rounded-xl bg-success-bg p-3 font-extrabold text-primary-text">Imported {done} items. <Link to="/bank" className="underline">View My bank</Link></p>}

      <hr className="border-border" />
      <Button variant="outline" block onClick={async () => downloadBlob(await exportBankCsv(), 'my-bank.csv')}>Export My bank as CSV</Button>
    </div>
  );
}
