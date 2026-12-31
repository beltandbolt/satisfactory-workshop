// But « écrou d'or » : tous les filons de la planète au broyeur. La première partie est du calcul pur, sans DOM.
// Points du n-ième coupon (depuis la 1.0) : 500 pour les trois premiers, puis 250 × (⌈n/3⌉ − 1)² + 1000, plafonné au 2998e.
const couponAt = n => n <= 3 ? 500 : 250 * Math.min(999, Math.ceil(n / 3) - 1) ** 2 + 1000;
// Total exact des n premiers coupons, puis de k coupons après les `had` premiers.
const CP = [0]; for (let n = 1; n <= 3000; n++) CP[n] = CP[n - 1] + couponAt(n);
const couponTo = n => n <= 3000 ? CP[n] : CP[3000] + (n - 3000) * couponAt(3000), couponSum = (had, k) => couponTo(had + k) - couponTo(had);
// Combien de coupons entiers donnent `pts` points, après les `had` premiers.
const couponsFor = (had, pts) => { const t = couponTo(had) + pts; if (t >= CP[3000]) return 3000 + Math.floor((t - CP[3000]) / couponAt(3000)) - had; let a = 0, b = 3000; while (a < b) { const m = a + b + 1 >> 1; CP[m] <= t ? a = m : b = m - 1; } return a - had; };

// Recettes ouvertes à la fin d'une phase : jalons des paliers, plus les recherches du M.A.M. dont le coût est fabricable d'ici là.
function nutOpen(p, ms) {
  const has = new Set([...Object.values(MS).filter(m => m.kind !== 'r' && m.tier <= Math.max(...PHASES[p].tiers)).map(m => m.id), ...(ms || [])]); let L, can;
  for (let ch = true; ch;) {
    ch = false; L = locks(has); can = new Set([...Object.keys(HAND), ...Object.keys(RAW).filter(i => !L.noRaw.has(i))]);
    const R = Object.values(RATE).filter(r => !r.gen && !r.alt && !oreSwap(r) && !L.locked.has(r.id)); for (let c = true; c;) { c = false; for (const r of R) if (Object.keys(r.in).every(i => can.has(i))) for (const i in r.out) if (!can.has(i)) { can.add(i); c = true; } }
    for (const m of Object.values(MS)) if (m.kind === 'r' && !has.has(m.id) && Object.keys(m.cost).every(i => can.has(i))) { has.add(m.id); ch = true; }
  }
  return { ms: has, L };
}
// Débit total des filons et des puits, par ressource, à 100 %, avec la foreuse, le convoyeur et le tuyau de la phase.
// Une ressource qu'on ne sait pas encore extraire, ou dont aucune recette ouverte ne se sert, ne compte pas.
function nutCap(p, L) {
  const g = gearOf(upTo(Math.max(...PHASES[p].tiers))), cap = {}, n = {}, ext = {}, wells = new Set(), used = new Set(Object.values(RATE).filter(r => !L.locked.has(r.id) && !r.alt && !r.gen && !oreSwap(r)).flatMap(r => Object.keys(r.in))); // ext : courant d'extraction
  for (const [i, pur, , , , well] of NODES) {
    if (i === 'Geyser' || i === 'Water' || L.noRaw.has(i) || !used.has(i)) continue;
    const q = [.5, 1, 2][pur] * (well >= 0 ? 60 : i === 'LiquidOil' ? 120 : 30 * 2 ** g.mk);
    cap[i] = (cap[i] || 0) + Math.min(q, fluid(i) ? PIPES[g.pipe] : BELTS[g.belt]); n[i] = (n[i] || 0) + 1;
    ext[i] = (ext[i] || 0) + (well >= 0 ? wells.has(well) ? 0 : 150 : i === 'LiquidOil' ? 40 : [5, 15, 45][g.mk - 1]); if (well >= 0) wells.add(well);
  }
  for (const i in ext) ext[i] /= cap[i];
  return { cap, n, g, ext };
}
// Une pièce `d` qui absorbe le reste de fluide laissé par la recette de `i` (la matière noire et son résidu) se fabrique sur place, sinon l'usine se bloquerait.
const absorbs = (i, d) => { const std = Object.values(RATE).filter(r => !r.alt && !r.gen), first = x => std.filter(r => Object.keys(r.out)[0] === x), wet = first(i).flatMap(r => Object.keys(r.netOut).filter(j => j !== i && fluid(j))); return first(d).some(r => wet.some(j => j in r.netIn)); };
// Une usine qui sort `goal`, les pièces de `ex` étant livrées par d'autres : elles ne sont ni refaites sur place, ni comptées deux fois. rs : recettes permises.
function nutUnit(goal, ex, rs, q) {
  const no = new Set(ex), R = rs.filter(r => !no.has(Object.keys(r.out)[0])), allow = new Set(), seen = new Set(), todo = Object.keys(goal);
  // seulement ce qui mène à la pièce, ou qui consomme ses sous-produits : le calcul reste petit
  const add = (r, i) => { if (allow.has(r.id)) return; allow.add(r.id); todo.push(...Object.keys(r.netIn)); for (const j in r.netOut) if (j !== i && j !== 'Power' && !(j in RAW)) R.forEach(x => j in x.netIn && add(x)); };
  while (todo.length) { const i = todo.pop(); if (seen.has(i) || no.has(i) || i in RAW) continue; seen.add(i); R.forEach(r => i in r.netOut && add(r, i)); }
  return solve({ goals: goal, hand: false, ...q, allow, have: Object.fromEntries(ex.map(d => [d, Infinity])) });
}
/* Usine équilibrée, à l'échelle de la planète. D = le plan normal de la phase : chaque pièce débloquée et chaque livraison, à son débit habituel.
   1) Tout grandit au même rythme. Quand un minerai est épuisé, les pièces qui en ont besoin s'arrêtent là et les autres continuent : le partage le plus égal possible.
      Le courant en fait partie : la part des filons que les centrales brûlent est mise de côté avant les rondes, jusqu'à ce que l'offre et la demande se rejoignent. Une ressource brûlée ne sert donc pas deux fois.
      Les centrales prennent d'abord les geysers et ce qui resterait dans le sol, et n'empiètent sur les pièces que pour la suite.
   2) Retouche : tout est vidé à 100 %. Chaque pièce peut céder jusqu'à 20 % de sa part et aucune ne dépasse 3 fois la sienne ; ce qu'elles ne savent pas prendre va aux débouchés (`extra`), des produits finis de plus, sans part de référence.
      Dans l'ordre : le plus de minerai utilisé, le moins cédé sous 80 %, la plus petite des grosses lignes ajoutées, le moins de simples bidons, puis chaque pièce au plus près de sa part. Le dosage des centrales est libre : elles brûlent ce que les pièces laissent.
   pow = { cols : une centrale par source, ramenée à 1 MW net ; geo : MW des geysers }, absent tant qu'aucune centrale automatique n'est débloquée.
   Une pièce = une usine telle que l'app la bâtit : les grosses pièces (deps) viennent d'autres usines, tout le reste se fait sur place. Ce qui dépasse les besoins des autres usines va au broyeur. */
