// Centrales : géothermie et mélange de plusieurs sources (« hybride »). Calcul pur, sans DOM.
/* Geysers : 31 sur la carte, en moyenne 100, 200 ou 400 MW selon la pureté, sans combustible. Coût et puissance : données du jeu.
   Ces trois recettes sont cachées des listes (non énumérables) : aucun calcul ordinaire ne peut croire à du courant gratuit et illimité. */
const GEO = ['Gen_Geo0', 'Gen_Geo1', 'Gen_Geo2'];
MACH.GeneratorGeoThermal = ['Génératrice géothermique', 'Geothermal Generator']; COSTS.GeneratorGeoThermal = { Motor: 10, ModularFrame: 25, HighSpeedConnector: 25, CopperSheet: 50, Wire: 250 };
if (typeof SIGNS !== 'undefined') SIGNS.push('m:GeneratorGeoThermal'); // dessin de l'app : aucune image du jeu n'est fournie pour elle
if (typeof DRAW !== 'undefined') DRAW.GeneratorGeoThermal = () => box(48, 92, 42, 42, 10, GR) + cyl(48, 84, 26, 11, 22, OR, tint(OR, .25)) + EL(48, 60, 15, 7, INK) + L('M40 54q-7-9 0-17t0-17M52 54q-7-9 0-17t0-17M63 56q-6-8 0-15t0-15', '#dfe9ee', 5) + stack(74, 66, 24);
GEO.forEach((id, k) => Object.defineProperty(RATE, id, { value: { id, name: 'Geyser', m: 'GeneratorGeoThermal', alt: false, mw: 0, in: { Geyser: 1 }, out: { Power: 100 * 2 ** k }, netIn: {}, netOut: { Power: 100 * 2 ** k }, loop: {}, gen: true, geo: k } }));
const geysers = used => { const n = [0, 0, 0]; NODES.forEach((e, i) => { if (e[0] === 'Geyser' && !used?.has(i)) n[e[1]]++; }); return n; };
const geoMW = n => n.reduce((s, v, k) => s + v * 100 * 2 ** k, 0);
// Les geysers à prendre pour s'approcher de `mw` sans le dépasser, les plus purs d'abord
const pickGeo = (n, mw) => { const o = [0, 0, 0]; for (let k = 2; k >= 0; k--) { o[k] = Math.min(n[k], Math.floor(mw / (100 * 2 ** k) + 1e-6)); mw -= o[k] * 100 * 2 ** k; } return o; };

