// node tests/gear.test.js : une usine garde l'équipement avec lequel elle est bâtie. Ses lignes, ses broyeurs, ses extracteurs et son courant ne bougent pas quand le joueur en débloque un meilleur ; moderniser donne ce qu'une usine neuve donnerait.
const M = require('./lib'), assert = require('assert'), OLD = { belt: 1, pipe: 0, mk: 1 }, NEW = { belt: 4, pipe: 1, mk: 3 }; let ok = 0, less = 0;
const plan = (go, o) => { const p = { id: 'u' + ok, nodes: [], links: [], h: true, ...o }, s = M.solve({ goals: go }); if (!s.ok) return null; M.build(p, s, go); return p; }, copy = p => structuredClone(p), use = (p, g) => M.kitUse(p, g, M.player({}));
const tot = p => { const c = M.compute(p, { mk: 2 }); return [c.tot.use, c.tot.gen, c.tot.machines, JSON.stringify(c.tot.raw)]; }, near = (a, b, m) => { for (const k of ['lines', 'ends', 'miners', 'n']) assert.equal(a[k], b[k], `${m} : ${k}`); assert(Math.abs(a.mw - b.mw) < .01 + b.mw * 1e-6, m + ' MW'); };
M.items.forEach((i, k) => {
  if (k % 2) return; M.player(OLD); const go = { [i]: [90, 400, 1500][k % 3] }, p = plan(go, { x: k % 4 === 0 }); if (!p) return; M.fitLines(p); if (p.x && M.machines(p, 1) <= 300) { M.unfold(p, 1); M.tidy(p); } else p.x = false;
  const was = use(p), t0 = tot({ ...p, gear: OLD }), n0 = p.nodes.length, key = M.lanesKey(p); p.gear = { ...OLD }; M.player(NEW);
  assert.deepEqual(tot(p), t0, i + ' : totaux d’origine'); near(use(p), was, i + ' gardée'); assert.equal(M.lanesKey(p), key, i); assert.equal(M.fitLines(p, true), false, i + ' : rien à ajuster');
  if (p.x) { M.fold(p); M.unfold(p, 3); assert.equal(p.nodes.length, n0, i + ' : même plan éclaté'); } // le numéro de foreuse du joueur (3) ne compte pas
  const L = M.kitGain(p, OLD, NEW, NEW), now = use(p, NEW), q = copy(p); delete q.gear; near(use(q), now, i + ' modernisée'); if (now.lines < was.lines) less++; assert.equal(L.some(e => e[0] === 'lines'), now.lines !== was.lines, i); assert(!L.some(e => e[0].startsWith('make:')), i + ' : même débit'); assert(now.lines <= was.lines && now.ends <= was.ends && now.miners <= was.miners, i);
  const f = plan(go, {}); M.fitLines(f); const u = use(f); assert.equal(u.ends, now.ends, i + ' neuve'); ok++;
});
assert(ok > 50 && less > 20, `${ok} ${less}`);
{ // un plan de travail sans id prend l'équipement en cours ; une autre usine garde le sien
  M.player(NEW); const a = { id: 'a', nodes: [], links: [], gear: OLD }, b = { id: 'b', nodes: [], links: [] }, t = { nodes: [], links: [] }, cap = p => M.inGear(p, () => M.lineCap('OreIron')); assert.equal(cap(a), 120); assert.equal(cap(b), 780); assert.equal(M.inGear(a, () => cap(t)), 120); assert.equal(M.inGear(a, () => cap(b)), 780); assert.equal(cap(t), 780); assert.throws(() => M.inGear(a, () => { throw 1; })); assert.equal(cap(t), 780, 'équipement rendu après une erreur');
}
{ // mode manuel : un convoyeur Mk.2 bride l'usine ; modernisée, elle sort tout, avec moins de lignes
  M.player(OLD); const go = { IronPlate: 200 }, p = plan(go, {}); M.fitLines(p); p.wide = true; M.tidy(p); M.toManual(p, { ...OLD }); p.gear = { ...OLD }; const w = use(p); M.player(NEW); const L = M.kitGain(p, OLD, NEW, NEW); near(use(p), w, 'manuel'); assert(L.some(e => e[0] === 'lines' && e[2] < e[1])); const q = copy(p); delete q.gear; M.relane(q); assert(use(q).lines < w.lines); assert(Math.abs(use(q).make.IronPlate - 200) < .5);
  p.links.forEach(l => { delete l.par; }); const cut = M.kitGain(p, OLD, NEW, NEW).find(e => e[0] === 'make:IronPlate'); assert(cut && cut[2] > cut[1], 'plus de débit une fois modernisée');
}
console.log('OK', ok, 'usines,', less, 'avec moins de lignes une fois modernisées');