const GIVE = .8, MOST = 3, FULL = .997, ROUND = 1.03, LOSS = 1.01; // ROUND : les bâtiments entiers consomment un peu plus que le calcul au plus juste, et une centrale en brûle un peu plus (LOSS). FULL : 0,3 % de jeu pour la même raison, sinon la dernière usine n'aurait plus son minerai
function nutPlan({ cap, ext, g, D, L, alts, deps, pow }) {
  const rs = Object.values(RATE).filter(r => !L.locked.has(r.id) && !oreSwap(r) && (r.gen ? r.m === 'GeneratorNuclear' || r.id === 'Gen_LiquidFuel' : !r.alt || !!alts?.has(r.id)));
  const can = new Set([...Object.keys(cap), 'Water']); for (let c = true; c;) { c = false; for (const r of rs) if (Object.keys(r.in).every(i => can.has(i))) for (const i in r.out) if (!can.has(i)) { can.add(i); c = true; } }
  const make = rs.filter(r => Object.keys(r.in).every(i => can.has(i))), of = {};
  const unit = i => { // ce que prend une usine pour une pièce par minute : minerais, pièces des autres, machines, courant, restes solides
    const ex = deps(i).filter(d => d !== i && can.has(d)), s = nutUnit({ [i]: 1 }, ex, make, { noRaw: L.noRaw }); if (!s.ok || s.t < .999) return null;
    const f = { raw: {}, use: {}, left: {}, m: 0, mw: 0 };
    for (const j in s.raw) { if (j === 'Water') { f.m += s.raw[j] / 120; f.mw += s.raw[j] / 6; } else if (j in cap) { f.raw[j] = s.raw[j]; f.m += s.raw[j] / extractor({ item: j, rate: 1 }, g.mk).per; f.mw += s.raw[j] * ext[j]; } else if (ex.includes(j)) f.use[j] = s.raw[j]; else return null; }
    for (const j in s.surplus) if (fluid(j)) return null; else if (j !== i) f.left[j] = s.surplus[j];
    for (const id in s.recipes) { const r = RATE[id]; f.m += s.recipes[id]; f.mw += (r.gen ? -r.out.Power : r.mw) * s.recipes[id]; }
    return f;
  };
  // Débouchés : ce que la phase sait faire sans le demander (munitions, pièces d'ascenseur déjà livrées, azote en bidon…), pourvu que le broyeur l'accepte. Une étape que d'autres usines font déjà sur place n'en est pas un.
  const line = new Set(LINES.flat()), feeds = new Set(make.filter(r => !r.gen && !r.id.startsWith('Unpack')).flatMap(r => Object.keys(r.netIn))), ends = Object.keys(ITEMS).filter(i => can.has(i) && !(i in D) && !fluid(i) && ITEMS[i][2] > 0 && !(i in RAW) && (line.has(i) || !feeds.has(i)) && !/^Packaged(Water|Oil|OilResidue)$|^Fuel$/.test(i) && make.some(r => i in r.netOut));
  for (const todo = [...Object.keys(D).filter(i => can.has(i) && !fluid(i)), ...ends]; todo.length;) { const i = todo.pop(); if (i in of) continue; if (of[i] = unit(i)) todo.push(...Object.keys(of[i].use)); }
  for (let c = true; c;) { c = false; for (const i in of) if (!of[i] || Object.keys(of[i].use).some(j => !of[j])) { delete of[i]; c = true; } }
  const cols0 = pow ? pow.cols : {}, cost = {}, all = i => cost[i] ||= (() => { const u = { ...of[i].raw, $: of[i].m }; for (const j in of[i].use) { const c = all(j); for (const r in c) u[r] = (u[r] || 0) + c[r] * of[i].use[j]; } return u; })(); // de bout en bout, $ = machines
  const I = Object.keys(D).filter(i => of[i]), X = ends.filter(i => of[i] && Object.keys(of[i].left).every(j => ITEMS[j][2] > 0) && !Object.keys(cols0).some(id => i in cols0[id].surplus)); if (!I.length) return null;
  const belt = 30 / BELTS[g.belt], sinkMW = o => Object.entries(o).reduce((s, [j, q]) => s + (ITEMS[j][2] > 0 ? q * belt : 0), 0), mwAll = {}, mwOf_ = i => mwAll[i] ??= of[i].mw + sinkMW(of[i].left) + Object.entries(of[i].use).reduce((s, [j, q]) => s + q * mwOf_(j), 0); // un broyeur avale un convoyeur
  const G = pow ? Object.keys(pow.cols).filter(id => Object.keys(pow.cols[id].raw).every(r => r === 'Water' || r in cap)) : [], geo = pow ? pow.geo / 1e3 : 0, own = G.length > 0 || geo > 0;
  // Tout est compté en part de la planète (U : pièces, B : centrales par GW) et en GW (E : ce que demandent les pièces, F : ce que donne une centrale)
  const R = Object.keys(cap).filter(r => [...I, ...X].some(i => all(i)[r] > 1e-9) || G.some(id => pow.cols[id].raw[r] > 0)), U = R.map(r => I.map(i => D[i] * (all(i)[r] || 0) / cap[r])), B = R.map(r => G.map(id => (pow.cols[id].raw[r] || 0) * 1e3 / cap[r]));
  const E = I.map(i => D[i] * (mwOf_(i) + belt) * ROUND / 1e3), F = G.map(id => (1 - sinkMW(pow.cols[id].surplus)) / LOSS), n = I.length, dot = (u, k) => u.reduce((s, v, j) => s + v * k[j], 0);
  const fuel = j => own && I[j] === 'NuclearFuelRod'; // une barre d'uranium va d'abord au réacteur : elle ne sert pas à occuper l'uranium qui reste
  // 1) rondes, une fois `kept` (part de chaque minerai) réservé aux centrales, sans demander plus de `gw`
  const rounds = (kept, gw, dry) => { // dry : échelle à laquelle chaque minerai s'épuise
    const rows = own ? [...U, E.map(v => v / Math.max(gw, 1e-9))] : U, k = I.map(() => 0), left = rows.map((_u, r) => 1 - (kept[r] || 0)); let on = I.map((_i, j) => j);
    while (on.length) {
      const u = rows.map(row => on.reduce((s, j) => s + row[j], 0)), d = Math.min(...u.map((v, r) => v > 1e-12 ? Math.max(0, left[r]) / v : Infinity)); on.forEach(j => k[j] += d); u.forEach((v, r) => left[r] -= v * d); if (dry) left.forEach((v, r) => { if (v < 1e-7) dry[r] ??= k[on[0]]; });
      on = on.filter(j => !fuel(j) && !rows.some((row, r) => row[j] > 1e-12 && left[r] < 1e-7));
    }
    return k;
  };
  // Dosage des centrales pour `gw` : le plus près possible de la demande, puis le moins possible au-delà de ce que les pièces laissent (`idle`). Un minerai qui manque tôt vaut plus cher (`dear`) : c'est lui qui bride les pièces avancées. Les livraisons et une machine de chaque pièce gardent toujours leur part.
  const mix = (gw, idle, dear) => {
    const c = G.length, o = c + 1, m = o + B.length, A = [], b = [], c1 = new Float64Array(m), c2 = new Float64Array(m), row = (f, v) => { const r = new Float64Array(m); f(r); A.push(r); b.push(v + 1e-9 * A.length); }; F.forEach((v, q) => { c1[q] = v; c2[q] = -B.reduce((s, x) => s + x[q] * .02, 0); }); c1[c] = 1; B.forEach((_x, r) => c2[o + r] = -dear[r]);
    B.forEach((x, r) => { row(l => x.forEach((v, q) => l[q] = v), Math.max(0, 1 - U[r].reduce((s, v) => s + v, 0))); row(l => { x.forEach((v, q) => l[q] = v); l[o + r] = -1; }, idle[r]); }); row(l => l[c] = 1, geo); row(l => { F.forEach((v, q) => l[q] = v); l[c] = 1; }, gw);
    const x = simplex([c1, c2], A, b, A.map(() => 0)); return { kept: B.map(l => dot(l, x)), gw: dot(c1, x) };
  };
  const dry = []; let k = rounds([], Infinity, dry);
  if (own) {
    const idle = U.map(u => Math.max(0, 1 - dot(u, k))), when = U.map((u, r) => dry[r] ?? (dot(u.map((v, j) => v * k[j]), k) / Math.max(dot(u, k), 1e-9) ** 2 || Infinity)); // when : échelle à laquelle le minerai s'épuise, ou s'épuiserait
    const soon = Math.min(...when), dear = when.map(v => Math.max(.02, soon / v)); let gw = dot(E, k);
    for (let t = 0; t < 12; t++) { const M = mix(gw, idle, dear); k = rounds(M.kept, M.gw); const e = dot(E, k); if (Math.abs(e - gw) < gw * 2e-3) break; gw = (gw + e) / 2; }
  }
  // 2) Retouche. Colonnes, chacune en part de la planète ou en multiple de sa part de ronde : pièces, débouchés, centrales, geysers, puis f = part que toute pièce garde (f1 jusqu'à GIVE, f2 au-delà), t et u = la plus grosse part ajoutée à une ligne, z = 1.
  const V = X.map(i => { const v = R.map(r => (all(i)[r] || 0) / cap[r]), top = Math.max(...v); return { v: v.map(x => x / top), e: (mwOf_(i) + belt) * ROUND / 1e3 / top, q: 1 / top, plain: i.startsWith('Packaged') || feeds.has(i) && !elevator(i), one: whole(i, 1e-3) }; }); // plain : un simple conditionnement ou une étape, moins bien qu'un vrai produit fini ; one : le débit d'une machine
  const base = k.map(v => Math.min(v, 1)), wide = k.map((v, j) => Math.max(...U.map(u => u[j])) * v), alone = R.map((_r, r) => U[r].every(v => v < 1e-12) && B[r].every(v => v < 1e-12)); // alone : minerai que seuls des débouchés savent prendre, donc forcément une grosse ligne
  V.forEach(o => o.solo = o.v.some((v, r) => v > .01 && alone[r]));
  const fit = (on, out) => { // centrales et débouchés permis
    const x0 = n, g0 = n + X.length, gy = g0 + G.length, f1 = gy + 1, f2 = f1 + 1, tt = f2 + 1, uu = tt + 1, zz = uu + 1, m = zz + 1, A = [], b = []; let e = 0;
    const row = (f, v) => { const r = new Float64Array(m); f(r); A.push(r); b.push(v + 1e-8 * (1 + e++ * 7919 % 101 / 101)); }, obj = f => { const v = new Float64Array(m); f(v); return v; };
    U.forEach((u, r) => row(x => { u.forEach((v, j) => x[j] = v * k[j]); V.forEach((o, j) => x[x0 + j] = o.v[r]); on.forEach(q => x[g0 + q] = B[r][q]); x[zz] = dot(u, base); }, FULL));
    const need = s => x => { E.forEach((v, j) => x[j] = s * v * k[j]); V.forEach((o, j) => x[x0 + j] = s * o.e); on.forEach(q => x[g0 + q] = -s * F[q]); x[gy] = -s; x[zz] = s * dot(E, base); }; if (own) { row(need(1), 0); row(need(-1), 0); } // ni manque, ni courant pour rien
    row(x => x[gy] = 1, geo); row(x => x[zz] = 1, 1); row(x => x[f1] = 1, GIVE); row(x => x[f2] = 1, 1 - GIVE);
    k.forEach((v, j) => { row(x => { x[f1] = x[f2] = 1; x[j] = -1; x[zz] = -base[j] / v; }, 0); row(x => x[j] = 1, MOST - base[j] / v); row(x => { x[j] = wide[j]; x[zz] = wide[j] * base[j] / v; x[f1] = x[f2] = -wide[j]; x[tt] = -1; }, 0); });
    V.forEach((o, j) => row(x => { x[x0 + j] = 1; x[o.solo ? uu : tt] = -1; }, 0)); V.forEach((_o, j) => out.includes(j) || row(x => x[x0 + j] = 1, 0));
    const x = simplex([obj(x => x[zz] = 1), obj(x => x[gy] = 1), obj(x => U.forEach((u, r) => { u.forEach((v, j) => x[j] += v * k[j]); V.forEach((o, j) => x[x0 + j] += o.v[r]); on.forEach(q => x[g0 + q] += B[r][q]); })), obj(x => x[f1] = 1), ...[true, false].flatMap(b => [obj(x => V.forEach((o, j) => { if (o.plain && o.solo === b) x[x0 + j] = -1; })), obj(x => x[tt] = -1)]), obj(x => x[f2] = 1), obj(x => x[uu] = -1)], A, b, A.map(() => 0));
    if (!x || x[zz] < 1 - 1e-5) return null;
    return { more: k.map((v, j) => base[j] + v * x[j]), ends: V.map((o, j) => x[x0 + j] * o.q), gens: G.map((_g, q) => x[g0 + q]), geo: x[gy] * 1e3, use: U.map((_u, r) => A[r].reduce((s, v, j) => s + v * x[j], 0)).reduce((s, v) => s + v, 0) };
  };
  let on = G.map((_g, q) => q), out = X.map((_i, j) => j), f = fit(on, out); if (!f) return null;
  for (let c = 0; c < 4; c++) { // ni source de courant minuscule, ni débouché qui n'occuperait pas une machine
    const tot = f.gens.reduce((s, v) => s + v, 0), a = on.filter(q => f.gens[q] > tot * .03), d = out.filter(j => f.ends[j] < 1e-6 || f.ends[j] >= V[j].one * .999); if (d.length === out.length && !on.some(q => f.gens[q] > 1e-6 && !a.includes(q))) break;
    const h = fit(a.length ? a : on, d); if (!h || h.use < f.use - 1e-4) break; f = h; on = a.length ? a : on; out = d;
  }
  const o = { of, cost, net: {}, all: {}, sink: {}, raw: {}, more: {}, fair: {}, extra: {}, miss: Object.keys(D).filter(i => !of[i]), points: 0, mw: 0, own, gens: {}, burn: {}, geo: own ? Math.min(f.geo, pow.geo) : 0 };
  const add = (i, q) => { o.all[i] = (o.all[i] || 0) + q; for (const j in of[i].use) add(j, of[i].use[j] * q); }, dig = (raw, q) => { for (const r in raw) if (r !== 'Water') o.raw[r] = (o.raw[r] || 0) + raw[r] * q; };
  I.forEach((i, j) => { const v = o.more[i] = f.more[j]; o.net[i] = D[i] * v; o.fair[i] = v / k[j]; o.mw += E[j] * 1e3 * v; add(i, o.net[i]); });
  X.forEach((i, j) => { if (f.ends[j] / V[j].q < 1e-6) return; o.net[i] = o.extra[i] = f.ends[j]; o.mw += V[j].e / V[j].q * 1e3 * f.ends[j]; add(i, f.ends[j]); }); for (const i in of) if (!(i in o.all)) delete of[i];
  const put = (i, q) => { if (ITEMS[i][2] > 0) { o.sink[i] = (o.sink[i] || 0) + q; o.points += q * ITEMS[i][2]; } }; for (const i in o.net) put(i, o.net[i]);
  for (const i in o.all) { dig(of[i].raw, o.all[i]); for (const j in of[i].left) put(j, of[i].left[j] * o.all[i]); }
  G.forEach((id, q) => { const v = f.gens[q] * 1e3; if (v < 1) return; o.gens[id] = v * F[q]; dig(pow.cols[id].raw, v); for (const r in pow.cols[id].raw) if (r in cap) o.burn[r] = (o.burn[r] || 0) + pow.cols[id].raw[r] * v; for (const j in pow.cols[id].surplus) put(j, pow.cols[id].surplus[j] * v); });
  return o;
}
/* Étape d'une phase : on ne vide pas la planète avec les seules pièces de la phase 1. Chaque pièce grandit jusqu'à la part `f` du plan complet de la phase,
   sans dépasser ce que le plan final `last` en demandera (rien à démolir plus tard), et jamais sous le besoin D de la phase : l'ascenseur passe d'abord. */
