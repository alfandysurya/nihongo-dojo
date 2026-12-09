import { useSyncExternalStore } from 'react';

/** "Liquid glass" look for the phone tab bar and its panel. Off by default (Alfandy, 2026-12-10); Settings can turn it on. */
const KEY = 'nd-liquid-glass';
const listeners = new Set<() => void>();
export function liquidGlassOn(): boolean {
  try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
}
export function setLiquidGlass(on: boolean): void {
  try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
export function useLiquidGlass(): boolean {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, liquidGlassOn, () => false);
}
