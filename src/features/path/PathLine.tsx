import { useLayoutEffect, useRef, useState } from 'react';
import type { NodeState } from './unlock';

interface Stop { x: number; top: number; bottom: number; state: string }

/** Only the last stretch up to your current lesson draws itself: the page opens there, and a whole level takes too long. */
const DRAWN = 6;

/** The line that joins a whole track, drawn behind it: solid where you have been, dashes moving on from your current
 *  lesson, faint dashes for the rest. Put it first inside a `relative isolate` box. It joins every `[data-path-stop]`
 *  in the box (lesson circles and group cards) from top to bottom; the attribute's value is the stop's NodeState. */
export function PathLine({ states }: { states: Map<string, NodeState> }) {
  const ref = useRef<SVGSVGElement>(null);
  const [stops, setStops] = useState<Stop[]>([]);

  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const measure = () => {
      const o = box.getBoundingClientRect();
      const next = [...box.querySelectorAll<HTMLElement>('[data-path-stop]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left - o.left + r.width / 2), top: Math.round(r.top - o.top), bottom: Math.round(r.bottom - o.top), state: el.dataset.pathStop ?? 'locked' };
      });
      setStops((prev) => (prev.length === next.length && prev.every((p, i) => p.x === next[i]!.x && p.top === next[i]!.top && p.bottom === next[i]!.bottom && p.state === next[i]!.state) ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure); // opening or folding a group changes the height
    ro.observe(box);
    return () => ro.disconnect();
  }, [states]);

  const kinds = stops.slice(1).map((b, i) => {
    const a = stops[i]!;
    return a.state === 'done' && b.state !== 'locked' ? 'done' : a.state === 'current' ? 'next' : 'later';
  });
  const lastDone = kinds.lastIndexOf('done');

  return (
    <svg ref={ref} aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible" fill="none" strokeWidth={6} strokeLinecap="round">
      {kinds.map((kind, i) => {
        const a = stops[i]!;
        const b = stops[i + 1]!;
        const mid = (a.bottom + b.top) / 2;
        const d = `M${a.x} ${a.bottom} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.top}`;
        // Counted from where you are, so opening an earlier group does not replay the drawing.
        const key = i - lastDone;
        const turn = key + DRAWN - 1;
        if (kind === 'done') return <path key={key} data-line="done" d={d} pathLength={1} className={`stroke-primary ${turn >= 0 ? 'path-line-draw' : ''}`} style={turn >= 0 ? { animationDelay: `${turn * 0.12}s` } : undefined} />;
        if (kind === 'next') return <path key={key} data-line="next" d={d} strokeDasharray="1 14" className="path-line-flow stroke-primary" />;
        return <path key={key} data-line="later" d={d} strokeDasharray="1 14" className="stroke-border" />;
      })}
    </svg>
  );
}
