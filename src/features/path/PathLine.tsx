import { useLayoutEffect, useRef, useState } from 'react';
import type { NodeState } from './unlock';

interface Circle { x: number; top: number; bottom: number }

/** The line that joins one group's lessons, drawn behind them: solid where you have been, dashes moving on from your
 *  current lesson, faint dashes for the rest. Put it first inside a `relative isolate` box that holds the circles
 *  (`[data-path-node]`), in lesson order. */
export function PathLine({ states }: { states: NodeState[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [circles, setCircles] = useState<Circle[]>([]);

  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const measure = () => {
      const o = box.getBoundingClientRect();
      const next = [...box.querySelectorAll('[data-path-node]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left - o.left + r.width / 2), top: Math.round(r.top - o.top), bottom: Math.round(r.bottom - o.top) };
      });
      setCircles((prev) => (prev.length === next.length && prev.every((p, i) => p.x === next[i]!.x && p.top === next[i]!.top && p.bottom === next[i]!.bottom) ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [states]);

  return (
    <svg ref={ref} aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible" fill="none" strokeWidth={6} strokeLinecap="round">
      {circles.slice(1).map((b, i) => {
        const a = circles[i]!;
        const mid = (a.bottom + b.top) / 2;
        const d = `M${a.x} ${a.bottom} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.top}`;
        const kind = states[i] === 'done' && states[i + 1] !== 'locked' ? 'done' : states[i] === 'current' ? 'next' : 'later';
        if (kind === 'done') return <path key={i} data-line="done" d={d} pathLength={1} className="path-line-draw stroke-primary" style={{ animationDelay: `${i * 0.12}s` }} />;
        if (kind === 'next') return <path key={i} data-line="next" d={d} strokeDasharray="1 14" className="path-line-flow stroke-primary" />;
        return <path key={i} data-line="later" d={d} strokeDasharray="1 14" className="stroke-border" />;
      })}
    </svg>
  );
}
