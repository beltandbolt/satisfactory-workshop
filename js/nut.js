// But « écrou d'or » : tous les filons de la planète au broyeur. La première partie est du calcul pur, sans DOM.
// Une statue de l'écrou d'or coûte 1000 coupons (données du jeu, confirmées par les wikis).
const NUTC = 1000;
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
   2) Retouche : chaque pièce peut céder jusqu'à 20 % de sa part, et aucune ne dépasse 3 fois la sienne, pour vider les filons encore entamés. À exploitation égale, l'écart le plus petit l'emporte.
   Une pièce = une usine telle que l'app la bâtit : les grosses pièces (deps) viennent d'autres usines, tout le reste se fait sur place. Ce qui dépasse les besoins des autres usines va au broyeur. */
const GIVE = .8, MOST = 3;
function nutPlan({ cap, ext, g, D, L, alts, deps }) {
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
  for (const todo = Object.keys(D).filter(i => can.has(i) && !fluid(i)); todo.length;) { const i = todo.pop(); if (i in of) continue; if (of[i] = unit(i)) todo.push(...Object.keys(of[i].use)); }
  for (let c = true; c;) { c = false; for (const i in of) if (!of[i] || Object.keys(of[i].use).some(j => !of[j])) { delete of[i]; c = true; } }
  const cost = {}, all = i => cost[i] ||= (() => { const u = { ...of[i].raw, $: of[i].m }; for (const j in of[i].use) { const c = all(j); for (const r in c) u[r] = (u[r] || 0) + c[r] * of[i].use[j]; } return u; })(); // de bout en bout, $ = machines
  const I = Object.keys(D).filter(i => of[i]), R = Object.keys(cap).filter(r => I.some(i => all(i)[r] > 1e-9)), U = R.map(r => I.map(i => D[i] * (all(i)[r] || 0) / cap[r])); if (!I.length) return null;
  // 1) rondes
  const k = I.map(() => 0), left = R.map(() => 1); let on = I.map((_i, j) => j);
  while (on.length) {
    const u = U.map(row => on.reduce((s, j) => s + row[j], 0)), d = Math.min(...u.map((v, r) => v > 1e-12 ? left[r] / v : Infinity)); on.forEach(j => k[j] += d); u.forEach((v, r) => left[r] -= v * d);
    on = on.filter(j => !U.some((row, r) => row[j] > 1e-12 && left[r] < 1e-7));
  }
  // 2) retouche : k × (GIVE + y), y au plus petit
  const n = I.length, A = [], b = [], c1 = new Float64Array(n + 1), c2 = new Float64Array(n + 1); c2[n] = -1; let e = 0; const row = (f, v) => { const r = new Float64Array(n + 1); f(r); A.push(r); b.push(v + 1e-8 * (1 + e++ * 7919 % 101 / 101)); };
  U.forEach(u => { row(r => u.forEach((v, j) => r[j] = v * k[j]), 1 - GIVE * u.reduce((s, v, j) => s + v * k[j], 0)); u.forEach((v, j) => c1[j] += v * k[j]); }); I.forEach((_i, j) => row(r => { r[j] = 1; r[n] = -1; }, 0)); row(r => r[n] = 1, MOST - GIVE);
  const x = simplex([c1, c2], A, b, A.map(() => 0)), o = { of, cost, net: {}, all: {}, sink: {}, raw: {}, more: {}, fair: {}, miss: Object.keys(D).filter(i => !of[i]), points: 0, mw: 0 }; if (!x) return null;
  const add = (i, q) => { o.all[i] = (o.all[i] || 0) + q; for (const j in of[i].use) add(j, of[i].use[j] * q); };
  I.forEach((i, j) => { o.net[i] = D[i] * k[j] * (GIVE + x[j]); o.more[i] = o.net[i] / D[i]; o.fair[i] = GIVE + x[j]; add(i, o.net[i]); });
  const put = (i, q) => { if (ITEMS[i][2] > 0) { o.sink[i] = (o.sink[i] || 0) + q; o.points += q * ITEMS[i][2]; o.mw += q * 30 / BELTS[g.belt]; } }; for (const i in o.net) put(i, o.net[i]);
  for (const i in o.all) { const f = of[i], q = o.all[i]; for (const r in f.raw) o.raw[r] = (o.raw[r] || 0) + f.raw[r] * q; for (const j in f.left) put(j, f.left[j] * q); o.mw += f.mw * q; }
  return o;
}

