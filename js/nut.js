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
const saved = () => S.plans.filter(p => p.saved && p.nodes.length), had = () => me.nut || 0;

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
const hrs = h => h < 1 ? _`${nf(Math.max(1, Math.round(h * 60)))} min` : h < 100 ? _`${nf(Math.round(h * 10) / 10)} h` : _`${nf(Math.round(h))} h`;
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
  proof: (i, need) => { const p = ph(), P = plan(p); if (!P) return ''; const q = N.total(p, i); return `${nf(q)}${unit(i)}${LANG === 'fr' ? ' ' : ''}${_`: la planète entière, ${nf(q / need)} fois le besoin`}<small>${_`${big(P.points)} points/min au broyeur`}</small>`; },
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
  const T = tally(), r = T.done || T.all; return `<button class="cpn" data-act="coup">${svg(COUPON)}<span><small>${_`Coupons A.W.E.S.O.M.E.`}</small>${r ? `<b>${cnt(after(r, 10))}</b><span>${T.done ? _`en 10 h de production, à ${nf(Math.round(T.done))} points/min` : _`en 10 h, une fois vos projets bâtis (${nf(Math.round(T.all))} points/min)`}</span>${T.done && T.all > T.done * 1.001 ? `<span class="pl">${_`Avec vos projets : ${cnt(after(T.all, 10))}`}</span>` : ''}` : `<b>${cnt(0)}</b><span>${zero(T)}</span>`}</span><em>${_`Détail`} ›</em></button>`;
};
N.tile = () => { const T = tally(), r = T.done || T.all; return `<button data-act="coup" class="cpt"><small>${_`Coupons A.W.E.S.O.M.E.`}</small><b>${svg(COUPON)}${nf(r ? after(r, 10) : 0)}</b><small>${r ? T.done ? _`en 10 h de production` : _`en 10 h, projets bâtis` : opened() ? _`Aucun broyeur relié` : _`Broyeur : palier 2`}</small></button>`; };

// Ce que rapportent les usines terminées, puis avec les projets, puis la planète entière
const curves = T => { const P = me.goal === 'nut' && plan(ph()); return [['s1', _`Usines terminées`, T.done], ['s2', _`Avec vos projets`, T.all > T.done * 1.001 ? T.all : 0], ['s3', _`Planète entière`, P ? P.points : 0]].filter(c => c[2] > 0).map(([k, t, r]) => ({ k, t, r, n: h => had() + couponsFor(had(), r * h * 60) })); };
const num = (id, v, t, d) => `<label class="nfl"><span>${t}<small>${d}</small></span><input id="${id}" inputmode="numeric" value="${v}"></label>`;
let sure = false; const loose = T => T.L.filter(({ p }) => p.nodes.some(n => n.k === 'out' && T.free[n.item])); // relier touche plusieurs usines : on confirme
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
  coup: () => { sure = false; sheet(); }, 
  'coup-link': () => { const T = tally(); if (!sure) { sure = true; return sheet(); } sure = false; let n = 0, man = 0; for (const { p } of T.L) { if (p.man) { if (p.nodes.some(x => x.k === 'out' && T.free[x.item])) man++; continue; } const tidyed = p.eq || neat(p), k = grind(p, i => T.free[i] || 0); if (k) { n += k; if (tidyed) tidy(p); App.keep(p); } } App.render(); sheet(); toast(_`Surplus reliés à un broyeur : ${n}.` + (man ? ' ' + _`Les usines manuelles se relient à la main.` : '')); },
});
document.addEventListener('change', e => { const k = { nutc: 'nut' }[e.target.id]; if (!k) return; const v = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; me[k] = Math.min(99999, v); local(); if (App.sheetName() === 'coup') sheet(); });

