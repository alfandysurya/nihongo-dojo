import { useEffect, useState } from 'react';

const startOf = (d: string): [number, number] => {
  const m = /^M\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/.exec(d);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
};

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Stroke-order drawing (KanjiVG paths, viewBox 0 0 109 109) with stroke numbers and a play button that draws the strokes one by one. */
export function StrokeOrder({ strokes, colors, label, sizeClass = 'w-48 sm:w-56', className = '', controls = true }: {
  strokes: string[];
  colors?: (string | undefined)[];
  label: string;
  sizeClass?: string;
  className?: string;
  /** false hides the play button (a second, coloured copy next to a main one). */
  controls?: boolean;
}) {
  const n = strokes.length;
  const [cur, setCur] = useState<number | null>(null); // stroke being drawn; null = not animating
  const [nums, setNums] = useState(false);

  useEffect(() => {
    if (cur === null) return;
    const t = setTimeout(() => setCur(cur + 1 >= n ? null : cur + 1), 650);
    return () => clearTimeout(t);
  }, [cur, n]);
  const key = strokes.join('|');
  useEffect(() => { setCur(null); setNums(false); }, [key]);

  const play = () => {
    if (reduced()) { setNums((v) => !v); return; }
    setNums(true);
    setCur(0);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <style>{'@keyframes nd-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}'}</style>
      <svg viewBox="0 0 109 109" role="img" aria-label={`${label} strokes`} className={`mx-auto block aspect-square rounded-xl border-2 border-border bg-surface-2 text-text ${sizeClass}`}>
        <g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          {strokes.map((d, i) => {
            const hidden = cur !== null && i > cur;
            const drawing = cur === i;
            return (
              <path key={`${i}-${drawing}`} d={d} pathLength={1} stroke={colors?.[i] ?? 'currentColor'}
                strokeDasharray={drawing ? 1 : undefined}
                style={{ opacity: hidden ? 0 : 1, ...(drawing ? { animation: 'nd-draw 0.55s ease-out forwards' } : {}) }} />
            );
          })}
        </g>
        {nums ? strokes.map((d, i) => {
          if (cur !== null && i > cur) return null;
          const [x, y] = startOf(d);
          return <text key={i} x={x} y={y} dx="-2" dy="-1.5" fontSize="7" fontWeight="700" textAnchor="middle" fill="currentColor" className="text-muted" stroke="none">{i + 1}</text>;
        }) : null}
      </svg>
      {controls ? <div className="flex justify-center">
        <button type="button" onClick={play} aria-pressed={nums}
          className="min-h-9 rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2">
          {reduced() ? (nums ? 'Hide numbers' : 'Show stroke order') : '▶ Stroke order'}
        </button>
      </div> : null}
    </div>
  );
}
