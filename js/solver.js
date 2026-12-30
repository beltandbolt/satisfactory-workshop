// Moteur de calcul : programmation linéaire (simplexe lexicographique).
// 1) maximise l'objectif, 2) à objectif égal, ramasse le moins possible à la main, 3) puis minimise ressources rares, machines et fluides perdus.
const RAW = { OreIron: 1, Stone: 1.3, Coal: 2.2, OreCopper: 2.5, RawQuartz: 6.8, OreGold: 6.1, LiquidOil: 7.3, Sulfur: 8.5, OreBauxite: 7.5, NitrogenGas: 7.7, SAM: 9, OreUranium: 44, Water: .002 };
// Se récolte seulement à la main. Le chiffre est l'effort par unité, compté à part des ressources. Pour une biomasse : bois .2, feuilles .22, mycélium .5, restes .6. Pour un éclat : limace bleue 30, jaune 35, violette 40.
const HAND = { Leaves: .11, Wood: 1, Mycelia: 5, Crystal: 30, Crystal_mk2: 70, Crystal_mk3: 200, HogParts: 60, SpitterParts: 61, StingerParts: 62, HatcherParts: 63 }, NATURE = Object.keys(HAND);
// Recettes qui évitent la récolte : écartées quand on demande la voie manuelle (hand: true).
const BYPASS = ['Alternate_PolyesterFabric', 'SyntheticPowerShard', 'Alternate_IonizedFuel_Dark'];
// Réacteurs dont les déchets nourrissent le combustible suivant.
const BURN = { Gen_PlutoniumFuelRod: ['NuclearWaste', 'NonFissibleUranium', 'PlutoniumPellet', 'PlutoniumCell', 'PlutoniumFuelRod'] }; BURN.Gen_FicsoniumFuelRod = [...BURN.Gen_PlutoniumFuelRod, 'PlutoniumWaste', 'Ficsonium', 'FicsoniumFuelRod']; // ce qu'il est interdit de laisser de côté : tout doit être brûlé
const FEED = { Gen_PlutoniumFuelRod: ['Gen_NuclearFuelRod'], Gen_FicsoniumFuelRod: ['Gen_NuclearFuelRod', 'Gen_PlutoniumFuelRod'] };

// Débits par minute à 100 % pour une machine.
const RATE = {};
for (const id in RECIPES) {
  const [name, m, t, alt, mw, i, o] = RECIPES[id], k = 60 / t, per = x => Object.fromEntries(Object.entries(x).map(([a, q]) => [a, q * k]));
  RATE[id] = { id, name, m, alt: !!alt, mw, in: per(i), out: per(o), gen: id.startsWith('Gen_') };
}
// Une recette qui rend une partie de ce qu'elle consomme (eau, acide) se recircule elle-même : on raisonne en net.
for (const r of Object.values(RATE)) {
  r.loop = {}; r.netIn = { ...r.in }; r.netOut = { ...r.out };
  for (const i in r.in) if (i in r.out) { const q = r.loop[i] = Math.min(r.in[i], r.out[i]); r.netIn[i] -= q; r.netOut[i] -= q; if (r.netIn[i] < 1e-9) delete r.netIn[i]; if (r.netOut[i] < 1e-9) delete r.netOut[i]; }
}
// Le convertisseur qui transforme un minerai en un autre est exclu du calcul automatique (utilisable à la main).
const oreSwap = r => r.m === 'Converter' && Object.keys(r.out).some(i => i in RAW);

// Mise à l'échelle des lignes et colonnes : les débits vont de 0,1 à 5000, le simplexe a besoin de valeurs proches de 1. Seules les cases non nulles (environ 3 %) sont visitées.
function simplex(cs, A, b, slack2) {
  const m = A.length, n = cs[0].length, R = new Float64Array(m).fill(1), C = new Float64Array(n).fill(1);
  const row = A.map(() => []), col = Array.from({ length: n }, () => []); A.forEach((a, i) => { for (let j = 0; j < n; j++) if (a[j]) { const e = [i, j, Math.abs(a[j])]; row[i].push(e); col[j].push(e); } });
  const even = (L, X) => L.forEach((l, x) => { let lo = Infinity, hi = 0; for (const e of l) { const v = e[2] * R[e[0]] * C[e[1]]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi) X[x] /= Math.sqrt(lo * hi); });
  for (let k = 0; k < 4; k++) { even(row, R); even(col, C); }
  const x = pivot(cs.map(c => Array.from(c, (v, j) => v * C[j])), A.map((r, i) => r.map((v, j) => v * R[i] * C[j])), b.map((v, i) => v * R[i]), slack2.map((v, i) => v / R[i]));
  return x && x.map((v, j) => j < n ? v * C[j] : v / R[j - n]);
}

