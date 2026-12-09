import { useSyncExternalStore } from 'react';

/** The learner's avatar: an emoji from the set below, or a small photo (data URL). Stored per device. */
export const AVATARS = ['🦊', '🐱', '🐼', '🐸', '🐯', '🐧', '🦉', '🐙', '🐲', '🦄', '🐻', '🐰', '🍙', '🌸', '🗻', '⛩️', '🎎', '🥷'] as const;
const KEY = 'nd-avatar';
const listeners = new Set<() => void>();

export function getAvatar(): string {
  try { return localStorage.getItem(KEY) || AVATARS[0]; } catch { return AVATARS[0]; }
}
export function setAvatar(v: string): void {
  try { localStorage.setItem(KEY, v); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
export function useAvatar(): string {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, getAvatar, () => AVATARS[0]);
}
export const isPhoto = (v: string) => v.startsWith('data:image/');

/** Shrink a picked photo to a 160px square JPEG data URL (small enough for localStorage). */
export async function photoToAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    const size = 160;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const s = Math.min(img.width, img.height);
    c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
