import { describe, expect, it } from 'vitest';
import { hashString, makeRng, pick, shuffle } from './rng';

describe('rng', () => {
  it('is deterministic and in [0,1)', () => {
    const a = makeRng(42), b = makeRng(42);
    for (let i = 0; i < 100; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1) }
  });
  it('hash is stable', () => { expect(hashString('2026-12-08')).toBe(hashString('2026-12-08')); expect(hashString('a')).not.toBe(hashString('b')) });
  it('shuffle keeps members and does not mutate', () => {
    const arr = [1, 2, 3, 4, 5, 6];
    const s = shuffle(arr, makeRng(1));
    expect([...s].sort()).toEqual(arr);
    expect(arr).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('pick returns a member', () => { expect([1, 2, 3]).toContain(pick([1, 2, 3], makeRng(5))) });
});
