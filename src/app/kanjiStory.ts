import { useSyncExternalStore } from 'react';

/** Your own memory stories per kanji ({char: text}), saved on this device. */
const KEY = 'nd-kanji-story';
const listeners = new Set<() => void>();
let cache: Record<string, string> | null = null;

function read(): Record<string, string> {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>; } catch { cache = {}; }
  return cache!;
}
/** Saves the story; empty text removes it. */
export function setOwnStory(char: string, text: string): void {
  const next = { ...read() };
  if (text.trim()) next[char] = text.trim(); else delete next[char];
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
export function useOwnStories(): Record<string, string> {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, read, read);
}