// cs : objectifs par ordre de priorité ; slack2 ne pèse que sur le dernier.
function pivot(cs, A, b, slack2) {
  const m = A.length, n = cs[0].length, w = n + m + 1, E = 1e-7;
  const T = A.map((r, i) => { const t = new Float64Array(w); t.set(r); t[n + i] = 1; t[w - 1] = b[i]; return t; });
  const Z = cs.map(c => { const z = new Float64Array(w); z.set(c); return z; }), z2 = Z[Z.length - 1], B = A.map((_, i) => n + i);
  for (let i = 0; i < m; i++) if (slack2[i]) for (let j = 0; j < n; j++) z2[j] -= slack2[i] * T[i][j];
  let stall = 0;
  for (let stage = 0; stage < Z.length; stage++) {
    for (let it = 0; it < 8000; it++) {
      const z = Z[stage];
      let e = -1, best = 1e-8;
      for (let j = 0; j < w - 1; j++) {
        if (!(z[j] > best)) continue; let held = false; for (let k = 0; k < stage && !held; k++) held = Math.abs(Z[k][j]) > 1e-8; // un objectif plus important ne bouge plus
        if (!held) { e = j; if (stall > 40) break; best = z[j]; }
      }
      if (e < 0) break;
      let l = -1, r = Infinity;
      for (let i = 0; i < m; i++) if (T[i][e] > E) {
        const q = T[i][w - 1] / T[i][e];
        // à égalité : règle de Bland si le calcul piétine, sinon le plus grand pivot (stabilité)
        if (q < r - 1e-10 || (q < r + 1e-10 && l >= 0 && (stall > 40 ? B[i] < B[l] : T[i][e] > T[l][e]))) { r = Math.min(q, r); l = i; }
      }
      if (l < 0) return null; // non borné
      stall = r < 1e-10 ? stall + 1 : 0;
      const p = T[l], v = p[e];
      const nz = []; for (let j = 0; j < w; j++) if (p[j]) { p[j] /= v; nz.push(j); }
      const sub = t => { const f = t[e]; if (f) { for (const j of nz) { t[j] -= f * p[j]; if (t[j] < 1e-12 && t[j] > -1e-12) t[j] = 0; } t[e] = 0; } };
      for (let i = 0; i < m; i++) if (i !== l) sub(T[i]);
      Z.forEach(sub); B[l] = e;
    }
  }
  const x = new Float64Array(w - 1);
  B.forEach((j, i) => x[j] = Math.max(0, T[i][w - 1]));
  return x;
}

/* solve({goals:{item:débit}, max, have:{item:limite}, only, alts:Set|'all', burn, locked:Set, gens:Set, noRaw:Set, free:{item:débit}, allow:Set, external:Set, hand:false = rien à récolter à la main, hand:true = voie manuelle de préférence, pins:{pièce:recette} = recettes imposées, cap:{ressource:limite} = ce que la carte entière peut donner,
   net:{ressource:MW par unité} = courant net : machines et extraction payées, tous les réacteurs comptent, les déchets recyclables sont tous brûlés})
   goals + max=false : atteindre ces débits (t ≤ 1 = part atteinte). max=true : maximiser.
   Réponse : {ok, t, recipes, raw, reuse, surplus, prime:[pièces à déposer une seule fois pour démarrer]} ou {ok:false, why:'unbounded'|'impossible'}. cost et effort : usage interne. */
