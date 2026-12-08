// Offline copy of the scanner so it opens in a store with no signal. Bump CACHE when files change.
const CACHE = 'shelf-scan-12';
const FILES = ['./', 'index.html', 'manifest.json', 'match.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
// Network first and past the browser's own cache (GitHub Pages caches 10 min; 12-07 the phone ran an old copy), cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
