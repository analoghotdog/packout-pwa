/* Packout service worker — offline-first.
 *
 * Strategy: cache-first for same-origin GET requests (populated at runtime on
 * first visit), with a cached index.html fallback for navigations so the app
 * boots fully offline (airplanes, trains, bad hotel wifi).
 */
const CACHE_PREFIX = 'packout-cache';
const CACHE_VERSION = 'dev'; // replaced with a build hash by scripts/build-sw.mjs
const CACHE_NAME = `${CACHE_PREFIX}-${CACHE_VERSION}`;
// Injected at build time with the exact hashed bundles + icons of this build.
const CORE_ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests (Google auth/API) — they must hit the network.
  if (url.origin !== self.location.origin) return;

  // Navigations: cached shell first so the app opens offline.
  // Safe because CORE_ASSETS precaches this build's HTML together with its bundles.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches
        .match(request)
        .then((cached) => cached || caches.match('./index.html'))
        .then((cached) => {
          if (cached) {
            // Refresh the cached copy in the background.
            fetch(request)
              .then((response) => {
                if (response && response.ok) {
                  caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
                }
              })
              .catch(() => {});
            return cached;
          }
          return fetch(request);
        }),
    );
    return;
  }

  // Everything else: cache-first, populate on miss.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch((error) => {
          throw error;
        });
    }),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
