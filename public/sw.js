// Offline + instant start.
// Pages: serve the cached copy straight away, refresh it in the background (stale-while-revalidate).
// specials.json: network first, so deals are fresh. Hashed assets and icons: cache first.
const CACHE = 'noodle-ranker-v4';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

const put = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !fonts) return;

  if (sameOrigin && (url.pathname.endsWith('version.json') || url.pathname.startsWith('/api/'))) return; // always from the network
  if (sameOrigin && url.pathname.endsWith('specials.json')) {
    e.respondWith(fetch(req).then((r) => put(req, r)).catch(() => caches.match(req)));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html').then((cached) => {
        const fresh = fetch(req).then((r) => { put('./index.html', r.clone()); return r; }).catch(() => cached);
        return cached || fresh;
      }),
    );
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
});
