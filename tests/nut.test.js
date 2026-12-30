// node tests/nut.test.js : prix des coupons, capacité de la planète, usine équilibrée du but « écrou d'or »
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data', 'items', 'solver', 'model', 'manual', 'progress', 'transport', 'world', 'power', 'nut'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const M = new Function('module', src + ';return {LINES,PHASES,NODES,RATE,ITEMS,RAW,MS,GIVE,MOST,elevator,keepGoals,fluid,couponAt,couponSum,couponsFor,nutOpen,nutCap,nutPlan,absorbs,powerCols,cleanCols,geysers,geoMW,mwOf}')({}), big = new Set(M.LINES.flat());
// 347 coupons = 382 231 750 points : total publié par le wiki officiel pour toute la boutique non répétable. Le reste est recompté coupon par coupon.
assert.equal(M.couponSum(0, 347), 382231750); assert.equal(M.couponAt(2998), 249501250); assert.equal(M.couponAt(9999), 249501250);
{ let t = 0, h = 0; for (let n = 1; n <= 12000; n++) { t += n < 4 ? 500 : 1000 + 250 * Math.min(999, Math.floor((n - 1) / 3)) ** 2; if (n === 200) h = t; assert.equal(M.couponSum(0, n), t); if (n > 200) assert.equal(M.couponSum(200, n - 200), t - h); assert.equal(M.couponsFor(0, t), n); assert.equal(M.couponsFor(0, t - 1), n - 1); } }
const main = i => Object.values(M.RATE).filter(r => !r.gen && !r.alt && i in r.netOut && !r.id.startsWith('Unpack')).sort((a, b) => (Object.keys(b.out)[0] === i) - (Object.keys(a.out)[0] === i))[0];
const deps = i => { const o = new Set(), go = (x, d) => { const r = main(x); if (r && d < 6) for (const y in r.netIn) { if (y in M.RAW || y === i) continue; big.has(y) ? o.add(y) : go(y, d + 1); } }; go(i, 0); return [...o].filter(d => !M.absorbs(i, d)); };
let was = 0;
for (let p = 0; p < 5; p++) {
  const t0 = Date.now(), { L, ms } = M.nutOpen(p), k = M.nutCap(p, L), D = M.keepGoals(p, M.PHASES.map(x => x.hours), null, ms), net = { ...k.ext, Water: 1 / 6 }, cols = M.cleanCols(M.powerCols({ locked: L.locked, noRaw: L.noRaw, net })), geo = L.has('b:GeneratorGeoThermal') ? M.geoMW(M.geysers()) : 0, pow = Object.keys(cols).length || geo ? { cols, geo } : null;
  const s = M.nutPlan({ ...k, L, deps, D, pow }), ms_ = Date.now() - t0;
  const iron = M.NODES.filter(n => n[0] === 'OreIron').reduce((a, n) => a + [30, 60, 120][n[1]], 0); assert.equal(k.cap.OreIron, iron * [1, 2, 2, 4, 4][p]); assert.equal('LiquidOil' in k.cap, p > 1); assert.equal('OreUranium' in k.cap, p > 2);
  // toutes les pièces, aucune à zéro, aucune hors proportion, livraisons tenues, jamais plus que la planète
  assert(s.miss.every(i => i === 'Filter'), s.miss.join()); for (const i in D) if (!s.miss.includes(i)) { assert(s.net[i] >= D[i] * .999, i); assert(s.fair[i] >= M.GIVE - 1e-6 && s.fair[i] <= M.MOST + 1e-6, i); } // le filtre exige de la récolte à la main
  for (const q of M.LINES.slice(0, p + 1)) for (const i of q) if (!M.elevator(i)) assert(s.all[i] > 0, i);
  const share = Object.fromEntries(Object.keys(s.raw).map(r => [r, s.raw[r] / k.cap[r]])); for (const r in share) assert(share[r] <= 1.0001, r);
  // tout à 100 % : chaque ressource que la phase sait extraire et transformer. Exception prouvée : en phase 1, sans fonderie avancée, un charbon ne se vend qu'avec un soufre (compacté ou en poudre noire).
  for (const r in k.cap) { const most = p === 0 && r === 'Coal' ? k.cap.Sulfur / k.cap.Coal : 1; assert(share[r] > most * .995, `phase ${p + 1} : ${r} ${share[r]}`); }
  if (p === 4) assert.deepEqual(Object.keys(k.cap).sort(), Object.keys(M.RAW).filter(i => i !== 'Water').sort());
  // débouchés : de vrais produits que le broyeur accepte, au moins une machine chacun, et aucune ligne géante tant que plusieurs savent prendre le même minerai
  for (const i in s.extra) { assert(!(i in D) && M.ITEMS[i][2] > 0 && !M.fluid(i) && s.of[i], i); assert.equal(s.extra[i], s.net[i]); for (const r in s.cost[i]) if (r in k.cap && Object.keys(D).some(j => s.cost[j]?.[r] > 0)) assert(s.extra[i] * s.cost[i][r] < k.cap[r] * .35, `phase ${p + 1} : ${i} prend trop de ${r}`); }
  assert(s.points > was); was = s.points; assert(Math.abs(Object.keys(s.sink).reduce((a, i) => a + s.sink[i] * M.ITEMS[i][2], 0) / s.points - 1) < 1e-9);
  // courant : l'offre couvre la demande, sans déchet à stocker dès que le nucléaire recyclé existe, et ce que brûlent les centrales est bien compté dans les filons
  const made = Object.values(s.gens).reduce((a, v) => a + v, 0) + s.geo; assert.equal(!!pow, p > 0); if (pow) { assert(made >= s.mw * .9999 && made < s.mw * 1.001, `phase ${p + 1} : ${made} < ${s.mw}`); assert(s.geo <= geo + 1e-6); }
  if (p > 2) assert(!Object.keys(s.gens).some(g => ['Gen_NuclearFuelRod', 'Gen_PlutoniumFuelRod'].includes(g)));
  console.log('phase', p + 1, ms_, 'ms', Math.round(s.points), 'points/min', (s.mw / 1e3).toFixed(1), 'GW :', Object.entries(s.gens).map(([g, v]) => `${g} ${(v / 1e3).toFixed(1)}`).join(', '), s.geo > 1 ? `géothermie ${(s.geo / 1e3).toFixed(1)}` : '', '|', Object.entries(share).map(([r, x]) => `${r} ${Math.round(x * 100)}`).join(' '), '| en plus :', Object.entries(s.extra).map(([i, q]) => `${i} ${Math.round(q)}`).join(', '));
}
console.log('OK écrou d’or');
