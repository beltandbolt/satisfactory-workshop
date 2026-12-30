// Progression du joueur et prévision entre les phases. Aucun accès au DOM.
// Livraisons de l'ascenseur spatial (1.0+) et paliers ouverts pendant chaque phase.
const PHASES = [
  { tiers: [0, 1, 2], need: { SpaceElevatorPart_1: 50 }, hours: 3 },
  { tiers: [3, 4], need: { SpaceElevatorPart_1: 1000, SpaceElevatorPart_2: 1000, SpaceElevatorPart_3: 100 }, hours: 10 },
  { tiers: [5, 6], need: { SpaceElevatorPart_2: 2500, SpaceElevatorPart_4: 500, SpaceElevatorPart_5: 100 }, hours: 15 },
  { tiers: [7, 8], need: { SpaceElevatorPart_7: 500, SpaceElevatorPart_6: 500, SpaceElevatorPart_8: 250, SpaceElevatorPart_9: 100 }, hours: 30 },
  { tiers: [9], need: { SpaceElevatorPart_9: 1000, SpaceElevatorPart_10: 1000, SpaceElevatorPart_12: 256, SpaceElevatorPart_11: 200 }, hours: 40 },
];
MILES.find(m => m[0] === '2-5')[5].push('ResourceSink'); // absent des données générées : c'est pourtant ce que ce jalon débloque
const MS = Object.fromEntries(MILES.map(([id, en, tier, kind, rec, bld, cost]) => [id, { id, en, tier, kind, rec, bld, cost }]));
const OPENS = {}; // recette ou bâtiment → jalons qui le débloquent
for (const m of Object.values(MS)) for (const k of [...m.rec.map(r => 'r:' + r), ...m.bld.map(b => 'b:' + b)]) (OPENS[k] ||= []).push(m.id);
const RAWBLD = { LiquidOil: 'OilPump', Water: 'WaterPump', NitrogenGas: 'FrackingExtractor' };

// ms : ensemble des jalons débloqués → ce qui est encore verrouillé. ms.off : éléments décochés un par un à l'intérieur d'un jalon.
function locks(ms) {
  const has = k => !ms.off?.has(k) && (!OPENS[k] || OPENS[k].some(id => ms.has(id)));
  const locked = new Set(Object.values(RATE).filter(r => !has('b:' + r.m) || (!r.alt && !has('r:' + r.id))).map(r => r.id));
  const noRaw = new Set(Object.entries(RAWBLD).filter(([, b]) => !has('b:' + b)).map(([i]) => i));
  return { locked, noRaw, has };
}
const upTo = tier => new Set(Object.values(MS).filter(m => m.kind !== 'm' || m.tier <= tier).map(m => m.id));
const best = (ms, pre, max) => { const h = locks(ms).has; let k = 1; for (let i = 1; i <= max; i++) if (h('b:' + pre + i)) k = i; return k; };
const gearOf = ms => ({ belt: best(ms, 'ConveyorBeltMk', 6) - 1, pipe: locks(ms).has('b:PipelineMK2') ? 1 : 0, mk: best(ms, 'MinerMk', 3) });

const addTo = (o, x, k = 1) => { for (const i in x) o[i] = (o[i] || 0) + x[i] * k; return o; };
// Tout ce qu'une phase demande : pièces d'ascenseur + jalons des paliers ouverts (hors ceux déjà payés).
const totals = (p, paid) => { const P = PHASES[p], o = { ...P.need }; for (const m of Object.values(MS)) if (m.kind !== 'r' && P.tiers.includes(m.tier) && !(paid && paid.has(m.id))) addTo(o, m.cost); return o; };
const usage = (sol, goals) => { const u = { ...goals }; for (const id in sol.recipes) addTo(u, RATE[id].netIn, sol.recipes[id]); return u; };

