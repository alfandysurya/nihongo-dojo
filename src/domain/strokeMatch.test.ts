import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flattenPath } from './svgPath';
import { acceptStroke, createFit, gradeWhole, isSmallLoop, matchOnScreen, matchOrder, matchStroke, MIN_USER_LENGTH, pathLength, resample, sampleStroke, type Pt } from './strokeMatch';

const kana = JSON.parse(readFileSync('public/content/kana-strokes.json', 'utf8')) as Record<string, string[]>;
const kanji = JSON.parse(readFileSync('public/content/kanji-study.json', 'utf8')) as Record<string, { strokes: string[] }>;
const strokesOf = (c: string) => kana[c] ?? kanji[c]!.strokes;
/** What a finger would give: the stroke path, a little shaky and with few points. */
const drawn = (d: string, jitter = 0, every = 3): Pt[] => {
  const p = flattenPath(d, 12).filter((_, i, a) => i % every === 0 || i === a.length - 1);
  return p.map(([x, y], i) => [x + Math.sin(i * 2.1) * jitter, y + Math.cos(i * 1.7) * jitter] as Pt);
};

describe('svgPath', () => {
  it('follows lines, relative moves and smooth curves', () => {
    expect(flattenPath('M10,10 L20,10 l0,10')).toEqual([[10, 10], [20, 10], [20, 20]]);
    const p = flattenPath('M0,0c10,0,10,10,10,10s0,10,-10,10', 4);
    expect(p[0]).toEqual([0, 0]);
    expect(p.at(-1)![0]).toBeCloseTo(0);
    expect(p.at(-1)![1]).toBeCloseTo(20);
  });
});

describe('resample', () => {
  it('gives n equally spaced points keeping both ends', () => {
    const r = resample([[0, 0], [100, 0]], 5);
    expect(r).toEqual([[0, 0], [25, 0], [50, 0], [75, 0], [100, 0]]);
  });
});

describe('matchStroke', () => {
  it('accepts 一 and rejects it reversed or as a vertical line', () => {
    const [d] = strokesOf('一');
    const exp = sampleStroke(d!);
    expect(matchStroke(drawn(d!), exp)).toBe('ok');
    expect(matchStroke(drawn(d!, 3), exp)).toBe('ok');
    expect(matchStroke([...drawn(d!)].reverse(), exp)).toBe('wrong');
    expect(matchStroke([[54, 10], [54, 60], [54, 100]], exp)).toBe('wrong');
  });

  it('tells the two strokes of 十 apart', () => {
    const [h, v] = strokesOf('十').map((d) => sampleStroke(d));
    const [dh, dv] = strokesOf('十');
    expect(matchStroke(drawn(dh!), h!)).toBe('ok');
    expect(matchStroke(drawn(dv!), v!)).toBe('ok');
    expect(matchStroke(drawn(dh!), v!)).toBe('wrong');
    expect(matchStroke(drawn(dv!), h!)).toBe('wrong');
  });

  it('checks あ stroke by stroke, in order', () => {
    const ds = strokesOf('あ');
    const exp = ds.map((d) => sampleStroke(d));
    ds.forEach((d, i) => {
      expect(matchStroke(drawn(d, 2), exp[i]!)).toBe('ok');
      exp.forEach((e, j) => { if (j !== i) expect(matchStroke(drawn(d), e)).toBe('wrong'); });
    });
  });

  it('ignores a tap but not a short wrong stroke', () => {
    const exp = sampleStroke(strokesOf('一')[0]!);
    expect(matchStroke([[50, 50], [51, 50]], exp)).toBe('tap');
    expect(pathLength([[50, 50], [51, 50]])).toBeLessThan(MIN_USER_LENGTH);
    expect(matchStroke([[50, 50], [60, 50]], exp)).toBe('wrong');
  });

  it('accepts a dot only near its place', () => {
    const exp = sampleStroke(strokesOf('ぱ')[3]!);
    expect(matchStroke([[exp[0]![0] + 2, exp[0]![1]], [exp[15]![0] + 2, exp[15]![1] + 2]], exp)).not.toBe('wrong');
    expect(matchStroke([[5, 5], [10, 10]], exp)).toBe('wrong');
  });
});

