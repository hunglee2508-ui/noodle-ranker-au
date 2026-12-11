// Offline + instant start.
// Pages: serve the cached copy straight away, refresh it in the background (stale-while-revalidate).
// specials.json: network first, so deals are fresh. Hashed assets and icons: cache first.
const CACHE = 'noodle-ranker-v12';
const IMG = 'noodle-img-v1'; // pack photos from shop websites, kept so they show instantly next time

const EXTRAS = ['/specials.json', '/favicon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

// Save every code and data file of the current version (precache.json, written at build time), so the
// whole app, every noodle and the last prices work with no signal. Files from older versions are dropped.
async function topUp() {
  const r = await fetch('/precache.json', { cache: 'no-store' });
  if (!r.ok) return;
  const files = (await r.json()).files || [];
  const c = await caches.open(CACHE);
  const want = new Set(files.map((f) => new URL(f, self.location.origin).href));
  const have = await c.keys();
  await Promise.all(have.filter((k) => new URL(k.url).pathname.startsWith('/assets/') && !want.has(k.url)).map((k) => c.delete(k)));
  const missing = [];
  for (const f of [...files, ...EXTRAS]) if (!(await c.match(f))) missing.push(f);
  await Promise.allSettled(missing.map((f) => c.add(f)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html', '/manifest.webmanifest'])).then(() => topUp().catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== IMG).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

const put = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

const offline = () => new Response(
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Noodle Ranker</title>' +
  '<body style="font-family:system-ui;background:#FBF3E4;color:#1B1A55;display:grid;place-items:center;height:90vh;text-align:center">' +
  '<div><div style="font-size:56px">🍜</div><h2>Could not load Noodle Ranker</h2><p>Check your connection, then try again.</p>' +
  '<button onclick="location.reload()" style="font:inherit;font-weight:700;padding:12px 20px;border-radius:12px;border:2px solid #1B1A55;background:#FFD23F">Try again</button></div>',
  { headers: { 'content-type': 'text/html; charset=utf-8' } },
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  // Pack photos (from any shop's site): cache first. Opaque responses are fine for <img>.
  if (req.destination === 'image' && !sameOrigin) {
    e.respondWith(caches.open(IMG).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && (r.ok || r.type === 'opaque')) {
        c.put(req, r.clone());
        // Keep the photo cache to a sensible size.
        c.keys().then((ks) => { if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((k) => c.delete(k)); });
      }
      return r;
    }))));
    return;
  }
  if (!sameOrigin && !fonts) return;

  // Community noodles and app settings: network first, last copy when there's no signal.
  // Community noodles, ratings, logged shelf prices and app settings: network first, last copy when there's no signal.
  if (sameOrigin && ['/api/submissions', '/api/config', '/api/ratings', '/api/seen'].includes(url.pathname)) {
    const empty = url.pathname === '/api/ratings' || url.pathname === '/api/config' ? '{}' : '[]';
    e.respondWith(fetch(req).then((r) => put(req, r)).catch(() => caches.match(req).then((hit) => hit || new Response(empty, { headers: { 'content-type': 'application/json' } }))));
    return;
  }
  if (sameOrigin && (url.pathname.endsWith('version.json') || url.pathname.startsWith('/api/'))) return; // always from the network
  if (sameOrigin && url.pathname.endsWith('specials.json')) {
    // The app adds ?t=<time> to skip the browser cache: keep one copy under the bare path.
    const key = url.origin + url.pathname;
    e.respondWith(fetch(req).then((r) => put(key, r)).catch(() => caches.match(key)));
    return;
  }
  // Shared links (/n/, /l/, /u/): network first so the page is fresh, cached app when offline.
  if (req.mode === 'navigate' && /^\/(n|l|u)\//.test(url.pathname)) {
    e.respondWith(fetch(req).catch(() => caches.match('/index.html')));
    return;
  }
  // Other pages (like /haptic-test.html, /privacy and /terms) load straight from the network.
  if (req.mode === 'navigate' && /^\/(privacy|terms)(\.html)?\/?$/.test(url.pathname)) return;
  if (req.mode === 'navigate' && /\.[a-z0-9]+$/i.test(url.pathname) && url.pathname !== '/index.html') return;
  if (req.mode === 'navigate') {
    // Each open also tops up the offline copy for the version that's live now.
    e.waitUntil(topUp().catch(() => {}));
    // Network first so a new version shows on the next open; the cached app if offline or slow (0.9 s).
    e.respondWith((async () => {
      const cached = await caches.match('/index.html').catch(() => undefined);
      const fresh = fetch(req).then((r) => { if (r.ok) put('/index.html', r.clone()); return r; });
      // Never answer with a failure: some in-app browsers (Instagram, Facebook) reject odd
      // requests, so fall back to the cached app, then a plain network load, then an offline page.
      const safe = fresh.catch(() => cached || fetch(url.origin + '/', { cache: 'reload' }).catch(() => offline()));
      if (!cached) return safe;
      const timeout = new Promise((res) => setTimeout(() => res(cached), 900));
      return Promise.race([safe, timeout]);
    })());
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
});

// Deal alerts: the server wakes us with an empty push; ask it what to show.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let msg = { title: '🍜 Noodle Ranker', body: 'Your saved noodles have news.', url: '/', tag: '' };
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/api/push/latest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub && sub.endpoint }) });
      if (r.ok) msg = await r.json();
    } catch (_) { /* show the default */ }
    await self.registration.showNotification(msg.title, { body: msg.body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: msg.tag || 'noodle-deals', renotify: !!msg.tag, data: { url: msg.url } });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
