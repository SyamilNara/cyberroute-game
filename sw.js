const CACHE_NAME = 'cyberroute-cache-v12';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './style.css?v=12',
  './assets/logo-upi-fpmipa.png',
  './js/audio.js?v=12',
  './js/levels.js?v=12',
  './js/sprites.js?v=12',
  './js/engine.js?v=12',
  './js/ui.js?v=12',
  './js/main.js?v=12'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;

  // Network-First untuk HTML/JS/CSS agar pembaruan Vercel langsung aktif (fallback cache saat offline)
  const isCodeOrHtml = url.origin === self.location.origin
    && (url.pathname === '/' || /\.(html|js|css)$/i.test(url.pathname));

  if (isCodeOrHtml) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-first untuk gambar & font Google agar hemat kuota internet
  if (url.origin === self.location.origin || url.hostname.includes('fonts.g')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