/** A finger drawing the whole character: scaled about the box centre, shifted, with wobble (deterministic). */
const drawAt = (d: string, scale: number, dx: number, dy: number, wobble: number, seed: number): Pt[] =>
  flattenPath(d, 12).filter((_, i, a) => i % 3 === 0 || i === a.length - 1).map(([x, y], i) => [
    54.5 + (x - 54.5) * scale + dx + Math.sin(i * 2.1 + seed) * wobble,
    54.5 + (y - 54.5) * scale + dy + Math.cos(i * 1.7 + seed * 1.3) * wobble,
  ] as Pt);

const all: [string, string[]][] = [...Object.entries(kana), ...Object.entries(kanji).map(([c, k]) => [c, k.strokes] as [string, string[]])];
const reportLine = (name: string, v: string) => process.stdout.write(`[tuning] ${name}: ${v}\n`);

/** Runs a character through the matcher the way the exercise does; returns the number of misses before each stroke was accepted. */
function playThrough(ds: string[], draw: (d: string, i: number) => Pt[]): number {
  const exp = ds.map((d) => sampleStroke(d));
  let fit = createFit(), misses = 0;
  for (let i = 0; i < ds.length; i++) {
    const u = draw(ds[i]!, i);
    if (matchStroke(u, exp[i]!, fit, exp.slice(i + 1)) !== 'ok') { misses++; fit = acceptStroke(fit, u, exp[i]!); } // the exercise gives up after a few tries; count it
    else fit = acceptStroke(fit, u, exp[i]!);
  }
  return misses;
}

