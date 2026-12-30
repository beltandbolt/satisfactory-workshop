// node tests/power.test.js : centrale hybride. Bilan recompté recette par recette, sans passer par le programme qui la dose.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data', 'items', 'solver', 'model', 'manual', 'progress', 'transport', 'world', 'power', 'nut'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const M = new Function('module', src + ';return {RATE,ITEMS,RAW,SOURCES,GEO,fluid,build,compute,nutOpen,nutCap,mixSolve,powerCols,geysers,geoMW,pickGeo}')({});
assert.deepEqual(M.geysers(), [9, 13, 9]); assert.equal(M.geoMW(M.geysers()), 7100); assert.deepEqual(M.pickGeo([9, 13, 9], 750), [1, 1, 1]); assert.equal(Object.keys(M.RATE).some(r => /Geo/.test(r)), false); // jamais dans une liste, donc jamais gratuit dans un calcul ordinaire
const NET = { Water: 20 / 120, LiquidOil: 40 / 120, NitrogenGas: 150 / 800 }, flow = (s, i) => (s.raw[i] || 0) + Object.keys(s.recipes).reduce((a, r) => a + ((M.RATE[r].out[i] || 0) - (i === 'Geyser' ? 0 : M.RATE[r].in[i] || 0)) * s.recipes[r], 0);
function audit(s, cap, net, what) {
  const items = new Set(Object.keys(s.recipes).flatMap(r => [...Object.keys(M.RATE[r].in), ...Object.keys(M.RATE[r].out)])); items.delete('Power'); items.delete('Geyser');
  for (const i of items) assert(Math.abs(flow(s, i) - (s.surplus[i] || 0)) < .02 + (s.raw[i] || 0) * 1e-4, `${what} : ${i} ${flow(s, i)} reste annoncé ${s.surplus[i] || 0}`); // rien ne se perd, les déchets annoncés sont les vrais
  for (const i in s.surplus) assert(!M.fluid(i), what + ' : fluide coincé ' + i);
  for (const r in s.raw) if (r in cap) assert(s.raw[r] <= cap[r] * 1.0001, `${what} : ${r} au-delà de la carte`);
  const made = Object.keys(s.recipes).reduce((a, r) => a + (M.RATE[r].gen ? M.RATE[r].out.Power : 0) * s.recipes[r], 0), used = Object.keys(s.recipes).reduce((a, r) => a + M.RATE[r].mw * s.recipes[r], 0) + Object.keys(s.raw).reduce((a, r) => a + (net[r] || 0) * s.raw[r], 0); return made - used;
}
let slow = 0, n = 0;
for (const p of [1, 2, 3, 4]) {
  const { L } = M.nutOpen(p), k = M.nutCap(p, L), net = { ...k.ext, ...NET }, q = { locked: L.locked, noRaw: L.noRaw, net, left: k.cap, geo: L.has('b:GeneratorGeoThermal') ? M.geysers() : [0, 0, 0], mix: { share: null } };
  for (const P of [1e3, 2e4, 1.2e5, 1e7]) {
    const t = Date.now(), s = M.mixSolve({ ...q, goals: { Power: P } }), what = `phase ${p + 1}, ${P / 1e3} GW`; slow = Math.max(slow, Date.now() - t); n++; assert(s.ok, what); assert(s.mix.length > 1, what + ' : une seule source');
    const mw = audit(s, k.cap, net, what); assert(mw >= P * s.t * .999, `${what} : ${mw}`); assert.equal(s.t > .999, P <= s.most * 1.0001, what); assert(Math.abs(s.mix.reduce((a, m) => a + m.mw, 0) - P * s.t) < P * s.t * 1e-3 + .1, what);
    if (p > 2) assert(!s.surplus.NuclearWaste && !s.surplus.PlutoniumWaste, what + ' : déchets dans le dosage conseillé');
    if (P < 1e6 && s.t > .999 && P < s.most * .97) { // bâtie en machines entières ; comme dans l'app, l'écart d'arrondi est redemandé à la centrale
      let ask = P, net = 0, c; for (let j = 0; j < 8 && Math.abs(net - P) > P * .01; j++) { ask += P - (net || P); const T = { nodes: [], links: [] }; M.build(T, M.mixSolve({ ...q, goals: { Power: ask } }), { Power: ask }); c = M.compute(T, { mk: k.g.mk }); net = c.tot.gen - c.tot.use; }
      assert.equal(c.issues.length, 0, what); assert(Math.abs(net - P) < P * .03, `${what} : ${net} une fois bâtie`);
    }
  }
  // dosage imposé, puis ressources imposées
  const have = { Coal: 480, ...(p > 1 ? { LiquidOil: 600 } : {}) }, m = M.mixSolve({ ...q, goals: { Power: 1 }, max: true, have }); assert(m.ok && Object.keys(have).some(r => m.raw[r] > have[r] * .999) && Object.keys(have).every(r => (m.raw[r] || 0) <= have[r] * 1.001)); audit(m, k.cap, net, 'ressources données');
}
{ // déchets : 10 par minute et par réacteur d'uranium, 1 par réacteur au plutonium
  const { L } = M.nutOpen(4), k = M.nutCap(4, L), q = { locked: L.locked, noRaw: L.noRaw, net: { ...k.ext, ...NET }, left: k.cap, geo: M.geysers() }, one = id => M.mixSolve({ ...q, goals: { Power: 2e4 }, mix: { share: { [id]: 100 } } });
  const u = one('Gen_NuclearFuelRod'); assert(Math.abs(u.surplus.NuclearWaste - 10 * u.recipes.Gen_NuclearFuelRod) < 1e-6); const pu = one('Gen_PlutoniumFuelRod'); assert(!pu.surplus.NuclearWaste && Math.abs(pu.surplus.PlutoniumWaste - pu.recipes.Gen_PlutoniumFuelRod) < 1e-4);
  const r = one('Uranium+'); assert(!r.surplus.NuclearWaste && r.surplus.PlutoniumFuelRod > 0 && !r.recipes.Gen_PlutoniumFuelRod); const f = one('Gen_FicsoniumFuelRod'); assert(!f.surplus.NuclearWaste && !f.surplus.PlutoniumWaste);
  const g = M.mixSolve({ ...q, goals: { Power: 5e4 }, mix: { share: { Geo: 50, Gen_Coal: 50 } } }); assert(g.t < .3 && Math.abs(g.most - 14200) < 1); // 7 100 MW de geysers, pas un de plus
}
assert(slow < 1500, slow + ' ms'); console.log('OK', n, 'centrales hybrides, plus lente', slow, 'ms');
