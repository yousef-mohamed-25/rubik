const CACHE = 'rubik-v6';
const ASSETS = [
  './',
  'index.html',
  'styles.css?v=6',
  'app.js?v=6',
  'solver.js?v=6',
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

// الشبكة الأول لكل حاجة (عشان الصفحة والملفات تيجي دايمًا مع بعض من نفس النسخة)،
// ولو مفيش نت بنرجع للنسخة المحفوظة — كده الأوفلاين شغال ومفيش خلط نسخ.
function networkFirst(request) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      caches.match(request, { ignoreSearch: false }).then((hit) => {
        if (hit) resolve(hit);
        else caches.match(request, { ignoreSearch: true }).then((h2) => resolve(h2 || Response.error()));
      });
    }, 3000);
    fetch(request).then((res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
      }
      resolve(res);
    }).catch(() => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      caches.match(request).then((hit) => {
        if (hit) return resolve(hit);
        return caches.match(request, { ignoreSearch: true }).then((h2) => resolve(h2 || Response.error()));
      });
    });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});
