// node tests/manual.test.js : le mode manuel. Conversion de nombreuses usines, tracés, partages des séparateurs et groupeurs, retour en automatique.
const M = require('./lib'), assert = require('assert');
const near = (a, b, m, e = .02) => assert(Math.abs(a - b) <= e, `${m} : ${a} au lieu de ${b}`), set = { mk: 2, belt: 5, pipe: 1 };
const cut = (p, q, m) => { const z = M.sizeOf(m) - .05; return Math.max(p[0], q[0]) > m.x + .05 && Math.min(p[0], q[0]) < m.x + z && Math.max(p[1], q[1]) > m.y + .05 && Math.min(p[1], q[1]) < m.y + z; };
// Tout bout est collé à son branchement, un branchement ne sert qu'une fois, rien n'est en biais, rien ne se recouvre, ce qui entre dans un carrefour en sort.
function sound(p, id, c = M.compute(p, set)) {
  const used = new Set(); for (const l of p.links) {
    for (const [s, e] of [['a', l.pts[0]], ['b', l.pts[l.pts.length - 1]]]) if (l[s]) { const q = M.portOf(c.N[l[s]], l[s + 'p']); assert(q, id + ' branchement inconnu ' + l[s + 'p']); near(q.x, e[0], id + ' bout décollé'); near(q.y, e[1], id + ' bout décollé'); assert(!used.has(l[s] + q.p), id + ' branchement pris deux fois'); used.add(l[s] + q.p); assert(q.io !== (s === 'a' ? 'in' : 'out'), id + ' à l’envers'); assert(!!q.fl === !!l.fluid, id + ' tuyau sur convoyeur'); }
    for (let k = 1; k < l.pts.length; k++) { const p = l.pts[k - 1], q = l.pts[k]; assert(Math.abs(p[0] - q[0]) < .03 || Math.abs(p[1] - q[1]) < .03, id + ' biais ' + JSON.stringify(l.pts)); }
  }
  assert(!M.overlap(p.nodes), id + ' recouvrement');
  for (const n of p.nodes) { if (M.isLogi(n)) { const I = p.links.filter(l => l.b === n.id), O = p.links.filter(l => l.a === n.id), m = M.LOGI[n.k], sum = L => L.reduce((s, l) => s + c.flow[l.id], 0); if (n.k !== 'tee') { assert(I.length <= m.in && O.length <= m.out, id + ' trop de branches'); near(sum(I), sum(O), id + ' bilan ' + n.k, .01); } } }
}