describe('forgiving placement, strict order', () => {
  const cases: [number, number, number][] = [[0.7, 15, 15], [0.7, -15, -15], [1.3, 15, -15], [1.3, -15, 15], [0.7, 0, 0], [1.3, 0, 0], [1, 10, -10]];
  it('accepts whole kana and kanji drawn smaller, bigger, shifted and wobbly (every placement, every character)', () => {
    const fails: string[] = [];
    let n = 0;
    for (const [c, ds] of all) {
      for (const [sc, dx, dy] of cases) {
        n++;
        if (playThrough(ds, (d, i) => drawAt(d, sc, dx, dy, 2, i)) > 0) fails.push(`${c}@${sc}`);
      }
    }
    reportLine('whole characters (all placements) failing at least once', `${fails.length}/${n} ${fails.slice(0, 20).join(' ')}`);
    expect(fails.length / n).toBeLessThanOrEqual(0.02);
  });

  it('rejects reversed strokes', () => {
    let pass = 0, total = 0;
    for (const [, ds] of all) {
      const exp = ds.map((d) => sampleStroke(d));
      let fit = createFit();
      ds.forEach((d, i) => {
        const u = drawAt(d, 0.85, 5, -5, 1.5, i);
        if (pathLength(exp[i]!) > 30) { total++; if (matchStroke([...u].reverse(), exp[i]!, fit) === 'ok') pass++; }
        fit = acceptStroke(fit, u, exp[i]!);
      });
    }
    reportLine('reversed accepted', `${pass}/${total}`);
    expect(total).toBeGreaterThan(500);
    expect(pass / total).toBeLessThanOrEqual(0.05);
  });

  it('rejects a swapped pair of strokes at the first swapped stroke', () => {
    let rejected = 0, total = 0;
    for (const [, ds] of all) {
      const exp = ds.map((d) => sampleStroke(d));
      // Pick a pair (i, j) of long strokes that differ in shape and direction.
      let pair: [number, number] | null = null;
      for (let i = 0; i < ds.length && !pair; i++) {
        for (let j = i + 1; j < ds.length; j++) {
          if (pathLength(exp[i]!) < 20 || pathLength(exp[j]!) < 20) continue;
          const a = Math.atan2(exp[i]!.at(-1)![1] - exp[i]![0]![1], exp[i]!.at(-1)![0] - exp[i]![0]![0]);
          const b = Math.atan2(exp[j]!.at(-1)![1] - exp[j]![0]![1], exp[j]!.at(-1)![0] - exp[j]![0]![0]);
          const diff = Math.abs(a - b) % (2 * Math.PI);
          if (Math.min(diff, 2 * Math.PI - diff) > Math.PI / 4) { pair = [i, j]; break; }
        }
      }
      if (!pair) continue;
      const [i, j] = pair;
      // Strokes before i are drawn right; at position i the user draws stroke j (skipping ahead).
      let fit = createFit();
      for (let k = 0; k < i; k++) fit = acceptStroke(fit, drawAt(ds[k]!, 0.85, 5, 5, 1.5, k), exp[k]!);
      total++;
      const v = matchStroke(drawAt(ds[j]!, 0.85, 5, 5, 1.5, j), exp[i]!, fit, exp.slice(i + 1));
      if (v !== 'ok') rejected++;
    }
    reportLine('swapped rejected', `${rejected}/${total}`);
    expect(total).toBeGreaterThan(300);
    expect(rejected / total).toBeGreaterThanOrEqual(0.9);
  });

  it('says which stroke it was when drawn out of order', () => {
    const ds = strokesOf('十');
    const exp = ds.map((d) => sampleStroke(d));
    expect(matchOrder(drawn(ds[1]!), exp[0]!, createFit(), exp.slice(1))).toEqual({ verdict: 'order', at: 0 });
    expect(matchOrder(drawn(ds[0]!), exp[0]!, createFit(), exp.slice(1)).verdict).toBe('ok');
  });

  it('still accepts the right stroke of 三 although its neighbours look alike', () => {
    const ds = strokesOf('三');
    const exp = ds.map((d) => sampleStroke(d));
    let fit = createFit();
    ds.forEach((d, i) => { const u = drawAt(d, 0.8, 8, 6, 2, i); expect(matchStroke(u, exp[i]!, fit, exp.slice(i + 1))).toBe('ok'); fit = acceptStroke(fit, u, exp[i]!); });
  });

  it('mostly rejects another stroke of the same character at the same position', () => {
    // As in real drawing, the strokes still to come are passed, so drawing a later stroke early is an order mistake, not 'ok'.
    // Neighbouring strokes often run parallel and close (the bars of 三, 田, 言) and placement and ticks are judged loosely, so a
    // few pass here (nearly all one stroke apart).
    let pass = 0, total = 0;
    for (const [, ds] of all) {
      const exp = ds.map((d) => sampleStroke(d));
      // The expected stroke is j (j >= 1, so the fit knows the placement from strokes 0..j-1); the user draws another stroke i at its true place.
      let fit = createFit();
      ds.forEach((_, j) => {
        if (j > 0) ds.forEach((d, i) => {
          if (i === j) return;
          total++;
          if (matchStroke(drawn(d), exp[j]!, fit, exp.slice(j + 1)) === 'ok') pass++;
        });
        fit = acceptStroke(fit, drawn(ds[j]!), exp[j]!);
      });
    }
    reportLine('other stroke accepted', `${pass}/${total}`);
    expect(pass / total).toBeLessThan(0.08);
  });
});