function solve(q) {
  const s = solve1(q); if (!q.pins || !s.ok) return s;
  // Une recette imposée a pu être évitée grâce à un sous-produit : on écarte alors aussi ce sous-produit, si l'usine reste possible.
  const made = new Set(Object.keys(s.recipes).flatMap(r => Object.keys(RATE[r].netOut))), dodge = Object.keys(q.pins).filter(i => made.has(i) && !(q.pins[i] in s.recipes)); if (!dodge.length) return s;
  const t = solve1({ ...q, locked: new Set([...(q.locked || []), ...Object.values(RATE).filter(r => dodge.some(i => i in r.netOut && q.pins[i] !== r.id)).map(r => r.id)]) });
  return t.ok && (q.max || t.t > s.t * .999) ? t : s;
}
const mainOf = r => Object.keys(r.out)[0]; // la pièce qu'une recette sert à faire ; le reste est un sous-produit
function solve1(q) {
  const s = q.allow || q.external ? solve2(q) : q.max && !q.only ? most(q) : simple(q);
  if (s.ok) { s.prime = primeOf(s); delete s.how; }
  return s;
}
// Poids d'une machine face au minerai, du plus léger au plus lourd : [par machine, par MW]. On garde le plus lourd qui ne coûte presque pas de minerai en plus.
const EFFORT = [[.2, .01], [1, .03], [2, .055], [4, .11], [10, .25]], SPARE = 1.05, TINY = .02;
const ores = s => Object.entries(s.raw).reduce((a, [i, v]) => a + (RAW[i] || 0) * v, 0);
const burnt = s => Object.entries(s.recipes).reduce((a, [r, v]) => a + (RATE[r].out.Power || 0) * v, 0); // ce qu'on a demandé de brûler doit rester brûlé
const jams = s => Object.keys(s.surplus).some(i => ITEMS[i][1]);
const nearly = (a, s, spare = SPARE) => a.ok && a.t >= s.t * (1 - 1e-6) && ores(a) <= ores(s) * spare + 1e-6 && a.effort <= s.effort * (1 + 1e-6) + 1e-6 && burnt(a) >= burnt(s) * .999 && (jams(s) || !jams(a));
// Débit voulu : sans fluide coincé si c'est possible, puis avec le moins de machines pour presque le même minerai, puis sans machines microscopiques.
function simple(q, small = true) {
  let s = solve2(q), how = q; if (!s.ok) return s;
  if (jams(s)) { const d = solve2({ ...q, dry: true }); if (d.ok && (q.max || d.t >= s.t * .999)) { s = d; how = { ...q, dry: true }; } }
  const base = s; for (let k = EFFORT.length; --k;) { const h = { ...how, effort: EFFORT[k] }, a = solve2(h); if (nearly(a, base) && bulk(a) < bulk(base)) { s = a; how = h; break; } }
  // Une machine à 1 % ne vaut pas sa place : on s'en passe si chaque bâtiment évité coûte moins de 6 minerais par minute. Toutes d'un coup, sinon une par une.
  if (small) for (let k = 0; k < 3; k++) {
    const T = tiny(s).filter(free_(q)); let won = false;
    for (const b of T.length > 1 ? [T, ...T.slice(0, 4).map(r => [r])] : T.map(r => [r])) { const h = without(how, b), a = solve2(h); if (nearly(a, base, 1.15) && heads(a) < heads(s) && ores(a) - ores(s) <= 6 * (heads(s) - heads(a))) { s = a; how = h; won = true; break; } }
    if (!won) break;
  }
  s.how = how; return s;
}
const heads = s => Object.values(s.recipes).reduce((a, v) => a + Math.max(1, Math.ceil(v - 1e-3)), 0), bulk = s => Object.entries(s.recipes).reduce((a, [r, v]) => a + v * (1 + RATE[r].mw / 40), 0);
const free_ = q => r => !q.pins || !Object.values(q.pins).includes(r); // une recette imposée ne se retire pas
const tiny = s => Object.keys(s.recipes).filter(r => s.recipes[r] < TINY && !RATE[r].gen).sort((a, b) => s.recipes[a] - s.recipes[b]), without = (how, L) => ({ ...how, ban: new Set([...(how.ban || []), ...L]) });
/* Maximum. Les ressources non citées sont illimitées mais gardent leur prix : une unité de plus ne compte que si elle coûte moins cher que sans les ressources citées.
   On ne dépense donc jamais une montagne de bauxite pour étirer un peu de fer. */
