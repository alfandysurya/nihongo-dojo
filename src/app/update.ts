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
  // reg.update() can hang on iOS Safari: don't wait on it forever.
  await Promise.race([reg.update().catch(() => undefined), wait(8_000)]);
  const sw = reg.waiting ?? reg.installing;
  if (!sw) return 'latest';
  // Reload as soon as the new version takes over. If it hasn't within 10 s (iOS Safari sometimes never activates it),
  // drop the service worker and its caches and reload from the network, which always gets the newest files.
  let done = false;
  const reload = () => { if (!done) { done = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  const activate = () => { void applyUpdate?.(true); reg.waiting?.postMessage({ type: 'SKIP_WAITING' }); };
  if (sw.state === 'installed') activate();
  else sw.addEventListener('statechange', () => {
    if (sw.state === 'installed') activate();
    else if (sw.state === 'activated') reload();
    else if (sw.state === 'redundant') void hardReload();
  });
  setTimeout(() => { if (!done) void hardReload(); }, 10_000);
  return 'updating';
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Last resort: forget the service worker and its caches, then load fresh from the network. Progress lives in
 *  IndexedDB and localStorage, which this doesn't touch. */
export async function hardReload(): Promise<void> {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch { /* reload anyway */ }
  location.reload();
}