const STAGE = [.05, .15, .35, .65, 1];
function nutStage(P, last, D, f, one = () => 0) { // one : ce que sort une machine de cette pièce, pour ne compter que des machines entières
  if (f >= 1) return P; const o = { ...P, net: {}, all: {}, sink: {}, raw: {}, burn: {}, gens: {}, points: 0, f }, use = {}, seen = new Set(), L = [];
  const visit = i => { if (seen.has(i)) return; seen.add(i); Object.keys(P.of[i].use).forEach(visit); L.unshift(i); }; Object.keys(P.all).forEach(visit); // les pièces finies avant celles qu'elles emploient
  let a = 0, b = 0, pts = 0; const put = (i, q) => { if (ITEMS[i][2] > 0 && q > 1e-9) { o.sink[i] = (o.sink[i] || 0) + q; o.points += q * ITEMS[i][2]; } };
  for (const i of L) {
    const u = P.of[i], m = one(i), off = f < .3 && P.extra?.[i]; if (off && !(use[i] > 0)) continue; // phases 1 et 2 : les débouchés en plus attendront
    const q0 = off ? use[i] : Math.max(Math.min(f * P.all[i], last?.all[i] ?? Infinity), (use[i] || 0) + (i in P.net ? D[i] || 0 : 0)), q = o.all[i] = m ? Math.ceil(q0 / m - 1e-6) * m : q0; if (i in P.net && !off) { o.net[i] = q - (use[i] || 0); put(i, o.net[i]); pts += P.net[i] * (ITEMS[i][2] || 0); }
    for (const j in u.use) use[j] = (use[j] || 0) + u.use[j] * q; for (const j in u.raw) if (j !== 'Water') o.raw[j] = (o.raw[j] || 0) + u.raw[j] * q; for (const j in u.left) { put(j, u.left[j] * q); pts += u.left[j] * P.all[i] * Math.max(0, ITEMS[j][2] || 0); }
    a += u.mw * q; b += u.mw * P.all[i];
  }
  const k = (b > 0 ? a / b : f) * 1.05; o.mw = P.mw * k; o.geo = P.geo * k; o.points += Math.max(0, P.points - pts) * k; for (const g in P.gens) o.gens[g] = P.gens[g] * k; for (const j in P.burn) { o.burn[j] = P.burn[j] * k; o.raw[j] = (o.raw[j] || 0) + o.burn[j]; } return o;
}

