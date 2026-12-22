const CACHE = 'fiyonk-v70';
const CORE = [
  './',
  './index.html',
  './version.json',
  './idb-selftest.html',
  './rc-test-center.html',
  './garden-motion.css?v=70',
  './garden-modules.js?v=70',
  './garden-data-arch.js?v=70',
  './garden-adhd-engine.js?v=70',
  './garden-yks-engine.js?v=70',
  './garden-app-bridge.js?v=70',
  './device.js?v=70',
  './manifest.webmanifest?v=70',
  './icon-180.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE))
  );
});

self.addEventListener('message', (e) => {
  if (e && e.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Alpha SW NEVER deletes stable fiyonk-v* caches OR other alpha preview caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE && (k.startsWith('fiyonk-v') || k.startsWith('fiyonk-rc-'))).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isNavigationRequest(req) {
  return req.mode === 'navigate' || req.destination === 'document';
}

function matchCurrentCache(req) {
  return caches.open(CACHE).then((c) => c.match(req));
}

function offlineAssetResponse() {
  return new Response('', {
    status: 503,
    statusText: 'Offline Asset Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  // 1) HTML / Document navigations: network-first, fallback ONLY within current alpha CACHE
  if (isNavigationRequest(e.request)) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => matchCurrentCache(e.request).then((c) => c || matchCurrentCache('./index.html')).then((c) => c || offlineAssetResponse()))
    );
    return;
  }

  // 2) Shell scripts/styles/manifests/json (non-navigation): network-first, current alpha CACHE only, NEVER HTML!
  const isShellAsset = /\.(js|css|webmanifest|json)$/.test(url.pathname);
  if (isShellAsset) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => matchCurrentCache(e.request).then((cached) => cached || offlineAssetResponse()))
    );
    return;
  }

  // 3) Static binary/media assets (images, fonts, icons): current alpha CACHE only, NEVER HTML!
  e.respondWith(
    matchCurrentCache(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => offlineAssetResponse());
    })
  );
});
