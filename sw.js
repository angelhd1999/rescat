/* Network first, so updates show up at once; the cache only serves offline play. */
const CACHE = 'rescat';
const ASSETS = [
  './', 'css/style.css', 'js/core.js', 'js/feel.js', 'js/daily.js', 'js/progress.js', 'js/dictionary-ca.js', 'js/base-words.js', 'js/level1.js',
  'js/topics.js', 'js/level2.js', 'js/level3.js', 'js/anagrams.js', 'js/level4.js', 'js/main.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