// ---- Vue : tailles des usines, compteur de coupons, graphique, encadré « Écrou d'or » ----
if (typeof App !== 'undefined') {
const { S, $, A, esc, nf, plain, name, mname, unit, mw, local, toast, seg } = App, me = S.me;
const svg = (d, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
// La statue de la boutique A.W.E.S.O.M.E. : sa vraie image si elle est là, sinon le dessin
const nutPic = () => PICS.GoldenNut || hasGame() && GAMEPICS.has('GoldenNut') ? icon('GoldenNut') : svg(NUTICON);
const NUTICON = 'M9 1.800h6l3 5.200-3 5.200H9L6 7zM12 4.900a2.100 2.100 0 1 0 0 4.200 2.100 2.100 0 0 0 0-4.200zM12 12.200v3.300M8.500 15.500h7l1.500 3.700H7zM4 19.200h16v3H4z', COUPON = 'M3 6h18v3.700a2.300 2.300 0 0 0 0 4.600V18H3v-3.700a2.300 2.300 0 0 0 0-4.600zM14.500 6v2M14.500 11v2M14.500 16v2';
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) { if (memo.size > 60) memo.clear(); memo.set(k, f()); } return memo.get(k); };
const hoursOf = () => PHASES.map((x, k) => S.prog.hours[k] || x.hours), key = p => p + JSON.stringify(hoursOf()) + App.msKey();
const saved = () => S.plans.filter(p => p.saved && p.nodes.length), had = () => me.nut || 0;

