const CACHE_NAME = 'eraday-shell-v92';
const SHELL_ASSETS = [
  '/',
  '/styles.css',
  '/i18n.js',
  '/tasks.js',
  '/checklists.js',
  '/routine.js',
  '/reminders.js',
  '/app.js',
  '/promo-engine.js',
  '/favicon.svg',
  '/manifest.webmanifest?v=2',
  '/assets/fonts/kalpurush.ttf',
  '/assets/icon-192.png?v=2',
  '/assets/icon-512.png?v=2',
  '/assets/icon-512-maskable.png?v=2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache authenticated API routes or real-time SSE streams
  if (url.pathname.startsWith('/api/')) return;

  // Network-first for HTML navigations, caching fresh shell under '/' for offline boot on any SPA route
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Stale-while-revalidate for static UI assets
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            cache.put(request, res.clone());
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkPromise;
    })
  );
});
