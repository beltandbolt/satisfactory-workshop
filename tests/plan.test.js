// node tests/plan.test.js : progression, prévision et transport
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data', 'items', 'solver', 'model', 'manual', 'progress', 'transport'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const M = new Function('module', src + ';return {LINES,OPENS,PHASES,phasePlan,locks,upTo,gearOf,haul,estimate,whole,onlyFrom,ITEMS,RATE,MS}')({});
const L2 = M.locks(M.upTo(2)), L3 = M.locks(M.upTo(3)), L5 = M.locks(M.upTo(5));
assert(L2.locked.has('IngotSteel') && !L3.locked.has('IngotSteel')); assert(L2.noRaw.has('LiquidOil') && !L5.noRaw.has('LiquidOil')); assert(!L2.locked.has('IronPlate'));
assert.deepEqual(M.gearOf(M.upTo(2)), { belt: 1, pipe: 0, mk: 1 }); assert.deepEqual(M.gearOf(M.upTo(9)), { belt: 5, pipe: 1, mk: 3 });
for (let p = 0; p < 5; p++) {
  const t = Date.now(), x = M.phasePlan(p); assert(x, 'phase ' + (p + 1)); assert(x.base.sol.t > .999, 'phase ' + (p + 1) + ' ' + x.base.sol.t);
  for (const id in x.full.sol.recipes) assert(!x.base.L.locked.has(id));
  if (p < 4) assert.notEqual(x.full, x.base, 'réserve absente en phase ' + (p + 1));
  for (const i in x.raw) assert(x.raw[i].keep >= -1e-6);
  console.log('phase', p + 1, Date.now() - t, 'ms', Object.entries(x.raw).map(([i, r]) => `${i} ${r.now.toFixed(0)}+${r.keep.toFixed(0)}→${r.next.toFixed(0)}`).join(', '), '| machines', Object.values(x.full.sol.recipes).reduce((a, b) => a + Math.ceil(b), 0));
}
// Règle « on ne démolit jamais » : une machine à 100 % de chaque pièce depuis la phase 1, et aucun besoin qui diminue d'une phase à l'autre
{ let was = null; const sp = i => i.startsWith('SpaceElevatorPart'), research = (i, top) => { const o = M.OPENS['r:' + Object.values(M.RATE).find(r => !r.alt && !r.gen && i in r.netOut)?.id]; return o && o.every(id => M.MS[id].kind === 'r' || M.MS[id].tier > top); };
  for (let p = 0; p < 5; p++) { const { base, full } = M.phasePlan(p), top = Math.max(...M.PHASES[p].tiers); for (let q = 0; q <= p; q++) for (const i of M.LINES[q]) if (!(q < p && sp(i)) && !research(i, top)) assert(base.goals[i] >= M.whole(i, 1e-3) - 1e-6, `phase ${p + 1} : ${i}`);
    if (was) for (const i in was) if (!sp(i)) assert((base.use[i] || 0) >= was[i] * .999 || !(i in base.goals), `phase ${p + 1} : ${i} diminue ${was[i]} → ${base.use[i]}`);
    for (const i in base.goals) assert(full.goals[i] >= base.goals[i] - 1e-6); was = base.use; } }
// 240 plaques/min : 2 wagons en théorie, davantage quand le trajet s'allonge
const h = rt => M.haul('train', { item: 'IronPlate', rate: 2400, rt, line: 780 });
assert.equal(M.ITEMS.IronPlate[4], 200); assert(h(10).wagons * h(10).trains > h(3).wagons * h(3).trains);
assert.equal(M.haul('truck', { item: 'OreIron', rate: 480, rt: 10, line: 780 }).units, 1); assert.equal(M.haul('truck', { item: 'OreIron', rate: 481, rt: 10, line: 780 }).units, 2);
assert.equal(M.haul('drone', { item: 'LiquidOil', rate: 1, rt: 5, line: 600 }), null); assert.equal(M.haul('train', { item: 'LiquidOil', rate: 600, rt: 10, line: 600 }).wagons, 3);
assert(M.onlyFrom('OreIron').includes('IronPlateReinforced') && !M.onlyFrom('OreIron').includes('SteelIngot')); assert.equal(M.whole('IronPlate', 25), 40);
console.log('OK transport', h(3), h(10));
