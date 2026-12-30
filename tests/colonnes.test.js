// node tests/colonnes.test.js : une usine faite de plusieurs lignes indépendantes se range en colonnes et approche la forme de l'écran, debout ou couché.
// Rien ne se chevauche, tout est droit, aucun convoyeur ne traverse une machine, les totaux ne bougent pas, et la même usine revient après une sauvegarde.
const M = require('./lib'), assert = require('assert'), S = 16; let n = 0, multi = 0, segs = 0, over = 0, slow = 0, top = 0; const near = (a, b, m) => assert(Math.abs(a - b) <= 1e-3 * (1 + Math.abs(b)), `${m} : ${a} au lieu de ${b}`), pos = p => p.nodes.map(n => [n.id, n.x, n.y]);
const G = { mk1: { belt: 0, pipe: 0, mk: 1 }, mk3: { belt: 2, pipe: 0, mk: 2 }, mk4: { belt: 3, pipe: 0, mk: 2 }, mk6: { belt: 5, pipe: 1, mk: 3 } };
function drawn(goals, set, h, id, extra = {}) {
  M.gear(set); const s = M.solve({ goals, ...extra }); if (!s.ok || s.t < .999) return null; const p = { nodes: [], links: [], h, x: true, rt: [] }; M.build(p, s, goals); M.fitLines(p); const c0 = M.compute(p, set), m = M.machines(p, set.mk); if (m > 9000 || c0.issues.some(e => e.t === 'miss')) return null;
  const t = Date.now(); if (m > M.LOT) M.expand(p, set.mk); else { M.unfold(p, set.mk); M.tidy(p); } slow = Math.max(slow, Date.now() - t); top = Math.max(top, m); assert.equal(p.nodes.length, m, id + ' dessins'); assert(M.neat(p), id + ' lien sans tracé');
  const c = M.compute(p, set); for (const w of ['use', 'gen', 'machines', 'points']) near(c.tot[w], c0.tot[w], `${id} ${w}`); assert(!c.issues.some(e => e.t === 'miss' && e.q > .05), id + ' manque'); for (const l of p.links) assert(c.flow[l.id] <= M.lineCap(l.i) * 1.002, id + ' convoyeur trop chargé');
  const T = new Map(), key = (u, v) => u + ',' + v; for (const x of p.nodes) for (let u = Math.floor(x.x / S); u <= Math.floor((x.x + 2.99) / S); u++) for (let v = Math.floor(x.y / S); v <= Math.floor((x.y + 2.99) / S); v++) { const L = T.get(key(u, v)) || T.set(key(u, v), []).get(key(u, v)); for (const y of L) assert(Math.abs(x.x - y.x) >= 3 || Math.abs(x.y - y.y) >= 3, id + ' chevauchement'); L.push(x); }
  const box = [1e9, 1e9, -1e9, -1e9], put = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }, lane = {}; p.nodes.forEach(x => { put(x.x, x.y); put(x.x + 3, x.y + 3); });
  p.rt.forEach((r, w) => { [...r.seg, ...r.drop.map(d => d.slice(1))].forEach(([a, b, x, y]) => {
    segs++; put(a, b); put(x, y); const v = Math.abs(a - x) < .02; assert(v || Math.abs(b - y) < .02, id + ' diagonale'); const lx = Math.min(a, x), hx = Math.max(a, x), ly = Math.min(b, y), hy = Math.max(b, y);
    for (let u = Math.floor(lx / S); u <= Math.floor(hx / S); u++) for (let z = Math.floor(ly / S); z <= Math.floor(hy / S); z++) for (const m of T.get(key(u, z)) || []) assert(!(hx > m.x + .05 && lx < m.x + 2.95 && hy > m.y + .05 && ly < m.y + 2.95), id + ' traverse une machine');
    const k = v ? 'v' + a.toFixed(1) : 'h' + b.toFixed(1); for (const o of lane[k] || []) if (p.rt[o[2]].i !== r.i && Math.min(v ? hy : hx, o[1]) - Math.max(v ? ly : lx, o[0]) > .3) over++; (lane[k] ||= []).push(v ? [ly, hy, w] : [lx, hx, w]); }); });
  const up = {}, root = x => { while (up[x] !== undefined) x = up[x]; return x; }; for (const l of p.links) { const a = root(l.a), b = root(l.b); if (a !== b) up[a] = b; } const lines = new Set(p.nodes.map(x => root(x.id))).size, w = box[2] - box[0], y = box[3] - box[1], q = h ? w / y : y / w;
  if (p.ln && lines > 2) { multi++; assert(q > .6 && q < 3.3, `${id} : ${lines} lignes, forme ${q.toFixed(2)}`); }
  if (m > M.LOT) { const r = M.expand({ h, x: true, rt: [], ...JSON.parse(JSON.stringify(M.shrink(p))) }, set.mk); assert.deepEqual(pos(r), pos(p), id + ' rechargé'); }
  else { const r = JSON.parse(JSON.stringify(p)); M.compute(r, set); assert.equal(M.lanesKey(r), r.ln, id + ' coupes'); assert.equal(M.unfold(r, set.mk), false); M.tidy(r); assert.deepEqual(pos(r), pos(p), id + ' rangé deux fois'); M.fold(r); near(M.compute(r, set).tot.use, c0.tot.use, id + ' repli'); assert.equal(r.nodes.length, new Set(p.nodes.map(x => x.g || x.id)).size); }
  n++; return { p, q, lines };
}
// Les exemples du quotidien
for (const h of [true, false]) {
  for (const [g, set, min] of [[{ IronPlate: 1200 }, 'mk3', 3], [{ IronPlate: 27000 }, 'mk6', 3], [{ IronPlate: 27000 }, 'mk3', 3], [{ IronScrew: 9120 }, 'mk4', 1], [{ Plastic: 700 }, 'mk3', 2], [{ Cable: 3000 }, 'mk3', 3], [{ Cement: 2000 }, 'mk1', 3], [{ Motor: 200 }, 'mk6', 1]]) { const id = `${JSON.stringify(g)} ${set} ${h}`, r = drawn(g, G[set], h, id); assert(r, id); assert(r.lines >= min, `${id} : ${r.lines} lignes`); assert(r.q > .6 && r.q < 3, `${id} : forme ${r.q}`); }
  for (const set of ['mk3', 'mk6']) { const r = drawn({ Power: 2000 }, G[set], h, 'charbon ' + set, { gens: new Set(['Gen_Coal']) }); assert(r.q > .5 && r.q < 3.2, 'charbon ' + r.q); }
}
// Une usine d'une seule ligne n'est pas coupée
{ const r = drawn({ IronPlate: 120 }, G.mk6, true, 'une ligne'); assert.equal(r.p.ln, ''); assert(r.p.nodes.every(n => n.md === undefined)); }
// Passer en manuel : aucun convoyeur ne dépasse, rien ne manque
{ const { p } = drawn({ IronPlate: 900 }, G.mk3, true, 'manuel'); p.wide = true; M.tidy(p); delete p.wide; M.toManual(p, G.mk3); const c = M.compute(p, G.mk3); assert(!c.issues.some(e => e.t === 'miss' && e.q > .05), 'manuel : manque'); assert(p.links.every(l => !(l.par > 1)), 'manuel : lignes doublées'); assert(!M.overlap(p.nodes), 'manuel : recouvrement'); assert(p.nodes.every(n => n.md === undefined)); }
// Toutes les pièces
M.items.forEach((i, k) => { const q = [300, 900, 3000][k % 3], set = Object.keys(G)[k % 4]; drawn({ [i]: q }, G[set], k % 2 > 0, `${i} ${q} ${set}`); });
assert(multi > 25, 'usines à plusieurs lignes : ' + multi); assert(over <= segs * .002, 'trop de superpositions ' + over);
console.log('OK', n, 'usines, dont', multi, 'à plusieurs lignes, jusqu’à', top, 'machines ;', segs, 'segments, superpositions', over, '; plus lent', slow, 'ms');
