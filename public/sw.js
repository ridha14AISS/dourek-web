// Service Worker بسيط: يتيح تثبيت التطبيق وصفحة بديلة عند انقطاع الإنترنت.
// لا يخزّن أي طلبات API ولا طلبات خارجية حفاظًا على سلامة البيانات.
const CACHE = 'dourek-shell-v1';
const SHELL = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png', '/dourek-icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // التنقل بين الصفحات: الشبكة أولًا ثم الصفحة المخزّنة عند الانقطاع
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')));
  }
});

