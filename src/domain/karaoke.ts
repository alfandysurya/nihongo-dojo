// Which word of a sentence is being said right now, so it can be marked like karaoke. Pure logic: src/ui/speak.ts runs the clock.
import { toRomaji } from 'wanakana';

type Furi = [string, string?][];
type Range = [start: number, end: number];

/** One spoken word: where it starts and ends in the spoken kana, the written Japanese and the romaji line. */
export interface KaraokeWord { kana: Range; ja: Range; r: Range }

/** What the voice is given to read: these marks make it stumble. */
export const spokenText = (text: string): string => text.replace(/[.\-～〜]/g, '');

/** Letters only, with one spelling for a long o (コーヒー is "kouhii" on the romaji line, "koohii" when converted). */
const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '').replace(/ou/g, 'oo');
const PARTICLES: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' };
const isMark = (c: string) => !/[\p{L}\p{N}ー]/u.test(c);

/** Is this kana the romaji word? A number is written as a digit (６じ = "rokuji"), so only the kana after it can be compared. */
function sounds(kana: string, want: string): boolean {
  if (PARTICLES[kana] === want) return true;
  const digit = /^\p{N}/u.test(kana);
  const rest = digit ? kana.slice(1) : kana;
  if (/\p{N}/u.test(rest)) return false;
  const got = letters(toRomaji(rest));
  return digit ? want.length > got.length && want.endsWith(got) : got === want;
}

function blocks(f: Furi): KaraokeWord[] {
  let k = 0, j = 0;
  return f.map(([t, r]) => {
    const w: KaraokeWord = { kana: [k, k + spokenText(r ?? t).length], ja: [j, j + t.length], r: [0, 0] };
    k = w.kana[1]; j = w.ja[1];
    return w;
  });
}

/** Match the words of the romaji line to the kana that is spoken and to the written sentence.
 *  When they don't fit together (about 1 sentence in 100), only the Japanese is marked, one furigana block at a time. */
export function karaokeWords(f: Furi, romaji: string): KaraokeWord[] {
  // Every spoken character, with the written characters it belongs to.
  const chars: { c: string; ja: Range }[] = [];
  let pos = 0;
  for (const [t, r] of f) {
    const at = pos;
    if (r) for (const c of spokenText(r)) chars.push({ c, ja: [at, at + t.length] });
    else [...t].forEach((c, i) => { if (spokenText(c)) chars.push({ c, ja: [at + i, at + i + 1] }); });
    pos += t.length;
  }
  const kana = chars.map((x) => x.c).join('');
  const out: KaraokeWord[] = [];
  let i = 0;
  for (const m of romaji.matchAll(/\S+/g)) {
    const want = letters(m[0]);
    if (!want) continue;
    while (i < kana.length && isMark(kana[i]!)) i++;
    let end = 0;
    for (let n = 1; n <= want.length + 4 && i + n <= kana.length; n++) {
      const part = kana.slice(i, i + n);
      if (isMark(part[n - 1]!)) continue;
      if (sounds(part, want)) end = i + n;
    }
    if (!end) return blocks(f);
    out.push({ kana: [i, end], ja: [chars[i]!.ja[0], chars[end - 1]!.ja[1]], r: [m.index + m[0].search(/\w/), m.index + m[0].search(/\W*$/)] });
    i = end;
  }
  return out;
}

/** The word at a place in the spoken kana. Between two words (a comma) the one before stays lit; -1 = before the first. */
export const wordAt = (words: KaraokeWord[], pos: number): number => words.findLastIndex((w) => pos >= w.kana[0]);

/** When each character starts, in beats (Japanese gives every kana about the same time). One extra entry: the end. */
export function beats(kana: string): number[] {
  const out = [0];
  for (const c of kana) {
    const len = /[ゃゅょぁぃぅぇぉャュョァィゥェォ]/.test(c) ? 0 : /[、，,]/.test(c) ? 2 : /[。！？!?]/.test(c) ? 4 : isMark(c) ? 0 : /[\p{N}A-Za-zＡ-Ｚ]/u.test(c) ? 2 : 1;
    out.push(out[out.length - 1]! + len);
  }
  // The pause after the last sentence mark is not waited for.
  const spoken = kana.length - (/[。！？!?」]+$/.exec(kana)?.[0].length ?? 0);
  return out.map((b) => Math.min(b, out[spoken]!));
}

/** iPhone reports several Japanese words in the same instant, then nothing for a second. */
const BURST_MS = 60;

/** Follows the voice through a sentence. It counts beats from the start, and each word position the voice reports puts
 *  it right, so it also works on voices that report nothing. It never goes back. */
export class KaraokeClock {
  private readonly at: number[];
  private readonly msPerBeat: number;
  private from: { ms: number; beat: number };
  private lastEvent = { ms: -Infinity, index: -1 };
  private burst = { expected: 0, off: Infinity };
  private shown = 0;

  constructor(kana: string, msPerBeat: number, startMs: number) {
    this.at = beats(kana);
    this.msPerBeat = msPerBeat;
    this.from = { ms: startMs, beat: 0 };
  }

  private beat(ms: number): number { return this.from.beat + (ms - this.from.ms) / this.msPerBeat; }

  /** The voice says it is at this character. In a burst only the position closest to the count can be right. */
  report(index: number, ms: number): void {
    const beat = this.at[index];
    if (beat === undefined || index <= this.lastEvent.index) return; // some voices report 0 every time
    if (ms - this.lastEvent.ms > BURST_MS) this.burst = { expected: this.beat(ms), off: Infinity };
    this.lastEvent = { ms, index };
    const off = Math.abs(beat - this.burst.expected);
    if (off >= this.burst.off) return;
    this.burst.off = off;
    this.from = { ms, beat };
  }

  /** The character being said now. */
  position(ms: number): number {
    const beat = this.beat(ms);
    const i = this.at.findLastIndex((b, n) => b <= beat && n < this.at.length - 1);
    this.shown = Math.max(this.shown, i);
    return this.shown;
  }

  /** Everything should have been said by now. */
  done(ms: number): boolean { return this.beat(ms) >= this.at[this.at.length - 1]!; }
}
