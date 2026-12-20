// Tiny SVG path sampler for KanjiVG strokes (commands M m C c S s L l H h V v Z z). Pure, so it works in jsdom and tests.
export type Pt = [number, number];

const TOKEN = /([a-zA-Z])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps: number, out: Pt[]): void {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
}

/** Dense polyline along an SVG path (about `steps` points per curve). */
export function flattenPath(d: string, steps = 24): Pt[] {
  const tokens: (string | number)[] = [];
  for (const m of d.matchAll(TOKEN)) tokens.push(m[1] ?? Number(m[2]));
  const out: Pt[] = [];
  let i = 0;
  let cmd = '';
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastCtrl: Pt | null = null; // second control point of the previous C/S, for smooth curves
  const num = (): number => {
    const v = tokens[i++];
    return typeof v === 'number' ? v : 0;
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === 'string') cmd = tokens[i++] as string;
    else if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? cur[0] : 0;
    const oy = rel ? cur[1] : 0;
    switch (cmd.toUpperCase()) {
      case 'M': { cur = [ox + num(), oy + num()]; start = cur; out.push(cur); lastCtrl = null; break; }
      case 'L': { cur = [ox + num(), oy + num()]; out.push(cur); lastCtrl = null; break; }
      case 'H': { cur = [(rel ? cur[0] : 0) + num(), cur[1]]; out.push(cur); lastCtrl = null; break; }
      case 'V': { cur = [cur[0], (rel ? cur[1] : 0) + num()]; out.push(cur); lastCtrl = null; break; }
      case 'C': {
        const p1: Pt = [ox + num(), oy + num()];
        const p2: Pt = [ox + num(), oy + num()];
        const p3: Pt = [ox + num(), oy + num()];
        cubic(cur, p1, p2, p3, steps, out);
        cur = p3; lastCtrl = p2;
        break;
      }
      case 'S': {
        const p1: Pt = lastCtrl ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : cur;
        const p2: Pt = [ox + num(), oy + num()];
        const p3: Pt = [ox + num(), oy + num()];
        cubic(cur, p1, p2, p3, steps, out);
        cur = p3; lastCtrl = p2;
        break;
      }
      case 'Z': { cur = start; out.push(cur); lastCtrl = null; break; }
      default: i++; // unknown command: skip a token so we always finish
    }
  }
  return out;
}
