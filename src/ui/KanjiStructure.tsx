import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { KanjiPartNode, KanjiStudy } from '../content/load';
import { useContent } from '../content/load';
import { StrokeOrder } from './StrokeOrder';
import { useStayHere } from './StayLink';

const PALETTE = ['#e5484d', '#1c8ff0', '#2fa84f', '#f08c00', '#a855f7', '#0ea5a5'];

function depthOf(n: KanjiPartNode): number { return n.c?.length ? 1 + Math.max(...n.c.map(depthOf)) : 0 }

/** Nodes shown at layer d: nodes at depth d, plus childless nodes at a shallower depth. */
function layerNodes(root: KanjiPartNode, d: number): KanjiPartNode[] {
  const out: KanjiPartNode[] = [];
  const walk = (n: KanjiPartNode, depth: number) => {
    if (depth === d || !n.c?.length) { out.push(n); return; }
    n.c.forEach((c) => walk(c, depth + 1));
  };
  if (d === 0) return [root];
  root.c?.forEach((c) => walk(c, 1));
  return out;
}

/** "Layer by layer" view of a kanji: each layer colours the parts at that depth; plus stroke-order animation. */
export function KanjiStructure({ char, study }: { char: string; study: KanjiStudy }) {
  const content = useContent();
  const stay = useStayHere();
  const maxLayer = useMemo(() => depthOf(study.tree), [study]);
  const [layer, setLayer] = useState(0);
  const n = study.strokes.length;
  const active = Math.min(layer, maxLayer);

  const nodes = useMemo(() => (active === 0 ? [] : layerNodes(study.tree, active)), [study, active]);
  const colorOf = useMemo(() => {
    const arr: (string | undefined)[] = Array(n).fill(undefined);
    nodes.forEach((nd, i) => nd.s.forEach((s) => { arr[s] = PALETTE[i % PALETTE.length]; }));
    return arr;
  }, [nodes, n]);

  useEffect(() => { setLayer(0); }, [char]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Layers">
        {Array.from({ length: maxLayer + 1 }, (_, d) => (
          <button key={d} type="button" role="tab" aria-selected={active === d} onClick={() => setLayer(d)}
            className={`min-h-11 rounded-xl border-2 border-b-4 px-3 text-sm font-extrabold ${active === d ? 'border-blue bg-blue/15 text-blue-dark' : 'border-border text-muted hover:bg-surface-2'}`}>
            {d === 0 ? 'Whole' : `Layer ${d}`}
          </button>
        ))}
      </div>
      <StrokeOrder strokes={study.strokes} colors={colorOf} label={`${char} layers`} sizeClass="w-40" controls={false} />
      {active === 0 ? (
        <p className="text-center text-sm text-muted">
          {maxLayer ? 'Tap a layer to see which strokes belong to which part.' : `${char} is a single piece with no smaller parts.`}
        </p>
      ) : (
        <ul className="flex flex-wrap justify-center gap-2">
          {nodes.map((nd, i) => {
            const color = PALETTE[i % PALETTE.length]!;
            const app = nd.e && nd.e !== char ? content?.kanjiByChar.get(nd.e) : undefined;
            const body = (
              <>
                <span lang="ja" className="text-3xl font-bold leading-tight">{nd.e ?? '？'}</span>
                {nd.m ? <span className="max-w-24 truncate text-xs font-bold">{nd.m}</span> : null}
              </>
            );
            const cls = 'flex min-h-11 min-w-16 flex-col items-center rounded-xl border-2 px-3 py-1';
            const style = { borderColor: color, backgroundColor: `${color}22` };
            return (
              <li key={i}>
                {app && !stay ? <Link to={`/kanji/${encodeURIComponent(nd.e!)}`} className={`${cls} border-b-4`} style={style}>{body}</Link> : <div className={cls} style={style}>{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
