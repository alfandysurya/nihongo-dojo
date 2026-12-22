import { BackButton } from '../../ui/BackButton';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { KanaGroup, Script } from '../../content/types';
import { useContent } from '../../content/load';
import { useCardMap } from '../../data/queries';
import { Button } from '../../ui/Button';
import { KanaGrid } from '../../ui/KanaGrid';
import { kanaMastery } from '../../domain/mastery';
import { writingPref } from '../../app/writingPref';
import { STAGE_NAMES, stageColor } from '../../ui/StageChip';
import { useKanaStrokes } from './useKanaStrokes';

const GROUPS: { key: KanaGroup; title: string }[] = [
  { key: 'basic', title: 'Basic' },
  { key: 'dakuten', title: 'Dakuten and handakuten' },
  { key: 'combo', title: 'Combinations' },
];

export default function KanaChart() {
  const content = useContent();
  const cards = useCardMap();
  const [script, setScript] = useState<Script>('h');
  const navigate = useNavigate();
  const writing = writingPref.use();
  const strokes = useKanaStrokes();
  if (!content || !cards) return <p className="p-4 font-bold text-muted">Loading…</p>;
  // A tile's colour is the average of the kana's recognize and write stages (writing left out when it is off or the kana
  // cannot be written: combinations, or no stroke data).
  const writableIds = new Set(content.kana.kana.filter((k) => [...k.char].length === 1 && (!strokes || !!strokes[k.char]?.length)).map((k) => k.id));
  const stageOf = (id: string) => kanaMastery((cid) => cards.get(cid), id, writing && writableIds.has(id));
  const all = content.kana.kana.filter((k) => k.script === script);

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <BackButton fallback="/learn" phoneOnly />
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
            <KanaGrid kana={ks} stageOf={stageOf} onSelect={(k) => navigate(`/kana/${encodeURIComponent(k.char)}`)} />
          </section>
        );
      })}

    </div>
  );
}
