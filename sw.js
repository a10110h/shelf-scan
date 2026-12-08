// Offline copy of the scanner so it opens in a store with no signal. Bump CACHE when files change.
const CACHE = 'shelf-scan-13';
const FILES = ['./', 'index.html', 'manifest.json', 'match.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm'];
// The name reader (~11 MB) is fetched in the background after install, so a first scan with no signal still reads names.
const OCR = ['vendor/ocr/tesseract.min.js', 'vendor/ocr/worker.min.js', 'vendor/ocr/tesseract-core-simd-lstm.wasm.js', 'vendor/ocr/tesseract-core-lstm.wasm.js', 'vendor/ocr/eng.traineddata.gz'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim();
  caches.open(CACHE).then((c) => Promise.all(OCR.map((f) => c.match(f).then((hit) => hit || c.add(f).catch(() => {}))))); // not awaited
});
// Network first and past the browser's own cache (GitHub Pages caches 10 min; 12-07 the phone ran an old copy), cache when offline.
// data/ (our product list) is never answered from here: offline, the page uses its own saved copy and says so
// (stress test 12-08: the oldest cached list came back offline, looking fresh).
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/data/')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
