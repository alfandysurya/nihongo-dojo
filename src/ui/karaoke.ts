// The sentence being said right now, and how far the voice is. speak() reports to it; useKaraoke() makes the words glow.
import { useMemo, useSyncExternalStore } from 'react';
import { beats, KaraokeClock, karaokeWords, spokenText, wordAt, type KaraokeWord } from '../domain/karaoke';
import { localPref } from '../app/localPref';

/** How long this device's voice takes for one beat at normal speed, learned from the sentences it has said. */
const beatMs = localPref<number>('nd-voice-beat', 125, (raw) => { const n = Number(raw); return n >= 60 && n <= 300 ? n : 125; }, String);

const TICK_MS = 40;
/** Safari can start talking without saying so (after a cancel): count from here then. */
const NO_START_MS = 400;
/** Too short to learn the speed from. */
const MIN_BEATS = 8;

let now: { text: string; pos: number } | null = null;
let stop = () => {};
const listeners = new Set<() => void>();
const emit = () => { for (const l of listeners) l(); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Follow this utterance until it ends. Call it just before speechSynthesis.speak(). */
export function followSpeech(u: SpeechSynthesisUtterance): void {
  stop();
  const text = u.text;
  const asked = performance.now();
  let started = 0;
  let clock: KaraokeClock | null = null;
  let giveUp = Infinity;
  const msPerBeat = beatMs.get() / u.rate;
  const total = beats(text).at(-1)!;
  const begin = () => {
    giveUp = performance.now() + total * msPerBeat * 2 + 2000;
    return (clock = new KaraokeClock(text, msPerBeat, performance.now()));
  };
  const timer = setInterval(() => {
    const ms = performance.now();
    const talking = window.speechSynthesis.speaking;
    if (!clock) {
      if (ms - asked < NO_START_MS) return;
      if (!talking) { if (ms - asked > 3000) finish(); return; }
    }
    const c = clock ?? begin();
    // The end event can go missing too, and a paused voice says it is still talking: give up well after the end is due.
    if (c.done(ms) && (!talking || ms > giveUp)) { finish(); return; }
    const pos = c.position(ms);
    if (now?.text !== text || now.pos !== pos) { now = { text, pos }; emit(); }
  }, TICK_MS);
  const finish = () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onHide);
    if (stop !== finish) return; // a newer sentence took over
    stop = () => {};
    if (now) { now = null; emit(); }
  };
  // iPhone cuts the voice off when the app goes to the background.
  const onHide = () => { if (document.visibilityState === 'hidden') finish(); };
  document.addEventListener('visibilitychange', onHide);
  stop = finish;
  // A slow voice can start after the count did: count again from the real start.
  u.addEventListener('start', () => { started = performance.now(); begin(); });
  u.addEventListener('boundary', (e) => { if (e.name !== 'sentence') { (clock ?? begin()).report(e.charIndex, performance.now()); } });
  u.addEventListener('end', () => {
    // Move halfway to what was just measured, so one odd sentence can't throw it off.
    const measured = ((performance.now() - started) * u.rate) / total;
    if (stop === finish && started && total >= MIN_BEATS && measured >= 60 && measured <= 300) beatMs.set(Math.round((beatMs.get() + measured) / 2));
    finish();
  });
  u.addEventListener('error', finish);
}

export function stopFollowing(): void { stop(); }

export interface Karaoke { words: KaraokeWord[]; active: number }

/** The words of a sentence and the one being said (-1 = not playing). Works for any furigana + romaji pair whose kana is
 *  what the speaker button says. */
export function useKaraoke(f: [string, string?][], romaji: string): Karaoke {
  const words = useMemo(() => karaokeWords(f, romaji), [f, romaji]);
  const text = useMemo(() => spokenText(f.map(([t, r]) => r ?? t).join('')), [f]);
  const active = useSyncExternalStore(subscribe, () => (now?.text === text ? wordAt(words, now.pos) : -1));
  return { words, active };
}
