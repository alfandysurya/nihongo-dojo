import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** Safari as it is on iPhone: what is said within 200 ms after cancel() is lost, without an error. */
class Utterance extends EventTarget {
  text: string; lang = ''; rate = 1; volume = 1; voice = null;
  onend: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(text: string) { super(); this.text = text; }
}
let autoSpeak: typeof import('./speak').autoSpeak, initSpeech: () => void, speak: (text: string) => void, stopSpeaking: () => void;
let heard: string[], lostUntil: number, now: Utterance | null;
const speech = {
  get speaking() { return !!now; }, pending: false, paused: false, getVoices: () => [], resume() {}, addEventListener() {},
  cancel() { now = null; lostUntil = performance.now() + 200; },
  speak(u: Utterance) { if (performance.now() < lostUntil) return; now = u; heard.push(u.text); },
};
const over = () => { const u = now; now = null; u?.onend?.(); u?.dispatchEvent(new Event('end')); };

beforeEach(async () => {
  vi.resetModules();
  ({ autoSpeak, initSpeech, speak, stopSpeaking } = await import('./speak'));
  vi.useFakeTimers(); heard = []; lostUntil = -Infinity; now = null; localStorage.clear();
  vi.stubGlobal('speechSynthesis', speech); vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => { stopSpeaking(); vi.advanceTimersByTime(1000); vi.useRealTimers(); vi.unstubAllGlobals(); });

it('says a tap at once from silence', () => {
  speak('ねこ');
  expect(heard).toEqual(['ねこ']);
});

it('is heard when another one was still playing', () => {
  speak('ねこ'); speak('ねこがいます。');
  vi.advanceTimersByTime(300);
  expect(heard).toEqual(['ねこ', 'ねこがいます。']);
});

it('says only the last of several quick taps', () => {
  speak('いち'); speak('に'); speak('さん');
  vi.advanceTimersByTime(600);
  expect(heard).toEqual(['いち', 'さん']);
});

it('is heard after the player stopped the last one, and stays quiet when stopped while waiting', () => {
  speak('いち'); stopSpeaking(); speak('に');
  vi.advanceTimersByTime(300);
  expect(heard).toEqual(['いち', 'に']);
  speak('さん'); stopSpeaking();
  vi.advanceTimersByTime(1000);
  expect(heard).toEqual(['いち', 'に']);
});

it('a tap wins from an auto-play that was due', () => {
  autoSpeak('ねこ', 150); speak('いぬ');
  vi.advanceTimersByTime(500);
  expect(heard).toEqual(['いぬ']);
});

it('the silent unlock never costs a sound', () => {
  initSpeech();
  const button = document.createElement('button');
  button.setAttribute('data-speaks', '');
  button.onclick = () => speak('ねこ');
  document.body.append(button);
  // Straight on a speaker button: only the real sound.
  button.dispatchEvent(new Event('touchend', { bubbles: true })); button.click();
  expect(heard).toEqual(['ねこ']);
  over();
  // Elsewhere first, after a trip to the background: the word waits behind the silent sound.
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  hidden.mockRestore();
  document.body.dispatchEvent(new Event('touchend', { bubbles: true }));
  button.click();
  expect(heard).toEqual(['ねこ', ' ', 'ねこ']);
  button.remove();
});
