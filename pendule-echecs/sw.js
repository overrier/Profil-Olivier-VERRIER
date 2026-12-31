// Répond depuis le cache (hors connexion) et le rafraîchit en arrière-plan.
const CACHE = 'pendule-echecs-v1';
const FILES = ['./', 'style.css', 'clock.js', 'app.js', 'manifest.webmanifest',
  'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-700-normal.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e =>
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener('activate', e =>
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pendule-echecs-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const fresh = caches.open(CACHE).then(async c => {
    const r = await fetch(e.request);
    if (r.ok) await c.put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(key).then(hit => hit || fresh));
});
