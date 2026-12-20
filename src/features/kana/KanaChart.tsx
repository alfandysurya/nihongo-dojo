import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Kana, KanaGroup, Script } from '../../content/types';
import { useContent } from '../../content/load';
import { useCardMap } from '../../data/queries';
import { Button } from '../../ui/Button';
import { KanaGrid } from '../../ui/KanaGrid';
import { Modal } from '../../ui/Modal';
import { StageChip, STAGE_NAMES, stageColor } from '../../ui/StageChip';
import type { Stage } from '../../domain/model';

const GROUPS: { key: KanaGroup; title: string }[] = [
  { key: 'basic', title: 'Basic' },
  { key: 'dakuten', title: 'Dakuten and handakuten' },
  { key: 'combo', title: 'Combinations' },
];

export default function KanaChart() {
  const content = useContent();
  const cards = useCardMap();
  const [script, setScript] = useState<Script>('h');
  const [sel, setSel] = useState<Kana | null>(null);
  if (!content || !cards) return <p className="p-4 font-bold text-muted">Loading…</p>;
  const stageOf = (id: string) => cards.get(`${id}#recognize`)?.stage;
  const all = content.kana.kana.filter((k) => k.script === script);
  const twin = sel ? content.kanaById.get(sel.twinId) : undefined;

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <h1 className="text-2xl font-extrabold">Kana</h1>
      <div role="tablist" aria-label="Script" className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1">
        {(['h', 'k'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={script === s} onClick={() => setScript(s)} className={`min-h-11 rounded-xl text-base font-extrabold focus-visible:outline-3 focus-visible:outline-blue ${script === s ? 'border-2 border-b-4 border-border bg-surface' : 'text-muted'}`}>
            {s === 'h' ? 'Hiragana' : 'Katakana'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        <Link to="/kana/placement"><Button block variant="blue" tabIndex={-1}>Placement check</Button></Link>
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          <Link to="/kana/speed"><Button block variant="secondary" tabIndex={-1}>Speed tap</Button></Link>
          <Link to="/kana/duel"><Button block variant="secondary" tabIndex={-1}>Look-alike duel</Button></Link>
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted" aria-label="Legend">
        {STAGE_NAMES.map((n, i) => (
          <li key={n} className="flex items-center gap-1"><span aria-hidden className="inline-block h-3 w-3 rounded" style={{ background: stageColor(i) }} />{i === 4 ? `★ ${n}` : n}</li>
        ))}
      </ul>

      {GROUPS.map((g) => {
        const ks = all.filter((k) => k.group === g.key);
        if (!ks.length) return null;
        return (
          <section key={g.key} className="space-y-2">
            <h2 className="text-lg font-extrabold">{g.title}</h2>
            <KanaGrid kana={ks} stageOf={stageOf} onSelect={setSel} />
          </section>
        );
      })}

      <Modal open={!!sel} title={sel ? `${sel.char} (${sel.romaji})` : ''} onClose={() => setSel(null)} actions={<Button block onClick={() => setSel(null)}>Close</Button>}>
        {sel ? (
          <div className="space-y-2 text-center">
            <div lang="ja" className="text-7xl font-bold text-text">{sel.char}</div>
            <StageChip stage={(stageOf(sel.id) ?? 0) as Stage} />
            {twin ? <p>{sel.script === 'h' ? 'Katakana' : 'Hiragana'}: <span lang="ja" className="text-xl font-bold text-text">{twin.char}</span></p> : null}
            <Link to={`/writing?c=${encodeURIComponent(sel.char)}`} className="mx-auto flex min-h-11 w-fit items-center rounded-xl border-2 border-b-4 border-border px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2">Practice writing</Link>
            {sel.lookAlikes.length ? <p>Looks like: <span lang="ja" className="text-xl font-bold text-text">{sel.lookAlikes.map((id) => content.kanaById.get(id)?.char).filter(Boolean).join(' ')}</span></p> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
