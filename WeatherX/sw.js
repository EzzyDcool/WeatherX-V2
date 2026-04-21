const CACHE_NAME = 'weatherx-pwa-v2'; // Bumped to v2 to force phones to pull the massive update!
const urlsToCache = [
  './',
  './index.html',
  './styles/styles.css',
  './js/app.js',
  './js/weatherApi.js',
  './manifest.json',
  './images/icon-192.png',
  './images/icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting(); // Force the waiting service worker to become the active service worker.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Automatically wipe old V1 caches off the phone!
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim()) // Immediately take control of the page
  );
});

self.addEventListener('fetch', (event) => {
  // Always try to fetch from the network first for fresh updates, then fallback to offline cache
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