// ---- Vue : tailles des usines, compteur de coupons, graphique, encadré « Écrou d'or » ----
if (typeof App !== 'undefined') {
const { S, $, A, esc, nf, plain, name, mname, unit, mw, local, toast, seg } = App, me = S.me;
const svg = (d, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
const NUTICON = 'M9 1.800h6l3 5.200-3 5.200H9L6 7zM12 4.900a2.100 2.100 0 1 0 0 4.200 2.100 2.100 0 0 0 0-4.200zM12 12.200v3.300M8.500 15.500h7l1.500 3.700H7zM4 19.200h16v3H4z', COUPON = 'M3 6h18v3.700a2.300 2.300 0 0 0 0 4.600V18H3v-3.700a2.300 2.300 0 0 0 0-4.600zM14.500 6v2M14.500 11v2M14.500 16v2';
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) { if (memo.size > 60) memo.clear(); memo.set(k, f()); } return memo.get(k); };
const hoursOf = () => PHASES.map((x, k) => S.prog.hours[k] || x.hours), key = p => p + JSON.stringify(hoursOf()) + App.msKey();
const saved = () => S.plans.filter(p => p.saved && p.nodes.length), had = () => me.nut || 0, held = () => Math.min(had(), me.nutk || 0), goalN = () => me.nutn || 10;
// Points à gagner avant la n-ième statue, coupons en poche déduits
const toStatue = n => couponSum(had(), Math.max(0, n * NUTC - held()));