// Sources d'un mélange. `Uranium+` : les déchets d'uranium deviennent des barres de plutonium, que le broyeur accepte. Rien à stocker.
const SOURCES = ['Geo', 'Gen_Coal', 'Gen_CompactedCoal', 'Gen_LiquidFuel', 'Gen_LiquidTurboFuel', 'Gen_RocketFuel', 'Gen_IonizedFuel', 'Gen_NuclearFuelRod', 'Uranium+', 'Gen_PlutoniumFuelRod', 'Gen_FicsoniumFuelRod'], NUKES = SOURCES.slice(7);
const FUEL = id => NUKES.includes(id) ? ['OreUranium'] : id === 'Gen_Coal' ? ['Coal'] : id === 'Gen_CompactedCoal' ? ['Coal', 'Sulfur'] : ['LiquidOil']; // le minerai qu'on associe d'abord à une source
const REACT = ['Gen_NuclearFuelRod', 'Gen_PlutoniumFuelRod', 'Gen_FicsoniumFuelRod'];
const mwOf = (s, net) => { let u = 0; for (const r in s.recipes) { const x = RATE[r]; u += (x.gen ? x.out.Power : -x.mw) * s.recipes[r]; } for (const i in s.raw) u -= (net[i] || 0) * s.raw[i]; return u; };
const times = (s, k) => { const o = {}; for (const f of ['recipes', 'raw', 'surplus']) { o[f] = {}; for (const i in s[f]) o[f][i] = s[f][i] * k; } return o; };
const plus = L => { const o = { recipes: {}, raw: {}, surplus: {} }; for (const s of L) for (const f in o) for (const i in s[f]) o[f][i] = (o[f][i] || 0) + s[f][i]; return o; };
// Une centrale complète par source, ramenée à 1 MW net : mine, usines et extraction déjà payées. q : ce que le joueur peut utiliser ({locked, noRaw, alts, pins, net}).
function sourceCol(id, q) {
  const g = id === 'Uranium+' ? 'Gen_NuclearFuelRod' : id; if (q.locked?.has(g)) return null;
  const base = { alts: q.alts, pins: q.pins, noRaw: q.noRaw, locked: q.locked, hand: false }, ok = s => s.ok && s.t > .999 && !Object.keys(s.surplus).some(fluid) && !Object.keys(s.raw).some(i => i in HAND);
  let s = solve({ ...base, goals: { Power: 1000 }, gens: new Set([g]), net: q.net }); if (!ok(s) || !(s.recipes[g] > 0)) return null; // sans la barre voulue, le calcul se rabattrait sur une autre
  if (id === 'Uranium+') {
    const w = s.surplus.NuclearWaste, b = w && solve({ ...base, goals: { PlutoniumFuelRod: 1 }, have: { NuclearWaste: Infinity }, locked: new Set([...(q.locked || []), ...REACT]) }); if (!w || !ok(b) || !(b.raw.NuclearWaste > 0)) return null;
    const k = w / b.raw.NuclearWaste, t = times(b, k); delete t.raw.NuclearWaste; s = plus([s, t]); delete s.surplus.NuclearWaste; s.surplus.PlutoniumFuelRod = k;
  }
  const mw = mwOf(s, q.net) - (s.surplus.PlutoniumFuelRod ? s.surplus.PlutoniumFuelRod * .05 : 0); return mw > 0 ? times(s, 1 / mw) : null;
}
const colMemo = new Map();
const powerCols = q => { const k = JSON.stringify([[...(q.locked || [])], [...(q.noRaw || [])], q.alts === 'all' ? 'all' : [...(q.alts || [])], q.pins, q.net]); if (!colMemo.has(k)) { if (colMemo.size > 30) colMemo.clear(); const o = {}; for (const id of SOURCES) if (id !== 'Geo') { const c = sourceCol(id, q); if (c) o[id] = c; } colMemo.set(k, o); } return colMemo.get(k); };
// Une source qui laisse des déchets que rien n'accepte (ni broyeur, ni réacteur)
const dirty = c => Object.keys(c.surplus).some(i => !(ITEMS[i][2] > 0));
// Pour un plan qui doit tourner sans fin : dès qu'un réacteur sans déchet existe, les autres ne servent plus.
const cleanCols = C => { const ok = Object.keys(C).filter(i => !dirty(C[i])); return Object.fromEntries((ok.some(i => NUKES.includes(i)) ? ok : Object.keys(C)).map(i => [i, C[i]])); };
const genOf = (col, mw) => Object.keys(col.recipes).filter(r => RATE[r].gen).reduce((s, r) => s + Math.ceil(col.recipes[r] * mw - 1e-3), 0); // génératrices pour cette puissance
/* Centrale à plusieurs sources. q : { goals:{Power}, max, have, only, net, locked, noRaw, alts, pins, left:{ressource: ce que la carte peut encore donner}, geo:[geysers libres par pureté], mix:{share:{source:%}|null} }
   share : dosage du joueur (en %), ou rien : on touche à chaque ressource dans la même proportion de ce qu'il en reste, sans source minuscule.
   Réponse au format de solve(), plus `mix` [{id, mw, n génératrices}] et `most` : la puissance que la carte permet avec ces sources. t < 1 : la carte ne suffit pas. */
