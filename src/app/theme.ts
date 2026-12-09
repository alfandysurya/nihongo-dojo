import { useSyncExternalStore } from 'react';

/** Light/dark theme. Stored per device; "system" follows the phone or computer setting. */
export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'nd-theme';
const listeners = new Set<() => void>();
const media = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null);

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(pref: ThemePref = getThemePref()): 'light' | 'dark' {
  if (pref !== 'system') return pref;
  return media()?.matches ? 'dark' : 'light';
}

export function applyTheme(): void {
  const t = resolveTheme();
  const root = document.documentElement;
  root.dataset.theme = t;
  root.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#131f24' : '#ffffff');
  listeners.forEach((l) => l());
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch { /* private mode: theme just lasts this visit */ }
  applyTheme();
}

/** Flip between light and dark (used by the header button). */
export function toggleTheme(): void {
  setThemePref(resolveTheme() === 'dark' ? 'light' : 'dark');
}

export function initTheme(): void {
  applyTheme();
  media()?.addEventListener('change', applyTheme);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function useTheme(): { pref: ThemePref; theme: 'light' | 'dark' } {
  const pref = useSyncExternalStore(subscribe, getThemePref, () => 'system' as ThemePref);
  const theme = useSyncExternalStore(subscribe, () => resolveTheme(), () => 'light' as const);
  return { pref, theme };
}
