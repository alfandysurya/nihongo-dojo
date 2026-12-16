import { useSyncExternalStore } from 'react';
import { markGotIt } from './gotIt';

/** Your own 1-5 rating per item ({itemId: {r, at}}), saved on this device. 3 or more also counts as "got it"
 *  (the item leaves "Weakest items"). RatingButtons also calls rateCard to reschedule. */
const KEY = 'nd-rating';
export type RatingMap = Record<string, { r: number; at: number }>;
const listeners = new Set<() => void>();
let cache: RatingMap | null = null;

function read(): RatingMap {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as RatingMap; } catch { cache = {}; }
  return cache!;
}
export function ratingMap(): RatingMap { return read() }
export function rate(itemId: string, r: number, now = Date.now()): void {
  cache = { ...read(), [itemId]: { r, at: now } };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* private mode */ }
  if (r >= 3) markGotIt(itemId, now);
  listeners.forEach((l) => l());
}
export function useRating(): RatingMap {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, read, read);
}