// ---- Partages connus ----
const node = (id, k, r, x, y, o) => ({ id, k, ...(k === 'r' ? { r, n: 1, c: 100 } : k in M.LOGI ? {} : { item: r, rate: 60 }), x, y, rot: 0, ...o }), plan = (...L) => ({ man: true, h: true, nodes: L, links: [] }), wire = (p, a, ap, b, bp, o) => { const N = Object.fromEntries(p.nodes.map(n => [n.id, n])), l = { id: a + ap + '>' + b + bp, a, ap, b, bp, pts: M.route(p, M.portOf(N[a], ap), M.portOf(N[b], bp)), ...o }; p.links.push(l); return l; }, fe = i => i + ':OreIron';
{ // un séparateur : 60 → 30, 30 ; le surplus refusé va aux autres ; trois sorties
  const p = plan(node('s', 'src', 'OreIron', 0, 0, { rate: 90 }), node('k', 'split', 0, 6, 1), node('a', 'r', 'IngotIron', 10, -5), node('b', 'r', 'IngotIron', 10, 0, { n: 4 }), node('c', 'out', 'OreIron', 10, 6, { rate: 0 })); wire(p, 's', fe('o'), 'k', 's0'); wire(p, 'k', 's1', 'a', fe('i')); wire(p, 'k', 's2', 'b', fe('i')); let c = M.compute(p, set); near(c.st.a.got.OreIron, 30, 'plein'); near(c.st.b.got.OreIron, 60, 'le reste'); wire(p, 'k', 's3', 'c', fe('i')); c = M.compute(p, set); near(c.st.b.got.OreIron, 30, 'tiers'); near(c.st.c.got.OreIron, 30, 'tiers');
  p.nodes[1].ov = 's3'; c = M.compute(p, set); near(c.st.b.got.OreIron, 60, 'surplus : la machine d’abord'); near(c.st.c.got.OreIron || 0, 0, 'surplus vide'); p.nodes[0].rate = 200; c = M.compute(p, set); near(c.st.b.got.OreIron, 120, 'machine pleine'); near(c.st.c.got.OreIron, 50, 'surplus'); sound(p, 'séparateur');
  p.links[0].mk = 0; c = M.compute(p, set); near(c.flow[p.links[0].id], 60, 'Mk.1 plafonne à 60'); p.links[0].par = 2; c = M.compute(p, set); near(c.flow[p.links[0].id], 120, 'deux lignes Mk.1');
}
{ // un groupeur prend à parts égales, ou sert d'abord l'entrée prioritaire
  const p = plan(node('a', 'src', 'OreIron', 0, 0, { rate: 60 }), node('b', 'src', 'OreIron', 0, 6, { rate: 60 }), node('m', 'merge', 0, 6, 4), node('o', 'out', 'OreIron', 10, 3, { rate: 80 })); wire(p, 'a', fe('o'), 'm', 's1'); wire(p, 'b', fe('o'), 'm', 's0'); wire(p, 'm', 's2', 'o', fe('i')); let c = M.compute(p, set); near(c.st.a.used.OreIron, 40, 'moitié'); near(c.st.b.used.OreIron, 40, 'moitié'); p.nodes[2].ov = 's0'; c = M.compute(p, set); near(c.st.b.used.OreIron, 60, 'entrée prioritaire'); near(c.st.a.used.OreIron, 20, 'complément'); sound(p, 'groupeur');
}
{ // une boucle de convoyeurs reste équilibrée : rien ne se crée
  const p = plan(node('s', 'src', 'OreIron', 0, 0), node('m', 'merge', 0, 5, 1), node('k', 'split', 0, 9, 1), node('o', 'r', 'IngotIron', 14, 0)); wire(p, 's', fe('o'), 'm', 's0'); wire(p, 'm', 's2', 'k', 's0'); wire(p, 'k', 's2', 'o', fe('i')); wire(p, 'k', 's1', 'm', 's1'); const c = M.compute(p, set); near(c.st.o.got.OreIron, 30, 'boucle'); sound(p, 'boucle');
}
{ // jonctions de tuyaux : un réseau se partage dans tous les sens, sans mélange
  const p = plan(node('w', 'src', 'Water', 0, 0, { rate: 100 }), node('t', 'tee', 0, 6, 1), node('a', 'out', 'Water', 10, -5, { rate: 60 }), node('b', 'out', 'Water', 10, 5, { rate: 60 }), node('v', 'src', 'Water', 0, 6, { rate: 20 })); wire(p, 'w', 'o:Water', 't', 's0'); wire(p, 'a', 'i:Water', 't', 's1'); p.links.pop(); wire(p, 't', 's1', 'a', 'i:Water'); wire(p, 't', 's3', 'b', 'i:Water'); let c = M.compute(p, set); near(c.st.a.got.Water, 50, 'eau partagée'); near(c.st.b.got.Water, 50, 'eau partagée'); wire(p, 'v', 'o:Water', 't', 's2'); c = M.compute(p, set); assert(!c.issues.length, 'eau suffisante'); p.nodes[4].item = 'LiquidOil'; p.links[3].ap = 'o:LiquidOil'; assert(M.compute(p, set).issues.some(i => i.t === 'mix'), 'mélange signalé');
}
{ // recette changée : le convoyeur inutile se débranche, les autres restent collés ; les ratios ne sautent pas d'une chaîne à l'autre par un bout libre
  const p = plan(node('s', 'src', 'IronPlate', 0, 0), node('v', 'src', 'IronScrew', 0, 6), node('r', 'r', 'IronPlateReinforced', 10, 3), node('z', 'src', 'OreIron', 0, 20)); wire(p, 's', 'o:IronPlate', 'r', 'i:IronPlate'); wire(p, 'v', 'o:IronScrew', 'r', 'i:IronScrew'); const alt = Object.values(M.RATE).find(r => r.netOut.IronPlateReinforced && r.netIn.IronPlate && !r.netIn.IronScrew).id; p.nodes[2].r = alt; M.reseat(p, p.nodes[2]); assert(p.links[1].b === null && p.links[0].b === 'r', 'rebranchement'); sound(p, 'recette');
  p.links.push({ id: 'q', a: 'z', ap: 'o:OreIron', b: null, pts: [[3, 21.5], [6, 21.5]] }); M.scaleChain(p, 'v', 2); assert(p.nodes[3].rate === 60, 'chaînes séparées');
}