// Pièces utiles de chaque phase (construction, jalons, ascenseur).
const LINES = [
  ['IronPlate', 'IronRod', 'IronScrew', 'Wire', 'Cable', 'Cement', 'IronPlateReinforced', 'CopperSheet', 'Rotor', 'ModularFrame', 'SpaceElevatorPart_1'],
  ['SteelPlate', 'SteelPipe', 'SteelPlateReinforced', 'Stator', 'Motor', 'Rotor', 'ModularFrame', 'IronPlateReinforced', 'Cement', 'SpaceElevatorPart_1', 'SpaceElevatorPart_2', 'SpaceElevatorPart_3'],
  ['Plastic', 'Rubber', 'CircuitBoard', 'Computer', 'ModularFrameHeavy', 'Motor', 'SteelPlateReinforced', 'HighSpeedWire', 'CircuitBoardHighSpeed', 'HighSpeedConnector', 'QuartzCrystal', 'Silica', 'CrystalOscillator', 'SpaceElevatorPart_2', 'SpaceElevatorPart_4', 'SpaceElevatorPart_5'],
  ['AluminumPlate', 'AluminumCasing', 'Battery', 'ModularFrameLightweight', 'ComputerSuper', 'AluminumPlateReinforced', 'CoolingSystem', 'ModularFrameFused', 'MotorLightweight', 'ElectromagneticControlRod', 'NuclearFuelRod', 'CopperDust', 'PressureConversionCube', 'SpaceElevatorPart_6', 'SpaceElevatorPart_7', 'SpaceElevatorPart_8', 'SpaceElevatorPart_9'],
  ['SAMIngot', 'SAMFluctuator', 'FicsiteIngot', 'FicsiteMesh', 'Diamond', 'TimeCrystal', 'DarkMatter', 'QuantumOscillator', 'TemporalProcessor', 'SingularityCell', 'SpaceElevatorPart_9', 'SpaceElevatorPart_10', 'SpaceElevatorPart_12', 'SpaceElevatorPart_11'],
];
/* Règle de base : on ne démolit jamais. À une phase donnée, l'usine totale fournit au moins une machine à 100 % de chaque pièce
   débloquée depuis la phase 1, EN PLUS de ce que ces pièces consomment entre elles, et au moins le débit de livraison de chaque phase.
   Les pièces d'ascenseur des phases terminées ne sont plus exigées. Celles du M.A.M. comptent si la recherche est faite (ms). */
const elevator = i => i.startsWith('SpaceElevatorPart'), stdOf = i => Object.values(RATE).filter(r => !r.alt && !r.gen && i in r.netOut && !oreSwap(r));
const counts = (i, ms, top = 9) => { const r = stdOf(i); return r.some(r => { const o = OPENS['r:' + r.id]; if (ms?.off?.has('r:' + r.id)) return false; return !o || o.some(id => MS[id].kind !== 'r' && MS[id].tier <= top || ms?.has(id)); }); };
function keepGoals(p, hrs, paid, ms, solo) { // solo : cette phase seulement, sans les pièces des précédentes
  const g = {}, up = (i, q) => { g[i] = Math.max(g[i] || 0, q); };
  for (let q = solo ? p : 0; q <= p; q++) { const t = totals(q, q === p ? paid : null); for (const i in t) if (q === p || !elevator(i)) up(i, t[i] / (hrs[q] * 60)); for (const i of LINES[q]) if ((q === p || !elevator(i)) && counts(i, ms, Math.max(...PHASES[p].tiers))) up(i, whole(i, 1e-3)); }
  return g;
}
// Une prévision suppose le M.A.M. étudié : ses recettes marquées « alternatives » (tissu en polyester…) comptent, sauf décochées. Sans elles, les filtres demanderaient de la cueillette.
const withMam = (alts, off) => alts === 'all' ? alts : new Set([...(alts || []), ...Object.values(RATE).filter(r => r.alt && !off?.has('r:' + r.id) && OPENS['r:' + r.id]?.some(id => MS[id].kind === 'r')).map(r => r.id)]);
/* Plan d'une phase. hours : durées visées ; margin : part de ce que la phase SUIVANTE ajoutera, à prévoir dès maintenant.
   La marge ne porte que sur ce qu'on sait déjà fabriquer : c'est la limite du « pérenne ».
   → base (le nécessaire), full (avec marge), next (phase suivante entière) */
