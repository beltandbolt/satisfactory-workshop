// node tests/big.test.js [i/n] : usines de 300 à 9 000 machines. Éclatées : mêmes débits, rien ne se chevauche, lignes droites qui ne traversent rien.
// La forme compacte (sauvegarde, Annuler) rend exactement la même usine, déplacements et états compris, et reste légère.
const M = require('./lib'), assert = require('assert');
const [a, n] = (process.argv[2] || '0/1').split('/').map(Number), L = M.items; let ok = 0, slow = 0, top = 0, fat = 0, segs = 0, over = 0;
const pos = p => p.nodes.map(n => [n.id, n.x, n.y, !!n.done]), S = 16;
const jobs = L.flatMap((i, k) => [[{ [i]: 1 }, [500, 1200, 3200][k % 3], k % 2 > 0]]); jobs.push([{ Motor: 1, Computer: .2, ModularFrameHeavy: .1 }, 9000, true], [{ ComputerSuper: 1, ModularFrameHeavy: 1, Motor: 5 }, 6000, false]);
jobs.forEach(([g, want, h], k) => {
  if (k % n !== a) return; const size = q => { const G = Object.fromEntries(Object.entries(g).map(([i, v]) => [i, v * q])), s = M.solve({ goals: G }); if (!s.ok) return null; const p = { nodes: [], links: [], h, rt: [] }; M.build(p, s, G); M.fitLines(p); return p; };
  let p = size(10); if (!p) return; const q = 10 * want / M.machines(p, 2); p = size(q); if (!p) return; const m = M.machines(p, 2), id = Object.keys(g) + ' ' + m; if (m <= M.LOT || m > 14000) return; const c0 = M.compute(p, { mk: 2 }); if (c0.issues.some(e => e.t === 'miss')) return;
  p.x = true; const t = Date.now(); M.expand(p); slow = Math.max(slow, Date.now() - t); top = Math.max(top, m); assert(M.lot(p), id); assert.equal(p.nodes.length, m, id); assert(M.neat(p), id + ' lien sans tracé');
  const c = M.compute(p, { mk: 2 }), miss = c.issues.filter(e => e.t === 'miss' && e.q > .05); assert(!miss.length, id + ' ' + JSON.stringify(miss.slice(0, 2))); assert(Math.abs(c.tot.use - c0.tot.use) < .02 * (1 + c0.tot.use), id + ' MW');
  // chevauchements, et lignes qui traversent une machine (par cases de la grille)
  const G = new Map(), put = (x, y, v) => { const k = x + ',' + y; (G.get(k) || G.set(k, []).get(k)).push(v); }; for (const x of p.nodes) { for (const o of [[0, 0], [2.99, 0], [0, 2.99], [2.99, 2.99]].map(o => Math.floor((x.x + o[0]) / S) + ',' + Math.floor((x.y + o[1]) / S)).filter((v, i, A) => A.indexOf(v) === i)) { const [u, v] = o.split(',').map(Number); for (const y of G.get(o) || []) assert(Math.abs(x.x - y.x) >= 3 || Math.abs(x.y - y.y) >= 3, id + ' chevauchement'); put(u, v, x); } }
  const lane = {}; p.rt.forEach((r, w) => [...r.seg, ...r.drop.map(d => d.slice(1))].forEach(([x1, y1, x2, y2]) => { segs++; const v = Math.abs(x1 - x2) < .02; assert(v || Math.abs(y1 - y2) < .02, id + ' diagonale'); const lx = Math.min(x1, x2), hx = Math.max(x1, x2), ly = Math.min(y1, y2), hy = Math.max(y1, y2);
    for (let u = Math.floor(lx / S); u <= Math.floor(hx / S); u++) for (let z = Math.floor(ly / S); z <= Math.floor(hy / S); z++) for (const m of G.get(u + ',' + z) || []) assert(!(hx > m.x + .05 && lx < m.x + 2.95 && hy > m.y + .05 && ly < m.y + 2.95), id + ' traverse une machine');
    const q = (v ? 'v' + x1.toFixed(1) : 'h' + y1.toFixed(1)); for (const o of lane[q] || []) if (p.rt[o[2]].i !== r.i && Math.min(v ? hy : hx, o[1]) - Math.max(v ? ly : lx, o[0]) > .3) over++; (lane[q] ||= []).push(v ? [ly, hy, w] : [lx, hx, w]); }));
  // aller-retour par la forme compacte
  const again = () => { const c = JSON.parse(JSON.stringify(M.shrink(p))), r = M.expand({ h, x: true, rt: [], ...c }); assert.deepEqual(pos(r), pos(p), id + ' aller-retour'); return JSON.stringify(c).length; };
  const was = pos(p), c1 = M.shrink(p); fat = Math.max(fat, again()); const big = p.nodes.find(x => x.g), solo = p.nodes.find(x => !x.g); for (const [m, dx, dy] of [[big, 40, -7], [solo, 0, -31]]) if (m) [m.x, m.y] = M.nearestFree({ nodes: p.nodes.filter(o => o !== m) }, m.x + dx, m.y + dy); p.nodes[p.nodes.length >> 1].done = true; again();
  assert.equal(M.sig(M.shrink(p), p, true), M.sig(c1, p, true), id + ' structure'); M.putBack(p, c1); assert.deepEqual(pos(p), was, id + ' annuler'); const w = M.compute({ ...p, ...M.shrink(p) }, { mk: 2 }); assert(Math.abs(w.tot.use - c0.tot.use) < 1e-3 * (1 + c0.tot.use), id + ' repli');
  if (k % 4 === 0) { const e = size(q); Object.assign(e, { x: true, eq: true }); M.expand(e); const r = M.expand({ h, x: true, eq: true, rt: [], ...JSON.parse(JSON.stringify(M.shrink(e))) }); assert.deepEqual(pos(r), pos(e), id + ' équilibré'); } ok++;
});
console.log('OK', ok, 'usines géantes, jusqu’à', top, 'machines, plus lent', slow, 'ms, forme compacte', fat, 'caractères au plus,', segs, 'segments, superpositions', over); assert(over <= segs * .002, 'trop de superpositions');
{ // une machine posée à la main s'écarte quand l'usine se range autrement ; annuler puis rétablir la remet au même endroit
  const go = { Motor: 60 }, p = { nodes: [], links: [], h: true, x: true, rt: [] }; M.build(p, M.solve({ goals: go }), go); M.expand(p, 2); assert(M.lot(p)); const [a] = p.nodes.slice(200); p.nodes.push({ ...a, id: 'main', g: undefined, x1: undefined, fr: 1, x: a.x + 1, y: a.y + 1 }); Object.assign(p, M.shrink(p)); M.expand(p, 2); assert(!M.overlap(p.nodes), 'machine posée recouverte');
  const at = pos(p), s = JSON.stringify(M.shrink(p)), q = { h: true, x: true, rt: [], ...JSON.parse(s) }; M.expand(q, 2); assert.deepEqual(pos(q), at);
}
{ // des places notées pour une autre disposition ne font jamais se recouvrir les machines ; les états restent
  const go = { Motor: 60 }, p = { nodes: [], links: [], h: true, x: true, rt: [] }; M.build(p, M.solve({ goals: go }), go); M.expand(p, 2); p.nodes[0].x += 40; p.nodes[0].done = true; const c = M.shrink(p), g = c.nodes.find(n => n.ps && n.ps.length > 3); g.ps[1] = [...g.ps[2]]; Object.assign(p, c); M.expand(p, 2); assert(!M.overlap(p.nodes)); assert.equal(p.nodes.filter(n => n.done).length, 1);
}
