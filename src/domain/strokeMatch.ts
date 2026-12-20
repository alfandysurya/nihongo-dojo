// Judges one hand-drawn stroke against one KanjiVG stroke. Pure: both are point lists in the 109x109 KanjiVG space.
import { flattenPath, type Pt } from './svgPath';

export type { Pt };
export const GRID = 109;
/** Points both strokes are resampled to before comparing. */
export const SAMPLES = 16;
/** Strokes shorter than this (a stray tap) are ignored, not counted as a miss. */
export const MIN_USER_LENGTH = 3;

export const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function pathLength(p: Pt[]): number {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += dist(p[i - 1]!, p[i]!);
  return s;
}

/** n points equally spaced along the polyline (first and last point kept). */
export function resample(p: Pt[], n = SAMPLES): Pt[] {
  if (p.length === 0) return [];
  const total = pathLength(p);
  if (p.length === 1 || total === 0) return Array.from({ length: n }, () => p[0]!);
  const step = total / (n - 1);
  const out: Pt[] = [p[0]!];
  let acc = 0;
  let prev = p[0]!;
  for (let i = 1; i < p.length && out.length < n; ) {
    const cur = p[i]!;
    const seg = dist(prev, cur);
    if (acc + seg >= step && seg > 0) {
      const t = (step - acc) / seg;
      const q: Pt = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
      out.push(q);
      prev = q;
      acc = 0;
    } else {
      acc += seg;
      prev = cur;
      i++;
    }
  }
  while (out.length < n) out.push(p[p.length - 1]!);
  out[n - 1] = p[p.length - 1]!;
  return out;
}

/** Expected points of a KanjiVG path d. */
export const sampleStroke = (d: string, n = SAMPLES): Pt[] => resample(flattenPath(d), n);

export type StrokeVerdict = 'ok' | 'tap' | 'wrong';

/** Allowed distance (units of 109) for a stroke of this length: generous, a little more for long strokes. */
export function tolerance(expectedLength: number): number {
  return Math.min(17, Math.max(11, 9 + expectedLength * 0.12));
}

/** 'tap': too short to be a stroke (ignore). 'ok': right place, shape and direction. 'wrong' otherwise. */
export function matchStroke(user: Pt[], expected: Pt[]): StrokeVerdict {
  if (pathLength(user) < MIN_USER_LENGTH) return 'tap';
  const exp = expected.length === SAMPLES ? expected : resample(expected);
  const u = resample(user);
  const tol = tolerance(pathLength(exp));
  // Direction and placement: the pen must start and end near where the real stroke does (a reversed stroke fails here).
  if (dist(u[0]!, exp[0]!) > tol * 1.25 || dist(u[SAMPLES - 1]!, exp[SAMPLES - 1]!) > tol * 1.25) return 'wrong';
  // Shape: mean distance between matching points.
  let sum = 0;
  for (let i = 0; i < SAMPLES; i++) sum += dist(u[i]!, exp[i]!);
  return sum / SAMPLES <= tol ? 'ok' : 'wrong';
}
