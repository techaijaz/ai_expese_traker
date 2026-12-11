// capistat.com once served the app, and that app's service worker is still installed in some
// browsers, where it keeps showing the old pages. A browser only drops it when this address
// answers with a new worker (a 404 leaves the old one in place). This one empties the caches,
// removes itself and reloads the open tabs. Keep it: visitors come back months later.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const tabs = await self.clients.matchAll({ type: 'window' });
      tabs.forEach((tab) => tab.navigate(tab.url));
    })(),
  );
});
