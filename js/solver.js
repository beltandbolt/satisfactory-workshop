// Moteur de calcul : programmation linéaire (simplexe lexicographique).
// 1) maximise l'objectif, 2) à objectif égal, minimise ressources rares, machines et fluides perdus.
const RAW = { OreIron: 1, Stone: 1.3, Coal: 2.2, OreCopper: 2.5, RawQuartz: 6.8, OreGold: 6.1, LiquidOil: 7.3, Sulfur: 8.5, OreBauxite: 7.5, NitrogenGas: 7.7, SAM: 9, OreUranium: 44, Water: .002 };
const NATURE = ['Wood', 'Leaves', 'Mycelia', 'HogParts', 'SpitterParts', 'HatcherParts', 'StingerParts', 'Crystal', 'Crystal_mk2', 'Crystal_mk3', 'AlienProtein'];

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

// Mise à l'échelle des lignes et colonnes : les débits vont de 0,1 à 5000, le simplexe a besoin de valeurs proches de 1.
function simplex(c1, c2, A, b, slack2) {
  const m = A.length, n = c1.length, R = new Float64Array(m).fill(1), C = new Float64Array(n).fill(1);
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < m; i++) { let lo = Infinity, hi = 0; for (let j = 0; j < n; j++) { const v = Math.abs(A[i][j] * R[i] * C[j]); if (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } if (hi) R[i] /= Math.sqrt(lo * hi); }
    for (let j = 0; j < n; j++) { let lo = Infinity, hi = 0; for (let i = 0; i < m; i++) { const v = Math.abs(A[i][j] * R[i] * C[j]); if (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } if (hi) C[j] /= Math.sqrt(lo * hi); }
  }
  const x = pivot(Array.from(c1, (v, j) => v * C[j]), Array.from(c2, (v, j) => v * C[j]), A.map((r, i) => r.map((v, j) => v * R[i] * C[j])), b.map((v, i) => v * R[i]), slack2.map((v, i) => v / R[i]));
  return x && x.map((v, j) => j < n ? v * C[j] : v / R[j - n]);
}

function pivot(c1, c2, A, b, slack2) {
  const m = A.length, n = c1.length, w = n + m + 1, E = 1e-7;
  const T = A.map((r, i) => { const t = new Float64Array(w); t.set(r); t[n + i] = 1; t[w - 1] = b[i]; return t; });
  const z1 = new Float64Array(w), z2 = new Float64Array(w), B = A.map((_, i) => n + i);
  z1.set(c1); z2.set(c2);
  for (let i = 0; i < m; i++) if (slack2[i]) for (let j = 0; j < n; j++) z2[j] -= slack2[i] * T[i][j];
  let stall = 0;
  for (let stage = 1; stage < 3; stage++) {
    for (let it = 0; it < 8000; it++) {
      const z = stage === 1 ? z1 : z2;
      let e = -1, best = 1e-8;
      for (let j = 0; j < w - 1; j++) {
        if (stage === 2 && Math.abs(z1[j]) > 1e-8) continue;
        if (z[j] > best) { e = j; if (stall > 40) break; best = z[j]; }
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
      sub(z1); sub(z2); B[l] = e;
    }
  }
  const x = new Float64Array(w - 1);
  B.forEach((j, i) => x[j] = Math.max(0, T[i][w - 1]));
  return x;
}

/* solve({goals:{item:débit}, max, have:{item:limite}, only, alts:Set|'all', burn, locked:Set, gens:Set, noRaw:Set, free:{item:débit}, allow:Set, external:Set})
   goals + max=false : atteindre ces débits (t ≤ 1 = part atteinte). max=true : maximiser. */
function solve(q) {
  // Passe 1 : seconds membres légèrement perturbés (évite de piétiner). Passe 2 : calcul exact, réduit aux recettes retenues.
  const a = solveCore(q, true);
  if (!a.ok) return a;
  const f = solveCore({ ...q, allow: new Set(Object.keys(a.recipes)) }, false);
  return f.ok && Math.abs(f.t - a.t) < 1e-3 * a.t ? f : solveCore(q, false);
}
function solveCore(q, fuzz) {
  const have = q.have || {}, free = q.free || {}, goals = q.goals;
  const rs = Object.values(RATE).filter(r => {
    if (q.allow) return q.allow.has(r.id);
    if (q.locked && q.locked.has(r.id)) return false;
    if (r.gen && q.gens && 'Power' in goals) return q.gens.has(r.id);
    if (oreSwap(r)) return false;
    if (r.gen) return 'Power' in goals || r.m === 'GeneratorNuclear' || (q.burn && r.m === 'GeneratorFuel');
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
    else if (q.external ? q.external.has(i) : q.noRaw && q.noRaw.has(i) ? false : (i in RAW ? (!q.only || i === 'Water') : NATURE.includes(i) && !q.only)) sup.push([i, Infinity, RAW[i] || 500]);
  }
  const n = 1 + rs.length + sup.length, lim = sup.map((s, k) => [s, k]).filter(([s]) => s[1] < Infinity);
  const A = items.map(() => new Float64Array(n)), b = items.map((_, i) => fuzz ? 1e-6 * (1 + (i * 7919 % 101) / 101) : 0);
  const c1 = new Float64Array(n), c2 = new Float64Array(n);
  c1[0] = 1;
  for (const g in goals) A[row[g]][0] = goals[g];
  rs.forEach((r, k) => {
    for (const i in r.in) A[row[i]][1 + k] += r.in[i];
    for (const i in r.out) A[row[i]][1 + k] -= r.out[i];
    c2[1 + k] = -(.2 + r.mw * .01);
  });
  sup.forEach(([i, , c], k) => { A[row[i]][1 + rs.length + k] = -1; c2[1 + rs.length + k] = -c; });
  // Un surplus de fluide bloque l'usine : très pénalisé. Un surplus solide va à l'évier : un peu pénalisé.
  const s2 = items.map(i => i === 'Power' ? (q.burn ? .01 : 0) : ITEMS[i][1] ? -200 : ITEMS[i][2] ? -.05 : -5);
  for (const [s, k] of lim) { const r = new Float64Array(n); r[1 + rs.length + k] = 1; A.push(r); b.push(s[1]); s2.push(0); }
  if (!q.max) { const r = new Float64Array(n); r[0] = 1; A.push(r); b.push(1); s2.push(0); }
  const x = simplex(c1, c2, A, b, s2);
  if (!x) return { ok: false, why: 'unbounded' };
  if (x[0] < 1e-7) return { ok: false, why: 'impossible' };
  const res = { ok: true, t: x[0], recipes: {}, raw: {}, reuse: {}, surplus: {} };
  rs.forEach((r, k) => { if (x[1 + k] > 1e-6) res.recipes[r.id] = x[1 + k]; });
  sup.forEach(([i, , c], k) => { const v = x[1 + rs.length + k]; if (v > 1e-5) { const o = c ? res.raw : res.reuse; o[i] = (o[i] || 0) + v; } });
  items.forEach((i, k) => { const v = x[n + k]; if (i !== 'Power' && v > 1e-4) res.surplus[i] = v; });
  return res;
}
if (typeof module !== 'undefined') module.exports = { solve, RATE };
