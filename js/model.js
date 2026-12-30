// Modèle d'usine : nœuds, liens, flux, disposition. Aucun accès au DOM.
/* nœud : {id, k:'r'|'src'|'sink'|'out', r|item, n, c, rate, x, y, done, pur}
   'r' recette (n machines à c %) · 'src' arrivée · 'sink' broyeur · 'out' livraison (rate 0 = prend tout)
   lien : {id, a, b, i} */
const BELTS = [60, 120, 270, 480, 780, 1200], PIPES = [300, 600];
const W = 3; // empreinte d'un bâtiment, en cases
const uid = () => Math.random().toString(36).slice(2, 9);
const fluid = i => i !== 'Power' && !!ITEMS[i][1];
const amount = n => n.n * n.c / 100;
const setAmount = (n, a) => { const cap = Math.max(100, n.c); n.n = Math.max(1, Math.ceil(a * 100 / cap - 1e-3)); n.c = Math.min(250, Math.max(1e-4, a / n.n * 100)); };
const makes = n => n.k === 'src' ? { [n.item]: n.rate } : n.k === 'r' ? scaled(RATE[n.r].netOut, amount(n)) : {};
const needs = n => n.k === 'out' ? { [n.item]: n.rate || Infinity } : n.k === 'sink' ? { [n.item]: Infinity } : n.k === 'r' ? scaled(RATE[n.r].netIn, amount(n)) : {};
const scaled = (o, k) => { const r = {}; for (const i in o) if (i !== 'Power') r[i] = o[i] * k; return r; };
const mainOut = n => n.k === 'r' ? Object.keys(RATE[n.r].out)[0] : n.item;
const newRecipe = (r, a, x, y) => { const n = { id: uid(), k: 'r', r, n: 1, c: 100, x, y }; setAmount(n, a); return n; };

// Extraction : combien de bâtiments pour ce débit ?
const PURITY = { imp: .5, norm: 1, pur: 2 };
function extractor(n, mk) {
  const i = n.item, p = PURITY[n.pur || 'norm'];
  if (i === 'Water') return { m: 'WaterPump', per: 120, mw: 20, n: n.rate / 120 };
  if (i === 'LiquidOil') return { m: 'OilPump', per: 120 * p, mw: 40, n: n.rate / (120 * p) };
  if (i === 'NitrogenGas') return { m: 'FrackingExtractor', per: 60 * p, mw: 0, base: 150, n: n.rate / (60 * p) };
  if (i in RAW) return { m: 'MinerMk' + mk, per: 30 * 2 ** mk * p, mw: [5, 15, 45][mk - 1], n: n.rate / (30 * 2 ** mk * p) };
  return null;
}

