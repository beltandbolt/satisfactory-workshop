// node tests/solver.test.js : ratios connus du jeu
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data.js', 'solver.js'].map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n');
const { solve, RATE } = new Function('module', src + ';return module.exports')({});
const near = (a, b, m) => assert(Math.abs(a - b) < 1e-3 * Math.max(1, b), `${m}: ${a} ≠ ${b}`);
let r = solve({ goals: { Plastic: 1 }, max: true, have: { LiquidOil: 240 } });
near(r.t, 160, 'plastique'); near(r.recipes.Plastic, 8, 'raffineries'); near(r.recipes.PetroleumCoke, 2, 'coke');
assert(!r.surplus.HeavyOilResidue);
r = solve({ goals: { Plastic: 1 }, max: true, have: { LiquidOil: 240 }, burn: true });
near(r.t, 160, 'plastique'); near(r.recipes.Gen_LiquidFuel, 80 * 2 / 3 / 20, 'génératrices');
near(solve({ goals: { IronPlateReinforced: 10 } }).raw.OreIron, 120, 'RIP → fer');
near(solve({ goals: { Motor: 5 } }).recipes.Motor, 1, 'moteur');
r = solve({ goals: { Power: 600 } }); assert(r.ok);
near(RATE.Gen_Coal.in.Coal, 15, 'charbon'); near(RATE.Gen_Coal.in.Water, 45, 'eau');
near(RATE.Gen_LiquidFuel.in.LiquidFuel, 20, 'carburant'); near(RATE.Gen_NuclearFuelRod.out.NuclearWaste, 10, 'déchets');
near(RATE.Gen_RocketFuel.in.RocketFuel, 4.1667, 'rocket');
r = solve({ goals: { IronPlate: 100 }, have: { OreIron: 75 } }); near(r.t, .5, 'limité');
assert.equal(solve({ goals: { IronPlate: 1 }, max: true }).why, 'unbounded');
// Bilan matière de tous les objets fabricables
let slow = 0, bad = [];
const [part, parts] = (process.argv[2] || '0/1').split('/').map(Number); // ex. « 0/4 » pour répartir sur 4 processus
for (const alts of [null, 'all']) for (const g of Object.keys(ITEMS_()).filter((_, i) => i % parts === part)) {
  const t0 = Date.now(), s = solve({ goals: { [g]: 10 }, alts }); slow = Math.max(slow, Date.now() - t0);
  if (!s.ok) { bad.push(g); continue; }
  near(s.t, 1, g);
  const bal = { ...s.raw };
  for (const id in s.recipes) { for (const i in RATE[id].out) bal[i] = (bal[i] || 0) + RATE[id].out[i] * s.recipes[id]; for (const i in RATE[id].in) bal[i] = (bal[i] || 0) - RATE[id].in[i] * s.recipes[id]; }
  bal[g] -= 10;
  for (const i in bal) if (i !== 'Power') assert(Math.abs(bal[i] - (s.surplus[i] || 0)) < .01, `${g}: bilan ${i} ${bal[i]}`);
}
function ITEMS_() { const o = {}; for (const r of Object.values(RATE)) for (const i in r.out) if (i !== 'Power') o[i] = 1; return o; }
r = solve({ goals: { Plastic: 1 }, max: true, have: { LiquidOil: 240 }, alts: 'all' });
console.log('OK. plus lent', slow, 'ms. infaisables:', bad.join(' '), '\n240 pétrole, toutes alternatives →', r.t.toFixed(1), r.recipes, r.raw, r.surplus);