// ---- L'usine équilibrée ----
// Recette de base partout, comme pour les autres buts : une recette de disque dur se choisit usine par usine.
const plan = p => once(key(p), () => {
  const o = nutOpen(p, S.prog.ms), k = nutCap(p, o.L), M = App.myMs(), D = keepGoals(p, hoursOf(), null, o.ms); for (const i of LINES.flat()) if (!(i in D) && !elevator(i) && counts(i, M, Math.max(...PHASES[p].tiers))) D[i] = whole(i, 1e-3); // pièces déjà étudiées au M.A.M., en avance sur la phase
  const s = nutPlan({ ...k, D, L: o.L, alts: App.base(), deps: App.depsOf }); return s && { ...s, ...k };
});
const ph = () => S.prog.cre ? 4 : S.prog.phase, filons = P => Object.keys(P.raw).reduce((s, r) => s + P.n[r], 0);
const round = (i, q) => { const one = whole(i, 1e-3); return q / one > 10 ? Math.floor(q / one + 1e-3) * one : Math.max(one, Math.round(q * 100) / 100); };
// Une seule usine : au plus 260 machines, pour que l'app puisse encore les dessiner une par une
const split = (i, t, m) => { const n = Math.ceil(t * m / 260 - 1e-6); return n < 2 ? t : Math.min(t, whole(i, t / n)); };
const pct = x => x > 0 && x < .001 ? '< ' + App.pcs(nf(.1)) : App.pcs(nf(Math.round(x * 1000) / 10)), big = q => q >= 1e6 ? _`${nf(q / 1e6)} millions de` : nf(Math.round(q));
const hrs = h => h < 1 ? _`${nf(Math.max(1, Math.round(h * 60)))} min` : h < 100 ? _`${nf(Math.round(h * 10) / 10)} h` : _`${nf(Math.round(h))} h`, yrs = h => h > 8760 ? ` <small class="yr">(${_`${nf(Math.round(h / 876) / 10)} ans`})</small>` : '';
const N = App.nut = {
  icon: NUTICON, plan, ph, on: () => S.tpl.size === 3 && !!plan(ph()),
  // Tout ce que la planète doit sortir de cette pièce, arrondi à la machine, sans dépasser les filons
  total: (p, i) => round(i, plan(p)?.all[i] || 0),
  rate: (p, i) => split(i, N.total(p, i), plan(p).of[i]?.m || 0),
  // Modèles : des chaînes complètes, du minerai au broyeur. Seul ce qui sort de la chaîne compte, donc leur somme fait exactement la planète.
  line: (p, i) => { const P = plan(p); return split(i, round(i, P.net[i] || 0), P.cost[i]?.$ || 0); },
  goals: p => ({ ...plan(p).net }), parts: p => Object.keys(plan(p).all),
  lines: p => { const s = plan(p).net; return Object.keys(s).sort((a, b) => s[b] * ITEMS[b][2] - s[a] * ITEMS[a][2]); },
  // Suggestion : « Usine 2 sur 7 », « 12 % de la planète » (la ressource la plus sollicitée). Modèle : « 7 usines comme celle-ci · Minerai de fer : 12 % de la planète ».
  tag: (p, i, raw, had = 0) => {
    const P = plan(p); if (!P) return ''; const t = raw ? round(i, P.net[i] || 0) : N.total(p, i), q = raw ? N.line(p, i) : N.rate(p, i), n = Math.ceil(t / q - 1e-6), u = raw || P.cost[i] || {}; let b = null; for (const r in u) if (P.cap[r]) { const x = u[r] * (raw ? 1 : q) / P.cap[r]; if (!b || x > b[1]) b = [r, x]; }
    return [n > 1 ? raw ? _`${n} usines comme celle-ci` : _`Usine ${Math.min(n, Math.floor(had / q + .01) + 1)} sur ${n}` : '', !(b && b[1] > 5e-4) ? '' : raw ? _`${esc(name(b[0]))} : ${pct(b[1])} de la planète` : _`${pct(b[1])} de la planète`].filter(Boolean).join(raw ? ' · ' : '<br>');
  },
  proof: (i, need) => { const p = ph(), P = plan(p); if (!P) return ''; const q = N.total(p, i); return `${nf(q)}${unit(i)}${LANG === 'fr' ? ' ' : ''}${_`: la planète entière, ${nf(q / need)} fois le besoin`}<small>${goalN() < 2 ? _`${big(P.points)} points/min : première statue après ${hrs(toStatue(1) / P.points / 60)}` : _`${big(P.points)} points/min : première statue après ${hrs(toStatue(1) / P.points / 60)}, vos ${goalN()} statues après ${hrs(toStatue(goalN()) / P.points / 60)}`}</small>`; },
};
// Une pièce finie : livrée, ou envoyée au broyeur parce qu'aucune autre usine n'en a besoin
N.end = n => n.k === 'out' || n.k === 'sink' && !!n.main;
// Envoie au broyeur la part `f(pièce)` de ce qu'une usine livre.
function grind(p, f) {
  const got = p.nodes.some(n => n.k === 'out' && !n.rate) ? compute(p, S.set).st : {}, add = new Set(); let n0 = 0;
  for (const n of [...p.nodes]) {
    if (n.k !== 'out' || fluid(n.item) || !(ITEMS[n.item][2] > 0)) continue; const s = f(n.item); if (!(s > .005)) continue; n0++;
    if (s > .995) { n.k = 'sink'; n.rate = 0; n.main = true; continue; }
    const q = n.rate || got[n.id]?.got[n.item] || 0; n.rate = q * (1 - s); const [x, y] = nearestFree(p, n.x, n.y + 4), k = { id: uid(), k: 'sink', item: n.item, rate: 0, x, y }; p.nodes.push(k); add.add(k.id);
  }
  if (add.size) autolink(p, add); return n0;
}
// Avec le but « écrou d'or », les usines proposées arrivent déjà reliées au broyeur, pour la part que personne d'autre n'attend.
// Part d'une nouvelle usine à broyer : ce qu'il reste à envoyer au broyeur sur ce qu'il reste à produire, une fois servies les usines qui attendent la pièce.
const share = (i, q) => { const P = plan(ph()); if (!P?.all[i]) return 0; let rest = P.all[i], sunk = 0, need = 0; for (const p of saved()) { const c = compute(p, S.set); need += (c.tot.raw[i] || 0) - (c.tot.make[i] || 0); for (const n of p.nodes) { if (n.k === 'r') rest -= c.st[n.id].make[i] || 0; if (n.k === 'sink' && n.item === i) sunk += c.st[n.id].got[i] || 0; } } return Math.max(0, Math.min(1, (P.net[i] - sunk || 0) / Math.max(rest, q), 1 - Math.max(0, need) / q)); };
let aim = null; for (const [a, f] of Object.entries({ quick: d => ({ i: d.i, s: i => share(i, +d.q) }), 't-line': d => ({ i: d.i, s: () => 1 }), 't-phase': () => ({ s: () => 1 }) })) { const was = A[a]; A[a] = (d, ...r) => { aim = N.on() ? f(d) : null; return was(d, ...r); }; }
App.grind = (T, goals) => { const a = aim; aim = null; if (a && N.on() && (!a.i || a.i in goals)) grind(T, a.s); };

