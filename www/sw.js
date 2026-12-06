// Service Worker: app shell em cache (funciona offline), dados com rede primeiro e cache como reserva, pôsteres em cache limitado.
const V = 'cg-shell-v1', IMG = 'cg-img-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/util.js', 'js/spoiler.js', 'js/traits.js', 'js/questionnaire.js', 'js/recommend.js', 'js/catalog.js', 'js/config.js',
  'js/store.js', 'js/data.js', 'js/tmdb.js', 'js/sources/adorocinema.js', 'js/sources/ingresso.js', 'js/sources/ingresso-cinema.js', 'js/sources/ingresso-text.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![V, IMG].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function trim(cache, max) { const ks = await cache.keys(); for (let i = 0; i < ks.length - max; i++) await cache.delete(ks[i]); }
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.includes('/data/')) {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ch) => ch.put(url.pathname, c)); } return r; })
      .catch(() => caches.match(url.pathname).then((m) => m || Response.error()))); return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((m) => m || fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ch) => ch.put(req, c)); } return r; })
      .catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))); return;
  }
  if (req.destination === 'image') {
    e.respondWith(caches.open(IMG).then(async (ch) => {
      const hit = await ch.match(req); const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') { ch.put(req, r.clone()); trim(ch, 150); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