// ---- Encadré du but ----
N.box = () => {
  if (me.goal !== 'nut') return ''; const p = ph(), P = plan(p); if (!P) return ''; const T = tally(), w = v => Math.min(100, v / P.points * 100), use = {};
  for (const e of T.L) for (const i in e.t.raw) if (P.cap[i] && P.raw[i]) use[i] = (use[i] || 0) + e.t.raw[i]; const R = Object.keys(P.raw), share = R.reduce((s, r) => s + Math.min(1, (use[r] || 0) / P.cap[r]), 0) / R.length, over = R.filter(r => use[r] > P.cap[r] * 1.01), idle = Object.keys(P.cap).filter(r => !P.raw[r]), rest = R.filter(r => P.raw[r] < P.cap[r] * .98);
  const t = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`, fold = (k, s, b) => `<details data-n="${k}" ${openD.has(k) ? 'open' : ''}><summary>${s}</summary>${b}</details>`;
  return `<section class="nutb"><header>${svg(NUTICON)}<div><h2>${_`Écrou d’or`}</h2><p>${S.prog.cre ? _`Toutes les pièces, ${filons(P)} filons, ${big(P.points)} points/min.` : _`Toutes les pièces de la phase ${p + 1}, ${filons(P)} filons, ${big(P.points)} points/min.`}</p></div></header>
  <div class="nbr" role="img" aria-label="${App.pcs(nf(w(T.all)))}"><i style="width:${w(T.all)}%"></i><u style="width:${w(T.done)}%"></u></div><div class="nky"><span class="b">${_`Construit : ${nf(Math.round(T.done))} points/min`}</span><span>${_`Prévu : ${nf(Math.round(T.all))} points/min`}</span></div>
  <div class="kp">${t(pct(share), _`de la planète exploités`)}${t(mw(P.mw), _`de courant à prévoir`)}</div>
  ${over.length ? `<p class="wr">${_`Prévu au-delà de la planète : ${over.map(r => `${esc(name(r))} ${pct(use[r] / P.cap[r])}`).join(', ')}. Elle n’en contient pas plus.`}</p>` : ''}
  <button class="bt wide" data-act="coup">${_`Voir le détail des coupons`}</button>
  ${fold('raw', _`Part de chaque minerai`, `<div class="nrs">${R.sort((a, b) => P.raw[b] / P.cap[b] - P.raw[a] / P.cap[a]).map(r => { const x = Math.min(1, P.raw[r] / P.cap[r]); return `<div>${icon(r)}<span>${esc(name(r))}</span><span class="bar"><i style="width:${x * 100}%"></i></span><b>${pct(Math.round(x * 1000) / 1000)}</b></div>`; }).join('')}</div>${rest.length ? `<p class="nt">${_`Reste en partie dans le sol : ${rest.map(r => esc(name(r))).join(', ')}. Les pièces qui s’en servent attendent d’autres minerais, déjà épuisés.`}</p>` : ''}${idle.length ? `<p class="nt">${_`Pas encore utile à cette phase : ${idle.map(r => esc(name(r))).join(', ')}.`}</p>` : ''}`)}
  ${fold('all', _`Production de chaque pièce`, `<div class="ctw"><table class="ctb"><thead><tr><th>${_`Pièce`}</th><th>${_`Total/min`}</th><th>${_`Au broyeur/min`}</th></tr></thead><tbody>${Object.keys(P.all).sort((a, b) => ord(a) - ord(b)).map(i => `<tr><th>${icon(i)}${esc(name(i))}</th><td>${nf(P.all[i])}</td><td>${nf(P.net[i] || 0)}</td></tr>`).join('')}</tbody></table></div><p class="nt">${_`Mêmes proportions qu’une usine normale de la phase, agrandies jusqu’à épuisement des filons. Une pièce ne prend jamais plus de 3 fois sa part.`}</p>`)}
  <p class="nt">${_`Courant à prévoir : ${mw(P.mw)}, non compris dans ce plan.`}${p ? '' : ' ' + _`À la biomasse, cela fait ${nf(Math.ceil(P.mw / RATE.Gen_Biofuel.out.Power))} brûleurs à remplir à la main. Bon courage.`}</p></section>`;
};
const openD = new Set(), ORD = LINES.flat(), ord = i => { const k = ORD.indexOf(i); return k < 0 ? 999 : k; };
document.addEventListener('toggle', e => { const k = e.target.dataset?.n; if (k) e.target.open ? openD.add(k) : openD.delete(k); }, true);
}
