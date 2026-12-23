// Small game sounds, synthesised with Web Audio (no audio files to download or license).
// Off switch: Settings > Appearance and sound. Saved per device.
import { useSyncExternalStore } from 'react';

export type Sfx = 'correct' | 'wrong' | 'pop' | 'combo' | 'complete';

const KEY = 'nd-sound';
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setSoundOn(on: boolean): void {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* ignore */ }
  listeners.forEach((l) => l());
  if (on) play('pop');
}
export function useSoundOn(): boolean {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, soundOn, () => true);
}

/** True when the sound player must be made again before the next sound (see markSoundStale). */
let stale = false;

/** iPhone: anything the voice says (text-to-speech) takes over the audio output for a moment, and so does a trip to the
 *  background. Afterwards the old AudioContext can stay silent while it still says "running". Call this then: the next
 *  sound makes a fresh AudioContext (nearly every sound plays from a tap, where iOS allows that). */
export function markSoundStale(): void {
  stale = true;
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (ctx && (stale || ctx.state === 'closed' || (ctx.state as string) === 'interrupted')) {
    void ctx.close().catch(() => undefined);
    ctx = null;
  }
  stale = false;
  if (!ctx) {
    ctx = new AC();
    // One silent sample is what makes iOS really open the output for a new context.
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    } catch { /* ignore */ }
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  return ctx;
}

/** For Settings > Test sound: what the sound player is doing, to tell why nothing is heard. */
export function soundStatus(): string {
  const nav = navigator as AudioSessionNav;
  const parts = [soundOn() ? 'sounds on' : 'sounds off', ctx ? `player ${ctx.state}, ${ctx.sampleRate} Hz` : 'no player yet'];
  if (nav.audioSession) parts.push(`session ${nav.audioSession.type}`);
  return parts.join(' · ');
}

/** iPhone audio session (iOS 17+). "ambient" (default): our sounds mix with music from other apps and follow the
 *  ring/silent switch. "playback": sounds play on silent too, but iOS pauses other apps' music while the app is open. */
const SILENT_KEY = 'nd-sound-silent';
const silentListeners = new Set<() => void>();
type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function hasAudioSession(): boolean {
  return typeof navigator !== 'undefined' && !!(navigator as AudioSessionNav).audioSession;
}
export function playOnSilent(): boolean {
  try { return localStorage.getItem(SILENT_KEY) === 'play'; } catch { return false; }
}
export function setPlayOnSilent(on: boolean): void {
  try { if (on) localStorage.setItem(SILENT_KEY, 'play'); else localStorage.removeItem(SILENT_KEY); } catch { /* ignore */ }
  applySession();
  silentListeners.forEach((l) => l());
}
export function usePlayOnSilent(): boolean {
  return useSyncExternalStore((cb) => { silentListeners.add(cb); return () => { silentListeners.delete(cb); }; }, playOnSilent, () => false);
}
function applySession(): void {
  const nav = navigator as AudioSessionNav;
  try { if (nav.audioSession) nav.audioSession.type = playOnSilent() ? 'playback' : 'ambient'; } catch { /* older Safari */ }
}

/** iPhone Safari only starts audio inside a real tap (touchend or click, not touchstart/pointerdown). So each tap
 *  gets the sound player ready (a fresh one after speech or the background), before the tap's own sound plays. */
export function initSound(): void {
  if (typeof window === 'undefined') return;
  applySession();
  const unlock = () => { if (soundOn()) audio(); };
  for (const ev of ['touchend', 'click', 'keydown'] as const) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') stale = true; });
  window.addEventListener('pagehide', () => { stale = true; });
}

/** One soft bell-like note: a sine with a quiet octave on top and a fast attack, smooth decay. */
function note(ac: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  out.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  out.connect(ac.destination);
  for (const [mult, level] of [[1, 1], [2, 0.25]] as const) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * mult, at);
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

const N = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568, A3: 220, E3: 164.81, D4: 293.66 };

export function play(s: Sfx): void {
  if (!soundOn()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (s) {
    case 'correct': // bright rising two-note "ding-ding"
      note(ac, N.E6, t, 0.18, 0.18);
      note(ac, N.A5 * 2, t + 0.09, 0.35, 0.2);
      break;
    case 'wrong': // soft low "bonk", not harsh
      note(ac, N.D4, t, 0.16, 0.16, 'triangle');
      note(ac, N.A3, t + 0.1, 0.3, 0.16, 'triangle');
      break;
    case 'pop': // tiny tick for matched pairs and toggles
      note(ac, N.G6, t, 0.08, 0.1);
      break;
    case 'combo': // quick sparkle arpeggio
      [N.C6, N.E6, N.G6, N.C6 * 2].forEach((f, i) => note(ac, f, t + i * 0.055, 0.22, 0.12));
      break;
    case 'complete': // little fanfare
      [N.C5, N.E5, N.G5].forEach((f, i) => note(ac, f, t + i * 0.11, 0.25, 0.17));
      note(ac, N.C6, t + 0.33, 0.7, 0.2);
      note(ac, N.E6, t + 0.33, 0.7, 0.08);
      break;
  }
}