function most(q) {
  const cite = Object.keys(q.have || {}), rate = have => ({ ...q, max: false, have });
  // La voie normale qui se sert de ce qui est cité, poussée jusqu'au bout.
  const along = d => { if (!d.ok) return d; const allow = new Set(Object.keys(d.recipes)), a = solve2({ ...q, allow, dry: !jams(d) }); return a.ok || a.why === 'unbounded' ? a : solve2({ ...q, allow }); };
  const direct = () => along(simple(rate(Object.fromEntries(cite.map(i => [i, Infinity]))), false));
  // Cueillette citée : elle n'a pas de prix en minerai. Courant : on veut brûler ce qu'on a, pas monter une filière de carburant autour.
  let first = null; if ('Power' in q.goals || cite.some(i => i in HAND)) { first = direct(); if (first.ok || cite.some(i => i in HAND)) return first; }
  const n = simple(rate({}), false); if (!n.ok) return first || direct();
  const run = how => { const v = solve2({ ...how, max: false, have: {} }); return v.ok ? solve2({ ...how, max: true, have: q.have, dry: how.dry || !jams(v), worth: [v.cost * .9999, v.effort] }) : v; };
  let how = n.how, s = run(how); if (s.ok && how.effort && ores(s) / s.t > ores(n) * 1.1) { how = { ...how, effort: EFFORT[0] }; s = run(how); } // des machines en moins, mais pas au prix de beaucoup de minerai
  if (!s.ok || s.t < 1e-6) return cite.some(i => n.raw[i]) ? along(n) : first || direct();
  const T = tiny(s).filter(free_(q)), a = T.length && run(without(how, T)); return a.ok && heads(a) < heads(s) && a.t > s.t * .97 && ores(a) / a.t <= ores(s) / s.t * SPARE ? a : s;
}
function solve2(q) {
  // Passe 1 : seconds membres légèrement perturbés (évite de piétiner). Passe 2 : calcul exact, réduit aux recettes retenues.
  const a = solveCore(q, true);
  if (!a.ok) return a;
  // Une vraie réponse bute toujours sur quelque chose : le débit voulu ou un stock. Sinon ce n'est qu'un reflet de la perturbation, inutile de le vérifier longuement.
  const full = (lim, use) => Object.entries(lim || {}).some(([i, v]) => v > 0 && v < Infinity && (use[i] || 0) > v / 2);
  if (!(!q.max && a.t > .999) && !full(q.have, a.raw) && !full(q.cap, a.raw) && !full(q.free, a.reuse)) return { ok: false, why: 'impossible' };
  const f = solveCore({ ...q, allow: new Set(Object.keys(a.recipes)) }, false);
  if (f.ok && Math.abs(f.t - a.t) < 1e-3 * a.t) return f;
  const e = solveCore(q, false); return e.ok ? e : a;
}
/* Boucles fermées (bidons qui tournent, matière noire…) : ce qu'il faut déposer une seule fois pour que l'usine démarre à vide. [] si elle démarre seule.
   On avance depuis les apports ; tant qu'une recette reste bloquée, on amorce avec la pièce solide la plus simple qui en débloque le plus. */