describe('strokes drawn on top of the ideal ones on screen', () => {
  const styles: [number, number, number][] = [[1, 0, 0], [0.7, 0, 0], [0.7, -15, -15], [0.7, 15, 15], [1.3, 0, 0]];
  it('accepts tracing the guide, however the earlier strokes were drawn', () => {
    const refused: string[] = [];
    let total = 0;
    for (const [c, ds] of all) for (const [sc, dx, dy] of styles) {
      const exp = ds.map((d) => sampleStroke(d));
      let fit = createFit();
      ds.forEach((d, i) => {
        total++;
        if (matchOnScreen(drawn(d, 2), exp[i]!, fit, exp.slice(i + 1), true).verdict !== 'ok') refused.push(`${c}${i + 1}@${sc}`);
        fit = acceptStroke(fit, drawAt(d, sc, dx, dy, 1.5, i), exp[i]!);
      });
    }
    reportLine('traced guide refused', `${refused.length}/${total} ${refused.slice(0, 10).join(' ')}`);
    expect(refused.length / total).toBeLessThanOrEqual(0.005);
  });

  it('without the guide, takes the next stroke in either place but not a later one', () => {
    for (const [sc, dx, dy] of [[0.7, 15, 15], [0.7, -15, -15]] as const) {
      let right = 0, rightN = 0, early = 0, earlyN = 0;
      for (const [, ds] of all) {
        const exp = ds.map((d) => sampleStroke(d));
        let fit = createFit();
        ds.forEach((d, j) => {
          const later = exp.slice(j + 1);
          if (j > 0) {
            rightN++;
            if (matchOnScreen(drawn(d), exp[j]!, fit, later).verdict === 'ok') right++;
            ds.slice(j + 1).forEach((o, i) => { earlyN++; if (matchOnScreen(drawAt(o, sc, dx, dy, 0, i), exp[j]!, fit, later).verdict === 'ok') early++; });
          }
          fit = acceptStroke(fit, drawAt(d, sc, dx, dy, 0, j), exp[j]!);
        });
      }
      reportLine(`${dx}: next stroke on screen accepted / later stroke accepted`, `${right}/${rightN} ${early}/${earlyN}`);
      expect(right / rightN).toBeGreaterThan(0.85);
      expect(early / earlyN).toBeLessThan(0.02);
    }
  });

  it('still refuses reversed strokes, with or without the guide', () => {
    for (const guided of [false, true]) {
      let back = 0, backN = 0;
      for (const [, ds] of all) {
        const exp = ds.map((d) => sampleStroke(d));
        let fit = createFit();
        ds.forEach((d, j) => {
          const later = exp.slice(j + 1);
          if (pathLength(exp[j]!) > 30) { backN++; if (matchOnScreen([...drawn(d, 2)].reverse(), exp[j]!, fit, later, guided).verdict === 'ok') back++; }
          fit = acceptStroke(fit, drawAt(d, 0.7, 15, 15, 1.5, j), exp[j]!);
        });
      }
      reportLine(`on screen, guided ${guided}: reversed accepted`, `${back}/${backN}`);
      expect(back / backN).toBeLessThanOrEqual(0.05);
    }
  });
});

describe('stroke order follows the Japanese school standard (KanjiVG)', () => {
  const first = (c: string) => flattenPath(strokesOf(c)[0]!, 4);
  const isHorizontal = (p: Pt[]) => Math.abs(p.at(-1)![0] - p[0]![0]) > Math.abs(p.at(-1)![1] - p[0]![1]);
  it('右 starts with the slanted stroke, 左 with the horizontal one', () => {
    expect(isHorizontal(first('右'))).toBe(false);
    expect(isHorizontal(first('左'))).toBe(true);
  });
  it('九 starts with the left-falling stroke, 力 with the hooked フ (its left-falling stroke comes second)', () => {
    expect(isHorizontal(first('九'))).toBe(false);
    expect(first('力')[0]![0]).toBeLessThan(35); // フ starts at the left; the ノ would start near the top middle
  });
  it('stroke counts match the standard', () => {
    const counts: Record<string, number> = { あ: 3, せ: 3, を: 3, ゆ: 2, シ: 3, ツ: 3, ン: 2, ソ: 2, 右: 5, 左: 5, 田: 5, 九: 2, 万: 3, 飛: 9 };
    for (const [c, n] of Object.entries(counts)) expect(strokesOf(c).length, c).toBe(n);
  });
  it('シ ends with an upward stroke and ツ ends with a downward one', () => {
    const last = (c: string) => flattenPath(strokesOf(c).at(-1)!, 4);
    expect(last('シ').at(-1)![1]).toBeLessThan(last('シ')[0]![1]);
    expect(last('ツ').at(-1)![1]).toBeGreaterThan(last('ツ')[0]![1]);
  });
});

