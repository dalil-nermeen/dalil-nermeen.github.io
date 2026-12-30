const CACHE = 'nermeen-9ac77ea69f';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => caches.open(CACHE)).then((c) => c.keys().then((reqs) =>
    // drop anything off-origin that an older version cached, including stored failures
    Promise.all(reqs.filter((r) => { try { return new URL(r.url).origin !== self.location.origin; } catch (x) { return true; } })
      .map((r) => c.delete(r)))
  )).then(() => self.clients.claim()));
});

// never cache anything that is not our own static file, and never cache a failure:
// the availability API answers on every load and a cached answer is a frozen number
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3000);
        const res = await fetch(e.request, { signal: ctrl.signal });
        clearTimeout(t);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
        }
        return res;
      } catch (err) {
        const hit = await caches.match('./index.html');
        return hit || fetch(e.request);
      }
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (!res || !res.ok || res.type === 'opaque') return res;
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
    return res;
  })));
});
