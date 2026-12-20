import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { gradeWhole, GRID, MIN_USER_LENGTH, pathLength, sampleStroke, WHOLE_KANA_MAX_SLIPS, WHOLE_KANJI_MAX_SLIPS, type Pt, type WholeGrade } from '../../../domain/strokeMatch';
import { flattenPath } from '../../../domain/svgPath';
import type { ExerciseViewProps } from './types';

const toPath = (pts: Pt[]) => (pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}${pts.length === 1 ? 'l0.1,0' : ''}` : '');
const startOf = (d: string): Pt => flattenPath(d, 1)[0] ?? [0, 0];
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const WATCH_MS = 650;

/** Plain list of what went wrong, in stroke order. */
export function problems(g: WholeGrade): string[] {
  const out: string[] = [];
  g.expected.forEach((e, i) => {
    if (e.status === 'order') out.push(`Stroke ${i + 1}: wrong order (you drew it ${ordinal(e.drawnAs!)})`);
    else if (e.status === 'backwards') out.push(`Stroke ${i + 1}: backwards`);
    else if (e.status === 'wrong') out.push(`Stroke ${i + 1}: wrong shape or place`);
    else if (e.status === 'missing') out.push(`Stroke ${i + 1}: missing`);
  });
  if (g.extra) out.push(g.extra === 1 ? '1 extra stroke' : `${g.extra} extra strokes`);
  return out;
}

/** Check at the end: draw the whole character with no feedback, press Check, then see which strokes were right. */
export function WriteAtEnd({ exercise: ex, locked, onResult, onCanCheck, handle }: ExerciseViewProps<Extract<Exercise, { type: 'write' }>>) {
  const n = ex.strokes.length;
  const kanji = ex.itemId.startsWith('kanji:');
  const expected = useMemo(() => ex.strokes.map((d) => sampleStroke(d)), [ex.strokes]);
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [ink, setInk] = useState<Pt[]>([]);
  const [result, setResult] = useState<WholeGrade | null>(null);
  const [cur, setCur] = useState<number | null>(null); // "Watch the order": stroke being drawn
  const drawing = useRef<Pt[] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef(strokes);
  latest.current = strokes;
  const done = useRef(false);
  const maxSlips = kanji ? WHOLE_KANJI_MAX_SLIPS : WHOLE_KANA_MAX_SLIPS;
  const frozen = locked || !!result;

  useEffect(() => onCanCheck(strokes.length > 0 && !frozen), [strokes.length, frozen, onCanCheck]);
  const check = useCallback(() => {
    if (done.current || !latest.current.length) return;
    done.current = true;
    const g = gradeWhole(latest.current, expected, maxSlips);
    setResult(g);
    onResult({ correct: g.correct, given: ex.char, expected: ex.char });
  }, [expected, maxSlips, onResult, ex.char]);
  useImperativeHandle(handle, () => ({ check }), [check]);

  // Out of time or otherwise locked without Check: still show the answer.
  const grade = useMemo(() => result ?? (locked ? gradeWhole(strokes, expected, maxSlips) : null), [result, locked, strokes, expected, maxSlips]);

  useEffect(() => {
    if (cur === null || reduced()) return;
    const t = window.setTimeout(() => setCur(cur + 1 >= n ? null : cur + 1), WATCH_MS);
    return () => window.clearTimeout(t);
  }, [cur, n]);

  const point = (e: PointerEvent<SVGSVGElement>): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * GRID, ((e.clientY - r.top) / r.height) * GRID];
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (frozen || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = [point(e)];
    setInk(drawing.current);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawing.current) return;
    drawing.current = [...drawing.current, point(e)];
    setInk(drawing.current);
  };
  const up = () => {
    const pts = drawing.current;
    drawing.current = null;
    setInk([]);
    if (!pts || frozen || pathLength(pts) < MIN_USER_LENGTH) return;
    setStrokes((s) => [...s, pts]);
  };
  const watch = () => setCur(cur === null ? (reduced() ? n - 1 : 0) : null);

  const watching = cur !== null;
  const shownUser = grade ? grade.user : [];
  const bad = problems(grade ?? { correct: true, expected: [], user: [], extra: 0, slips: 0 });

  return (
    <div className="flex min-h-full flex-col items-center gap-3 short:gap-2">
      <div className="w-full space-y-1 pt-2 text-left short:pt-0">
        <p className="text-lg font-extrabold text-text md:text-2xl short:text-base">{kanji ? 'Write this kanji' : `Write this ${ex.prompt.hint ?? 'kana'}`}</p>
      </div>
      <div className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-border bg-surface-2 px-4 py-3 text-center short:py-1.5">
        <span className="text-3xl font-extrabold md:text-4xl short:text-2xl">{ex.prompt.text}</span>
        {ex.reading ? (
          <span className="text-base font-bold text-muted"><span lang="ja">{ex.reading}</span> <span className="text-sm">({romaji(ex.reading)})</span></span>
        ) : null}
      </div>
      <svg
        ref={svg}
        viewBox={`0 0 ${GRID} ${GRID}`}
        role="img"
        aria-label="Drawing area"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ touchAction: 'none' }}
        className={`aspect-square w-64 max-w-full select-none rounded-xl border-2 border-border bg-surface text-text md:w-80 short:w-44 ${frozen ? '' : 'cursor-crosshair'}`}
      >
        <g className="text-border" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 2" fill="none">
          <line x1="54.5" y1="2" x2="54.5" y2="107" />
          <line x1="2" y1="54.5" x2="107" y2="54.5" />
        </g>
        {grade && !watching ? (
          <g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" opacity="0.18" data-testid="answer">
            {ex.strokes.map((d, i) => <path key={i} d={d} />)}
          </g>
        ) : null}
        {watching ? (
          <g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-blue" stroke="currentColor">
            {ex.strokes.map((d, i) => (i <= cur ? <path key={`${i}-${i === cur}`} d={d} pathLength={1} style={i === cur && !reduced() ? { strokeDasharray: 1, animation: 'write-draw 0.55s ease-out both' } : undefined} /> : null))}
          </g>
        ) : (
          <g fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" className={grade ? undefined : 'text-text'}>
            {strokes.map((s, i) => {
              const st = shownUser[i]?.status;
              return <path key={i} d={toPath(s)} className={grade ? (st === 'ok' ? 'text-primary' : 'text-danger') : 'text-text'} data-status={st} />;
            })}
            {ink.length ? <path d={toPath(ink)} className="text-text" stroke="currentColor" /> : null}
          </g>
        )}
        {grade
          ? ex.strokes.map((d, i) => {
              if (watching && i > cur) return null;
              const [x, y] = startOf(d);
              return <text key={i} x={x} y={y} dx="-3" dy="-2" fontSize="7" fontWeight="700" textAnchor="middle" className="fill-muted">{i + 1}</text>;
            })
          : null}
      </svg>
      {grade ? (
        <div className="flex w-64 max-w-full flex-col gap-2 md:w-80 short:w-44" aria-live="polite">
          {bad.length ? (
            <ul className="space-y-0.5 text-sm font-bold text-danger" data-testid="problems">
              {bad.map((b) => <li key={b}>{b}</li>)}
            </ul>
          ) : (
            <p className="text-sm font-bold text-muted">Every stroke in the right order.</p>
          )}
          <button type="button" onClick={watch}
            className="min-h-9 self-start rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2">
            {watching ? (reduced() ? 'Show my drawing' : 'Stop') : 'Watch the order'}
          </button>
        </div>
      ) : (
        <div className="flex w-64 max-w-full items-center justify-between md:w-80 short:w-44">
          <span aria-live="polite" className="text-sm font-extrabold text-muted">{strokes.length === 1 ? '1 stroke drawn' : `${strokes.length} strokes drawn`}</span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length || frozen}
              className="min-h-9 rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-40">
              Undo
            </button>
            <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length || frozen}
              className="min-h-9 rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-40">
              Clear
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
