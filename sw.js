const CACHE_VERSION = '20261218bm-20261219-20261219w-x-y-z-f-h-v2-v3-v4-v5-v6-v7-v8-v9-v10-v11-v12-v13-nav1-chat1-ui1-ux1-ux2-home2';
const STATIC_CACHE = `tolimoli-static-v${CACHE_VERSION}`;
const DYNAMIC_CACHE = `tolimoli-dynamic-v${CACHE_VERSION}`;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/luxury-ux.css',
  '/js/gallery-1688.js',
  '/js/lang-toggle.js',
  '/logo.webp',
  '/icon-192.webp',
  '/icon-512-maskable.webp',
  '/css/style.css?v=20261219ux2',
  '/js/helpers.js?v=20261216z',
  '/js/app-core.js?v=20261219home2',
  '/js/ui-features.js?v=20261219home2',
  '/js/perf-cache.js?v=20261216z',
  '/js/sales-analytics-pro.js?v=20261216z',
  '/js/vip-member.js?v=20261216z',
  '/js/free-gift-system.js?v=20261219ui1',
  '/js/tlm-pro-suite.js?v=20261216z',
  '/js/perf-booster.js?v=20261216z',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url).catch(() => null)))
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

  // Never cache API or Firebase
  if (
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.hostname.includes('firebasedatabase.app') ||
    requestUrl.hostname.includes('firebaseio.com') ||
    requestUrl.hostname.includes('firebaseapp.com') ||
    requestUrl.hostname.includes('googleapis.com')
  ) {
    return;
  }

  // HTML navigation: Network-First (2.5s timeout) -> cache fallback
  if (e.request.mode === 'navigate' || requestUrl.pathname === '/' || requestUrl.pathname.endsWith('.html')) {
    e.respondWith(
      Promise.race([
        fetch(e.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(e.request, copy));
          }
          return res;
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500))
      ]).catch(() => caches.match(e.request).then((c) => c || caches.match('/index.html')))
    );
    return;
  }

  // CDN Fonts & Icons: Cache-First
  if (
    requestUrl.origin.includes('fonts.googleapis.com') ||
    requestUrl.origin.includes('fonts.gstatic.com') ||
    requestUrl.origin.includes('cdnjs.cloudflare.com') ||
    requestUrl.origin.includes('cdn.jsdelivr.net')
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
        }).catch(() => cached);
      })
    );
    return;
  }

  // Same-origin JS/CSS/Images: Stale-While-Revalidate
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