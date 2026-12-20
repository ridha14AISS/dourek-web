// Service Worker بسيط: يتيح تثبيت التطبيق، وصفحة بديلة عند انقطاع الإنترنت، وإشعارات الهاتف (Web Push).
// لا يخزّن أي طلبات API ولا طلبات خارجية حفاظًا على سلامة البيانات.
const CACHE = 'dourek-shell-v2';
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

// إشعار من الخادم: نعرضه كإشعار نظام عادي (يصل حتى والتطبيق مغلق)
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'دورك';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: data.icon || '/icon-192.png',
      badge: '/icon-192.png',
      dir: data.dir || 'rtl',
      lang: data.lang || 'ar',
      tag: data.tag,
      renotify: Boolean(data.tag && data.renotify),
      data: data.data || {},
    })
  );
});

// الضغط على الإشعار: نفتح الصفحة المناسبة، في نافذة التطبيق المفتوحة إن وُجدت
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/citizen', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        return open.focus().then((w) => (w && 'navigate' in w ? w.navigate(target) : w));
      }
      return self.clients.openWindow(target);
    })
  );
});
