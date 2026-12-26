const CACHE = 'rubik-v2';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'solver.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromCache(request, fallback) {
  return caches.match(request).then((hit) => hit || (fallback ? caches.match(fallback) : null));
}

// الشبكة الأول (عشان أي تعديل يوصل فورًا)، ولو مفيش نت نرجع للنسخة المحفوظة
function networkFirst(request, fallback) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      fromCache(request, fallback).then((hit) => resolve(hit || fetch(request)));
    }, 3500);
    fetch(request).then((res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
      resolve(res);
    }).catch(() => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fromCache(request, fallback).then((hit) => resolve(hit || Response.error()));
    });
  });
}

// الكاش الأول للسرعة (أوفلاين فوري) مع تحديث في الخلفية
function staleWhileRevalidate(request) {
  return caches.match(request).then((hit) => {
    const refresh = fetch(request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
      return res;
    }).catch(() => hit);
    return hit || refresh;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, 'index.html'));
    return;
  }
  e.respondWith(staleWhileRevalidate(req));
});
