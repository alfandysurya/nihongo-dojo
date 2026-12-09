/* Push handlers, imported into the generated service worker (vite.config.ts workbox.importScripts). */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const scope = self.registration.scope;
  event.waitUntil(self.registration.showNotification(data.title || 'Nihongo Dojo', {
    body: data.body || '',
    icon: scope + 'icon-192.png',
    badge: scope + 'icon-192.png',
    tag: data.tag || 'nihongo-dojo',
    data: { url: new URL(data.path || '', scope).href },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
        await w.focus();
        if ('navigate' in w) await w.navigate(url).catch(() => undefined);
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