function compute(plan, set = { mk: 2 }) {
  const N = Object.fromEntries(plan.nodes.map(n => [n.id, n])), st = {};
  for (const n of plan.nodes) st[n.id] = { make: makes(n), need: needs(n), got: {}, used: {} };
  plan.links = plan.links.filter(l => N[l.a] && N[l.b] && l.i in st[l.a].make && l.i in st[l.b].need);
  const flow = {}; plan.links.forEach(l => flow[l.id] = 0);
  for (const item of new Set(plan.links.map(l => l.i))) {
    const ls = plan.links.filter(l => l.i === item);
    for (const pass of [0, 1]) { // d'abord les besoins précis, puis ce qui absorbe les restes
      const E = ls.filter(l => pass || st[l.b].need[item] < Infinity);
      const S = id => st[id].make[item] - (st[id].used[item] || 0), D = id => st[id].need[item] - (st[id].got[item] || 0);
      const push = (l, f) => { flow[l.id] += f; st[l.a].used[item] = (st[l.a].used[item] || 0) + f; st[l.b].got[item] = (st[l.b].got[item] || 0) + f; };
      // répartition au prorata…
      if (!pass) {
        const by = {}, want = {}; E.forEach(l => (by[l.a] ||= []).push(l));
        const f0 = E.map(l => { const s = by[l.a].reduce((q, x) => q + D(x.b), 0); return Math.min(D(l.b), s ? S(l.a) * D(l.b) / s : 0); });
        E.forEach((l, k) => want[l.b] = (want[l.b] || 0) + f0[k]);
        const over = Object.fromEntries(Object.keys(want).map(b => [b, Math.min(1, D(b) / want[b] || 0)]));
        E.forEach((l, k) => push(l, f0[k] * over[l.b]));
      }
      // …puis flot maximal (chemins augmentants)
      for (let it = 0; it < 400; it++) {
        const from = {}, q = [];
        for (const l of E) if (S(l.a) > 1e-6 && !(l.a in from)) { from[l.a] = null; q.push(l.a); }
        let end = null;
        while (q.length && !end) {
          const u = q.shift();
          for (const l of E) {
            if (l.a === u && !(l.b in from)) { from[l.b] = [l, 1]; q.push(l.b); if (D(l.b) > 1e-6) { end = l.b; break; } }
            else if (l.b === u && flow[l.id] > 1e-9 && !(l.a in from)) { from[l.a] = [l, -1]; q.push(l.a); }
          }
        }
        if (!end) break;
        let f = D(end); const path = [];
        for (let u = end; from[u];) { const [l, s] = from[u]; path.push([l, s]); if (s < 0) f = Math.min(f, flow[l.id]); u = s > 0 ? l.a : l.b; if (!from[u]) f = Math.min(f, S(u)); }
        if (!(f > 1e-9)) break;
        path.forEach(([l, s]) => push(l, s * f));
      }
    }
  }
  const tot = { use: 0, gen: 0, machines: 0, raw: {}, make: {}, points: 0 }, issues = [];
  for (const n of plan.nodes) {
    const s = st[n.id]; s.miss = {}; s.left = {};
    for (const i in s.need) if (s.need[i] < Infinity && s.need[i] - (s.got[i] || 0) > Math.max(.01, s.need[i] * 1e-4)) s.miss[i] = s.need[i] - (s.got[i] || 0);
    for (const i in s.make) if (s.make[i] - (s.used[i] || 0) > Math.max(.01, s.make[i] * 1e-4)) s.left[i] = s.make[i] - (s.used[i] || 0);
    const outs = Object.keys(s.make);
    // un sous-produit coincé bloque la machine ; un produit final libre est normal
    s.block = n.k === 'r' ? Object.keys(s.left).filter(i => outs.length > 1 && i !== mainOut(n) || RATE[n.r].gen) : [];
    s.mw = 0;
    if (n.k === 'r') { const r = RATE[n.r]; tot.machines += n.n; if (r.gen) { s.mw = -r.out.Power * amount(n); tot.gen -= s.mw; } else { s.mw = n.n * r.mw * (n.c / 100) ** 1.321929; tot.use += s.mw; } }
    if (n.k === 'src') { tot.raw[n.item] = (tot.raw[n.item] || 0) + n.rate; const e = extractor(n, set.mk); s.ext = e; if (e) { s.mw = (e.base || 0) + e.mw * e.n; tot.use += s.mw; tot.machines += Math.ceil(e.n - 1e-3); } }
    if (n.k === 'sink') { s.mw = 30; tot.use += 30; tot.machines++; const p = (s.got[n.item] || 0) * ITEMS[n.item][2]; s.points = p; tot.points += p; }
    if (n.k === 'out') tot.make[n.item] = (tot.make[n.item] || 0) + (s.got[n.item] || 0);
    for (const i in s.miss) issues.push({ id: n.id, t: 'miss', i, q: s.miss[i] });
    for (const i of s.block) issues.push({ id: n.id, t: 'block', i, q: s.left[i] });
  }
  return { st, flow, tot, issues, N };
}

// Relie ce qui dépasse à ce qui manque. `focus` limite aux liens touchant ces nœuds.
function autolink(plan, focus) {
  const C = compute(plan), left = {}, miss = {};
  for (const n of plan.nodes) { for (const [i, q] of Object.entries(C.st[n.id].left)) (left[i] ||= []).push({ n, q }); for (const [i, q] of Object.entries(C.st[n.id].miss)) (miss[i] ||= []).push({ n, q }); if (n.k !== 'r' && n.k !== 'src' && C.st[n.id].need[n.item] === Infinity) (miss[n.item] ||= []).push({ n, q: Infinity }); }
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const i in left) {
    const S = left[i], D = (miss[i] || []).sort((a, b) => b.q === a.q ? 0 : a.q === Infinity ? 1 : b.q === Infinity ? -1 : b.q - a.q);
    const join = (s, d) => {
      const f = Math.min(s.q, d.q); if (f < .005 || s.n === d.n) return;
      if (focus && !focus.has(s.n.id) && !focus.has(d.n.id)) return;
      if (!plan.links.some(l => l.a === s.n.id && l.b === d.n.id && l.i === i)) plan.links.push({ id: uid(), a: s.n.id, b: d.n.id, i });
      s.q -= f; d.q -= f;
    };
    for (const d of D) { const s = S.find(s => Math.abs(s.q - d.q) < .01); if (s) join(s, d); }
    for (const d of D) for (const s of [...S].sort((a, b) => near(a.n, d.n) - near(b.n, d.n))) { if (d.q < .005) break; join(s, d); }
  }
}

