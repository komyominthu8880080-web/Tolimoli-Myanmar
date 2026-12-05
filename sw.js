const STATIC_CACHE = 'tolimoli-static-v106';
const DYNAMIC_CACHE = 'tolimoli-dynamic-v106';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.png',
  '/css/style.css?v=20261205g',
  '/js/helpers.js?v=20261205g',
  '/js/app-core.js?v=20261205g',
  '/js/ui-features.js?v=20261205g',
  '/js/perf-cache.js?v=20261205g',
  '/js/vip-member.js?v=20261205g',
  '/js/admin.js?v=20261205g'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => {
          if (k !== STATIC_CACHE && k !== DYNAMIC_CACHE) {
            return caches.delete(k);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  const requestUrl = new URL(e.request.url);

  // Bypass API & Firebase Realtime Database requests
  if (
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.hostname.includes('firebasedatabase.app') ||
    requestUrl.hostname.includes('firebaseio.com') ||
    requestUrl.hostname.includes('firebaseapp.com')
  ) {
    return;
  }

  // HTML pages: Stale-While-Revalidate for instant PWA startup + background update
  if (e.request.mode === 'navigate' || requestUrl.pathname === '/' || requestUrl.pathname.endsWith('.html')) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        const networkFetch = fetch(e.request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(e.request, copy));
            }
            return res;
          })
          .catch(() => cached || caches.match('/index.html'));
        return cached || networkFetch;
      })
    );
    return;
  }

  // CDN Fonts & Icons: Cache-First
  if (
    requestUrl.origin.includes('fonts.googleapis.com') ||
    requestUrl.origin.includes('fonts.gstatic.com') ||
    requestUrl.origin.includes('cdnjs.cloudflare.com')
  ) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        if (cached) return cached;
        return fetch(e.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(DYNAMIC_CACHE).then((cache) => cache.put(e.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Same-origin JS/CSS/Images: Stale-While-Revalidate (instant load + background refresh)
  if (requestUrl.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        const networkFetch = fetch(e.request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(e.request, copy));
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 503 }));
        return cached || networkFetch;
      })
    );
  }
});