// ---- L'usine équilibrée ----
// Recette de base partout, comme pour les autres buts : une recette de disque dur se choisit usine par usine.
const whole_ = (p, k, ms) => once(k, () => {
  const o = nutOpen(p, ms), k = nutCap(p, o.L), M = App.myMs(), D = keepGoals(p, hoursOf(), null, o.ms); if (ms) for (const i of LINES.flat()) if (!(i in D) && !elevator(i) && counts(i, M, Math.max(...PHASES[p].tiers))) D[i] = whole(i, 1e-3); // pièces déjà étudiées au M.A.M., en avance sur la phase
  const cols = cleanCols(powerCols({ locked: o.L.locked, noRaw: o.L.noRaw, alts: App.base(), net: { ...k.ext, Water: 1 / 6 } })), geo = o.L.has('b:GeneratorGeoThermal') ? geoMW(geysers()) : 0, s = nutPlan({ ...k, D, L: o.L, alts: App.base(), deps: App.depsOf, pow: Object.keys(cols).length || geo ? { cols, geo } : null }); return s && { ...s, ...k, D };
});
const last = () => whole_(4, 'fin' + JSON.stringify(hoursOf()), null), plan = p => once(key(p), () => { const P = whole_(p, 'w' + key(p), S.prog.ms); return P && nutStage(P, p < 4 ? last() : null, P.D, S.prog.cre ? 1 : STAGE[p], i => whole(i, 1e-3)); });
const ph = () => S.prog.cre ? 4 : S.prog.phase, filons = P => Object.keys(P.raw).reduce((s, r) => s + Math.min(P.n[r], Math.ceil(P.n[r] * P.raw[r] / P.cap[r] - 1e-6)), 0);
const round = (i, q, part) => { const one = whole(i, 1e-3); if (part < 1) return Math.max(1, Math.ceil(q / one - .02)) * one; return q / one > 10 ? Math.floor(q / one + 1e-3) * one : Math.max(one, Math.round(q * 100) / 100); };
// Une seule usine : au plus 260 machines, pour que l'app puisse encore les dessiner une par une
const split = (i, t, m) => { const n = Math.ceil(t * m / 260 - 1e-6); return n < 2 ? t : Math.min(t, whole(i, t / n)); };
const pct = x => x > 0 && x < .001 ? '< ' + App.pcs(nf(.1)) : App.pcs(nf(Math.round(x * 1000) / 10)), big = q => q >= 1e6 ? _`${nf(q / 1e6)} millions de` : nf(Math.round(q));
const hrs = h => h < 1 ? _`${nf(Math.max(1, Math.round(h * 60)))} min` : h < 100 ? _`${nf(Math.round(h * 10) / 10)} h` : _`${nf(Math.round(h))} h`;
// Le courant du plan : dosage des centrales, et leur découpage en centrales de taille constructible
const mixOf = p => { const P = plan(p); if (!P?.own) return null; const o = { ...P.gens, ...(P.geo > 1 ? { Geo: P.geo } : {}) }, t = Object.values(o).reduce((s, v) => s + v, 0); return t ? Object.fromEntries(Object.entries(o).map(([i, v]) => [i, v / t * 100])) : null; };
const plants = p => once('c' + key(p), () => { const P = plan(p), C = powerCols({ locked: nutOpen(p, S.prog.ms).L.locked, noRaw: nutOpen(p, S.prog.ms).L.noRaw, alts: App.base(), net: { ...P.ext, Water: 1 / 6 } }); let m = P.geo / 200; for (const id in P.gens) { const c = C[id]; m += P.gens[id] * (Object.values(c.recipes).reduce((s, v) => s + v, 0) + Object.entries(c.raw).reduce((s, [r, v]) => s + v / (extractor({ item: r, rate: 1 }, P.g.mk)?.per || 60), 0)); } return Math.max(1, Math.ceil(m / 260)); });
const powered = () => { let g = App.infraMW(); for (const q of saved()) { const t = compute(q, S.set).tot; g += Math.max(0, t.gen - t.use); } return g; }; // courant net des centrales enregistrées
const N = App.nut = {
  mix: mixOf,
  // Prochaine centrale, avant l'usine `e` qui en aurait besoin : { q, had } en MW, ou null
  power: (e, lack) => { const p = ph(), P = plan(p); if (!mixOf(p)) return null; const got = powered(), one = P.mw / plants(p), ask = e ? Math.max(0, P.of[e.i]?.mw || 0) * e.q : 0; const more = got < P.mw * .995; if (more ? lack < 1 && ask <= -lack : lack < 1 || !App.canPower(lack)) return null; return { q: Math.ceil(more ? Math.min(Math.max(one, 0), P.mw - got) : lack), had: got, n: more ? plants(p) : 0, one }; }, // le plan bâti, il manque parfois un appoint : proposé seulement si la carte a encore de quoi
  icon: NUTICON, pic: nutPic, plan, ph, on: () => S.tpl.size === 3 && !!plan(ph()),
  // Tout ce que la planète doit sortir de cette pièce, arrondi à la machine, sans dépasser les filons
  total: (p, i) => round(i, plan(p)?.all[i] || 0, plan(p)?.f),
  rate: (p, i) => split(i, N.total(p, i), plan(p).of[i]?.m || 0),
  // Modèles : des chaînes complètes, du minerai au broyeur. Seul ce qui sort de la chaîne compte, donc leur somme fait exactement la planète.
  line: (p, i) => { const P = plan(p); return split(i, round(i, P.net[i] || 0, P.f), P.cost[i]?.$ || 0); },
  goals: p => ({ ...plan(p).net }), parts: p => Object.keys(plan(p).all),
  lines: p => { const s = plan(p).net; return Object.keys(s).sort((a, b) => s[b] * ITEMS[b][2] - s[a] * ITEMS[a][2]); },
  // Suggestion : « Usine 2 sur 7 », « 12 % de la planète » (la ressource la plus sollicitée). Modèle : « 7 usines comme celle-ci · Minerai de fer : 12 % de la planète ».
  tag: (p, i, raw, had = 0) => {
    const P = plan(p); if (!P) return ''; const t = raw ? round(i, P.net[i] || 0, P.f) : N.total(p, i), q = raw ? N.line(p, i) : N.rate(p, i), n = Math.ceil(t / q - 1e-6), u = raw || P.cost[i] || {}; let b = null; for (const r in u) if (P.cap[r]) { const x = u[r] * (raw ? 1 : q) / P.cap[r]; if (!b || x > b[1]) b = [r, x]; }
    return [n > 1 ? raw ? _`${n} usines comme celle-ci` : _`Usine ${Math.min(n, Math.floor(had / q + .01) + 1)} sur ${n}` : '', !(b && b[1] > 5e-4) ? '' : raw ? _`${esc(name(b[0]))} : ${pct(b[1])} de la planète` : _`${pct(b[1])} de la planète`].filter(Boolean).join(raw ? ' · ' : '<br>');
  },
  proof: (i, need) => { const p = ph(), P = plan(p); if (!P) return ''; const q = N.total(p, i); return `${nf(q)}${unit(i)}${LANG === 'fr' ? ' ' : ''}${P.f < 1 ? _`: ${nf(Math.round(q / need * 10) / 10)} fois le besoin, avec toutes les autres pièces dans les mêmes proportions` : _`: la planète entière, ${nf(q / need)} fois le besoin`}<small>${P.f < 1 ? _`${App.pcs(nf(P.f * 100))} des filons utiles pour l’instant, toute la planète en phase 5` : _`${big(P.points)} points/min au broyeur`}</small>`; }, stages: STAGE,
};
// Une pièce finie : livrée, ou envoyée au broyeur parce qu'aucune autre usine n'en a besoin
N.end = n => n.k === 'out' || n.k === 'sink' && !!n.main;
// Envoie au broyeur la part `f(pièce)` de ce qu'une usine livre.
function grind(p, f) {
  const got = p.nodes.some(n => n.k === 'out' && !n.rate) ? compute(p, S.set).st : {}, add = new Set(); let n0 = 0;
  for (const n of [...p.nodes]) {
    if (n.k !== 'out' || n.via || fluid(n.item) || !(ITEMS[n.item][2] > 0)) continue; const s = f(n.item); if (!(s > .005)) continue; n0++;
    if (s > .995) { n.k = 'sink'; n.rate = 0; n.main = true; continue; }
    const q = n.rate || got[n.id]?.got[n.item] || 0; n.rate = q * (1 - s); const [x, y] = nearestFree(p, n.x, n.y + 4), k = { id: uid(), k: 'sink', item: n.item, rate: 0, x, y }; p.nodes.push(k); add.add(k.id);
  }
  if (add.size) autolink(p, add); return n0;
}
// Avec le but « écrou d'or », les usines proposées arrivent déjà reliées au broyeur, pour la part que personne d'autre n'attend.
// Part d'une nouvelle usine à broyer : ce qu'il reste à envoyer au broyeur sur ce qu'il reste à produire, une fois servies les usines qui attendent la pièce.
const share = (i, q) => { const P = plan(ph()); if (!P?.all[i]) return 0; let rest = P.all[i], sunk = 0, need = 0; for (const p of saved()) { const c = compute(p, S.set); need += (c.tot.raw[i] || 0) - (c.tot.make[i] || 0); for (const n of p.nodes) { if (n.k === 'r') rest -= c.st[n.id].make[i] || 0; if (n.k === 'sink' && n.item === i) sunk += c.st[n.id].got[i] || 0; } } return Math.max(0, Math.min(1, (P.net[i] - sunk || 0) / Math.max(rest, q), 1 - Math.max(0, need) / q)); };
let aim = null; for (const [a, f] of Object.entries({ quick: d => ({ i: d.i, s: i => share(i, +d.q) }), 't-line': d => ({ i: d.i, s: () => 1 }), 't-phase': () => ({ s: () => 1 }) })) { const was = A[a]; A[a] = (d, ...r) => { aim = N.on() ? f(d) : null; return was(d, ...r); }; }
App.grind = (T, goals, see) => { const a = aim; if (!see) aim = null; /* see : simple aperçu */ if (a && N.on() && (!a.i || a.i in goals)) grind(T, a.s); };