function primeOf(s) {
  const ok = new Set([...Object.keys(s.raw || {}), ...Object.keys(s.reuse || {})]), out = []; let left = Object.keys(s.recipes || {}).filter(r => s.recipes[r] > 1e-5).map(r => RATE[r]);
  const run = (rs, have) => { let more = true; while (more) { more = false; rs = rs.filter(r => { if (!Object.keys(r.in).every(i => have.has(i))) return true; Object.keys(r.out).forEach(i => have.add(i)); more = true; return false; }); } return rs; };
  left = run(left, ok);
  while (left.length) {
    const made = new Set(left.flatMap(r => Object.keys(r.out))), can = [...new Set(left.flatMap(r => Object.keys(r.in)))].filter(i => !ok.has(i) && made.has(i)); if (!can.length) break;
    const best = can.map(i => [i, run(left, new Set([...ok, i])).length]).sort((a, b) => a[1] - b[1] || ITEMS[a[0]][1] - ITEMS[b[0]][1] || ITEMS[a[0]][2] - ITEMS[b[0]][2])[0][0];
    out.push(best); ok.add(best); left = run(left, ok);
  }
  return out;
}
// Tout ce qu'on peut obtenir avec ces recettes à partir de ces apports.
function reach(rs, from) {
  const ok = new Set(from); let more = true;
  while (more) { more = false; for (const r of rs) if (Object.keys(r.netIn).every(i => ok.has(i))) for (const i in r.netOut) if (!ok.has(i)) { ok.add(i); more = true; } }
  return ok;
}
function solveCore(q, fuzz) {
  const have = q.have || {}, free = q.free || {}, goals = q.goals;
  const fed = r => r.gen && q.gens && 'Power' in goals && !q.gens.has(r.id) && [...q.gens].some(g => FEED[g]?.includes(r.id)); // réacteur en amont : ses déchets servent, son courant est en plus
  const rs = Object.values(RATE).filter(r => {
    if (q.ban?.has(r.id)) return false;
    if (q.allow) return q.allow.has(r.id);
    if (q.locked && q.locked.has(r.id) || q.hand === true && BYPASS.includes(r.id)) return false;
    if (r.gen && q.gens && 'Power' in goals) return q.gens.has(r.id) || fed(r);
    if (oreSwap(r)) return false;
    if (!r.gen && q.pins && mainOf(r) in q.pins) return q.pins[mainOf(r)] === r.id;
    if (r.gen) return 'Power' in goals || r.m === 'GeneratorNuclear' || (q.burn ? r.m === 'GeneratorFuel' : r.id === 'Gen_LiquidFuel'); // un reste de carburant se brûle, il ne s'emballe pas
    return !r.alt || q.alts === 'all' || !!(q.alts && q.alts.has(r.id));
  });
  const items = [...new Set(rs.flatMap(r => [...Object.keys(r.in), ...Object.keys(r.out)]).concat(Object.keys(goals)))];
  const row = Object.fromEntries(items.map((k, i) => [k, i]));
  // colonnes : t, recettes, apports
  const sup = [];
  for (const i of items) {
    if (i === 'Power') continue;
    if (i in free) sup.push([i, free[i], 0]);
    if (i in have) sup.push([i, have[i], (RAW[i] || .1) * .1]);
    else if (q.external ? q.external.has(i) : q.noRaw && q.noRaw.has(i) ? false : (i in RAW ? (!q.only || i === 'Water') : i in HAND && !q.only && q.hand !== false)) sup.push([i, q.cap?.[i] ?? Infinity, RAW[i] || (i in HAND ? 1 : 500)]);
  }
  // Automatique d'abord : si tout se fait sans rien ramasser, la cueillette est retirée du calcul. (Un petit stock de pièces ne suffit pas à dire « automatique ».)
  const picked = s => s[0] in HAND && s[1] === Infinity && !(s[0] in have);
  if (!q.external && sup.some(picked)) { const ok = reach(rs, sup.filter(s => !picked(s) && s[1] > 0 && (q.max || s[1] === Infinity || s[0] in RAW || s[0] in HAND)).map(s => s[0])); if (Object.keys(goals).every(g => ok.has(g))) for (let k = sup.length; k--;) if (picked(sup[k])) sup.splice(k, 1); }
  const n = 1 + rs.length + sup.length, lim = sup.map((s, k) => [s, k]).filter(([s]) => s[1] < Infinity);
  const A = items.map(() => new Float64Array(n)), b = items.map((_, i) => fuzz ? 1e-6 * (1 + (i * 7919 % 101) / 101) : 0);
  const c1 = new Float64Array(n), c2 = new Float64Array(n), ch = new Float64Array(n);
  const [per, mw] = q.effort || EFFORT[0]; if (q.worth) c2[0] = q.worth[0]; c1[0] = 1;
  for (const g in goals) A[row[g]][0] = goals[g];
  rs.forEach((r, k) => {
    for (const i in r.in) A[row[i]][1 + k] += r.in[i];
    for (const i in r.out) if (i !== 'Power' || !fed(r) || q.net) A[row[i]][1 + k] -= r.out[i];
    if (q.net && 'Power' in row) A[row.Power][1 + k] += r.mw;
    c2[1 + k] = -(per + r.mw * mw + (r.m === 'Packager' ? .5 : r.gen && !q.burn && !('Power' in goals) ? 2 : 0)); // mettre en bidons est pénible : seulement si ça sert vraiment
  });
  sup.forEach(([i, , c], k) => { A[row[i]][1 + rs.length + k] = -1; if (q.net?.[i] && 'Power' in row) A[row.Power][1 + rs.length + k] += q.net[i]; c2[1 + rs.length + k] = -c; if (picked(sup[k])) ch[1 + rs.length + k] = -HAND[i]; });
  // Un surplus de fluide bloque l'usine : très pénalisé. Un surplus solide va à l'évier : à peine pénalisé, sinon des machines ne serviraient qu'à réduire le tas.
  const chain = q.net && q.gens ? [...q.gens].flatMap(g => BURN[g] || []) : [], again = i => chain.includes(i);
  const s2 = items.map(i => again(i) ? -1e4 : i === 'Power' ? (q.burn ? .01 : 0) : ITEMS[i][1] ? -200 : ITEMS[i][2] ? -.002 : -5);
  for (const [s, k] of lim) { const r = new Float64Array(n); r[1 + rs.length + k] = 1; A.push(r); b.push(s[1]); s2.push(0); }
  if (!q.max) { const r = new Float64Array(n); r[0] = 1; A.push(r); b.push(1); s2.push(0); }
  const hands = sup.some(picked), row0 = fuzz ? 1e-6 : 0;
  if (q.dry) items.forEach((i, k) => { if (i !== 'Power' && ITEMS[i][1]) { A.push(A[k].map(v => -v)); b.push(row0); s2.push(0); } }); // aucun fluide de reste
  if (q.worth && hands) { const r = ch.map(v => -v); r[0] = -q.worth[1]; A.push(r); b.push(row0); s2.push(0); } // pas plus de cueillette par pièce que la voie normale
  const x = simplex(q.worth ? [c2] : hands ? [c1, ch, c2] : [c1, c2], A, b, s2);
  if (!x) return { ok: false, why: 'unbounded' };
  if (x[0] < 1e-7) return { ok: false, why: 'impossible' };
  const dot = c => c.reduce((a, v, k) => k ? a - v * x[k] : a, 0), res = { ok: true, t: x[0], recipes: {}, raw: {}, reuse: {}, surplus: {}, cost: dot(c2) - items.reduce((a, _, k) => a + s2[k] * x[n + k], 0), effort: dot(ch) };
  rs.forEach((r, k) => { if (x[1 + k] > 1e-6) res.recipes[r.id] = x[1 + k]; });
  sup.forEach(([i, , c], k) => { const v = x[1 + rs.length + k]; if (v > 1e-5) { const o = c ? res.raw : res.reuse; o[i] = (o[i] || 0) + v; } });
  items.forEach((i, k) => { const v = x[n + k]; if (i !== 'Power' && v > 1e-4) res.surplus[i] = v; });
  return res;
}
// Ce que la demande autorise : ressources extraites, recettes débloquées et choisies.
const rawsOf = q => Object.keys(RAW).filter(i => !q.noRaw?.has(i)), allowed = q => r => !q.locked?.has(r.id) && (!r.alt || q.alts === 'all' || !!q.alts?.has(r.id));
// Toutes les pièces faisables à coup sûr, sans passer par le simplexe. Une pièce absente peut encore l'être, par une boucle à amorcer : seul solve tranche.
const possible = q => reach(Object.values(RATE).filter(r => !r.gen && !oreSwap(r) && allowed(q)(r)), [...rawsOf(q), ...NATURE]);
// Quand une réponse demande de la récolte : les recettes qui, ajoutées seules à ce qui est débloqué, rendraient tout automatique. [] si aucune.
function autoBy(q) {
  const raws = rawsOf(q), on = allowed(q), L = Object.values(RATE).filter(r => !oreSwap(r)), want = Object.keys(q.goals);
  const rs = L.filter(r => on(r) && (!r.gen || !q.gens || q.gens.has(r.id)));
  return L.filter(r => !on(r) && !r.gen).filter(r => { const ok = reach([...rs, r], raws); return want.every(g => ok.has(g)); }).map(r => r.id);
}
if (typeof module !== 'undefined') module.exports = { solve, RATE, autoBy, primeOf };