// Disposition en arbre : ressources en haut, produit fini en bas.
function tidy(plan, nodes = plan.nodes, ox = 0, oy = 0) {
  const ids = new Set(nodes.map(n => n.id)), L = plan.links.filter(l => ids.has(l.a) && ids.has(l.b)), N = Object.fromEntries(nodes.map(n => [n.id, n]));
  const out = {}, seen = {}, E = []; nodes.forEach(n => out[n.id] = []); L.forEach(l => out[l.a].push(l.b));
  const indeg = Object.fromEntries(nodes.map(n => [n.id, 0])); L.forEach(l => indeg[l.b]++);
  const dfs = u => { seen[u] = 1; for (const v of out[u]) { if (seen[v] === 1) continue; E.push([u, v]); if (!seen[v]) dfs(v); } seen[u] = 2; };
  [...nodes].sort((a, b) => (a.k === 'src' ? -1 : 0) - (b.k === 'src' ? -1 : 0) || indeg[a.id] - indeg[b.id]).forEach(n => seen[n.id] || dfs(n.id));
  const lay = {}; nodes.forEach(n => lay[n.id] = 0);
  for (let k = 0, ch = true; ch && k < nodes.length + 2; k++) { ch = false; for (const [a, b] of E) if (lay[b] < lay[a] + 1) { lay[b] = lay[a] + 1; ch = true; } }
  // rapprocher chaque arrivée de son premier usage
  for (const n of nodes) { const t = E.filter(e => e[0] === n.id).map(e => lay[e[1]]); if (t.length && !E.some(e => e[1] === n.id)) lay[n.id] = Math.min(...t) - 1; }
  const rows = []; nodes.forEach(n => (rows[lay[n.id]] ||= []).push(n.id));
  const R = rows.filter(Boolean), nb = {}; nodes.forEach(n => nb[n.id] = []); E.forEach(([a, b]) => { nb[a].push(b); nb[b].push(a); });
  const pos = {}; R.forEach(r => r.forEach((u, i) => pos[u] = (i - (r.length - 1) / 2) * 4));
  const avg = u => nb[u].length ? nb[u].reduce((s, v) => s + pos[v], 0) / nb[u].length : pos[u];
  for (let k = 0; k < 24; k++) for (const r of k % 2 ? [...R].reverse() : R) {
    const w = r.map(u => [u, avg(u)]).sort((a, b) => a[1] - b[1]);
    const p = w.map(x => x[1]); for (let i = 1; i < p.length; i++) p[i] = Math.max(p[i], p[i - 1] + 4);
    const sh = p.reduce((s, v, i) => s + v - w[i][1], 0) / p.length;
    w.forEach(([u], i) => pos[u] = p[i] - sh); r.splice(0, r.length, ...w.map(x => x[0]));
  }
  const min = Math.min(...nodes.map(n => pos[n.id])), H = plan.h; // H : l'arbre coule de gauche à droite (paysage)
  R.forEach((r, y) => { let last = -99; r.forEach(u => { let x = Math.round(pos[u] - min); if (x < last + 4) x = last + 4; last = x; N[u].x = ox + (H ? y * 6 : x); N[u].y = oy + (H ? x : y * 5); }); });
}

