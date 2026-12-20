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

/** 'tap': too short to be a stroke (ignore). 'ok': accepted. 'wrong': bad shape, direction or place. 'order': it is a later stroke. */
export type StrokeVerdict = 'ok' | 'tap' | 'wrong' | 'order';

/** Mistakes allowed for a correct writing result. */
export const KANA_MAX_MISSES = 2;
export const KANJI_MAX_MISSES = 3;

/** Expected strokes shorter than this (dots, ticks) are judged by direction and rough place only. */
const SHORT = 20;
const MAX_ANGLE = (65 * Math.PI) / 180;
const MAX_ANGLE_SHORT = (120 * Math.PI) / 180;
/** First stroke: how far its centre may be from the expected centre (the user's placement is still unknown). */
const FIRST_CENTER = 46;
/** Later strokes: start and end distance after the fit. */
const PLACE_END = 26;
const PLACE_MEAN = 21;
const PLACE_SHORT = 24;
const SCALE_MIN = 0.5;
const SCALE_MAX = 1.6;
/** Pulls the fitted scale toward 1 while little has been drawn (in squared units over all points). */
const SCALE_PRIOR = 250;
/** A later stroke must fit this much better (cost ratio) than the expected one to call the stroke out of order. */
const ORDER_RATIO = 0.6;

/** How the user's drawing maps onto the KanjiVG box: p -> s*p + t, fitted from the strokes accepted so far. */
export interface Fit {
  s: number;
  tx: number;
  ty: number;
  /** Accepted (user point, expected point) pairs the fit is made from. */
  pairs: [Pt, Pt][];
}

export const createFit = (): Fit => ({ s: 1, tx: 0, ty: 0, pairs: [] });
const mapPt = (f: Fit, p: Pt): Pt => [p[0] * f.s + f.tx, p[1] * f.s + f.ty];
const centroid = (p: Pt[]): Pt => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
const angleDiff = (a: number, b: number) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

/** Fits scale and offset (least squares, scale clamped and pulled toward 1 by little data). */
function fitOf(pairs: [Pt, Pt][]): Fit {
  if (!pairs.length) return createFit();
  const uc = centroid(pairs.map((q) => q[0]));
  const ec = centroid(pairs.map((q) => q[1]));
  let num = 0, den = 0;
  for (const [u, e] of pairs) {
    num += (u[0] - uc[0]) * (e[0] - ec[0]) + (u[1] - uc[1]) * (e[1] - ec[1]);
    den += (u[0] - uc[0]) ** 2 + (u[1] - uc[1]) ** 2;
  }
  const s = Math.min(SCALE_MAX, Math.max(SCALE_MIN, (num + SCALE_PRIOR) / (den + SCALE_PRIOR)));
  return { s, tx: ec[0] - s * uc[0], ty: ec[1] - s * uc[1], pairs };
}

/** The fit after the user's stroke was accepted for this expected stroke. */
export function acceptStroke(fit: Fit, user: Pt[], expected: Pt[]): Fit {
  const u = resample(user);
  const e = expected.length === SAMPLES ? expected : resample(expected);
  return fitOf([...fit.pairs, ...u.map((p, i) => [p, e[i]!] as [Pt, Pt])]);
}

function headingAt(p: Pt[], f: number): number {
  const q = p[Math.round((p.length - 1) * f)]!;
  return Math.atan2(q[1] - p[0]![1], q[0] - p[0]![0]);
}

/** Direction of a stroke: start to end, or start to a third of the way when it comes back on itself (a loop). */
function heading(p: Pt[]): number {
  const len = pathLength(p);
  const chord = dist(p[0]!, p[p.length - 1]!);
  // Ignores the last third of a hooked stroke's end (a flick or hook), which wobbles most.
  const end = chord < len * 0.35 ? p[Math.round((p.length - 1) / 3)]! : p[Math.round((p.length - 1) * 0.75)]!;
  return Math.atan2(end[1] - p[0]![1], end[0] - p[0]![0]);
}

/** Smallest direction difference over a few readings of the strokes (chord, 3/4 and 1/3 of the way): hooks and curves bend only some of them. */
function headingError(a: Pt[], b: Pt[]): number {
  return Math.min(angleDiff(heading(a), heading(b)), angleDiff(headingAt(a, 0.34), headingAt(b, 0.34)), angleDiff(headingAt(a, 1), headingAt(b, 1)));
}

