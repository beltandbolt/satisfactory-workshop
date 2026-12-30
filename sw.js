// Hors ligne : réseau d'abord, copie locale sinon.
const N = 'atelier-3';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(N).then(c => c.addAll(['./', 'style.css', 'js/data.js', 'js/wiki.js', 'js/items.js', 'js/icons.js', 'js/lang-en.js', 'js/i18n.js', 'js/solver.js', 'js/model.js', 'js/progress.js', 'js/transport.js', 'js/world.js', 'js/terrain.js', 'js/view3d.js', 'js/app.js', 'js/pages.js', 'js/map.js', 'js/home.js', 'js/start.js', 'manifest.webmanifest', 'icon-192.png']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== N).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(N).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