describe('gradeWhole', () => {
  const chars = [...Object.keys(kana).filter((c) => [...c].length === 1), ...Object.keys(kanji)];
  const expOf = (c: string) => strokesOf(c).map((d) => sampleStroke(d));
  /** The whole character as a finger might draw it: scaled, shifted and a little shaky. */
  const whole = (c: string, scale: number, dx: number, dy: number, jitter: number): Pt[][] =>
    strokesOf(c).map((d) => drawn(d, jitter).map(([x, y]) => [(x - 54.5) * scale + 54.5 + dx, (y - 54.5) * scale + 54.5 + dy] as Pt));
  const variants: [number, number, number, number][] = [[1, 0, 0, 0], [0.75, 8, -6, 1.5], [1.25, -12, 12, 1.5], [0.9, 12, 10, 2], [1.1, -8, -12, 1]];

  it('passes correct whole characters (kana and kanji) at least 98% of the time', () => {
    let total = 0, pass = 0;
    const fails: string[] = [];
    for (const c of chars) {
      for (const [s, dx, dy, j] of variants) {
        total++;
        const g = gradeWhole(whole(c, s, dx, dy, j), expOf(c), kana[c] ? 0 : 1);
        if (g.correct) pass++; else fails.push(`${c}@${s}`);
      }
    }
    expect(pass / total, fails.slice(0, 20).join(' ')).toBeGreaterThanOrEqual(0.98);
  });

  it('calls swapped strokes out of order and incorrect', () => {
    const user = whole('あ', 1, 0, 0, 1);
    [user[0], user[1]] = [user[1]!, user[0]!];
    const g = gradeWhole(user, expOf('あ'), 0);
    expect(g.correct).toBe(false);
    expect(g.user.some((u) => u.status === 'order')).toBe(true);
    expect(g.expected.filter((e) => e.status === 'order')).toHaveLength(1);
    // a kanji too: even with the shape slips allowed, order is not forgiven
    const k = whole('日', 1, 0, 0, 1);
    [k[0], k[1]] = [k[1]!, k[0]!];
    const gk = gradeWhole(k, expOf('日'), 1);
    expect(gk.correct).toBe(false);
    expect(gk.expected.some((e) => e.status === 'order')).toBe(true);
  });

  it('flags one reversed long stroke as backwards', () => {
    let tested = 0;
    for (const c of ['一', '十', '日', '大', 'し', 'い']) {
      const user = whole(c, 1, 0, 0, 0.5);
      const exp = expOf(c);
      const i = exp.reduce((b, e, k) => (pathLength(e) > pathLength(exp[b]!) ? k : b), 0);
      user[i] = [...user[i]!].reverse();
      const g = gradeWhole(user, exp, 1);
      expect(g.correct, c).toBe(false);
      expect(g.expected[i]!.status, c).toBe('backwards');
      tested++;
    }
    expect(tested).toBe(6);
  });

  it('reports a dropped stroke as missing and a stray one as extra', () => {
    const user = whole('日', 1, 0, 0, 1);
    const g = gradeWhole([user[0]!, user[1]!, user[3]!], expOf('日'), 1);
    expect(g.correct).toBe(false);
    expect(g.expected[2]!.status).toBe('missing');
    expect(g.expected.filter((e) => e.status === 'order')).toHaveLength(0);
    const e = gradeWhole([...user, [[10, 10], [40, 80]]], expOf('日'), 1);
    expect(e.correct).toBe(false);
    expect(e.extra).toBe(1);
    expect(gradeWhole([[[5, 5], [5.5, 5]], ...user], expOf('日'), 1).correct).toBe(true); // a tap is ignored
  });
});

