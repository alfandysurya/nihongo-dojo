import { describe, expect, it } from 'vitest';
import { liveKana, type LiveKana } from './kanaTyping';

const type = (keys: string, script: 'h' | 'k' = 'h') => {
  let s: LiveKana = { value: '', tail: '' };
  for (const k of keys) s = liveKana(s, s.value + k, script);
  return s.value;
};

describe('liveKana', () => {
  it('shows a final n as ん right away', () => {
    expect(type('jin')).toBe('じん');
    expect(type('n')).toBe('ん');
    expect(type('sen')).toBe('せん');
  });
  it('lets the n join a following vowel or y', () => {
    expect(type('jina')).toBe('じな');
    expect(type('konnichiha')).toBe('こんにちは');
    expect(type('kinyoubi')).toBe('きにょうび');
  });
  it('nn is one ん', () => {
    expect(type('konn')).toBe('こん');
    expect(type('honnya')).toBe('ほんや');
    expect(type('sennen')).toBe('せんねん');
  });
  it('works for katakana', () => {
    expect(type('pan', 'k')).toBe('パン');
    expect(type('ramen', 'k')).toBe('ラメン');
  });
  it('keeps unfinished letters', () => {
    expect(type('sh')).toBe('sh');
    expect(type('kitte')).toBe('きって');
  });
});
