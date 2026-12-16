import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { KanjiPartNode, KanjiStudy } from '../content/load';
import { useContent } from '../content/load';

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

const startOf = (d: string): [number, number] => {
  const m = /^M\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/.exec(d);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
};

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** "Layer by layer" view of a kanji: each layer colours the parts at that depth; plus stroke-order animation. */
export function KanjiStructure({ char, study }: { char: string; study: KanjiStudy }) {
  const content = useContent();
  const maxLayer = useMemo(() => depthOf(study.tree), [study]);
  const [layer, setLayer] = useState(0);
  const [cur, setCur] = useState<number | null>(null); // stroke being drawn; null = not animating
  const [nums, setNums] = useState(false);
  const n = study.strokes.length;
  const active = Math.min(layer, maxLayer);

  const nodes = useMemo(() => (active === 0 ? [] : layerNodes(study.tree, active)), [study, active]);
  const colorOf = useMemo(() => {
    const arr: (string | undefined)[] = Array(n).fill(undefined);
    nodes.forEach((nd, i) => nd.s.forEach((s) => { arr[s] = PALETTE[i % PALETTE.length]; }));
    return arr;
  }, [nodes, n]);

  useEffect(() => {
    if (cur === null) return;
    const t = setTimeout(() => setCur(cur + 1 >= n ? null : cur + 1), 650);
    return () => clearTimeout(t);
  }, [cur, n]);
  useEffect(() => { setLayer(0); setCur(null); setNums(false); }, [char]);

  const play = () => {
    if (reduced()) { setNums((v) => !v); return; }
    setNums(true);
    setCur(0);
  };

  return (
    <div className="space-y-3">
      <style>{'@keyframes nd-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}'}</style>
      <div className="flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Layers">
        {Array.from({ length: maxLayer + 1 }, (_, d) => (
          <button key={d} type="button" role="tab" aria-selected={active === d} onClick={() => { setLayer(d); setCur(null); }}
            className={`min-h-9 rounded-xl border-2 px-3 text-sm font-extrabold ${active === d ? 'border-blue bg-blue/15 text-blue-dark' : 'border-border text-muted hover:bg-surface-2'}`}>
            {d === 0 ? 'Whole' : `Layer ${d}`}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 109 109" role="img" aria-label={`${char} strokes`} className="mx-auto block aspect-square w-48 rounded-xl border-2 border-border bg-surface-2 text-text sm:w-56">
        <g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          {study.strokes.map((d, i) => {
            const hidden = cur !== null && i > cur;
            const drawing = cur === i;
            return (
              <path key={`${i}-${drawing}`} d={d} pathLength={1} stroke={colorOf[i] ?? 'currentColor'}
                strokeDasharray={drawing ? 1 : undefined}
                style={{ opacity: hidden ? 0 : 1, ...(drawing ? { animation: 'nd-draw 0.55s ease-out forwards' } : {}) }} />
            );
          })}
        </g>
        {nums ? study.strokes.map((d, i) => {
          if (cur !== null && i > cur) return null;
          const [x, y] = startOf(d);
          return <text key={i} x={x} y={y} dx="-2" dy="-1.5" fontSize="7" fontWeight="700" textAnchor="middle" fill="currentColor" className="text-muted" stroke="none">{i + 1}</text>;
        }) : null}
      </svg>
      <div className="flex justify-center">
        <button type="button" onClick={play} aria-pressed={nums}
          className="min-h-9 rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2">
          {reduced() ? (nums ? 'Hide numbers' : 'Show stroke order') : '▶ Stroke order'}
        </button>
      </div>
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
                <span lang="ja" className="text-2xl font-bold leading-tight">{nd.e ?? '？'}</span>
                {nd.m ? <span className="max-w-24 truncate text-xs font-bold">{nd.m}</span> : null}
              </>
            );
            const cls = 'flex min-w-16 flex-col items-center rounded-xl border-2 px-2 py-1';
            const style = { borderColor: color, backgroundColor: `${color}22` };
            return (
              <li key={i}>
                {app ? <Link to={`/kanji/${encodeURIComponent(nd.e!)}`} className={`${cls} border-b-4`} style={style}>{body}</Link> : <div className={cls} style={style}>{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
