// Progression du joueur et prévision entre les phases. Aucun accès au DOM.
// Livraisons de l'ascenseur spatial (1.0+) et paliers ouverts pendant chaque phase.
const PHASES = [
  { tiers: [0, 1, 2], need: { SpaceElevatorPart_1: 50 }, hours: 3 },
  { tiers: [3, 4], need: { SpaceElevatorPart_1: 1000, SpaceElevatorPart_2: 1000, SpaceElevatorPart_3: 100 }, hours: 10 },
  { tiers: [5, 6], need: { SpaceElevatorPart_2: 2500, SpaceElevatorPart_4: 500, SpaceElevatorPart_5: 100 }, hours: 15 },
  { tiers: [7, 8], need: { SpaceElevatorPart_7: 500, SpaceElevatorPart_6: 500, SpaceElevatorPart_8: 250, SpaceElevatorPart_9: 100 }, hours: 30 },
  { tiers: [9], need: { SpaceElevatorPart_9: 1000, SpaceElevatorPart_10: 1000, SpaceElevatorPart_12: 256, SpaceElevatorPart_11: 200 }, hours: 40 },
];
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

/* Plan d'une phase. hours : durée visée ; margin : part de la phase SUIVANTE à prévoir dès maintenant.
   La marge ne porte que sur ce qu'on sait déjà fabriquer : c'est la limite du « pérenne ».
   → base (phase seule), full (avec marge), next (phase suivante entière) */
function phasePlan(p, { hours = PHASES[p].hours, nextHours, margin = .25, paid, alts, past } = {}) {
  const one = (q, h, pd) => { const goals = {}; addTo(goals, totals(q, pd), 1 / (h * 60)); if (past && q === p) for (let k = 0; k < p; k++) addTo(goals, totals(k), 1 / (past[k] * 60)); const L = locks(upTo(Math.max(...PHASES[q].tiers))); const sol = solve({ goals, alts, locked: L.locked, noRaw: L.noRaw }); return { goals, L, sol, use: sol.ok ? usage(sol, goals) : {} }; };
  const base = one(p, hours, paid); if (!base.sol.ok) return null;
  const out = { base, full: base, next: null, extra: {}, extraRaw: {} };
  if (p + 1 < PHASES.length) {
    const next = out.next = one(p + 1, nextHours || PHASES[p + 1].hours), can = i => Object.values(RATE).some(r => !r.alt && !r.gen && r.m !== 'Packager' && i in r.netOut && !base.L.locked.has(r.id) && !oreSwap(r));
    // frontière : ce que les nouvelles recettes de la phase suivante viendront puiser dans l'usine d'aujourd'hui
    const front = addTo({}, next.goals);
    for (const id in next.sol.recipes) if (base.L.locked.has(id)) addTo(front, RATE[id].netIn, next.sol.recipes[id]);
    for (const i in front) if (i in RAW) out.extraRaw[i] = front[i] * margin; else if (can(i)) out.extra[i] = front[i] * margin;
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
