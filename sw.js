// Hors ligne : réseau d'abord, copie locale sinon.
importScripts('js/pics.js');
const N = 'atelier-98';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(N).then(c => c.addAll(['./', 'style.css', 'img/brush.webp', 'img/grass.webp', 'js/data.js', 'js/wiki.js', 'js/items.js', 'js/pics.js', 'js/icons.js', 'js/lang-en.js', 'js/lang-es.js', 'js/lang-pt.js', 'js/lang-de.js', 'js/lang-ru.js', 'js/lang-zh.js', 'js/i18n.js', 'js/solver.js', 'js/model.js', 'js/manual.js', 'js/progress.js', 'js/transport.js', 'js/world.js', 'js/power.js', 'js/crash.js', 'js/alts.js', 'js/terrain.js', 'js/view3d.js', 'js/store.js', 'js/app.js', 'js/edit.js', 'js/miners.js', 'js/steps.js', 'js/context.js', 'js/big.js', 'js/pages.js', 'js/recipes.js', 'js/kinds.js', 'js/deposits.js', 'js/wild.js', 'js/map.js', 'js/nut.js', 'js/gear.js', 'js/backup.js', 'js/codex-data.js', 'js/codex-pics.js', 'js/codex.js', 'js/home.js', 'js/sound.js', 'js/hover.js', 'js/focus.js', 'js/resume.js', 'js/start.js', 'manifest.webmanifest', 'app-s-192.png', 'app-s-apple.png', 'img/logoS.webp', ...[...GAMEPICS].map(k => 'img/' + k.replace(':', '_') + '.webp')].map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== N && x.startsWith('atelier-')).map(x => caches.delete(x)))).then(() => clients.claim())));
// Page : 3 s de réseau au plus, puis la copie. Une page servie depuis la copie prend aussi ses fichiers dans la copie, pour ne jamais mélanger deux versions.
// Seules les bonnes réponses sont gardées : une panne du serveur n'efface plus la version hors ligne.
// Le serveur laisse le navigateur garder un fichier 10 minutes : la page, le code et les styles sont donc toujours revérifiés (réponse vide s'ils n'ont pas changé), sinon une mise à jour resterait invisible.
const frais = new Set(['', 'document', 'script', 'style', 'manifest']), lent = new Set(), wait = ms => new Promise(ok => setTimeout(ok, ms));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), own = u.origin === location.origin, nav = q.mode === 'navigate'; if (q.method !== 'GET' || own && u.pathname.endsWith('/sw.js') || !own && !/^fonts\.g/.test(u.hostname)) return; // le wiki ne passe pas par la copie : hors ligne, une vieille réponse passerait pour une vérification
  const copy = () => caches.match(q, { ignoreSearch: own });
  e.respondWith((async () => {
    if (lent.has(e.clientId)) { const c = await copy(); if (c) return c; }
    let late = false; const net = (own && frais.has(q.destination) ? fetch(q, { cache: 'no-cache' }) : fetch(q)).then(r => { if (!late && (r.ok || r.type === 'opaque')) { const k = r.clone(); e.waitUntil(caches.open(N).then(c => c.put(q, k)).catch(() => {})); } return r; });
    const r = await Promise.race([net.catch(() => null), ...(own ? [wait(nav ? 3000 : 10000)] : [])]); if (r && r.status < 500) return r;
    const c = await copy(); if (!c) return r || net; late = true; if (nav && e.resultingClientId) lent.add(e.resultingClientId); return c;
  })());
});
