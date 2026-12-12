const CACHE_NAME = 'einkaufsliste-v39';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

/* Installation: jede Datei einzeln cachen – ein Einzelfehler bricht die
   Installation nicht mehr ab (wichtig bei instabiler Verbindung) */
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((a) => cache.add(a).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

/* Fetch mit Timeout – verhindert Endlos-Warten bei instabilem Netz */
function fetchWithTimeout(request, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(request, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  /* Versionsprüfung (manifest.json?ts=…) braucht Frische: Netz zuerst,
     aber mit Timeout, danach Cache – blockiert die App niemals lange */
  if (url.pathname.endsWith('/manifest.json') && url.searchParams.has('ts')) {
    e.respondWith(
      fetchWithTimeout(e.request, 5000)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(e.request, { ignoreSearch: true }).then((c) => c || Response.error())
        )
    );
    return;
  }

  /* Alles andere: SOFORT aus dem Cache (offline-first), ggf. im Hintergrund
     auffrischen. Kein Warten auf das Netz → keine hängende App mehr. */
  const isNavigation = e.request.mode === 'navigate';
  const shouldRefresh = isNavigation || url.pathname.endsWith('/manifest.json');
  let refresh = Promise.resolve(null);
  if (shouldRefresh) {
    refresh = fetchWithTimeout(e.request, 8000)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => null);
    e.waitUntil(refresh);
  }

  e.respondWith(
    caches
      .match(e.request, { ignoreSearch: true })
      .then((cached) => {
        if (cached) return cached;
        return refresh.then((res) => {
          if (res) return res;
          if (isNavigation) return caches.match('./index.html', { ignoreSearch: true });
          return Response.error();
        });
      })
  );
});
