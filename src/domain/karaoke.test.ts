import { describe, expect, it } from 'vitest';
import sentences from '../../public/content/sentences.json';
import grammar from '../../public/content/grammar.json';
import type { GrammarContent } from '../content/types';
import { romajiLine, sentenceFuri } from './grammar';
import { beats, KaraokeClock, karaokeWords, wordAt } from './karaoke';

type F = [string, string?][];
const cut = (f: F, r: string) => {
  const ja = f.map(([t]) => t).join(''), kana = f.map(([t, k]) => k ?? t).join('');
  return karaokeWords(f, r).map((w) => [kana.slice(...w.kana), ja.slice(...w.ja), r.slice(...w.r)]);
};

describe('karaokeWords', () => {
  it('matches kana, Japanese and romaji word by word', () => {
    expect(cut([['私', 'わたし'], ['はコーヒーを'], ['飲', 'の'], ['む。']], 'Watashi wa kouhii o nomu.')).toEqual([
      ['わたし', '私', 'Watashi'], ['は', 'は', 'wa'], ['コーヒー', 'コーヒー', 'kouhii'], ['を', 'を', 'o'], ['のむ', '飲む', 'nomu'],
    ]);
  });
  it('reads a digit as its word', () => {
    expect(cut([['６'], ['時', 'じ'], ['に']], 'Rokuji ni')).toEqual([['６じ', '６時', 'Rokuji'], ['に', 'に', 'ni']]);
  });
  it('falls back to furigana blocks without romaji', () => {
    expect(cut([['君', 'きみ'], ['のＴ']], 'Kimi no tei')).toEqual([['きみ', '君', ''], ['のＴ', 'のＴ', '']]);
  });
  it('fits at least 98% of the grammar sentences', () => {
    const all = (grammar as unknown as GrammarContent).patterns.flatMap((p) => p.s);
    const miss = all.filter((s) => !karaokeWords(sentenceFuri(s), romajiLine(s)).some((w) => w.r[1] > 0)).map(romajiLine);
    expect(all.length).toBeGreaterThan(300);
    expect(miss.length / all.length, miss.join('\n')).toBeLessThan(0.02);
  });
  it('fits at least 98% of the example sentences, in order', () => {
    const all = Object.values(sentences as unknown as Record<string, { f: F; r?: string }[]>).flat().filter((s) => s.r);
    const fit = all.filter((s) => karaokeWords(s.f, s.r!).some((w) => w.r[1] > 0));
    expect(fit.length / all.length).toBeGreaterThan(0.98);
    for (const s of all) {
      const w = karaokeWords(s.f, s.r!);
      for (let i = 1; i < w.length; i++) expect(w[i]!.kana[0]).toBeGreaterThanOrEqual(w[i - 1]!.kana[1]);
    }
  });
});

describe('beats', () => {
  it('counts small kana with the one before, and pauses at a comma', () => {
    expect(beats('きょう、ね。')).toEqual([0, 1, 1, 2, 4, 5, 5]);
  });
});

describe('KaraokeClock', () => {
  const kana = 'わたしはコーヒーをのむ。';
  it('runs on time alone when the voice reports nothing', () => {
    const c = new KaraokeClock(kana, 100, 0);
    expect([0, 350, 850, 5000].map((t) => c.position(t))).toEqual([0, 3, 8, 11]);
    expect([c.done(1000), c.done(1100)]).toEqual([false, true]);
  });
  it('is put right by a reported position', () => {
    const c = new KaraokeClock(kana, 100, 0);
    c.report(4, 700);
    expect(c.position(710)).toBe(4);
    expect(c.position(1000)).toBe(7);
  });
  it('takes only the believable position of a burst', () => {
    const c = new KaraokeClock(kana, 100, 0);
    c.report(0, 0); c.report(3, 1); c.report(4, 2); c.report(8, 3);
    expect(c.position(10)).toBe(0);
    expect(c.position(410)).toBe(4);
  });
  it('ignores a voice that always reports 0, and never goes back', () => {
    const c = new KaraokeClock(kana, 100, 0);
    c.report(0, 0); c.report(0, 300);
    expect(c.position(450)).toBe(4);
    c.report(1, 500);
    expect(c.position(500)).toBe(4);
  });
});

it('wordAt keeps the word before a gap lit', () => {
  const w = karaokeWords([['はい、'], ['そう']], 'Hai, sou');
  expect([0, 2, 3].map((p) => wordAt(w, p))).toEqual([0, 0, 1]);
});
