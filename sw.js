const CACHE_NAME = 'kianjaya-pos-v2-0-0';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/style.css',
  './js/config.js',
  './js/icons.js',
  './js/store.js',
  './js/api.js',
  './js/struk-engine.js',
  './js/struk-printer.js',
  './js/struk-ui.js',
  './js/pages-core.js',
  './js/pages-ops.js',
  './js/pages-admin.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve())))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Permintaan API Google Apps Script TIDAK boleh diambil dari cache SW
  if (url.origin.includes('script.google.com') || url.origin.includes('script.googleusercontent.com') || url.origin.includes('oauth2.googleapis.com')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Untuk aset lokal: Cache-First dengan pembaruan latar belakang
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const netFetch = fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});
