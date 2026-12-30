// node tests/ui.js [graine] [graines] [actions] : longues sessions au hasard dans un vrai navigateur, sur toutes les pages et dans les deux modes, avec trois rechargements par graine.
// Demande Playwright (absent du dépôt). À lancer à la main : une graine de 300 actions prend de 20 à 60 s.
let chromium; try { ({ chromium } = require('playwright')); } catch { console.log('Playwright est absent : rien à faire.'); process.exit(0); }
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), [s0 = 1, ns = 1, steps = 300] = process.argv.slice(2).map(Number), TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; if (!f.startsWith(root)) return r.end(); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] || 'text/plain' }); r.end(d); }); });
const SCREENS = [[1180, 820], [390, 844], [1440, 900], [844, 390]], START = [{ phase: 2 }, { cre: 1 }, { phase: 0 }, { phase: 3 }], LANGS = ['fr', 'en', 'de', 'zh', 'ru', 'es', 'pt'], all = {}, key = m => m.replace(/\d+(\.\d+)?/g, '#').slice(0, 130), put = (s, m, e) => { (all[key(m)] ||= { n: 0, s, m, log: [], ...e }).n++; };
srv.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${srv.address().port}/`;
  for (let s = s0; s < s0 + ns; s++) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), [width, height] = SCREENS[s % 4], c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: s % 2 === 1, reducedMotion: 'reduce' }), p = await c.newPage(), ready = () => p.waitForFunction('typeof App!=="undefined"&&App.ed&&document.querySelector("#nav .on")');
    p.on('dialog', d => d.dismiss()); await p.route(u => u.origin !== new URL(url).origin, r => r.abort()); await p.addInitScript({ path: path.join(__dirname, 'ui-page.js') });
    try {
      await p.goto(url); await ready(); await p.evaluate(([s, start, lang]) => { __seed(s * 7919 + 1); App.S.set.lang = lang; App.A['h-skip'](); App.S.tutSeen = 1; start.cre ? App.A['g-cre']() : App.A['g-phase']({ v: start.phase }); App.shut(); App.go('build'); if (s % 3 === 0) App.setGoal('nut'); App.local(); }, [s, START[(s >> 2) % 4], LANGS[s % 7]]);
      for (let k = 0; k < 3; k++) {
        const r = await p.evaluate(n => __run(n), Math.ceil(steps / 3)); r.bad.forEach(e => put(s, e.m, e)); r.slow.forEach(([ms, l]) => put(s, 'lent, ' + ms + ' ms : ' + l)); await p.reload(); await ready();
        (await p.evaluate(was => { const a = __norm(JSON.parse(was)), b = __norm(App.S); App.shut(); return ['plans', 'games', 'game', 'cur', 'prog', 'calc', 'tpl', 'tr', 'map', 'me', 'set', 'gone'].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])); }, r.S)).forEach(k => put(s, 'perdu au rechargement : ' + k));
      }
    } catch (e) { put(s, 'arrêt : ' + e.message.slice(0, 200)); } await b.close(); console.log('graine', s, ':', Object.values(all).filter(e => e.s === s && !/^lent/.test(e.m)).length || 'rien', 'à signaler');
  }
  for (const e of Object.values(all)) console.log(`\n[graine ${e.s}] ×${e.n} ${e.m}\n  ${e.extra || ''}\n  - ${e.log.join('\n  - ')}`); srv.close(); process.exitCode = Object.values(all).some(e => !/^lent/.test(e.m)) ? 1 : 0;
});