function mixSolve(q) {
  const C = powerCols(q), P = q.goals.Power, given = q.max ? Object.keys(q.have || {}).filter(r => q.have[r] > 0 && q.have[r] < Infinity) : [], geoMax = q.max ? 0 : geoMW(q.geo || [0, 0, 0]), no = why => ({ ok: false, why });
  const lim = r => r === 'Water' ? Infinity : Math.min(q.left?.[r] ?? Infinity, given.includes(r) ? q.have[r] : q.only && q.max ? 0 : Infinity);
  const able = Object.keys(C).filter(id => !q.max || FUEL(id).some(r => given.includes(r))), raws = L => [...new Set(L.flatMap(id => Object.keys(C[id].raw)))].filter(r => lim(r) < Infinity);
  // Deux questions au même programme : combien au plus ? (gw absent) ; sinon, comment fournir `gw` en épargnant ce qui est rare ?
  const dose = (L, geo, gw) => {
    const n = L.length, m = n + 2, A = [], b = [], c1 = new Float64Array(m), c2 = new Float64Array(m), c3 = new Float64Array(m), row = (f, v) => { const r = new Float64Array(m); f(r); A.push(r); b.push(v + 1e-9 * (A.length)); };
    for (const r of raws(L)) { const k = lim(r); if (!(k > 1e-6)) { row(l => L.forEach((id, j) => l[j] = C[id].raw[r] || 0), 0); continue; } row(l => { L.forEach((id, j) => l[j] = (C[id].raw[r] || 0) * 1e3 / k); if (gw) l[n + 1] = -1; }, gw ? 0 : 1); L.forEach((id, j) => c3[j] -= (C[id].raw[r] || 0) * 1e3 / k); }
    row(l => l[n] = 1, geo / 1e3); if (gw) { row(l => l[n + 1] = 1, 1); row(l => { for (let j = 0; j <= n; j++) l[j] = 1; }, gw / 1e3); }
    for (let j = 0; j <= n; j++) c1[j] = 1; if (gw) c2[n + 1] = -1; const x = simplex([c1, c2, c3], A, b, A.map(() => 0)); if (!x) return null;
    const o = {}; L.forEach((id, j) => { if (x[j] > 1e-6) o[id] = x[j] * 1e3; }); if (x[n] > 1e-6) o.Geo = x[n] * 1e3; return o;
  };
  const sum = o => Object.values(o).reduce((a, v) => a + v, 0); let W = null, most = 0, set = q.mix?.share && Object.fromEntries(Object.entries(q.mix.share).filter(([id, v]) => v > 0 && (id === 'Geo' ? geoMax > 0 : able.includes(id))));
  if (set && !Object.keys(set).length) set = null;
  if (set) { // dosage choisi : tout grandit ensemble jusqu'à la première limite
    const S1 = sum(set), f = Object.fromEntries(Object.entries(set).map(([id, v]) => [id, v / S1])), use = plus(Object.keys(f).filter(id => id !== 'Geo').map(id => times(C[id], f[id]))).raw; most = Math.min(f.Geo ? geoMax / f.Geo : Infinity, ...Object.keys(use).map(r => use[r] > 1e-12 ? lim(r) / use[r] : Infinity)); if (!(most > 1e-3)) return no('impossible'); if (most === Infinity) return no('unbounded');
    const p = q.max ? most : Math.min(P, most); W = Object.fromEntries(Object.entries(f).map(([id, v]) => [id, v * p]));
  } else {
    const nice = cleanCols(C), pool = Object.keys(nice).filter(id => able.includes(id)); let L = pool.length ? pool : able; if (!L.length && !geoMax) return no('impossible');
    const top = dose(L, geoMax); if (!top || !(most = sum(top)) || most < 1e-3) return no('impossible');
    const p = q.max ? most : Math.min(P, most), geo = L.length && p < most * .9 ? Math.min(geoMax, p / 3) : geoMax; // un tiers de géothermie au plus, tant que le reste suffit
    const small = (id, v) => v < p * .03 || v < (id === 'Geo' ? 100 : RATE[id === 'Uranium+' ? 'Gen_NuclearFuelRod' : id].out.Power) * .5; W = q.max ? top : dose(L, geo, p);
    for (let k = 0; k < SOURCES.length && W; k++) { const bad = Object.keys(W).filter(id => id !== 'Geo' && small(id, W[id])).sort((a, b) => W[a] - W[b])[0]; if (!bad || Object.keys(W).length < 2) break; const L2 = L.filter(id => id !== bad), t = dose(L2, geo); if (!t || sum(t) < p * (q.max ? .98 : 1 - 1e-9)) break; L = L2; W = q.max ? t : dose(L, geo, p); }
    if (!W) return no('impossible'); if (q.max) most = sum(W);
    else if (p < most * .97) { const w = sum(W), id = Object.keys(W), n = id.map(i => Math.floor(W[i] / w * 100)); let left = 100 - n.reduce((a, v) => a + v, 0); [...id.keys()].sort((a, b) => W[id[b]] / w * 100 % 1 - W[id[a]] / w * 100 % 1).forEach(j => { if (left-- > 0) n[j]++; }); W = Object.fromEntries(id.map((i, j) => [i, n[j] / 100 * w]).filter(e => e[1] > 0)); }
  }
  // Les geysers ne se coupent pas en deux : ce qu'ils ne donnent pas passe aux autres sources.
  const all = sum(W), g = W.Geo ? pickGeo(q.geo, W.Geo + 1e-6) : [0, 0, 0], short = (W.Geo || 0) - geoMW(g), rest = Object.keys(W).filter(id => id !== 'Geo'), base = rest.reduce((s, id) => s + W[id], 0);
  if (W.Geo) { W.Geo = geoMW(g); if (!W.Geo) delete W.Geo; if (base) rest.forEach(id => W[id] *= 1 + short / base); }
  const s = plus(rest.map(id => times(C[id], W[id]))), got = sum(W); GEO.forEach((id, k) => { if (g[k]) s.recipes[id] = g[k]; });
  const real = { ...s, recipes: Object.fromEntries(Object.entries(s.recipes).filter(([r]) => !GEO.includes(r))) };
  return { ok: got > 1e-3, t: q.max ? got : got / P, ...s, reuse: {}, prime: primeOf(real), cost: 0, effort: 0, most, all, mix: Object.keys(W).sort((a, b) => W[b] - W[a]).map(id => ({ id, mw: W[id], n: id === 'Geo' ? g[0] + g[1] + g[2] : genOf(C[id], W[id]) })) };
}