// ---- Compteur de coupons : toutes les usines enregistrées de la partie ----
const opened = () => S.prog.cre || !S.prog.limit || S.prog.ms.includes('2-5');
function tally() {
  const L = saved().map(p => { const t = compute(p, S.set).tot; return { p, st: App.stOf(p), pts: t.points, t }; }).sort((a, b) => b.pts - a.pts), sum = l => l.reduce((s, e) => s + e.pts, 0), net = {}, out = {};
  for (const e of L) { for (const i in e.t.make) if (i !== 'Power') { net[i] = (net[i] || 0) + e.t.make[i]; out[i] = (out[i] || 0) + e.t.make[i]; } for (const i in e.t.raw) if (!(i in RAW)) net[i] = (net[i] || 0) - e.t.raw[i]; }
  // ce que l'ascenseur spatial attend pendant la phase n'est pas un surplus, sauf si le but est de tout broyer
  const want = me.goal === 'nut' || S.prog.cre ? {} : PHASES[S.prog.phase].need, free = {}; let loose = 0, lift = false; for (const i in out) if (!fluid(i) && ITEMS[i][2] > 0 && net[i] > .01 && net[i] / out[i] > .005) { if (i in want) { lift = true; continue; } free[i] = net[i] / out[i]; loose += net[i] * ITEMS[i][2]; }
  return { L, done: sum(L.filter(e => e.st === 'done')), all: sum(L), free, loose, lift };
}
const cnt = n => (LANG === 'fr' ? n < 2 : n === 1) ? _`${nf(n)} coupon` : _`${nf(n)} coupons`, after = (r, h) => couponsFor(had(), r * h * 60);
// Ce qu'il faut faire tant que rien n'est broyé
const zero = T => !opened() ? _`Le broyeur A.W.E.S.O.M.E. se débloque au palier 2, avec le jalon « ${esc(tr('Resource Sink Bonus Program'))} ».` : T.loose > 0 ? _`Vos usines livrent des pièces qu’aucune autre usine n’attend. Reliées à un broyeur, elles rapporteraient ${nf(Math.round(T.loose))} points/min.` : _`Reliez un surplus de pièces à un broyeur A.W.E.S.O.M.E. : chaque pièce rapporte des points, et les points deviennent des coupons.`;
N.coup = () => {
  const T = tally(), r = T.done || T.all; return `<button class="cpn" data-act="coup">${svg(COUPON)}<span><small>${_`Coupons A.W.E.S.O.M.E.`}</small>${r ? `<b>${cnt(after(r, 10))}</b><span>${T.done ? _`en 10 h de production, à ${nf(Math.round(T.done))} points/min` : _`en 10 h, une fois vos projets bâtis (${nf(Math.round(T.all))} points/min)`}</span>${T.done && T.all > T.done * 1.001 ? `<span class="pl">${_`Avec vos projets : ${cnt(after(T.all, 10))}`}</span>` : ''}` : `<b>${cnt(0)}</b><span>${zero(T)}</span>`}</span><em>${_`Détail et graphique`} ›</em></button>`;
};
N.tile = () => { const T = tally(), r = T.done || T.all; return `<button data-act="coup" class="cpt"><small>${_`Coupons A.W.E.S.O.M.E.`}</small><b>${svg(COUPON)}${nf(r ? after(r, 10) : 0)}</b><small>${r ? T.done ? _`en 10 h de production` : _`en 10 h, projets bâtis` : opened() ? _`Aucun broyeur relié` : _`Broyeur : palier 2`}</small></button>`; };

