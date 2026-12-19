const CACHE = 'ugc-control-center-v6';
const SHELL = ['../device-records.js','./', './index.html', './control-center.css?v=6', './control-center.js?v=6', './manifest.webmanifest', './register-sw.js?v=6', '../assets/brand/icon-192.png', '../assets/brand/icon-512.png', '../assets/brand/icon-180.png', '../assets/brand/dailin-symbol-white.svg'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ugc-control-center-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }
    return response;
  }).catch(() => caches.match(request).then(cached => cached || caches.match('./index.html'))));
});