const freeAt = (plan, x, y, skip) => !plan.nodes.some(n => n !== skip && Math.abs(n.x - x) < W && Math.abs(n.y - y) < W);
function nearestFree(plan, x, y) {
  for (let r = 0; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (const dy of Math.abs(dx) === r ? Array.from({ length: 2 * r + 1 }, (_, k) => k - r) : [-r, r]) if (freeAt(plan, x + dx, y + dy)) return [x + dx, y + dy];
  return [x, y];
}

// Transforme une solution du moteur en nœuds. Avec `merge`, agrandit les bâtiments déjà posés.
function build(plan, sol, goals, { merge = false, out = true } = {}) {
  const add = [], base = merge ? plan.nodes : [];
  const get = (f, mk) => { const e = base.find(f); if (e) return e; const n = mk(); add.push(n); return n; };
  for (const [r, a] of Object.entries(sol.recipes)) { const n = get(n => n.k === 'r' && n.r === r, () => newRecipe(r, 1e-9, 0, 0)); setAmount(n, (add.includes(n) ? 0 : amount(n)) + a); }
  for (const [item, q] of Object.entries(sol.raw)) { const n = get(n => n.k === 'src' && n.item === item, () => ({ id: uid(), k: 'src', item, rate: 0, x: 0, y: 0 })); n.rate += q; }
  if (out) for (const item in goals) if (item !== 'Power') add.push({ id: uid(), k: 'out', item, rate: goals[item] * sol.t, x: 0, y: 0 });
  // reste solide : au broyeur, ou en stockage s'il le refuse (déchets radioactifs)
  for (const item in sol.surplus) if (!fluid(item) && !(item in goals)) { const k = ITEMS[item][2] > 0 ? 'sink' : 'out'; get(n => n.k === k && n.item === item && !n.rate, () => ({ id: uid(), k, item, rate: 0, x: 0, y: 0 })); }
  plan.nodes.push(...add); autolink(plan); return add;
}

// Complète tout ce qui manque en amont (ou pour un seul nœud).
function complete(plan, alts, only, extra = {}) {
  // le bâtiment visé et tout ce qui l'alimente déjà
  let set = null;
  if (only) { set = new Set([only]); for (const id of set) for (const l of plan.links) if (l.b === id) set.add(l.a); }
  autolink(plan, set);
  const C = compute(plan), D = {}, free = {};
  for (const n of plan.nodes) {
    const s = C.st[n.id];
    if (!set || set.has(n.id)) for (const i in s.miss) D[i] = (D[i] || 0) + s.miss[i];
    for (const i in s.left) if (Object.keys(s.make).length > 1 && i !== mainOut(n)) free[i] = (free[i] || 0) + s.left[i];
  }
  if (!Object.keys(D).length) return { ok: true, add: [] };
  const sol = solve({ goals: D, alts, free, ...extra });
  if (!sol.ok || sol.t < .999) return { ok: false };
  return { ok: true, add: build(plan, sol, D, { merge: true, out: false }) };
}

// Garde les produits finis tels quels et redimensionne tout l'amont au plus juste.
function balance(plan) {
  const C = compute(plan), feeds = new Set(plan.links.filter(l => C.N[l.b].k === 'r' && l.i === mainOut(C.N[l.a])).map(l => l.a));
  const D = {}, fixed = plan.nodes.filter(n => n.k === 'r' && !feeds.has(n.id) && !plan.links.some(l => l.a === n.id && l.i === mainOut(n) && C.N[l.b].k === 'out' && C.N[l.b].rate));
  const mov = plan.nodes.filter(n => n.k === 'r' && !fixed.includes(n)), free = {};
  for (const n of fixed) { for (const [i, q] of Object.entries(needs(n))) D[i] = (D[i] || 0) + q; for (const [i, q] of Object.entries(makes(n))) free[i] = (free[i] || 0) + q; }
  for (const n of plan.nodes) if (n.k === 'out' && n.rate) D[n.item] = (D[n.item] || 0) + n.rate;
  if (!Object.keys(D).length) return false;
  const allow = new Set(mov.map(n => n.r)), made = new Set([...allow].flatMap(r => Object.keys(RATE[r].netOut)));
  const external = new Set([...Object.keys(ITEMS)].filter(i => !made.has(i) || plan.nodes.some(n => n.k === 'src' && n.item === i)));
  const s = solve({ goals: D, allow, external, free });
  if (!s.ok || s.t < .999) return false;
  const drop = new Set();
  for (const r of allow) { const g = mov.filter(n => n.r === r), cur = g.reduce((a, n) => a + amount(n), 0), k = (s.recipes[r] || 0) / cur; g.forEach(n => k < 1e-6 ? drop.add(n.id) : setAmount(n, amount(n) * k)); }
  const src = plan.nodes.filter(n => n.k === 'src'), add = [];
  for (const i of new Set(src.map(n => n.item))) { const g = src.filter(n => n.item === i), cur = g.reduce((a, n) => a + n.rate, 0), q = s.raw[i] || 0; g.forEach(n => q < 1e-6 ? drop.add(n.id) : n.rate = cur ? n.rate * q / cur : q / g.length); }
  for (const i in s.raw) if (!src.some(n => n.item === i)) { const [x, y] = nearestFree(plan, plan.nodes[0].x, Math.min(...plan.nodes.map(n => n.y)) - 5); const n = { id: uid(), k: 'src', item: i, rate: s.raw[i], x, y }; plan.nodes.push(n); add.push(n); }
  plan.nodes = plan.nodes.filter(n => !drop.has(n.id)); plan.links = plan.links.filter(l => !drop.has(l.a) && !drop.has(l.b));
  autolink(plan); return true;
}

// Cadenas des ratios : tout ce qui est relié suit la même proportion.
function scaleChain(plan, id, k) {
  const seen = new Set([id]), q = [id];
  while (q.length) { const u = q.pop(); for (const l of plan.links) for (const v of l.a === u ? [l.b] : l.b === u ? [l.a] : []) if (!seen.has(v)) { seen.add(v); q.push(v); } }
  for (const n of plan.nodes) if (seen.has(n.id) && n.id !== id) { if (n.k === 'r') setAmount(n, amount(n) * k); else if (n.rate) n.rate *= k; }
}