// Courbes : une couleur et un repère par entité, jamais selon le rang.
const curves = T => { const P = me.goal === 'nut' && plan(ph()); return [['s1', _`Usines terminées`, T.done], ['s2', _`Avec vos projets`, T.all > T.done * 1.001 ? T.all : 0], ['s3', _`Planète entière`, P ? P.points : 0]].filter(c => c[2] > 0).map(([k, t, r]) => ({ k, t, r, at: n => couponSum(had(), n - had()) / r / 60, n: h => had() + couponsFor(had(), r * h * 60) })); };
const MK = { s1: (x, y) => `<circle cx="${x}" cy="${y}" r="5"/>`, s2: (x, y) => `<path d="M${x - 5} ${y - 5}h10v10h-10z"/>`, s3: (x, y) => `<path d="M${x} ${y - 6.5}l6.500 6.500-6.500 6.500-6.500-6.500z"/>` };
let span = null; const spanOf = () => span ?? (me.goal === 'nut' ? '' : '100'), spans = () => [['', _`${goalN()} statues`], ['10', '10 h'], ['100', '100 h'], ['1000', _`${nf(1000)} h`]];
const nice = (max, n) => { const r = max / n, e = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k >= r); return Array.from({ length: Math.floor(max / s + 1e-9) + 1 }, (_x, k) => k * s); };
const short = v => v >= 1e6 ? nf(v / 1e6) + ' M' : v >= 1e4 ? nf(v / 1e3) + ' k' : nf(v);
// Rang de coupon de la k-ième statue
const rank = k => had() - held() + k * NUTC;
function draw() {
  const el = $('#cgr'); if (!el) return; const C = curves(tally()), W = Math.max(280, el.clientWidth), H = innerHeight < 520 ? 200 : W < 520 ? 250 : 310, best = C.reduce((a, c) => c.r > a.r ? c : a), X = spanOf() ? +spanOf() : Math.max(best.at(rank(goalN())) * 1.03, .1);
  const Y = Math.max(1, ...C.map(c => c.n(X))) * 1.1, y0 = had(), l = 46, r = 14, t = 26, b = 34, x = h => l + (W - l - r) * h / X, y = n => t + (H - t - b) * (1 - (n - y0) / (Y - y0 || 1)), f1 = v => Math.round(v * 10) / 10;
  const paths = C.map(c => { const end = c.n(X), m = Math.min(220, end - y0), P = [[0, y0]]; for (let k = 1; k <= m; k++) { const n = y0 + Math.round((end - y0) * k / m); if (m < 40) P.push([c.at(n), n - 1]); P.push([c.at(n), n]); } if (end > y0) P.push([X, m < 40 ? end : end + (X - c.at(end)) / (c.at(end + 1) - c.at(end) || 1)]); else P.push([X, end]); return `<path class="ln ${c.k}" d="M${P.map(([h, n]) => f1(x(h)) + ' ' + f1(y(n))).join('L')}"/>`; }).join('');
  // statues : une icône à chaque multiple du prix, éclaircies si elles se touchent
  hits = []; let glyph = ''; const put = [], near = (px, py, d) => put.some(q => Math.abs(q[0] - px) < d && Math.abs(q[1] - py) < 26); for (const c of [...C].reverse()) { const last = Math.floor((c.n(X) - rank(0)) / NUTC); for (let k = Math.max(1, Math.ceil((y0 - rank(0) + 1) / NUTC)); k <= Math.min(last, spanOf() ? 500 : goalN()); k++) { const h = c.at(rank(k)), px = x(h), py = y(rank(k)); hits.push({ c, k, h, px, py }); if (near(px, py, 15)) { glyph += `<circle class="dt ${c.k}" cx="${f1(px)}" cy="${f1(py)}" r="2"/>`; continue; } const lab = !near(px, py, 24); put.push([px, py]); glyph += `<g class="st0 ${c.k}" transform="translate(${f1(px - 9)} ${f1(py - 20)}) scale(.75)"><path class="bg" d="M4 0h16v24H4z"/><path d="${NUTICON}"/></g>${lab ? `<text class="no" x="${f1(px)}" y="${f1(py - 23)}">${k}</text>` : ''}`; } }
  const first = rank(1), ref = first < Y && first > y0 ? [`<path class="rf" d="M${l} ${f1(y(first))}H${W - r}"/>`, `<text class="rt" x="${W - r - 14}" y="${f1(y(first)) + (y(first) < 40 ? 15 : -6)}">${had() ? _`Prochaine statue : encore ${nf(NUTC - held())} coupons` : _`1re statue : ${nf(NUTC)} coupons`}</text>`] : ['', ''];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" tabindex="0" role="img" aria-label="${_`Coupons obtenus selon les heures de production. Mêmes chiffres dans les tableaux ci-dessous.`}">${nice(Y, 4).filter(v => v >= y0).map(v => `<path class="gd" d="M${l} ${f1(y(v))}H${W - r}"/><text x="${l - 7}" y="${f1(y(v)) + 4}" text-anchor="end">${short(v)}</text>`).join('')}${nice(X, W < 520 ? 4 : 7).map(v => `<text x="${f1(x(v))}" y="${H - 14}" text-anchor="${x(v) > W - 30 ? 'end' : 'middle'}">${short(v)}</text>`).join('')}<text x="${l - 40}" y="13">${_`Coupons obtenus`}</text><text x="${W - r}" y="${H - 1}" text-anchor="end">${_`Heures de production`}</text>${ref[0]}${paths}${glyph}${ref[1]}${C.map(c => `<g class="mk ${c.k}">${MK[c.k](f1(x(X)) - 5, f1(y(c.n(X))))}</g>`).join('')}<path class="cx" d="" /></svg><div class="ctt" hidden></div>`;
  // lecture au doigt, à la souris ou aux flèches
  const s = el.firstElementChild, tip = el.lastElementChild, cx = s.querySelector('.cx'); let at = X / 2;
  const show = (px, py) => {
    const h0 = hits.filter(h => Math.abs(h.px - px) < 12 && (py == null || Math.abs(h.py - 10 - py) < 24)).sort((a, b) => Math.abs(a.px - px) - Math.abs(b.px - px))[0], h = at = h0 ? h0.h : Math.max(0, Math.min(X, (px - l) / (W - l - r) * X)), q = x(h); cx.setAttribute('d', `M${q} ${t}V${H - b}`);
    tip.innerHTML = `<b>${h0 ? `${svg(NUTICON)}${_`Statue ${h0.k}`} · ` : ''}${_`après ${hrs(h)}`}</b>${C.map(c => `<span><i class="${c.k}"></i><b>${nf(h0 && h0.c === c ? rank(h0.k) : c.n(h))}</b> ${c.t}</span>`).join('')}`; tip.hidden = false; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, q > W / 2 ? q - tip.offsetWidth - 12 : q + 12)) + 'px';
  };
  const hide = () => { tip.hidden = true; cx.setAttribute('d', ''); }, ev = e => { const q = s.getBoundingClientRect(); show(e.clientX - q.left, e.clientY - q.top); };
  s.onpointermove = s.onpointerdown = ev; s.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); }; s.onfocus = () => { if (s.matches(':focus-visible')) show(x(at)); }; s.onblur = hide;
  s.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); show(Math.max(l, Math.min(W - r, x(at) + d * (e.shiftKey ? 40 : 10)))); };
}
let hits = [];
const num = (id, v, t, d) => `<label class="nfl"><span>${t}<small>${d}</small></span><input id="${id}" inputmode="numeric" value="${v}"></label>`;
let sure = false; const loose = T => T.L.filter(({ p }) => p.nodes.some(n => n.k === 'out' && T.free[n.item])); // relier touche plusieurs usines : on confirme
function sheet() {
  const T = tally(), C = curves(T), n = goalN(), next = r => couponAt(had() + 1) / r / 60, big_ = n > 24 ? [...Array(10).keys()].map(k => k + 1).concat(Array.from({ length: 10 }, (_x, k) => Math.round(10 + (n - 10) * (k + 1) / 10))) : Array.from({ length: n }, (_x, k) => k + 1), L = [...new Set(big_)].filter(k => rank(k) > had());
  const tb = (head, rows) => `<div class="ctw"><table class="ctb"><thead><tr><th>${head}</th>${C.map(c => `<th><i class="${c.k}"></i>${c.t}</th>`).join('')}</tr></thead><tbody>${rows.map(([h, f, cls = '']) => `<tr class="${cls}"><th>${h}</th>${C.map(c => `<td>${f(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  App.open(_`Coupons A.W.E.S.O.M.E.`, `${T.L.length || C.length ? '' : `<p>${_`Aucune usine enregistrée : 0 coupon.`}</p>`}${T.all ? '' : `<div class="warn"><b>${cnt(0)}</b><p>${zero(T)}</p></div>`}
  ${T.loose > 0 && T.all ? `<p class="nt">${_`Surplus qu’aucune autre usine n’attend : ${nf(Math.round(T.loose))} points/min de plus s’il était broyé.`}</p>` : ''}${T.loose > 0 && opened() ? `<button class="bt wide" data-act="coup-link">${sure ? _`Toucher encore pour relier ${loose(T).length} usines` : _`Relier ces surplus à un broyeur`}</button>${T.lift ? `<p class="nt">${_`Les pièces que l’ascenseur spatial attend pour cette phase n’en font pas partie.`}</p>` : ''}` : ''}
  ${C.length ? `<h3>${_`Les coupons coûtent de plus en plus cher`}</h3><div class="ctlr">${seg('coup-x', spans(), spanOf())}</div><div class="clg">${C.map(c => `<span><svg viewBox="0 0 26 14" class="mk ${c.k}" aria-hidden="true"><path class="ln ${c.k}" d="M0 7h26"/>${MK[c.k](13, 7)}</svg>${c.t} · ${nf(Math.round(c.r))} ${_`points/min`}</span>`).join('')}</div><div id="cgr"></div>` : ''}
  <div class="nst"><span><b>${_`Statues de l’écrou d’or à collectionner`}</b><small>${_`${nf(NUTC)} coupons chacune`}</small></span><span class="st"><button data-act="nut-n" data-d="-1" aria-label="${_`Moins`}">−</button><input id="nutn" inputmode="numeric" value="${n}" aria-label="${_`Statues de l’écrou d’or à collectionner`}"><button data-act="nut-n" data-d="1" aria-label="${_`Plus`}">+</button></span></div>
  ${num('nutc', had(), _`Coupons déjà obtenus`, _`Depuis le début de la partie. Ils fixent le prix du prochain : ${nf(couponAt(had() + 1))} points.`)}${had() ? num('nutk', held(), _`Dont encore en poche`, _`Pas encore dépensés à la boutique.`) : ''}
  ${C.length ? tb(_`Nouveaux coupons`, [1, 10, 100, 1000].map(h => [_`Après ${nf(h)} h`, c => nf(c.n(h) - had())]).concat([[_`Prochain coupon`, c => next(c.r) * 3600 < 1 ? '< 1 s' : next(c.r) < 1 / 60 ? _`${nf(Math.ceil(next(c.r) * 3600))} s` : hrs(next(c.r))]])) + `<h3>${_`Statues, une par une`}</h3>` + tb(_`Heures de production`, L.map(k => [_`Statue ${k}`, c => hrs(c.at(rank(k))) + yrs(c.at(rank(k)))])) : ''}
  ${T.all ? `<h3>${_`Points par usine`}</h3>${(L => L.slice(0, 8).join('') + (L.length > 8 ? `<details data-n="pts" ${openD.has('pts') ? 'open' : ''}><summary>${_`Voir les autres usines (${L.length - 8})`}</summary>${L.slice(8).join('')}</details>` : ''))(T.L.filter(e => e.pts > 0).map(e => `<button class="li" data-act="b-open" data-v="${e.p.id}"><span class="pic">${App.thumb(e.p)}</span><div><b>${esc(e.p.name)}</b><small>${App.ST()[e.st][0]}</small></div><em>${nf(Math.round(e.pts))} ${_`points/min`}</em></button>`))}${T.L.some(e => !e.pts) ? `<p class="nt">${_`Usines sans broyeur : ${T.L.filter(e => !e.pts).length}.`}</p>` : ''}` : ''}
  <p class="nt">${_`Prix exact du n-ième coupon : 500 points pour les trois premiers, puis 250 × (⌈n ÷ 3⌉ − 1)² + 1 000, avec un plafond de ${nf(couponAt(2998))} points à partir du 2 998e. Les capsules d’ADN ont leur propre compteur et ne sont pas comptées ici.`}</p>`, '', 'coup');
  $('#sheet').classList.add('wide'); if (C.length) draw();
}
Object.assign(A, {
  coup: () => { sure = false; sheet(); }, 'coup-x': d => { span = d.v; sheet(); }, 'nut-n': d => { me.nutn = Math.max(1, Math.min(9999, goalN() + +d.d)); local(); sheet(); },
  'coup-link': () => { const T = tally(); if (!sure) { sure = true; return sheet(); } sure = false; let n = 0, man = 0; for (const { p } of T.L) { if (p.man) { if (p.nodes.some(x => x.k === 'out' && T.free[x.item])) man++; continue; } const tidyed = p.eq || neat(p), k = grind(p, i => T.free[i] || 0); if (k) { n += k; if (tidyed) tidy(p); App.keep(p); } } App.render(); sheet(); toast(_`Surplus reliés à un broyeur : ${n}.` + (man ? ' ' + _`Les usines manuelles se relient à la main.` : '')); },
});
document.addEventListener('change', e => { const k = { nutc: 'nut', nutk: 'nutk', nutn: 'nutn' }[e.target.id]; if (!k) return; const v = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; me[k] = k === 'nutn' ? Math.max(1, Math.min(9999, v)) : Math.min(99999, v); local(); if (App.sheetName() === 'coup') sheet(); });
addEventListener('resize', () => { if (App.sheetName() === 'coup' && $('#cgr')) draw(); });

// ---- Encadré du but ----
N.box = () => {
  if (me.goal !== 'nut') return ''; const p = ph(), P = plan(p); if (!P) return ''; const T = tally(), w = v => Math.min(100, v / P.points * 100), h = n => toStatue(n) / P.points / 60, n = goalN(), use = {};
  for (const e of T.L) for (const i in e.t.raw) if (P.cap[i] && P.raw[i]) use[i] = (use[i] || 0) + e.t.raw[i]; const R = Object.keys(P.raw), share = R.reduce((s, r) => s + Math.min(1, (use[r] || 0) / P.cap[r]), 0) / R.length, over = R.filter(r => use[r] > P.cap[r] * 1.01), idle = Object.keys(P.cap).filter(r => !P.raw[r]), rest = R.filter(r => P.raw[r] < P.cap[r] * .98);
  const t = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`, fold = (k, s, b) => `<details data-n="${k}" ${openD.has(k) ? 'open' : ''}><summary>${s}</summary>${b}</details>`;
  return `<section class="nutb"><header>${svg(NUTICON)}<div><h2>${_`Écrou d’or`}</h2><p>${S.prog.cre ? _`Toutes les pièces, ${filons(P)} filons, ${big(P.points)} points/min.` : _`Toutes les pièces de la phase ${p + 1}, ${filons(P)} filons, ${big(P.points)} points/min.`}</p></div></header>
  <div class="nbr" role="img" aria-label="${App.pcs(nf(w(T.all)))}"><i style="width:${w(T.all)}%"></i><u style="width:${w(T.done)}%"></u></div><div class="nky"><span class="b">${_`Construit : ${nf(Math.round(T.done))} points/min`}</span><span>${_`Prévu : ${nf(Math.round(T.all))} points/min`}</span></div>
  <div class="kp">${t(pct(share), _`de la planète exploités`)}${t(hrs(h(1)), _`première statue, à plein régime`)}${n < 2 ? '' : t(hrs(h(n)) + yrs(h(n)), _`vos ${n} statues, à plein régime`)}</div>
  <p>${T.done > 0 ? _`Au rythme construit, première statue après ${hrs(toStatue(1) / T.done / 60) + yrs(toStatue(1) / T.done / 60)}.` : _`Au rythme construit, première statue : jamais. FICSIT encourage un rythme supérieur à jamais.`}</p>${over.length ? `<p class="wr">${_`Prévu au-delà de la planète : ${over.map(r => `${esc(name(r))} ${pct(use[r] / P.cap[r])}`).join(', ')}. Elle n’en contient pas plus.`}</p>` : ''}
  <button class="bt wide" data-act="coup">${_`Voir le graphique et choisir le nombre de statues`}</button>
  ${fold('raw', _`Part de chaque minerai`, `<div class="nrs">${R.sort((a, b) => P.raw[b] / P.cap[b] - P.raw[a] / P.cap[a]).map(r => { const x = Math.min(1, P.raw[r] / P.cap[r]); return `<div>${icon(r)}<span>${esc(name(r))}</span><span class="bar"><i style="width:${x * 100}%"></i></span><b>${pct(Math.round(x * 1000) / 1000)}</b></div>`; }).join('')}</div>${rest.length ? `<p class="nt">${_`Reste en partie dans le sol : ${rest.map(r => esc(name(r))).join(', ')}. Les pièces qui s’en servent attendent d’autres minerais, déjà épuisés.`}</p>` : ''}${idle.length ? `<p class="nt">${_`Pas encore utile à cette phase : ${idle.map(r => esc(name(r))).join(', ')}.`}</p>` : ''}`)}
  ${fold('all', _`Production de chaque pièce`, `<div class="ctw"><table class="ctb"><thead><tr><th>${_`Pièce`}</th><th>${_`Total/min`}</th><th>${_`Au broyeur/min`}</th></tr></thead><tbody>${Object.keys(P.all).sort((a, b) => ord(a) - ord(b)).map(i => `<tr><th>${icon(i)}${esc(name(i))}</th><td>${nf(P.all[i])}</td><td>${nf(P.net[i] || 0)}</td></tr>`).join('')}</tbody></table></div><p class="nt">${_`Mêmes proportions qu’une usine normale de la phase, agrandies jusqu’à épuisement des filons. Une pièce ne prend jamais plus de 3 fois sa part.`}</p>`)}
  <p class="nt">${_`Courant à prévoir : ${mw(P.mw)}, non compris dans ce plan.`}${p ? '' : ' ' + _`À la biomasse, cela fait ${nf(Math.ceil(P.mw / RATE.Gen_Biofuel.out.Power))} brûleurs à remplir à la main. Bon courage.`}</p></section>`;
};
const openD = new Set(), ORD = LINES.flat(), ord = i => { const k = ORD.indexOf(i); return k < 0 ? 999 : k; };
document.addEventListener('toggle', e => { const k = e.target.dataset?.n; if (k) e.target.open ? openD.add(k) : openD.delete(k); }, true);
}