// ---- Tracé : contourne les machines, ne repart jamais en arrière ----
const rnd = M.rng(7); let through = 0;
for (let t = 0; t < 400; t++) {
  const p = { nodes: [], links: [] }; for (let k = 0; k < 14; k++) { const n = node('n' + k, 'r', ['IngotIron', 'IronPlateReinforced', 'Plastic'][rnd(3)], rnd(60) / 2, rnd(44) / 2, { rot: rnd(4) }); if (!p.nodes.some(m => Math.abs(m.x - n.x) < 4.5 && Math.abs(m.y - n.y) < 4.5)) p.nodes.push(n); }
  const [a, b] = p.nodes; if (!b) continue; const A = M.ports(a).find(q => q.io === 'out'), B = M.ports(b).find(q => q.io === 'in'), L = M.route(p, A, B); assert(L[0][0] === A.x && L[0][1] === A.y && L[L.length - 1][0] === B.x && L[L.length - 1][1] === B.y, 'bouts');
  for (let k = 1; k < L.length; k++) { const u = L[k - 1], v = L[k]; assert(Math.abs(u[0] - v[0]) < .02 || Math.abs(u[1] - v[1]) < .02, 'biais'); if (p.nodes.some(m => cut(u, v, m))) through++; if (k > 1) { const o = L[k - 2]; assert(!((u[0] - o[0]) * (v[0] - u[0]) < -1e-6 && Math.abs(u[1] - v[1]) < .02 || (u[1] - o[1]) * (v[1] - u[1]) < -1e-6 && Math.abs(u[0] - v[0]) < .02), 'demi-tour'); } }
  // un carrefour se pose partout sur le tracé, coins et bouts compris
  const l = { id: 'l', a: a.id, ap: A.p, b: b.id, bp: B.p, pts: L }; if (M.fluid(A.i) !== M.fluid(B.i)) continue; p.man = true; p.links.push(l); const k = M.fluid(A.i) ? 'tee' : rnd(2) ? 'split' : 'merge'; for (let j = 0; j < 3; j++) { const m = p.links[rnd(p.links.length)]; M.insertOn(p, m, k, m.pts[rnd(m.pts.length)]); } sound(p, 'insertion');
}
assert(through === 0, through + ' tracés à travers une machine');

