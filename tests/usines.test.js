// node tests/usines.test.js : chaque pièce du jeu, de la demande au plan. Bilan matière, rien ne manque, rien ne se recouvre, manifolds propres, éclater puis replier rend la même usine.
const M = require('./lib'), assert = require('assert'); let made = 0, burst = 0, segs = 0, over = 0, slow = { solve: 0, plan: 0 }, no = new Set(); const set = { mk: 2 }, time = (k, f) => { const t = Date.now(), r = f(); slow[k] = Math.max(slow[k], Date.now() - t); return r; };
const whole = (p, id, tol = .02) => { const c = M.compute(p, set), miss = c.issues.filter(e => e.t === 'miss' && e.q > tol); assert(!miss.length, id + ' manque ' + JSON.stringify(miss.slice(0, 2))); assert(!M.overlap(p.nodes), id + ' recouvrement'); return c; };
// Manifold : tout lien est tracé, à angle droit, sans traverser de machine ; deux produits ne se superposent presque jamais.
function straight(p, id) {
  assert(M.neat(p), id + ' lien sans tracé'); const all = p.rt.flatMap((r, w) => [...r.seg.map(v => [...v, w]), ...r.drop.map(d => [d[1], d[2], d[3], d[4], w])]); segs += all.length;
  for (const [a, b, c, d] of all) { assert(Math.abs(a - c) < .02 || Math.abs(b - d) < .02, id + ' diagonale'); const lx = Math.min(a, c), hx = Math.max(a, c), ly = Math.min(b, d), hy = Math.max(b, d); for (const m of p.nodes) assert(!(hx > m.x + .05 && lx < m.x + 2.95 && hy > m.y + .05 && ly < m.y + 2.95), id + ' traverse une machine'); }
  for (const o of [0, 1]) { const e = 1 - o, L = all.filter(s => Math.abs(s[o] - s[o + 2]) < .02).map(s => [s[o], Math.min(s[e], s[e + 2]), Math.max(s[e], s[e + 2]), p.rt[s[4]].i]).sort((a, b) => a[0] - b[0]); for (let u = 0; u < L.length; u++) for (let v = u + 1; v < L.length && L[v][0] - L[u][0] < .1; v++) if (L[u][3] !== L[v][3] && Math.min(L[u][2], L[v][2]) - Math.max(L[u][1], L[v][1]) > .3) over++; }
}
M.items.forEach((g, k) => { for (const alts of [null, 'all']) {
  const q = alts ? 60 : 10, id = `${g} ${alts ? 'alternatives' : 'base'}`, goals = { [g]: q }, s = time('solve', () => M.solve({ goals, alts })); if (!s.ok) { no.add(g); continue; } assert(Math.abs(s.t - 1) < 1e-3, id);
  const bal = { ...s.raw }; for (const r in s.recipes) { for (const i in M.RATE[r].out) bal[i] = (bal[i] || 0) + M.RATE[r].out[i] * s.recipes[r]; for (const i in M.RATE[r].in) bal[i] = (bal[i] || 0) - M.RATE[r].in[i] * s.recipes[r]; } bal[g] -= q; for (const i in bal) if (i !== 'Power') assert(Math.abs(bal[i] - (s.surplus[i] || 0)) < .01, `${id} : bilan ${i} ${bal[i]}`);
  const p = { nodes: [], links: [], h: k % 2 === (alts ? 0 : 1) }; time('plan', () => { M.build(p, s, goals); M.tidy(p, p.nodes, 3, 5); }); const c0 = whole(p, id, .05); straight(p, id); made++;
  if (M.machines(p, 2) <= 220) { // un dessin par machine, puis retour
    const n0 = p.nodes.length, m = M.machines(p, 2); p.x = true; p.eq = k % 6 === 5; time('plan', () => { M.unfold(p, 2); M.tidy(p); }); assert.equal(p.nodes.length, m, id); const c = whole(p, id + ' éclatée'); if (!p.eq) straight(p, id + ' éclatée'); for (const w of ['use', 'gen']) assert(Math.abs(c.tot[w] - c0.tot[w]) < .02 * (1 + c0.tot[w]), id + ' MW'); p.x = false; M.fold(p); assert.equal(p.nodes.length, n0, id + ' repli'); assert(!M.compute(p, set).issues.some(e => e.t === 'miss' && e.q > .02), id + ' repli manque'); burst++;
  }
  const r = p.nodes.find(n => n.k === 'r'); M.setAmount(r, M.amount(r) * 2); M.scaleChain(p, r.id, 2); assert(!M.compute(p).issues.some(i => i.t === 'miss' && i.q > .1), id + ' : doubler garde l’équilibre');
} });
assert(made > 240 && burst > 200); assert(over <= segs * .002, 'trop de superpositions ' + over);
// Une seule machine posée → compléter → la première en amont triplée → ajuster
for (const r of Object.values(M.RATE)) {
  if (r.gen && r.m.includes('Biomass')) continue; const p = { nodes: [M.newRecipe(r.id, 3, 0, 0)], links: [] }, c = M.complete(p, null, { alts: 'all' }); assert(c.ok || ['NonFissibleUranium', 'Alternate_FertileUranium'].includes(r.id) || r.gen || no.size, 'non complétable : ' + r.id); if (!c.ok) continue;
  const lack = () => M.compute(p).issues.filter(i => i.t === 'miss' && i.q > .05); assert(!lack().length, r.id); const up = p.nodes.find(n => n.k === 'r' && n !== p.nodes[0]); if (up) { M.setAmount(up, M.amount(up) * 3); if (M.balance(p)) assert(!lack().length, r.id + ' ajustement'); }
}
{ // une usine éclatée et équilibrée, agrandie puis redéployée : les nouvelles machines ne tombent pas sur les anciennes
  const go = { IronPlateReinforced: 20 }, p = { nodes: [], links: [], x: true, eq: true, h: true }; M.build(p, M.solve({ goals: go }), go); M.unfold(p, 2); M.tidy(p); p.nodes[0].done = true; M.fold(p); const done = p.nodes.flatMap(n => n.ps || []).filter(q => q[2]).length; p.nodes.push(M.newRecipe('ModularFrame', 1, 40, 0)); assert(M.complete(p, null, {}).ok); M.tidy(p); if (M.unfold(p, 2) === 'tidy') M.tidy(p); whole(p, 'agrandie'); assert.equal(p.nodes.filter(n => n.done).length, Math.max(1, done), 'machines construites gardées');
}
{ // ce qui part au broyeur faute de mieux sert d'abord un vrai besoin ; une grosse source comble aussi un petit manque
  const n = (id, k, o) => ({ id, k, x: 0, y: 0, ...o }), p = { nodes: [n('a', 'src', { item: 'IronIngot', rate: 60 }), n('s', 'sink', { item: 'IronIngot', rate: 0 }), n('r', 'r', { r: 'IronPlate', n: 1, c: 100 })], links: [{ id: 'l', a: 'a', b: 's', i: 'IronIngot' }] }; M.autolink(p); let c = M.compute(p); assert.equal(c.st.r.got.IronIngot, 30); assert.equal(c.st.s.got.IronIngot, 30);
  const w = { nodes: [n('a', 'src', { item: 'Water', rate: 2000 }), n('o', 'out', { item: 'Water', rate: 1999.9 }), n('b', 'out', { item: 'Water', rate: .1 })], links: [{ id: 'l', a: 'a', b: 'o', i: 'Water' }] }; M.autolink(w); c = M.compute(w); assert(c.st.b.got.Water > .099, 'petit manque');
}
{ const e = { id: 'e', k: 'src', item: 'OreIron', rate: .001, x: 0, y: 0 }; assert.equal(M.compute({ nodes: [e], links: [] }).tot.machines, 1, 'un débit infime demande quand même une foreuse'); }
{ // un groupe réduit à une seule machine reprend une de ses places : au milieu, il tomberait sur un voisin
  const n = (id, k, y, o) => ({ id, k, x: 0, y, x1: true, ...o }), p = { nodes: [n('a', 'r', 0, { r: 'IronPlate', n: 1, c: 100, g: 'g' }), n('b', 'r', 8, { r: 'IronPlate', n: 1, c: 100, g: 'g', done: true }), n('c', 'r', 4, { r: 'IronRod', n: 1, c: 100 })], links: [] }; M.fold(p); M.setAmount(p.nodes[0], .5); p.nodes[0].n = 1; M.unfold(p, 2); assert(!M.overlap(p.nodes), 'groupe réduit'); assert.deepEqual([p.nodes[0].y, p.nodes[0].done], [8, true]);
}
console.log('OK', made, 'usines, dont', burst, 'éclatées ;', segs, 'segments,', over, 'superpositions ; plus lent', JSON.stringify(slow), 'ms ; infaisables :', [...no].join(' ') || 'aucune');