describe('handakuten circle (°)', () => {
  it('only the ° strokes count as small loops', () => {
    const loopChars = (all: Record<string, string[]>) => Object.entries(all).filter(([, ss]) => ss.some((d) => isSmallLoop(sampleStroke(d)))).map(([c]) => c).join('');
    expect(loopChars(kana)).toBe('ぱぴぷぺぽパピプペポ');
    expect(loopChars(Object.fromEntries(Object.entries(kanji).map(([c, k]) => [c, k.strokes])))).toBe('');
  });
  it('accepts a circle started anywhere, either way round, a little off; rejects a line there', () => {
    for (const c of ['ぺ', 'ぱ', 'パ', 'ポ']) {
      const exp = strokesOf(c).map((d) => sampleStroke(d));
      const last = exp.at(-1)!;
      const [cx, cy] = [last.reduce((a, p) => a + p[0], 0) / last.length, last.reduce((a, p) => a + p[1], 0) / last.length];
      const circle: Pt[] = Array.from({ length: 20 }, (_, k) => { const t = Math.PI - (k / 19) * 2 * Math.PI; return [cx + 8 + 5 * Math.cos(t), cy + 2 + 5 * Math.sin(t)] as Pt; });
      const others = strokesOf(c).slice(0, -1).map((d) => flattenPath(d, 12));
      let fit = createFit();
      others.forEach((u, i) => { fit = acceptStroke(fit, u, exp[i]!); });
      expect(matchOrder(circle, last, fit).verdict, c).toBe('ok');
      expect(gradeWhole([...others, circle], exp).correct, c).toBe(true);
      expect(matchOrder([[cx - 6, cy], [cx + 6, cy]], last, fit).verdict, c).toBe('wrong');
    }
  });
});

describe('ticks are judged loosely', () => {
  it("accepts Alfandy's か: the last tick short and higher than KanjiVG draws it", () => {
    const lerp = (pts: Pt[]) => pts.flatMap((p, i) => (i ? Array.from({ length: 6 }, (_, k) => [pts[i - 1]![0] + ((p[0] - pts[i - 1]![0]) * (k + 1)) / 6, pts[i - 1]![1] + ((p[1] - pts[i - 1]![1]) * (k + 1)) / 6] as Pt) : [p]));
    const exp = strokesOf('か').map((d) => sampleStroke(d));
    const u = [lerp([[35.2, 34.1], [82.5, 34.1], [81.8, 40.2], [59.5, 83.2], [56, 76.8]]), lerp([[64.6, 18.7], [19.4, 76]]), lerp([[77.5, 15.8], [83, 19.5], [89.7, 24.4]])];
    let fit = createFit();
    u.forEach((s, i) => { expect(matchOrder(s, exp[i]!, fit, exp.slice(i + 1)).verdict, `stroke ${i + 1}`).toBe('ok'); fit = acceptStroke(fit, s, exp[i]!); });
    expect(gradeWhole(u, exp).correct).toBe(true);
    // Still strict on direction: the tick drawn backwards fails.
    expect(gradeWhole([u[0]!, u[1]!, [...u[2]!].reverse()], exp).correct).toBe(false);
  });

  it("accepts Alfandy's と: the second stroke sweeps further right than KanjiVG draws it", () => {
    const lerp = (pts: Pt[]) => pts.flatMap((p, i) => (i ? Array.from({ length: 6 }, (_, k) => [pts[i - 1]![0] + ((p[0] - pts[i - 1]![0]) * (k + 1)) / 6, pts[i - 1]![1] + ((p[1] - pts[i - 1]![1]) * (k + 1)) / 6] as Pt) : [p]));
    const exp = strokesOf('と').map((d) => sampleStroke(d));
    const u = [lerp([[27.6, 29.1], [55.8, 52.3]]), lerp([[70.9, 25.8], [55.8, 49.4], [44.9, 71.2], [42.2, 83.6], [54, 86.3], [79.4, 81.8], [105.7, 72.7]])];
    let fit = createFit();
    u.forEach((s, i) => { expect(matchOrder(s, exp[i]!, fit, exp.slice(i + 1)).verdict, `stroke ${i + 1}`).toBe('ok'); fit = acceptStroke(fit, s, exp[i]!); });
    expect(gradeWhole(u, exp).correct).toBe(true);
  });
});
