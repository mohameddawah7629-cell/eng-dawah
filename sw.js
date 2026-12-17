/* Service worker: بيخلي المنصة تفتح بسرعة وتشتغل كتطبيق على الموبايل.
   بيخدم ملفات الموقع بس. طلبات Supabase بتروح للنت على طول. */
const CACHE = 'dawah-v1';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './data.js', './config.js',
  './vendor/supabase.js', './manifest.webmanifest',
  './assets/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // الإعدادات: دايماً من الشبكة الأول عشان أي تعديل في config.js يظهر على طول
  if (url.pathname.endsWith('/config.js')) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