interface Judged { ok: boolean; cost: number }

/** How well a (resampled) user stroke fits one expected stroke after the fit. cost < 1 passes on the numeric parts. */
function judge(u: Pt[], exp: Pt[], fit: Fit): Judged {
  const first = fit.pairs.length === 0;
  const m = u.map((p) => mapPt(fit, p));
  const expLen = pathLength(exp);
  const userLen = pathLength(m);
  const short = expLen < SHORT;
  // Direction.
  const dirErr = short && expLen < 15 ? 0 : headingError(m, exp);
  const maxAngle = short ? MAX_ANGLE_SHORT : MAX_ANGLE;
  if (dirErr > maxAngle) return { ok: false, cost: 9 };
  // Placement.
  let place: number;
  let placeMax: number;
  if (first) {
    place = dist(centroid(m), centroid(exp));
    placeMax = FIRST_CENTER;
    if (place > placeMax) return { ok: false, cost: 9 };
  } else {
    const ds = dist(m[0]!, exp[0]!), de = dist(m[SAMPLES - 1]!, exp[SAMPLES - 1]!);
    place = (ds + de) / 2;
    placeMax = short ? PLACE_SHORT : PLACE_MEAN;
    if (place > placeMax || Math.max(ds, de) > (short ? PLACE_SHORT + 6 : PLACE_END)) return { ok: false, cost: 9 };
  }
  const placeCost = place / placeMax;
  const dirCost = dirErr / maxAngle;
  if (short) return { ok: true, cost: placeCost + dirCost };
  // Size: compared with the expected stroke, once the fit knows the placement.
  const ratio = userLen / expLen;
  if (expLen >= 30 && (ratio < (first ? 0.45 : 0.6) || ratio > (first ? 2.3 : 2))) return { ok: false, cost: 9 };
  // Shape, on its own: both centred, the user's scaled to the expected length.
  const k = expLen / Math.max(userLen, 1e-6);
  const mc = centroid(m), ec = centroid(exp);
  let sum = 0;
  for (let i = 0; i < SAMPLES; i++) sum += Math.hypot((m[i]![0] - mc[0]) * k - (exp[i]![0] - ec[0]), (m[i]![1] - mc[1]) * k - (exp[i]![1] - ec[1]));
  const shapeTol = Math.min(17, Math.max(8, 5 + expLen * 0.16));
  const shapeCost = sum / SAMPLES / shapeTol;
  return { ok: shapeCost <= 1, cost: shapeCost + placeCost + dirCost };
}

/** 'tap' (ignore), 'ok' or 'wrong' for the stroke expected next. `later`: the strokes still to come; one that fits clearly better means 'order'. */
export function matchStroke(user: Pt[], expected: Pt[], fit: Fit = createFit(), later: Pt[][] = []): StrokeVerdict {
  return matchOrder(user, expected, fit, later).verdict;
}

/** Like matchStroke, and `at`: which of `later` (0 = the one after expected) it is, when the verdict is 'order'. */
export function matchOrder(user: Pt[], expected: Pt[], fit: Fit, later: Pt[][] = []): { verdict: StrokeVerdict; at?: number } {
  if (pathLength(user) < MIN_USER_LENGTH) return { verdict: 'tap' };
  const u = resample(user);
  const exp = expected.length === SAMPLES ? expected : resample(expected);
  const mine = judge(u, exp, fit);
  let best = -1, bestCost = Infinity;
  later.forEach((l, i) => {
    const lr = l.length === SAMPLES ? l : resample(l);
    // Nothing is known about the placement before the first stroke: a short later stroke could be anything, so don't call it out of order.
    if (fit.pairs.length === 0 && pathLength(lr) < SHORT) return;
    const j = judge(u, lr, fit);
    if (j.ok && j.cost < bestCost) { best = i; bestCost = j.cost; }
  });
  // With nothing accepted yet, placement is unknown, so only a stroke that does not fit the expected one at all can be called out of order.
  if (best >= 0 && (!mine.ok || (fit.pairs.length > 0 && bestCost < mine.cost * ORDER_RATIO))) return { verdict: 'order', at: best };
  return { verdict: mine.ok ? 'ok' : 'wrong' };
}
