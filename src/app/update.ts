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
  const sw = reg.waiting ?? reg.installing;
  if (!sw) return 'latest';
  // Reload as soon as the new version takes over. iOS Safari doesn't always fire the reload that autoUpdate
  // expects, so we do it ourselves, and give up waiting after 20 s (a plain reload then still gets new files).
  let done = false;
  const reload = () => { if (!done) { done = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  const activate = () => { void applyUpdate?.(true); reg.waiting?.postMessage({ type: 'SKIP_WAITING' }); };
  if (sw.state === 'installed') activate();
  else sw.addEventListener('statechange', () => {
    if (sw.state === 'installed') activate();
    else if (sw.state === 'activated') reload();
    else if (sw.state === 'redundant') reload();
  });
  setTimeout(reload, 20_000);
  return 'updating';
}