// ---- Compteur de coupons : toutes les usines enregistrées de la partie ----
const opened = () => S.prog.cre || !S.prog.limit || S.prog.ms.includes('2-5');
function tally() {
  const L = saved().map(p => { const c = compute(p, S.set), t = c.tot; return { p, c, st: App.stOf(p), pts: t.points, t }; }).sort((a, b) => b.pts - a.pts), sum = l => l.reduce((s, e) => s + e.pts, 0), net = {}, out = {};
  for (const e of L) { for (const i in e.t.make) if (i !== 'Power') { net[i] = (net[i] || 0) + e.t.make[i]; out[i] = (out[i] || 0) + e.t.make[i]; } for (const i in e.t.raw) if (!(i in RAW)) net[i] = (net[i] || 0) - e.t.raw[i]; }
  // ce que l'ascenseur spatial attend pendant la phase n'est pas un surplus, sauf si le but est de tout broyer
  const want = me.goal === 'nut' || S.prog.cre ? {} : PHASES[S.prog.phase].need, free = {}; let loose = 0, lift = false; for (const i in out) if (!fluid(i) && ITEMS[i][2] > 0 && net[i] > .01 && net[i] / out[i] > .005) { if (i in want) { lift = true; continue; } free[i] = net[i] / out[i]; loose += net[i] * ITEMS[i][2]; }
  return { L, done: sum(L.filter(e => e.st === 'done')), all: sum(L), free, loose, lift };
}
const cnt = n => (LANG === 'fr' ? n < 2 : n === 1) ? _`${nf(n)} coupon` : _`${nf(n)} coupons`, after = (r, h) => couponsFor(had(), r * h * 60);
// Ce qu'il faut faire tant que rien n'est broyé
const zero = T => !opened() ? _`Le broyeur A.W.E.S.O.M.E. se débloque au palier 2, avec le jalon « ${esc(tr('Resource Sink Bonus Program'))} ».` : T.loose > 0 ? _`Vos usines livrent des pièces qu’aucune autre usine n’attend. Reliées à un broyeur, elles rapporteraient ${nf(Math.round(T.loose))} points/min.` : _`Reliez un surplus de pièces à un broyeur A.W.E.S.O.M.E. : chaque pièce rapporte des points, et les points deviennent des coupons.`;
N.coup = () => {
  const T = tally(), r = T.done || T.all; return `<button class="cpn" data-act="coup">${svg(COUPON)}<span><small>${_`Coupons A.W.E.S.O.M.E.`}</small>${r ? `<b>${cnt(after(r, 10))}</b><span>${T.done ? _`en 10 h de production, à ${nf(Math.round(T.done))} points/min` : _`en 10 h, une fois vos projets bâtis (${nf(Math.round(T.all))} points/min)`}</span>${T.done && T.all > T.done * 1.001 ? `<span class="pl">${_`Avec vos projets : ${cnt(after(T.all, 10))}`}</span>` : ''}` : `<b>${cnt(0)}</b><span>${zero(T)}</span>`}</span><em>${_`Détail`} ›</em></button>`;
};
N.tile = () => { const T = tally(), r = T.done || T.all; return `<button data-act="coup" class="cpt"><small>${_`Coupons A.W.E.S.O.M.E.`}</small><b>${svg(COUPON)}${nf(r ? after(r, 10) : 0)}</b><small>${r ? T.done ? _`en 10 h de production` : _`en 10 h, projets bâtis` : opened() ? _`Aucun broyeur relié` : _`Broyeur : palier 2`}</small></button>`; };