// ---- Conversion : automatique → manuel → automatique ----
const { items } = M; let ok = 0, lack = 0, slow = 0, big = 0, over = 0, segs = 0;
const go = (id, goals, alts, h, x, st = set) => {
  const s = M.solve({ goals, alts }); if (!s.ok) return; const p = { nodes: [], links: [], h, x }; M.build(p, s, goals); if (x && M.machines(p, 2) > 220) return; if (x) M.unfold(p, 2); p.wide = true; M.tidy(p); delete p.wide; const c0 = M.compute(p, st), t = Date.now(); M.toManual(p, st); slow = Math.max(slow, Date.now() - t); const c = M.compute(p, st); sound(p, id, c); assert(!p.links.some(l => !l.a || !l.b), id + ' bout libre');
  if (c.issues.some(e => e.t === 'miss' && e.q > .02) && !c0.issues.some(e => e.t === 'miss' && e.q > .02)) lack++; for (const w of ['use', 'gen']) near(c.tot[w], c0.tot[w], id + ' MW', .02 * (1 + c0.tot[w])); for (const l of p.links) assert(c.flow[l.id] <= (l.fluid ? M.PIPES[st.pipe] : M.BELTS[st.belt]) * (l.par || 1) + .01, id + ' débit au-delà du modèle');
  const S = p.links.flatMap((l, w) => l.pts.slice(1).map((q, k) => [...l.pts[k], ...q, w])); segs += S.length; if (S.length < 900) for (let u = 0; u < S.length; u++) for (let v = 0; v < u; v++) if (S[u][4] !== S[v][4]) for (const o of [0, 1]) { const e = 1 - o, A = S[u], B = S[v]; if (Math.abs(A[o] - A[o + 2]) < .02 && Math.abs(B[o] - B[o + 2]) < .02 && Math.abs(A[o] - B[o]) < .1 && Math.min(Math.max(A[e], A[e + 2]), Math.max(B[e], B[e + 2])) - Math.max(Math.min(A[e], A[e + 2]), Math.min(B[e], B[e + 2])) > .3) over++; }
  big = Math.max(big, p.nodes.length); ok++; const n0 = p.nodes.filter(n => !M.isLogi(n)).length; M.toAuto(p, x, 2); const c1 = M.compute(p, st); assert(!p.man && !p.nodes.some(M.isLogi), id + ' reste manuel'); if (x) assert.equal(p.nodes.length, n0, id + ' machines perdues'); for (const w of ['use', 'gen']) near(c1.tot[w], c0.tot[w], id + ' MW au retour', .02 * (1 + c0.tot[w])); assert(!c1.issues.some(e => e.t === 'miss' && e.q > .02) || c0.issues.some(e => e.t === 'miss'), id + ' manque au retour');
};
items.forEach((i, k) => {
  if (k % 2 === 0) go(i + ' base', { [i]: 7.5 }, null, true, true); else if (k % 4 === 1) go(i + ' alt', { [i]: 60 }, 'all', k % 8 === 1, true); else go(i + ' Mk.1', { [i]: 30 }, null, k % 8 === 3, true, { mk: 1, belt: 0, pipe: 0 });
  if (k % 5 === 0) go(i + ' épuré', { [i]: 200 }, null, true, false);
});
console.log('OK', ok, 'usines converties, jusqu’à', big, 'éléments, plus lente', slow, 'ms ;', lack, 'avec un manque ;', over, 'superpositions sur', segs, 'segments'); assert(ok > 120 && lack <= ok * .02, 'trop de manques'); assert(over <= segs * .004, 'trop de superpositions');
{ // retour en automatique : les machines cochées le restent, et une étape de millions de machines ne se dessine pas une par une
  const p = plan(node('a', 'r', 'IronPlate', 0, 0, { n: 4e6 }), node('b', 'r', 'IronPlate', 5, 0, { done: true }), node('c', 'r', 'IronRod', 9, 0), node('d', 'r', 'IronRod', 13, 0, { done: true })); M.toAuto(p, false, 2); const [a, c] = p.nodes; assert.equal(a.n, 4e6 + 1); assert(!a.ps); assert.deepEqual(c.ps.map(q => q[2]), [false, true]);
}
{ // deux raffineries déjà réunies : un second tuyau reviendrait sur lui-même, il n'est pas posé
  const by = f => Object.keys(M.RATE).find(r => f(M.RATE[r].netOut.HeavyOilResidue || 0)), p = plan(node('a', 'r', by(q => q > 0), 0, 0), node('b', 'r', by(q => q < 0) || Object.keys(M.RATE).find(r => M.RATE[r].in.HeavyOilResidue), 9, 0)), l = M.join2(p, 'a', 'b', 'HeavyOilResidue'); assert(l && l.a === 'a' && l.b === 'b');
  assert.equal(M.join2(p, 'a', 'b', 'HeavyOilResidue'), null); M.insertOn(p, l, 'tee', [6, 2]); assert.equal(M.join2(p, 'a', 'b', 'HeavyOilResidue'), null); assert.equal(p.nodes.length, 3); assert.equal(p.links.length, 2);
}
