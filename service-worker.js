const CACHE_NAME = 'noir-guard-cache-v2';
const APP_SHELL_URL = '/index.html';
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/noir-guard-icon.svg',
  '/icons/noir-guard-maskable.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
          return null;
        })
      )
    ).then(() => self.clients.claim())
  );
});

const cacheResponse = async (request, response) => {
  if (!response || response.status !== 200 || response.type !== 'basic') {
    return response;
  }

  const cache = await caches.open(CACHE_NAME);
  cache.put(request, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') {
    return;
  }

  if (url.origin !== self.location.origin) {
    event.respondWith(new Response('External network requests are blocked in Noir Guard', {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'text/plain' }
    }));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => cacheResponse(APP_SHELL_URL, response))
        .catch(async () => {
          return (await caches.match(APP_SHELL_URL)) || (await caches.match('/'));
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        void fetch(request).then((response) => cacheResponse(request, response)).catch(() => undefined);
        return cached;
      }

      return fetch(request)
        .then((response) => cacheResponse(request, response))
        .catch(async () => {
          if (request.destination === 'document') {
            return (await caches.match(APP_SHELL_URL)) || (await caches.match('/'));
          }
          return new Response('', { status: 504, statusText: 'Gateway Timeout' });
        });
    })
  );
});
