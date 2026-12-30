import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Exercise } from '../../../domain/exercise';
import { romaji } from '../../../domain/romaji';
import { createFit, GRID, KANA_MAX_MISSES, KANJI_MAX_MISSES, matchOnScreen, sampleStroke, type Fit, type Pt } from '../../../domain/strokeMatch';
import { flattenPath } from '../../../domain/svgPath';
import type { ExerciseViewProps } from './types';
import { WriteAtEnd } from './WriteAtEnd';

/** Wrong tries on one stroke after which the traced hint appears. */
const HINT_AFTER = 2;
/** Wrong tries on one stroke after which it is accepted anyway, so nobody gets stuck. */
const GIVE_UP_AFTER = 5;

const toPath = (pts: Pt[]) => (pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}${pts.length === 1 ? 'l0.1,0' : ''}` : '');

function startOf(d: string): Pt {
  return flattenPath(d, 1)[0] ?? [0, 0];
}

type Props = ExerciseViewProps<Extract<Exercise, { type: 'write' }>>;

/** Stroke by stroke (default) or draw it all and Check at the end. */
export function WriteExercise(props: Props) {
  return props.exercise.mode === 'end' ? <WriteAtEnd {...props} /> : <WriteByStroke {...props} />;
}

function WriteByStroke({ exercise: ex, locked, onResult, onCanCheck, handle }: Props) {
  const n = ex.strokes.length;
  const kanji = ex.itemId.startsWith('kanji:');
  const expected = useMemo(() => ex.strokes.map((d) => sampleStroke(d)), [ex.strokes]);
  const [done, setDone] = useState(0); // strokes accepted so far
  const [misses, setMisses] = useState<number[]>(() => Array(n).fill(0)); // per stroke: wrong tries and "Show me" presses
  const [ink, setInk] = useState<Pt[]>([]); // stroke being drawn
  const [faded, setFaded] = useState<{ id: number; d: string } | null>(null); // wrong stroke on its way out
  const [flash, setFlash] = useState(false);
  const [shown, setShown] = useState(-1); // stroke index "Show me" was used on
  const [fit, setFit] = useState<Fit>(createFit); // where the user's drawing sits on the box, learned from accepted strokes
  const [note, setNote] = useState(''); // why the last stroke was refused, when it was the order
  const drawing = useRef<Pt[] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const timers = useRef<number[]>([]);
  const reported = useRef(false);
  const fadeId = useRef(0);
  const total = misses.reduce((a, b) => a + b, 0);
  const finished = done >= n;
  const maxMisses = ex.tries !== undefined ? ex.tries - 1 : kanji ? KANJI_MAX_MISSES : KANA_MAX_MISSES;
  const triesLeft = Math.max(0, maxMisses + 1 - total); // at 0 the answer counts as wrong
  const out = ex.tries !== undefined && triesLeft === 0;
  const showHint = !finished && !locked && (misses[done]! >= HINT_AFTER || shown === done || out);

  // Nothing grades by itself: once every stroke is drawn, or no tries are left, Check (or Enter) grades it.
  const canCheck = finished || out;
  useEffect(() => onCanCheck(canCheck && !locked), [canCheck, locked, onCanCheck]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);
  useImperativeHandle(handle, () => ({
    check: () => {
      if (!canCheck || reported.current) return;
      reported.current = true;
      onResult({ correct: total <= maxMisses, given: ex.char, expected: ex.char });
    },
  }), [canCheck, total, maxMisses, ex.char, onResult]);

  const point = (e: PointerEvent<SVGSVGElement>): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * GRID, ((e.clientY - r.top) / r.height) * GRID];
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (locked || finished || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
    if (!pts || locked || finished) return;
    const { verdict, at, fit: next } = matchOnScreen(pts, expected[done]!, fit, expected.slice(done + 1), showHint);
    if (verdict === 'tap') return;
    if (verdict === 'ok') { setFit(next); setNote(''); setDone(done + 1); return; }
    setNote(verdict === 'order' && at !== undefined ? `That's stroke ${done + at + 2}. Draw stroke ${done + 1} first.` : '');
    const m = misses[done]! + 1;
    setMisses(misses.map((v, i) => (i === done ? m : v)));
    setFaded({ id: ++fadeId.current, d: toPath(pts) });
    setFlash(true);
    later(() => setFlash(false), 350);
    if (m >= GIVE_UP_AFTER) later(() => setDone((d) => d + 1), 450);
  };
  const showMe = () => {
    if (locked || finished) return;
    setMisses(misses.map((v, i) => (i === done ? v + 1 : v)));
    setShown(done);
  };

  const full = locked || finished; // show the whole character with numbers once nothing is left to draw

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
        className={`aspect-square w-64 max-w-full select-none rounded-xl border-2 bg-surface text-text transition-colors md:w-80 short:w-44 ${flash ? 'border-danger' : 'border-border'} ${locked ? '' : 'cursor-crosshair'}`}
      >
        <g className="text-border" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 2" fill="none">
          <line x1="54.5" y1="2" x2="54.5" y2="107" />
          <line x1="2" y1="54.5" x2="107" y2="54.5" />
        </g>
        <g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor">
          {ex.strokes.map((d, i) => (i < done || full ? <path key={i} d={d} pathLength={1} className={!full && i === done - 1 ? 'write-snap' : undefined} /> : null))}
          {showHint ? <path key={`hint-${done}-${shown}`} d={ex.strokes[done]} pathLength={1} className="write-hint text-blue" stroke="currentColor" /> : null}
          {faded ? <path key={faded.id} d={faded.d} className="write-fade text-danger" stroke="currentColor" onAnimationEnd={() => setFaded(null)} /> : null}
          {ink.length ? <path d={toPath(ink)} className="text-blue" stroke="currentColor" /> : null}
        </g>
        {showHint ? (() => { const [x, y] = startOf(ex.strokes[done]!); return <circle cx={x} cy={y} r="3.2" className="fill-blue" />; })() : null}
        {full
          ? ex.strokes.map((d, i) => {
              const [x, y] = startOf(d);
              return <text key={i} x={x} y={y} dx="-3" dy="-2" fontSize="7" fontWeight="700" textAnchor="middle" className="fill-muted">{i + 1}</text>;
            })
          : null}
      </svg>
      <div className="flex w-64 max-w-full items-center justify-between md:w-80 short:w-44">
        <span aria-live="polite" className="text-sm font-extrabold text-muted">
          {full ? `${n} ${n === 1 ? 'stroke' : 'strokes'}` : `Stroke ${done + 1} of ${n}`}
          {ex.tries !== undefined && !locked && (out || !finished) ? (
            <span className={`block ${triesLeft <= 1 ? 'text-danger' : ''}`}>{out ? 'No tries left' : `${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left`}</span>
          ) : null}
        </span>
        <button type="button" onClick={showMe} disabled={full}
          className="min-h-9 rounded-xl border-2 border-b-4 border-border px-3 text-sm font-extrabold hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-40">
          Show me
        </button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm font-bold text-danger">{locked ? '' : out ? `Counts as wrong. ${finished ? 'Press Check.' : 'Finish it for practice, or press Check.'}` : full ? '' : note}</p>
    </div>
  );
}
