import { BackButton } from '../../ui/BackButton';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useContent } from '../../content/load';
import type { LookupWord } from '../../content/types';
import { lookupKanji, lookupWord } from '../../data/bankio';
import { useBank } from '../../data/queries';
import { deleteBankItem, saveBankItem } from '../../data/repo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { KanaInput, type KanaInputHandle } from '../../ui/KanaInput';
import { Modal } from '../../ui/Modal';

const splitMeanings = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);
const splitTags = (s: string) => [...new Set(s.split(/[\s,|]+/).map((x) => x.replace(/^#/, '').trim().toLowerCase()).filter(Boolean))];

export default function BankForm() {
  const { id: rawId } = useParams();
  const navigate = useNavigate();
  const content = useContent();
  const bank = useBank();
  const editId = rawId ? (rawId.startsWith('bank:') ? rawId : `bank:${rawId}`) : null;
  const existing = useMemo(() => (editId ? bank?.find((r) => r.id === editId && !r.deletedAt) : undefined), [bank, editId]);

  const [type, setType] = useState<'kanji' | 'word'>('word');
  const [written, setWritten] = useState('');
  const [reading, setReading] = useState('');
  const [script, setScript] = useState<'h' | 'k'>('h');
  const [meanings, setMeanings] = useState('');
  const [note, setNote] = useState('');
  const [example, setExample] = useState('');
  const [tags, setTags] = useState('');
  const [datasetRef, setDatasetRef] = useState<string | null>(null);
  const [source, setSource] = useState<'lookup' | 'manual' | 'csv'>('manual');
  const [msg, setMsg] = useState('');
  const [builtin, setBuiltin] = useState<{ id: string; label: string } | null>(null);
  const [choices, setChoices] = useState<LookupWord[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const readingRef = useRef('');
  const kana = useRef<KanaInputHandle>(null);
  const loaded = useRef(false);

  const setRead = (r: string) => { readingRef.current = r; setReading(r); };

  useEffect(() => {
    if (existing && !loaded.current) {
      loaded.current = true;
      setType(existing.type); setWritten(existing.written); setRead(existing.reading);
      setMeanings(existing.meanings.join('; ')); setNote(existing.note); setExample(existing.example);
      setTags(existing.tags.join(' ')); setDatasetRef(existing.datasetRef); setSource(existing.source);
    }
  }, [existing]);

  const lookup = async () => {
    const q = written.trim();
    if (!q) return;
    setMsg(''); setBuiltin(null); setChoices([]); setBusy(true);
    try {
      if (type === 'kanji') {
        const ch = [...q][0];
        setWritten(ch);
        const builtIn = content?.kanjiByChar.get(ch);
        if (builtIn) setBuiltin({ id: `/kanji/${encodeURIComponent(ch)}`, label: `${ch} is already a built-in ${builtIn.level.toUpperCase()} kanji.` });
        const r = await lookupKanji(ch).catch(() => null);
        if (r) {
          setRead([...r.on, ...r.kun].join('・')); setMeanings(r.m.join('; ')); setSource('lookup');
          setMsg(`Filled from the dictionary: ${r.s} strokes.`);
        } else if (builtIn) {
          setRead([...builtIn.on, ...builtIn.kun].join('・')); setMeanings(builtIn.meanings.join('; ')); setSource('lookup');
        } else setMsg('Not found, or you are offline. Fill it in by hand.');
        return;
      }
      const hit = [...(content?.n5.words ?? []), ...(content?.n4.words ?? [])].find((w) => w.forms.includes(q) || w.readings.includes(q));
      if (hit) {
        setBuiltin({ id: `/word/${encodeURIComponent(hit.id)}`, label: `${hit.written} (${hit.meaning}) is already in the ${hit.level.toUpperCase()} word list.` });
        return;
      }
      const res = await lookupWord(q).catch(() => [] as LookupWord[]);
      if (res.length === 1) pickWord(res[0]);
      else if (res.length > 1) { setChoices(res); setMsg('Pick the meaning you want.'); }
      else setMsg('Not found, or you are offline. Fill it in by hand.');
    } finally {
      setBusy(false);
    }
  };

  const pickWord = (w: LookupWord) => {
    setWritten(w.w); setRead(w.r); setMeanings(w.g.slice(0, 3).join('; ')); setSource('lookup'); setChoices([]);
    setMsg('Filled from the dictionary.');
  };

  const save = async () => {
    kana.current?.submit();
    const r = readingRef.current.trim();
    const ms = splitMeanings(meanings);
    if (!written.trim()) return setMsg('Enter the written form.');
    if (!ms.length) return setMsg('Enter at least one meaning.');
    if (type === 'word' && !r) return setMsg('Enter the reading (type romaji and press Enter).');
    setSaving(true);
    try {
      await saveBankItem({ id: existing?.id, type, written: written.trim(), reading: r, meanings: ms, note: note.trim(), example: example.trim(), tags: splitTags(tags), source, datasetRef });
      navigate('/bank');
    } finally {
      setSaving(false);
    }
  };

  const field = 'w-full rounded-xl border-2 border-border bg-surface px-3 py-2';
  if (editId && bank && !existing) return <div className="p-4"><p>Item not found.</p><Link to="/bank" className="font-bold text-blue">Back to My bank</Link></div>;

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:max-w-3xl lg:py-8">
      <BackButton fallback="/bank" />
      <h1 className="text-2xl font-extrabold">{existing ? 'Edit item' : 'Add to My bank'}</h1>
      {!existing && (
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
          {(['word', 'kanji'] as const).map((t) => (
            <button key={t} role="radio" aria-checked={type === t} onClick={() => setType(t)} className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold uppercase ${type === t ? 'border-blue-edge bg-blue-fill text-white' : 'border-border'}`}>{t === 'word' ? 'Word' : 'Kanji'}</button>
          ))}
        </div>
      )}

      <label className="block text-sm font-bold">{type === 'kanji' ? 'Kanji' : 'Word (kanji or kana)'}
        <div className="flex gap-2">
          <input lang="ja" className={field} value={written} onChange={(e) => setWritten(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void lookup(); } }} />
          <Button variant="outline" type="button" disabled={busy || !written.trim()} onClick={lookup}>Look up</Button>
        </div>
      </label>
      {msg && <p role="status" className="text-sm font-bold text-blue">{msg}</p>}
      {builtin && <Card className="text-sm">{builtin.label} <Link className="font-bold text-blue" to={builtin.id}>Open it</Link></Card>}
      {choices.length > 0 && (
        <ul className="space-y-1">
          {choices.map((c, i) => (
            <li key={i}><button className="w-full rounded-xl border-2 border-border p-2 text-left" onClick={() => pickWord(c)}><span lang="ja" className="text-lg">{c.w}</span> <span lang="ja" className="text-muted">{c.r}</span><div className="text-sm">{c.g.slice(0, 4).join('; ')}</div></button></li>
          ))}
        </ul>
      )}

      <div>
        <div className="mb-1 flex items-center justify-between text-sm font-bold">
          <span>Reading {type === 'kanji' && '(optional)'}</span>
          <span className="flex gap-1">
            {(['h', 'k'] as const).map((s) => <button key={s} aria-pressed={script === s} onClick={() => setScript(s)} lang="ja" className={`rounded-lg border-2 px-2 ${script === s ? 'border-blue text-blue' : 'border-border'}`}>{s === 'h' ? 'あ' : 'ア'}</button>)}
          </span>
        </div>
        <p lang="ja" className="mb-1 min-h-6 text-lg">{reading || <span className="text-sm text-muted">Type romaji, press Enter to set.</span>}</p>
        <KanaInput script={script} onSubmit={setRead} handle={kana} ariaLabel="Reading in romaji" />
      </div>

      <label className="block text-sm font-bold">Meanings (separate with ;)
        <textarea className={field} rows={2} value={meanings} onChange={(e) => setMeanings(e.target.value)} />
      </label>
      <label className="block text-sm font-bold">Note or mnemonic
        <textarea className={field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="block text-sm font-bold">Example sentence
        <textarea lang="ja" className={field} rows={2} value={example} onChange={(e) => setExample(e.target.value)} />
      </label>
      <label className="block text-sm font-bold">Tags (space or comma separated)
        <input className={field} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="anime food" />
      </label>

      <div className="grid gap-2 pt-2">
        <Button disabled={saving} onClick={save}>Save</Button>
        <Button variant="outline" onClick={() => navigate('/bank')}>Cancel</Button>
        {existing && <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete</Button>}
      </div>

      <Modal open={confirmDelete} title="Delete this item?" onClose={() => setConfirmDelete(false)}
        actions={<><Button variant="danger" onClick={async () => { await deleteBankItem(existing!.id); navigate('/bank'); }}>Delete</Button><Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep it</Button></>}>
        Its review cards stop appearing.
      </Modal>
    </div>
  );
}
