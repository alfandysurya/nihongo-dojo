import { useSyncExternalStore } from 'react';

/** "Liquid glass" look for the phone tab bar and its panel. On by default; Settings can turn it off (frosted bar). */
const KEY = 'nd-liquid-glass';
const listeners = new Set<() => void>();
export function liquidGlassOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setLiquidGlass(on: boolean): void {
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
export function useLiquidGlass(): boolean {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, liquidGlassOn, () => true);
}
