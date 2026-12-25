/*
 * Each published version is stored whole and served from there, so a page never mixes old and new
 * files, opens instantly and works offline. The deploy replaces __VERSION__ with the commit id;
 * unstamped (local development) the worker refuses to install, so edits are never hidden by a cache.
 */
const VERSION = '__VERSION__';
const CACHE = `rescat-${VERSION}`;
const LANGUAGES = ['ca', 'es', 'en'];
const ASSETS = [
  './', 'css/style.css', 'js/boot.js', 'js/core.js', 'js/feel.js', 'js/level1.js', 'js/verse.js', 'js/level2.js', 'js/level3.js',
  'js/level4.js', 'js/progress.js', 'js/daily.js', 'js/net.js', 'js/online.js', 'js/main.js',
  ...LANGUAGES.flatMap(lang => ['', '-dictionary', '-base-words', '-topics', '-anagrams', '-rare-words', '-verses', '-clues']
    .map(part => `js/lang/${lang}${part}.js`)),
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    if (VERSION.startsWith('__')) throw new Error('unstamped build');
    const cache = await caches.open(CACHE);
    // "reload" skips the browser's own cache, which may still hold the previous version.
    await cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Other sites on the same github.io address share this storage: only touch our own.
    const old = (await caches.keys()).filter(name => /^rescat(-|$)/.test(name) && name !== CACHE);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(e.request, { ignoreSearch: true }) ?? fetch(e.request);
  })());
});
