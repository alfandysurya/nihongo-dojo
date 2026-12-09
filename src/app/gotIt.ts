import { useSyncExternalStore } from 'react';

/** Items you marked "I got it" in weak-item practice, with when (ms). Misses before that moment no longer count, so
 *  the item leaves "Weakest items" and only comes back if you miss it again. Saved on this device. */
const KEY = 'nd-got-it';
const listeners = new Set<() => void>();
let cache: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { cache = {}; }
  return cache!;
}
export function gotItMap(): Record<string, number> { return read() }
export function markGotIt(itemId: string, now = Date.now()): void {
  cache = { ...read(), [itemId]: now };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
export function useGotIt(): Record<string, number> {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, read, read);
}
