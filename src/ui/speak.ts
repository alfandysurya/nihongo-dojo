// Japanese pronunciation with the device's built-in text-to-speech (free, works offline on iPhone).
import type { Item } from '../domain/model';
import { soundOn } from './sound';

let voice: SpeechSynthesisVoice | null | undefined;

function jaVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined && voice !== null) return voice;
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

/** Say Japanese text. Kana is the safest input: kanji can be read the wrong way by TTS. */
export function speak(text: string, rate = 0.85): void {
  if (!canSpeak() || !text) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[.\-～〜]/g, ''));
  u.lang = 'ja-JP';
  u.rate = rate;
  const v = jaVoice();
  if (v) u.voice = v;
  s.speak(u);
}

/** Auto-play (lessons, answers): only when sound effects are on. Buttons call speak() directly. */
let pending: ReturnType<typeof setTimeout> | undefined;
export function autoSpeak(text: string, delayMs = 0): void {
  if (!soundOn()) return;
  clearTimeout(pending);
  if (delayMs) pending = setTimeout(() => speak(text), delayMs);
  else speak(text);
}

/** Stop anything being said or about to be said (moving to the next question), so a word never plays over the next one. */
export function stopSpeaking(): void {
  clearTimeout(pending);
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** The kana to say for an item: word reading, kana char, or for a kanji the reading the course teaches and quizzes
 *  (so the voice matches the answer you type), else its first kun or on reading. */
export function spokenReading(item: Item | undefined): string {
  if (!item) return '';
  if (item.kind === 'word') return item.data.reading;
  if (item.kind === 'kana') return item.data.char;
  const r = item.data.quizReadings[0] ?? item.data.kun[0] ?? item.data.on[0] ?? '';
  return r.replace(/[.-]/g, '');
}

/** iPhone Safari only allows speech after a tap: say nothing, silently, on the first touch. */
export function initSpeech(): void {
  if (!canSpeak()) return;
  const unlock = () => {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
    jaVoice();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.speechSynthesis.addEventListener?.('voiceschanged', () => { voice = undefined; });
}
