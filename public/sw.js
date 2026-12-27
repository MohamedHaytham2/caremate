/* CareMate PWA service worker. API requests are deliberately never cached. */
const CACHE_NAME = 'caremate-shell-v5';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
        }
        return response;
      }).catch(async () => (await caches.match(request)) || (await caches.match('/index.html')))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
        return response;
      }))
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'CareMate', body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'CareMate', {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: data.tag || 'caremate',
    renotify: true,
    // مش ساكت: بنسيب الصوت لقناة الإشعارات في أندرويد (هو اللي بيتحكم في الصوت)،
    // وبنضيف اهتزاز ومحاولة إبقاء الإشعار على الشاشة لحد ما يتقفل
    silent: false,
    vibrate: [300, 120, 300],
    requireInteraction: true,
    timestamp: Date.now(),
    dir: 'rtl',
    lang: 'ar',
    data: { medId: data.medId || '', url: data.url || '/' },
    actions: data.medId ? [{ action: 'taken', title: 'خدتها' }] : [],
  }));
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();
  const target = event.action === 'taken' && data.medId ? `/?taken=${encodeURIComponent(data.medId)}` : (data.url || '/');
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => c.url.includes(self.location.origin));
    if (open) {
      // فتح المحادثة اللي جالها الإشعار جوه التطبيق المفتوح
      if (target !== '/') open.postMessage({ type: 'navigate', url: target });
      if (event.action === 'taken') open.postMessage({ type: 'taken', medId: data.medId });
      return open.focus();
    }
    return self.clients.openWindow(target);
  }));
});
