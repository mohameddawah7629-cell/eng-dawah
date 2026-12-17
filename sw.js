/* Service worker: بيخلي المنصة تفتح بسرعة وتشتغل كتطبيق على الموبايل،
   وبيستقبل إشعارات الـWeb Push (المواعيد والمحاضرات الجديدة).
   بيخدم ملفات الموقع بس. طلبات Supabase بتروح للنت على طول. */
const CACHE = 'dawah-v4';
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

/* ---------- الإشعارات ---------- */
function pushBody(data) {
  let body = typeof data.body === 'string' ? data.body : '';
  if (data.when) {
    const when = new Date(data.when);
    if (!Number.isNaN(when.getTime())) {
      let stamp = '';
      try {
        stamp = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(when);
      } catch {
        stamp = '';
      }
      if (stamp) body = body ? body + ' · ' + stamp : stamp;
    }
  }
  return body;
}

self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'مهندس ولكن';
  const options = {
    body: pushBody(data),
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    data: { url: typeof data.url === 'string' && data.url ? data.url : './#notifications' }
  };
  if (typeof data.tag === 'string' && data.tag) {
    options.tag = data.tag;
    options.renotify = true;
  }
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './#notifications';
  const url = new URL(target, self.registration.scope).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of all) {
      if (!('focus' in client)) continue;
      try {
        await client.focus();
        if ('navigate' in client) await client.navigate(url);
        return;
      } catch {
        /* جرّب اللي بعده */
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