// Ce que rapportent les usines terminées, puis avec les projets, puis la planète entière
const curves = T => { const P = me.goal === 'nut' && plan(ph()); return [['s1', _`Usines terminées`, T.done], ['s2', _`Avec vos projets`, T.all > T.done * 1.001 ? T.all : 0], ['s3', P?.f < 1 ? _`Objectif de la phase` : _`Planète entière`, P ? P.points : 0]].filter(c => c[2] > 0).map(([k, t, r]) => ({ k, t, r, n: h => had() + couponsFor(had(), r * h * 60) })); };
const num = (id, v, t, d) => `<label class="nfl"><span>${t}<small>${d}</small></span><input id="${id}" inputmode="numeric" value="${v}"></label>`;
let sure = false; const loose = T => T.L.filter(({ p }) => p.nodes.some(n => n.k === 'out' && !n.via && T.free[n.item])); // relier touche plusieurs usines : on confirme
function sheet() {
  const T = tally(), C = curves(T), next = r => couponAt(had() + 1) / r / 60;
  const tb = (head, rows) => `<div class="ctw"><table class="ctb"><thead><tr><th>${head}</th>${C.map(c => `<th><i class="${c.k}"></i>${c.t}</th>`).join('')}</tr></thead><tbody>${rows.map(([h, f, cls = '']) => `<tr class="${cls}"><th>${h}</th>${C.map(c => `<td>${f(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  App.open(_`Coupons A.W.E.S.O.M.E.`, `${T.L.length || C.length ? '' : `<p>${_`Aucune usine enregistrée : 0 coupon.`}</p>`}${T.all ? '' : `<div class="warn"><b>${cnt(0)}</b><p>${zero(T)}</p></div>`}
  ${T.loose > 0 && T.all ? `<p class="nt">${_`Surplus qu’aucune autre usine n’attend : ${nf(Math.round(T.loose))} points/min de plus s’il était broyé.`}</p>` : ''}${T.loose > 0 && opened() ? `<button class="bt wide" data-act="coup-link">${sure ? _`Toucher encore pour relier ${loose(T).length} usines` : _`Relier ces surplus à un broyeur`}</button>${T.lift ? `<p class="nt">${_`Les pièces que l’ascenseur spatial attend pour cette phase n’en font pas partie.`}</p>` : ''}` : ''}
  ${num('nutc', had(), _`Coupons déjà obtenus`, _`Depuis le début de la partie. Ils fixent le prix du prochain : ${nf(couponAt(had() + 1))} points.`)}
  ${C.length ? tb(_`Nouveaux coupons`, [1, 10, 100].map(h => [_`Après ${nf(h)} h`, c => nf(c.n(h) - had())]).concat([[_`Prochain coupon`, c => next(c.r) * 3600 < 1 ? '< 1 s' : next(c.r) < 1 / 60 ? _`${nf(Math.ceil(next(c.r) * 3600))} s` : hrs(next(c.r))]])) : ''}
  ${T.all ? `<h3>${_`Points par usine`}</h3>${(L => L.slice(0, 8).join('') + (L.length > 8 ? `<details data-n="pts" ${openD.has('pts') ? 'open' : ''}><summary>${_`Voir les autres usines (${L.length - 8})`}</summary>${L.slice(8).join('')}</details>` : ''))(T.L.filter(e => e.pts > 0).map(e => `<button class="li" data-act="b-open" data-v="${e.p.id}"><span class="pic">${App.thumb(e.p)}</span><div><b>${esc(e.p.name)}</b><small>${App.ST()[e.st][0]}</small></div><em>${nf(Math.round(e.pts))} ${_`points/min`}</em></button>`))}${T.L.some(e => !e.pts) ? `<p class="nt">${_`Usines sans broyeur : ${T.L.filter(e => !e.pts).length}.`}</p>` : ''}` : ''}
  <p class="nt">${_`Prix exact du n-ième coupon : 500 points pour les trois premiers, puis 250 × (⌈n ÷ 3⌉ − 1)² + 1 000, avec un plafond de ${nf(couponAt(2998))} points à partir du 2 998e. Les capsules d’ADN ont leur propre compteur et ne sont pas comptées ici.`}</p>`, '', 'coup');
  $('#sheet').classList.add('wide');
}
Object.assign(A, {
  'pw-all': () => { const p = ph(), P = N.on() || me.goal === 'nut' ? plan(p) : null, m = P && mixOf(p); App.plant(m ? Math.ceil(P.mw - powered()) : Math.ceil(Math.max(0, App.lack())), m); },
  coup: () => { sure = false; sheet(); }, 
  'coup-link': () => { const T = tally(); if (!sure) { sure = true; return sheet(); } sure = false; let n = 0, man = 0; for (const { p } of T.L) { if (p.man) { if (p.nodes.some(x => x.k === 'out' && !x.via && T.free[x.item])) man++; continue; } const tidyed = p.eq || neat(p), k = grind(p, i => T.free[i] || 0); if (k) { n += k; if (tidyed) tidy(p); App.keep(p); } } App.render(); sheet(); toast(_`Surplus reliés à un broyeur : ${n}.` + (man ? ' ' + _`Les usines manuelles se relient à la main.` : '')); },
});
document.addEventListener('change', e => { const k = { nutc: 'nut' }[e.target.id]; if (!k) return; const v = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; me[k] = Math.min(99999, v); local(); if (App.sheetName() === 'coup') sheet(); });

// ---- Encadré du but ----
N.box = () => {
  if (me.goal !== 'nut') return ''; const p = ph(), P = plan(p); if (!P) return ''; const T = tally(), use = {}, built = {}, made = {}, ready = {}, all = (last() || P).cap; // all : la planète entière, foreuses Mk.3 à 100 %. La même mesure à toutes les phases.
  for (const e of T.L) { const t = mined(e.t); for (const i in t) if (all[i]) { use[i] = (use[i] || 0) + t[i]; if (e.st === 'done') built[i] = (built[i] || 0) + t[i]; } }
  for (const e of T.L) for (const n of e.p.nodes) if (n.k === 'r') { const m = e.c.st[n.id].make; for (const i in m) { made[i] = (made[i] || 0) + m[i]; if (e.st === 'done') ready[i] = (ready[i] || 0) + m[i]; } } // ce que sortent les machines, même si le broyeur l'avale ensuite
  const I = Object.keys(P.all).filter(i => P.all[i] > 0), step = o => I.reduce((s, i) => s + Math.min(1, (o[i] || 0) / P.all[i]), 0) / I.length, sA = step(made), sD = step(ready), w = v => Math.min(100, v * 100); // l'étape avance pièce par pièce : trop de plaques ne remplace pas les autres
  const R = Object.keys(P.raw), part = o => Object.keys(all).reduce((s, r) => s + Math.min(1, (o[r] || 0) / all[r]), 0) / Object.keys(all).length, share = part(use), over = Object.keys(all).filter(r => use[r] > all[r] * 1.01), tight = S.prog.cre ? [] : Object.keys(use).filter(r => !over.includes(r) && use[r] > (P.cap[r] || 0) * 1.01), ahead = S.prog.cre ? 0 : T.L.filter(e => (e.p.ph || 0) > p).length, idle = Object.keys(P.cap).filter(r => !P.raw[r]), rest = P.f < 1 ? [] : R.filter(r => P.raw[r] < P.cap[r] * .98), done = sA > .97;
  const t = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`, fold = (k, s, b) => `<details data-n="${k}" ${openD.has(k) ? 'open' : ''}><summary>${s}</summary>${b}</details>`;
  return `<section class="nutb"><header>${nutPic()}<div><h2>${_`Noix d’or`}</h2><p>${S.prog.cre ? _`Toutes les pièces, ${filons(P)} filons, ${big(P.points)} points/min.` : _`Toutes les pièces de la phase ${p + 1}, ${filons(P)} filons, ${big(P.points)} points/min.`}</p></div></header>${S.prog.cre ? '' : `<ol class="nst">${STAGE.map((f, k) => `<li class="${k < p ? 'ok' : k === p ? 'on' : ''}"${k === p ? ' aria-current="step"' : ''}><b>${App.pcs(nf(f * 100))}</b><small>${_`Phase ${k + 1}`}</small></li>`).join('')}</ol><p>${p > 3 ? _`Dernière étape : toutes les pièces, tous les filons.` : done ? _`Étape terminée. Livrez l’ascenseur spatial, puis passez à la phase suivante.` : _`Préparation : ${App.pcs(nf(P.f * 100))} des filons utiles à cette phase, répartis entre toutes ses pièces. L’ascenseur passe d’abord, et chaque usine servira encore dans le plan final.`}</p>`}
  <div class="nbx"><div class="nbr" role="img" aria-label="${pct(sA)}"><i style="width:${w(sA)}%"></i><u style="width:${w(sD)}%"></u></div><div class="nky"><span class="b">${_`Construit : ${pct(sD)}, ${nf(Math.round(T.done))} points/min`}</span><span>${_`Prévu : ${pct(sA)}, ${nf(Math.round(T.all))} points/min`}</span></div></div>
  <div class="kp">${t(pct(sA), S.prog.cre || p > 3 ? _`de l’objectif, projets compris` : _`de l’étape ${p + 1}, projets compris`)}${t(pct(share), part(built) > 5e-4 ? _`de la planète, dont ${pct(part(built))} déjà bâtis` : _`de la planète, projets compris`)}${t(mw(P.mw), P.own ? _`de courant, déjà compté` : _`de courant à prévoir`)}</div>
  ${!done && T.L.length ? (L => `<p class="nt">${_`Pièces les plus en retard : ${L.slice(0, 4).map(i => esc(name(i))).join(', ')}.`}</p>`)(I.filter(i => (made[i] || 0) < P.all[i] * .97).sort((a, b) => (made[a] || 0) / P.all[a] - (made[b] || 0) / P.all[b] || ord(a) - ord(b))) : ''}${over.length ? `<p class="wr">${_`Prévu au-delà de la planète : ${over.map(r => `${esc(name(r))} ${pct(use[r] / all[r])}`).join(', ')}. Elle n’en contient pas plus.`}</p>` : tight.length ? `<p class="nt">${_`Vos usines demandent plus que cette phase ne permet d’extraire : ${tight.map(r => esc(name(r))).join(', ')}.`}${ahead ? ' ' + (ahead === 1 ? _`1 usine enregistrée vient d’une phase plus avancée.` : _`${ahead} usines enregistrées viennent d’une phase plus avancée.`) : ''}</p>` : ''}
  <button class="bt wide" data-act="coup">${_`Voir le détail des coupons`}</button>
  ${fold('raw', _`Part de chaque minerai`, `<div class="nrs">${R.sort((a, b) => P.raw[b] / P.cap[b] - P.raw[a] / P.cap[a]).map(r => { const x = Math.min(1, P.raw[r] / P.cap[r]); return `<div>${icon(r)}<span>${esc(name(r))}</span><span class="bar"><i style="width:${x * 100}%"></i></span><b>${pct(Math.round(x * 1000) / 1000)}</b>${P.burn[r] > P.cap[r] * .005 ? `<small>${_`dont ${pct(Math.round(P.burn[r] / P.cap[r] * 1000) / 1000)} brûlés`}</small>` : ''}</div>`; }).join('')}</div>${rest.length ? `<p class="nt">${_`Reste en partie dans le sol : ${rest.map(r => esc(name(r))).join(', ')}. Les pièces qui s’en servent attendent d’autres minerais, déjà épuisés.`}</p>` : ''}${idle.length ? `<p class="nt">${_`Pas encore utile à cette phase : ${idle.map(r => esc(name(r))).join(', ')}.`}</p>` : ''}`)}
  ${fold('all', _`Production de chaque pièce`, `<div class="ctw"><table class="ctb"><thead><tr><th>${_`Pièce`}</th><th>${_`Total/min`}</th><th>${_`Au broyeur/min`}</th></tr></thead><tbody>${Object.keys(P.all).sort((a, b) => ord(a) - ord(b)).map(i => `<tr><th>${icon(i)}${esc(name(i))}</th><td>${nf(P.all[i])}</td><td>${nf(P.net[i] || 0)}</td></tr>`).join('')}</tbody></table></div><p class="nt">${P.f < 1 ? _`Mêmes proportions qu’une usine normale de la phase, en plus grand. Aucune pièce ne dépasse ce que le plan final demandera.` : _`Mêmes proportions qu’une usine normale, agrandies jusqu’à épuisement des filons. Une pièce ne prend jamais plus de 3 fois sa part ; quelques produits finis en plus occupent les minerais qui resteraient dans le sol.`}</p>`)}
  ${P.own ? fold('pow', _`Courant : ${mw(P.mw)}, compris dans le plan`, `<div class="nrs">${Object.entries(mixOf(p)).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div>${id === 'Geo' ? mach('GeneratorGeoThermal') : icon(id === 'Uranium+' ? 'PlutoniumFuelRod' : Object.keys(RATE[id].in)[0])}<span>${esc(App.fuelName(id))}</span><span class="bar"><i style="width:${v}%"></i></span><b>${mw(P.mw * v / 100)}</b></div>`).join('')}</div><p class="nt">${_`Les centrales puisent dans les mêmes filons que les pièces. Rien n’est compté deux fois.`}</p>`) : `<p class="nt">${_`Courant à prévoir : ${mw(P.mw)}. Aucune centrale automatique à cette phase : ${nf(Math.ceil(P.mw / RATE.Gen_Biofuel.out.Power))} brûleurs de biomasse à remplir à la main. Bon courage.`}</p>`}
  ${P.own && powered() < P.mw * .995 ? `<button class="cta" data-act="pw-all">${icon('Power')}${_`Bâtir la centrale qui alimente tout`}<small>${powered() > 1 ? _`${mw(powered())} déjà prévus sur ${mw(P.mw)}` : mw(P.mw)}</small></button>` : ''}</section>`;
};
const openD = new Set(), ORD = LINES.flat(), ord = i => { const k = ORD.indexOf(i); return k < 0 ? 999 : k; };
document.addEventListener('toggle', e => { const k = e.target.dataset?.n; if (k) e.target.open ? openD.add(k) : openD.delete(k); }, true);
}
