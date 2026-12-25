const CACHE_VERSION = 'v2026.12.25.0732';
const SHELL_CACHE = `vicharmint-shell-${CACHE_VERSION}`;
const DATA_CACHE = `vicharmint-data-${CACHE_VERSION}`;
const MEDIA_CACHE = `vicharmint-media-${CACHE_VERSION}`;
const SAVED_CACHE = 'vicharmint-saved-articles';
const MAX_MEDIA_ENTRIES = 100;

const CORE_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/article.html',
  '/category.html',
  '/search.html',
  '/404.html',
  '/manifest.webmanifest',
  '/css/style.css',
  '/css/components.css',
  '/css/pages.css',
  '/css/responsive.css',
  '/js/data-loader.js',
  '/js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(CORE_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([SHELL_CACHE, DATA_CACHE, MEDIA_CACHE, SAVED_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !validCaches.has(key))
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    await cache.delete(keys[0]);
    return trimCache(cacheName, maxEntries);
  }
}

async function networkFirstData(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const freshResponse = await fetch(request, { cache: 'no-cache' });
    if (freshResponse && freshResponse.ok) {
      cache.put(request, freshResponse.clone());
    }
    return freshResponse;
  } catch {
    const savedMatch = await caches.match(request, { cacheName: SAVED_CACHE });
    if (savedMatch) return savedMatch;
    const cachedMatch = await cache.match(request);
    if (cachedMatch) return cachedMatch;
    return new Response(
      JSON.stringify({ offline: true, error: 'Content unavailable offline.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

async function cacheFirstMedia(request) {
  const savedMatch = await caches.match(request, { cacheName: SAVED_CACHE });
  if (savedMatch) return savedMatch;

  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
      trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES);
    }
    return response;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function staleWhileRevalidateShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  return cached || (await networkPromise) || (await cache.match('/404.html'));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === '/OneSignalSDKWorker.js' ||
    url.pathname === '/OneSignalSDKUpdaterWorker.js'
  ) {
    return;
  }

  if (url.pathname.startsWith('/data/') && url.pathname.endsWith('.json')) {
    event.respondWith(networkFirstData(request));
    return;
  }

  if (
    url.pathname.startsWith('/assets/images/') ||
    url.pathname.startsWith('/assets/icons/')
  ) {
    event.respondWith(cacheFirstMedia(request));
    return;
  }

  if (
    request.mode === 'navigate' ||
    url.pathname.startsWith('/css/') ||
    url.pathname.startsWith('/js/') ||
    url.pathname.endsWith('.html') ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(staleWhileRevalidateShell(request));
  }
});

self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'SAVE_ARTICLE' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(SAVED_CACHE).then((cache) =>
        Promise.allSettled(
          data.urls
            .filter((u) => typeof u === 'string' && u.startsWith('/'))
            .map((u) => cache.add(u))
        )
      )
    );
    return;
  }

  if (data.type === 'REMOVE_SAVED_ARTICLE' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(SAVED_CACHE).then((cache) =>
        Promise.all(data.urls.map((u) => cache.delete(u)))
      )
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
