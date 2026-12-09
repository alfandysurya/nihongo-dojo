import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT, move, normaliseLayout, setHidden } from './homeLayout';
import { greetingFor } from './profile';

describe('home layout', () => {
  it('moves among visible sections, hides and adds back at the end', () => {
    let l = move(DEFAULT_LAYOUT, 'games', -1);
    expect(l.order.slice(0, 2)).toEqual(['games', 'goal']);
    l = setHidden(l, 'vocab', true);
    expect(l.hidden).toEqual(['vocab']);
    l = move(l, 'coverage', -1); // skips the hidden vocab
    expect(l.order.indexOf('coverage')).toBeLessThan(l.order.indexOf('goal') + 2);
    l = setHidden(l, 'vocab', false);
    expect(l.hidden).toEqual([]);
    expect(l.order.at(-1)).toBe('vocab');
  });
  it('keeps saved layouts valid when sections change', () => {
    const l = normaliseLayout({ order: ['upcoming', 'weak' as never, 'goal'], hidden: ['games'] });
    expect(l.order[0]).toBe('upcoming');
    expect(new Set(l.order).size).toBe(DEFAULT_LAYOUT.order.length);
    expect(l.hidden).toEqual(['games']);
  });
});
describe('greeting', () => {
  it('follows the clock', () => {
    expect(greetingFor(7).romaji).toBe('Ohayō');
    expect(greetingFor(14).romaji).toBe('Konnichiwa');
    expect(greetingFor(2).romaji).toBe('Konbanwa');
  });
});
