import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Kana, KanaGroup, Script } from '../../content/types';
import { loadKanaStrokes, useContent } from '../../content/load';
import { useCardMap } from '../../data/queries';
import { Button } from '../../ui/Button';
import { KanaGrid } from '../../ui/KanaGrid';
import { Modal } from '../../ui/Modal';
import { StrokeOrder } from '../../ui/StrokeOrder';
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
  const [strokes, setStrokes] = useState<Record<string, string[]> | null>(null);
  useEffect(() => { let on = true; loadKanaStrokes().then((d) => { if (on) setStrokes(d); }).catch(() => {}); return () => { on = false; }; }, []);
  if (!content || !cards) return <p className="p-4 font-bold text-muted">Loading…</p>;
  const stageOf = (id: string) => cards.get(`${id}#recognize`)?.stage;
  const all = content.kana.kana.filter((k) => k.script === script);
  const twin = sel ? content.kanaById.get(sel.twinId) : undefined;
  const looks = sel ? sel.lookAlikes.map((id) => content.kanaById.get(id)).filter((k): k is Kana => !!k) : [];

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
          <div className="space-y-3 text-center">
            <div className="flex flex-wrap items-start justify-center gap-3">
              {[...sel.char].map((c, i) => {
                const paths = strokes?.[c];
                const small = 'ゃゅょャュョ'.includes(c);
                return paths ? (
                  <StrokeOrder key={`${sel.id}-${i}`} strokes={paths} label={c} sizeClass={[...sel.char].length > 1 ? 'w-32' : 'w-44'} className={small ? 'self-end scale-75 origin-bottom' : ''} />
                ) : (
                  <div key={i} lang="ja" className="text-7xl font-bold text-text">{c}</div>
                );
              })}
            </div>
            <p className="text-sm font-bold text-muted">{strokes && [...sel.char].every((c) => strokes[c]) ? `${[...sel.char].reduce((n, c) => n + strokes[c]!.length, 0)} strokes` : null}</p>
            <StageChip stage={(stageOf(sel.id) ?? 0) as Stage} />
            {twin ? <p>{sel.script === 'h' ? 'Katakana' : 'Hiragana'}: <span lang="ja" className="text-xl font-bold text-text">{twin.char}</span></p> : null}
            {[...sel.char].length === 1 ? <Link to={`/writing?c=${encodeURIComponent(sel.char)}`} className="mx-auto flex min-h-11 w-fit items-center rounded-xl border-2 border-b-4 border-border px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2">Practice writing</Link> : null}
            {looks.length ? (
              <section className="space-y-2 border-t-2 border-border pt-3 text-left" aria-label="Easy to mix up">
                <h3 className="text-center text-sm font-extrabold">Easy to mix up</h3>
                <ul className="flex flex-wrap justify-center gap-2">
                  {looks.map((o) => (
                    <li key={o.id}>
                      <button type="button" onClick={() => setSel(o)} aria-label={`Show ${o.char} (${o.romaji})`}
                        className="flex min-h-11 min-w-16 flex-col items-center rounded-xl border-2 border-b-4 border-border px-3 py-1 hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
                        <span lang="ja" className="text-3xl font-bold leading-tight text-text">{o.char}</span>
                        <span className="text-xs font-bold text-muted">{o.romaji}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-1 text-sm text-text">
                  {looks.map((o) => {
                    const tip = content.kana.tips[[sel.char, o.char].sort().join('')];
                    return tip ? <li key={o.id} className="rounded-lg bg-surface-2 px-2 py-1">{tip}</li> : null;
                  })}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
