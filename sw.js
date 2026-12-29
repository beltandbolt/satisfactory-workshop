// Hors ligne : réseau d'abord, copie locale sinon.
const N = 'atelier-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(N).then(c => c.addAll(['./', 'style.css', 'js/data.js', 'js/items.js', 'js/icons.js', 'js/solver.js', 'js/model.js', 'js/app.js', 'manifest.webmanifest', 'icon-192.png']))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(N).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
