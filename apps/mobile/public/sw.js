/* StayOn service worker: only shows reminders (Web Push) and opens the app on tap. No offline cache. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch { p = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(p.title || 'StayOn', {
    body: p.body || '', tag: p.tag || 'stayon', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: p.url || '/' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find((c) => c.url.startsWith(self.location.origin));
    if (open) { await open.focus(); if ('navigate' in open) await open.navigate(url); return; }
    await self.clients.openWindow(url);
  })());
});
