const PHASE_PRODUCTION = ['www.tolimolimyanmar.com', 'tolimolimyanmar.com'].includes(self.location.hostname);
if (!PHASE_PRODUCTION) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => /^tolimoli-(static|dynamic)-/.test(key)).map(key => caches.delete(key)));
    } finally {
      await self.registration.unregister();
    }
  })()));
} else {
const STATIC_CACHE = 'tolimoli-static-v250';
const DYNAMIC_CACHE = 'tolimoli-dynamic-v250';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.png',
  '/css/style.css?v=20261212i',
  '/js/helpers.js?v=20261212i',
  '/js/app-core.js?v=20261212i',
  '/js/ui-features.js?v=20261212i',
  '/js/perf-cache.js?v=20261212i',
  '/js/vip-member.js?v=20261212i',
  '/js/admin.js?v=20261212i'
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

  if (
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.hostname.includes('firebasedatabase.app') ||
    requestUrl.hostname.includes('firebaseio.com') ||
    requestUrl.hostname.includes('firebaseapp.com')
  ) {
    return;
  }

  // HTML navigation: Network-First (2.5s timeout) so updates apply immediately, fallback to cache offline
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

  // Same-origin JS/CSS/Images: Cache-First with background refresh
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

}
