// Japanese pronunciation with the device's built-in text-to-speech (free, works offline on iPhone).
import type { Item } from '../domain/model';
import { spokenText } from '../domain/karaoke';
import { followSpeech, stopFollowing } from './karaoke';
import { markSoundStale, soundOn } from './sound';

let voice: SpeechSynthesisVoice | null | undefined;

function jaVoice(): SpeechSynthesisVoice | null {
  if (voice) return voice;
  const all = window.speechSynthesis?.getVoices() ?? [];
  // Prefer a higher quality voice when the device has one (e.g. Kyoko / Otoya enhanced on iPhone).
  voice = all.find((v) => v.lang.replace('_', '-') === 'ja-JP' && /enhanced|premium|kyoko/i.test(v.name))
    ?? all.find((v) => v.lang.replace('_', '-').startsWith('ja')) ?? null;
  return voice;
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/** True when this device can speak Japanese (listening questions need a ja voice). Safe where speech does not exist. */
export function canListen(): boolean {
  if (!canSpeak()) return false;
  try { return (window.speechSynthesis.getVoices() ?? []).some((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja')); } catch { return false; }
}

/** iPhone Safari drops, without any error, what is said right after cancel(). Give it this long to settle. */
const SETTLE_MS = 250;
/** Auto-play that is due in a moment. */
let pending: ReturnType<typeof setTimeout> | undefined;
let cancelledAt = -Infinity;
let waiting: ReturnType<typeof setTimeout> | undefined;
/** The silent sound that unlocks speech (initSpeech), until it is over. */
let silent: SpeechSynthesisUtterance | null = null;

/** Stop the voice, and whatever is waiting to be said. */
function hush(): void {
  clearTimeout(pending);
  clearTimeout(waiting);
  stopFollowing();
  const s = window.speechSynthesis;
  // The unlocking sound is over in an instant: what comes next can queue behind it.
  if (!(s.speaking || s.pending) || silent) return;
  s.cancel();
  cancelledAt = performance.now();
}

/** Say Japanese text. Kana is the safest input: kanji can be read the wrong way by TTS. */
export function speak(text: string, rate = 0.85): void {
  if (!canSpeak() || !text) return;
  hush();
  const wait = cancelledAt + SETTLE_MS - performance.now();
  // From silence it is said at once, inside the tap: Safari wants that the first time.
  if (wait > 0) waiting = setTimeout(() => say(text, rate), wait);
  else say(text, rate);
}

function say(text: string, rate: number): void {
  const s = window.speechSynthesis;
  // Safari can be left paused after the app was in the background, and then says nothing at all.
  if (s.paused) s.resume();
  silent = null; // from here on there is something real to cancel
  const u = new SpeechSynthesisUtterance(spokenText(text));
  u.lang = 'ja-JP';
  u.rate = rate;
  const v = jaVoice();
  if (v) u.voice = v;
  // iPhone can hand back a voice that stopped working after the app was in the background: then the utterance fails
  // at once. Forget that voice and say it again with the default Japanese voice.
  u.onerror = (e) => {
    if (!v || e.error === 'interrupted' || e.error === 'canceled') return;
    voice = undefined;
    const again = new SpeechSynthesisUtterance(u.text);
    again.lang = 'ja-JP';
    again.rate = rate;
    followSpeech(again);
    again.addEventListener('start', markSoundStale);
    s.speak(again);
  };
  followSpeech(u);
  // The voice takes over iPhone's audio output: the next answer sound needs a fresh player.
  u.addEventListener('start', markSoundStale);
  u.addEventListener('end', markSoundStale);
  s.speak(u);
}

/** Auto-play (lessons, answers): only when sound effects are on. Buttons call speak() directly. */
export function autoSpeak(text: string, delayMs = 0): void {
  if (!soundOn()) return;
  clearTimeout(pending);
  if (delayMs) pending = setTimeout(() => speak(text), delayMs);
  else speak(text);
}

/** Stop anything being said or about to be said (moving to the next question), so a word never plays over the next one. */
export function stopSpeaking(): void {
  if (canSpeak()) hush();
}

/** The kana to say for an item: word reading, kana char, or for a kanji the reading the course teaches and quizzes
 *  (so the voice matches the answer you type), else its first kun or on reading. */
export function spokenReading(item: Item | undefined): string {
  if (!item) return '';
  if (item.kind === 'word') return item.data.reading;
  if (item.kind === 'kana') return item.data.char;
  if (item.kind === 'grammar') return '';
  const r = item.data.quizReadings[0] ?? item.data.kun[0] ?? item.data.on[0] ?? '';
  return r.replace(/[.-]/g, '');
}

/** iPhone Safari only allows speech after a real tap (touchend or click: pointerdown/touchstart do not count), and
 *  auto-play (lesson words, said 350 ms after an answer) is outside the tap. Say nothing, silently, on the first tap,
 *  and again on the first tap after every trip to the background (iOS can lock speech again then). */
export function initSpeech(): void {
  if (!canSpeak()) return;
  let unlocked = false;
  const unlock = (e: Event) => {
    if (unlocked) return;
    // A finger lifted from a speaker button: its click comes next and unlocks speech with the real thing.
    if (e.type === 'touchend' && e.target instanceof Element && e.target.closest('[data-speaks]')) return;
    unlocked = true;
    const s = window.speechSynthesis;
    if (s.paused) s.resume();
    if (s.speaking || s.pending) return; // something is already playing from this tap
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    silent = u;
    u.onend = u.onerror = () => { if (silent === u) silent = null; markSoundStale(); };
    s.speak(u);
    jaVoice();
  };
  // Bubble phase, so on click a speaker button's own speak() in the same tap goes first and this one stays out of its way.
  for (const ev of ['touchend', 'click', 'keydown'] as const) window.addEventListener(ev, unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { unlocked = false; voice = undefined; }
  });
  window.speechSynthesis.addEventListener?.('voiceschanged', () => { voice = undefined; });
}
