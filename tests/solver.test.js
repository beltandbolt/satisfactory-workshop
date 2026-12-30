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
// Recettes imposées : la pièce ne vient que de la recette choisie, partout dans la chaîne
{ const main = r => Object.keys(r.out)[0]; let n = 0;
  for (const g of ['ModularFrameHeavy', 'ComputerSuper', 'SpaceElevatorPart_8', 'HazmatFilter']) for (const r of Object.values(RATE)) {
    if (!r.alt || r.id.includes('Coal_') || r.id === 'Alternate_Silica_Distilled') continue; const b = solve({ goals: { [g]: 10 } }); if (!Object.keys(b.recipes).some(x => main(RATE[x]) === main(r))) continue;
    const s = solve({ goals: { [g]: 10 }, pins: { [main(r)]: r.id } }); near(s.t, 1, g + ' ' + r.id); n++;
    for (const x in s.recipes) assert(x === r.id || RATE[x].gen || main(RATE[x]) !== main(r), `${g} : ${x} au lieu de ${r.id}`);
  } assert(n > 60, 'trop peu de choix essayés : ' + n); }
// Plafond de la carte : on ne dépasse jamais ce qu'elle donne
near(solve({ goals: { IronPlateReinforced: 5000 }, cap: { OreIron: 36840 } }).t * 5000, 3070, 'maximum de la carte'); near(solve({ goals: { IronPlateReinforced: 1000 }, cap: { OreIron: 36840 } }).raw.OreIron, 12000, 'sous le plafond');
// Courant net : la centrale paie ses machines ; au plutonium, tous les déchets d'uranium sont recyclés
for (const g of ['Gen_Coal', 'Gen_LiquidFuel', 'Gen_NuclearFuelRod', 'Gen_PlutoniumFuelRod', 'Gen_FicsoniumFuelRod']) {
  const net = { Coal: .125, LiquidOil: 1 / 3, Water: 1 / 6, OreUranium: .125 }, s = solve({ goals: { Power: 5000 }, gens: new Set([g]), net }); let w = 0;
  for (const r in s.recipes) w += s.recipes[r] * ((RATE[r].out.Power || 0) - RATE[r].mw); for (const i in s.raw) w -= s.raw[i] * (net[i] || 0); near(w, 5000, g + ' net'); assert(g in s.recipes, g);
  if (/Pluto|Ficso/.test(g)) assert(!s.surplus.NuclearWaste, g + ' laisse des déchets d’uranium'); if (/Ficso/.test(g)) assert(!s.surplus.PlutoniumWaste, 'déchets de plutonium');
}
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
// ---- Ce qu'un joueur trouverait faux ----
const most = (g, have, x = {}) => solve({ goals: { [g]: 1 }, max: true, have, ...x }), buildings = s => Object.values(s.recipes).reduce((a, v) => a + Math.max(1, Math.ceil(v - 1e-3)), 0);
const wet = s => Object.keys(s.surplus).filter(i => ITEMS[i][1]), ITEMS = new Function(src + ';return ITEMS')();
// Maximum : jamais refusé quand la ressource sert, jamais une montagne d'autres minerais pour étirer celle qu'on a
near(most('Silica', { RawQuartz: 240 }).t, 400, 'silice');
for (const [g, i] of [['IronRod', 'OreIron'], ['Rotor', 'OreIron'], ['SteelPlate', 'OreIron'], ['Wire', 'OreCopper'], ['Computer', 'OreCopper']]) assert(most(g, { [i]: 240 }, { alts: 'all' }).ok, g);
r = most('Motor', { OreIron: 240 }, { alts: 'all' }); assert(r.t > 8 && r.t < 60 && r.raw.OreCopper < 240, 'moteurs ' + r.t);
near(most('Power', { Coal: 240 }).t, 1200, 'charbon → courant');
assert.equal(most('Computer', { OreGold: 240 }).why, 'unbounded');
// Débit → minerai → débit : on retombe sur ses pieds
for (const [g, q, alts] of [['IronPlateReinforced', 100], ['Motor', 15], ['Computer', 10, 'all'], ['ModularFrameHeavy', 5, 'all']]) { const a = solve({ goals: { [g]: q }, alts }), have = { ...a.raw }; delete have.Water; near(most(g, have, { alts }).t / q, 1, 'aller-retour ' + g); }
// Pas de fluide coincé si un plan propre existe
assert(!wet(most('QuartzCrystal', { RawQuartz: 240 }, { alts: new Set(['Alternate_Quartz_Purified']) })).length); assert(!wet(most('SpaceElevatorPart_12', { Coal: 240 })).length);
// Demande impossible : réponse immédiate
{ const t = Date.now(); assert.equal(most('SpaceElevatorPart_10', { OreGold: 240 }, { only: true, alts: 'all' }).why, 'impossible'); assert(Date.now() - t < 700, 'trop lent ' + (Date.now() - t)); }
// Pas de machines microscopiques, ni de dizaines de machines pour grappiller du minerai
assert(buildings(solve({ goals: { DissolvedSilica: 5 }, alts: 'all' })) <= 4); assert(buildings(solve({ goals: { NitricAcid: 30 }, alts: 'all' })) <= 5); assert(buildings(solve({ goals: { HighSpeedConnector: 18.75 }, alts: 'all' })) < 50);
// Boucles à amorcer une fois
assert.deepEqual(solve({ goals: { LiquidFuel: 40 }, alts: new Set(['Alternate_DilutedPackagedFuel', 'Alternate_HeavyOilResidue']) }).prime, ['FluidCanister']);
assert.deepEqual(solve({ goals: { AlienPowerFuel: 2.5 } }).prime, ['DarkMatter']); assert.deepEqual(solve({ goals: { Motor: 5 } }).prime, []);
r = solve({ goals: { Plastic: 1 }, max: true, have: { LiquidOil: 240 }, alts: 'all' });
console.log('OK. plus lent', slow, 'ms. infaisables:', bad.join(' '), '\n240 pétrole, toutes alternatives →', r.t.toFixed(1), r.recipes, r.raw, r.surplus);
