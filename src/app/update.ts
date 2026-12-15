import { registerSW } from 'virtual:pwa-register';

// Keeps the service worker registration so Settings can check for a new version on demand.
let registration: ServiceWorkerRegistration | undefined;
let applyUpdate: ((reload?: boolean) => Promise<void>) | undefined;

/** Registers the service worker. New versions load as soon as they are deployed (autoUpdate). */
export function initUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  applyUpdate = registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      registration = reg;
      const check = () => { if (navigator.onLine) void reg.update(); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 60 * 60 * 1000);
    },
  });
}

export type UpdateResult = 'updating' | 'latest' | 'offline';

/**
 * Asks the server for a newer version. If one exists the page reloads into it by itself
 * (autoUpdate activates the new worker and reloads), so 'updating' means "wait a moment".
 */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (!navigator.onLine) return 'offline';
  const reg = registration;
  if (!reg) {
    // No service worker (dev build or unsupported browser): a plain reload gets the newest files.
    location.reload();
    return 'updating';
  }
  await reg.update();
  if (reg.waiting) {
    await applyUpdate?.(true);
    return 'updating';
  }
  if (reg.installing) return 'updating';
  return 'latest';
}
