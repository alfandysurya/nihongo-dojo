import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flattenPath } from './svgPath';
import { matchStroke, MIN_USER_LENGTH, pathLength, resample, sampleStroke, type Pt } from './strokeMatch';

const kana = JSON.parse(readFileSync('public/content/kana-strokes.json', 'utf8')) as Record<string, string[]>;
const kanji = JSON.parse(readFileSync('public/content/kanji-study.json', 'utf8')) as Record<string, { strokes: string[] }>;
const strokesOf = (c: string) => kana[c] ?? kanji[c]!.strokes;
/** What a finger would give: the stroke path, a little shaky and with few points. */
const drawn = (d: string, jitter = 0, every = 3): Pt[] => {
  const p = flattenPath(d, 12).filter((_, i) => i % every === 0);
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

  const all: [string, string[]][] = [...Object.entries(kana), ...Object.entries(kanji).map(([c, k]) => [c, k.strokes] as [string, string[]])];

  it('accepts every real kana and kanji stroke drawn with small wobble', () => {
    let bad = 0, total = 0;
    for (const [, ds] of all) for (const d of ds) { total++; if (matchStroke(drawn(d, 2), sampleStroke(d)) !== 'ok') bad++; }
    expect(bad / total).toBeLessThan(0.01);
  });

  it('rejects reversed long strokes', () => {
    let pass = 0, total = 0;
    for (const [, ds] of all) for (const d of ds) {
      const exp = sampleStroke(d);
      if (pathLength(exp) < 40) continue;
      total++;
      if (matchStroke([...drawn(d)].reverse(), exp) === 'ok') pass++;
    }
    expect(total).toBeGreaterThan(500);
    expect(pass / total).toBeLessThan(0.03);
  });

  it('mostly rejects other strokes of the same character', () => {
    let pass = 0, total = 0;
    for (const [, ds] of all) {
      ds.forEach((d, i) => ds.forEach((e, j) => {
        if (i === j) return;
        total++;
        if (matchStroke(drawn(d), sampleStroke(e)) === 'ok') pass++;
      }));
    }
    expect(pass / total).toBeLessThan(0.02);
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
