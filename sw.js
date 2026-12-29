// Word Online Local-First PWA Service Worker (works on both root '/' and subpath '/online-word/')
// Caches static application assets & local fonts for offline use.
// NEVER touches IndexedDB or LocalStorage during cache upgrades.

const CACHE_VERSION = 'word-online-static-v1.0.3';
const RELATIVE_PRECACHE = [
  '',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'fonts/vazirmatn/Vazirmatn-400.woff2',
  'fonts/vazirmatn/Vazirmatn-700.woff2',
  'fonts/vazirmatn/Vazirmatn-400.ttf',
  'fonts/vazirmatn/Vazirmatn-700.ttf',
];

self.addEventListener('install', (event) => {
  const scope = self.registration.scope;
  const urls = RELATIVE_PRECACHE.map((rel) => new URL(rel, scope).href);
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(urls)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('word-online-') && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for local fonts and icons
  if (url.pathname.includes('/fonts/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Stale-while-revalidate for Next.js static bundles and HTML pages
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