function phasePlan(p, { hours = PHASES.map(x => x.hours), margin = .25, paid, alts, ms, solo } = {}) {
  alts = withMam(alts, ms?.off);
  const one = (q, pd) => { const goals = keepGoals(q, hours, pd, ms, solo), L = locks(upTo(Math.max(...PHASES[q].tiers))), sol = solve({ goals, alts, locked: L.locked, noRaw: L.noRaw }); return { goals, L, sol, use: sol.ok ? usage(sol, goals) : {} }; };
  const base = one(p, paid); if (!base.sol.ok) return null;
  const out = { base, full: base, next: null, extra: {}, extraRaw: {} };
  if (p + 1 < PHASES.length) {
    const next = out.next = one(p + 1), can = i => Object.values(RATE).some(r => !r.alt && !r.gen && r.m !== 'Packager' && i in r.netOut && !base.L.locked.has(r.id) && !oreSwap(r));
    // frontière : ce que les nouvelles recettes de la phase suivante viendront puiser dans l'usine d'aujourd'hui
    const front = {}; for (const i in next.goals) { const d = next.goals[i] - (base.goals[i] || 0); if (d > 1e-9) front[i] = d; }
    for (const id in next.sol.recipes) if (base.L.locked.has(id)) addTo(front, RATE[id].netIn, next.sol.recipes[id]);
    for (const i in front) if (i in RAW) out.extraRaw[i] = front[i] * margin; else if (can(i) && (!ms || counts(i, ms, Math.max(...PHASES[p].tiers)))) out.extra[i] = front[i] * margin; // pas de réserve d'une pièce dont la recherche n'est pas faite
    const goals = addTo({ ...base.goals }, out.extra), sol = solve({ goals, alts, locked: base.L.locked, noRaw: base.L.noRaw });
    if (sol.ok && sol.t > .999) out.full = { goals, sol, L: base.L, use: usage(sol, goals) };
  }
  out.raw = {}; // par ressource : maintenant, réserve, phase suivante
  for (const i of new Set([...Object.keys(base.sol.raw), ...Object.keys(out.full.sol.raw), ...Object.keys(out.next?.sol.raw || {})])) {
    if (i === 'Water' || !(i in RAW)) continue; const now = base.sol.raw[i] || 0;
    out.raw[i] = { now, keep: Math.max(0, (out.full.sol.raw[i] || 0) + (out.extraRaw[i] || 0) - now), next: out.next?.sol.raw[i] || 0 };
  }
  return out;
}
// Arrondit un débit au nombre entier de machines finales.
const whole = (i, q) => { const r = Object.values(RATE).filter(r => !r.gen && !r.alt && i in r.netOut && !oreSwap(r)).sort((a, b) => (Object.keys(b.out)[0] === i) - (Object.keys(a.out)[0] === i) || a.id.startsWith('Unpack') - b.id.startsWith('Unpack'))[0]; if (!r) return Math.ceil(q); const one = r.netOut[i]; return Math.max(1, Math.ceil(q / one - 1e-3)) * one; };
// Produits fabricables à partir d'une seule ressource (et d'eau).
function onlyFrom(raw) {
  const ok = new Set([raw, 'Water']), out = []; let ch = true;
  while (ch) { ch = false; for (const r of Object.values(RATE)) if (!r.alt && !r.gen && !oreSwap(r) && r.m !== 'Packager' && Object.keys(r.in).length && Object.keys(r.in).every(i => ok.has(i))) for (const i in r.netOut) if (!ok.has(i)) { ok.add(i); out.push(i); ch = true; } }
  return out;
}
