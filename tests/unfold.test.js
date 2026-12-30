// node tests/unfold.test.js [i/n] : éclater garde les mêmes débits, rien ne manque, rien ne se chevauche ; replier rend l'usine d'origine.
const fs = require('fs'), path = require('path'), assert = require('assert');
const M = new Function('module', ['data', 'items', 'solver', 'model', 'manual'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n') + ';return {RATE,RAW,META,solve,build,compute,tidy,unfold,fold,machines,oreSwap,scaleChain,amount}')({});
const [a, n] = (process.argv[2] || '0/1').split('/').map(Number), L = Object.keys(M.META).filter(i => !(i in M.RAW) && Object.values(M.RATE).some(r => !r.gen && !M.oreSwap(r) && i in r.netOut)); let ok = 0, slow = 0, top = 0;
L.forEach((i, k) => {
  if (k % n !== a) return; for (const alts of [null, 'all']) for (const q of [7, 60]) for (const h of [true, false]) {
    const s = M.solve({ goals: { [i]: q }, alts }); if (!s.ok) continue; const p = { nodes: [], links: [], h }, set = { mk: 2 }; M.build(p, s, { [i]: q }); const c0 = M.compute(p, set), m = M.machines(p, 2); if (m > 300 || c0.issues.some(e => e.t === 'miss')) continue;
    const t = Date.now(), n0 = p.nodes.length; p.x = true; M.unfold(p, 2); M.tidy(p); const c = M.compute(p, set); slow = Math.max(slow, Date.now() - t); top = Math.max(top, p.nodes.length);
    const id = `${i} ${alts} ${q}`; assert.equal(p.nodes.length, m, id); const miss = c.issues.filter(e => e.t === 'miss' && e.q > .02); assert(!miss.length, id + ' ' + JSON.stringify(miss.slice(0, 2)));
    for (const w of ['use', 'gen']) assert(Math.abs(c.tot[w] - c0.tot[w]) < .02 * (1 + c0.tot[w]), id + ' MW ' + c.tot[w] + ' ' + c0.tot[w]);
    const cell = new Set(); for (const x of p.nodes) for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { const z = (x.x + u) + ',' + (x.y + v); assert(!cell.has(z), id + ' chevauchement'); cell.add(z); }
    p.x = false; M.fold(p); assert.equal(p.nodes.length, n0, id + ' repli'); assert(!M.compute(p, set).issues.some(e => e.t === 'miss' && e.q > .02), id + ' repli manque'); ok++;
  }
});
console.log('OK', ok, 'usines éclatées, jusqu’à', top, 'machines, plus lent', slow, 'ms');
