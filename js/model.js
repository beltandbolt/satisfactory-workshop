// Modèle d'usine : nœuds, liens, flux, disposition. Aucun accès au DOM.
/* nœud : {id, k:'r'|'src'|'sink'|'out', r|item, n, c, rate, x, y, done, pur}
   'r' recette (n machines à c %) · 'src' arrivée · 'sink' broyeur · 'out' livraison (rate 0 = prend tout)
   'src' et 'out' peuvent passer par une gare : via (véhicule) et rt (aller-retour en minutes), voir transport.js
   lien : {id, a, b, i} */
const BELTS = [60, 120, 270, 480, 780, 1200], PIPES = [300, 600];
const W = 3; // empreinte d'un bâtiment, en cases
const uid = () => Math.random().toString(36).slice(2, 9);
const fluid = i => i !== 'Power' && !!ITEMS[i][1];
// Par où entre une pièce faite ailleurs : un conteneur par convoyeur, ou un raccord de tuyau. Le trajet appartient au joueur : ni camion ni train n'est supposé.
const inlet = i => fluid(i) ? 'PipeJunction' : 'StorageContainerMk1';
// Machines à consommation variable : pointe par rapport à la moyenne.
const PEAK = { Converter: 1.6, HadronCollider: 1.5, QuantumEncoder: 2 };
const amount = n => n.n * n.c / 100;
const bats = x => Math.max(1, Math.ceil(x - 1e-3)); // bâtiments entiers : un débit infime en demande quand même un
const setAmount = (n, a) => { const cap = Math.max(100, n.c); n.n = bats(a * 100 / cap); n.c = Math.min(250, Math.max(1e-4, a / n.n * 100)); };
const makes = n => n.k === 'src' ? { [n.item]: n.rate } : n.k === 'r' ? scaled(RATE[n.r].netOut, amount(n)) : {};
const needs = n => n.k in LOGI ? {} : n.k === 'out' ? { [n.item]: n.rate || Infinity } : n.k === 'sink' ? { [n.item]: Infinity } : n.k === 'r' ? scaled(RATE[n.r].netIn, amount(n)) : {};
const scaled = (o, k) => { const r = {}; for (const i in o) if (i !== 'Power') r[i] = o[i] * k; return r; };
const mainOut = n => n.k === 'r' ? Object.keys(RATE[n.r].out)[0] : n.item;
const newRecipe = (r, a, x, y) => { const n = { id: uid(), k: 'r', r, n: 1, c: 100, x, y }; setAmount(n, a); return n; };

// ---- Un branchement, un convoyeur ----
// Un broyeur ou un conteneur n'a qu'une entrée, une machine une entrée par pièce : aucune ne prend plus que le meilleur convoyeur (ou tuyau) du joueur.
let KIT = null, lineGear = () => ({ belt: 5, pipe: 1 }); // KIT : équipement de l'usine en cours de calcul, quand elle a le sien (gear.js) ; // app.js le remplace par l'équipement de la partie ouverte, qui suit les jalons cochés
const lineCap = i => { const g = KIT || lineGear(); return fluid(i) ? PIPES[g.pipe] || PIPES[0] : BELTS[g.belt] || BELTS[0]; };
const linesFor = (i, q) => Math.max(1, Math.ceil(q / lineCap(i) - 1e-3)), isEnd = n => n.k === 'out' || n.k === 'sink';
const ENDS = new WeakMap(), POSED = new WeakSet(); // notés par compute : nombre de bâtiments d'une fin de ligne qui prend tout ; nœuds d'un plan manuel, où un bâtiment posé reste un bâtiment
// Une machine trop rapide pour son convoyeur : plus de machines, moins vite, même débit. `lim` garde le réglage d'avant, rendu dès qu'un meilleur convoyeur suffit. dry : dit seulement s'il y a à faire.
function fitLines(plan, dry) {
  const g = KIT || lineGear(), k = g.belt + '/' + g.pipe; let ch = false;
  for (const n of plan.nodes) {
    if (n.k !== 'r') continue; if (n.lim && n.lim[2] !== k) { if (dry) return true; const [m, c] = n.lim; delete n.lim; if (!n.g && Math.abs(m * c / 100 - amount(n)) < 1e-6 * amount(n)) { n.n = m; n.c = c; ch = true; } }
    let need = 1; for (const o of [needs(n), makes(n)]) for (const i in o) need = Math.max(need, linesFor(i, o[i])); if (need <= n.n || n.g && !dry) continue; if (dry) return true; const a = amount(n); n.lim = [n.n, n.c, k]; n.n = need; n.c = a / need * 100; ch = true;
  }
  return ch;
}

// Extraction : combien de bâtiments pour ce débit ?
const PURITY = { imp: .5, norm: 1, pur: 2 };
function extractor(n, mk) {
  if (n.via) return null; // arrive par une gare : extrait ailleurs
  const i = n.item, p = PURITY[n.pur || 'norm'];
  if (i === 'Water') return { m: 'WaterPump', per: 120, mw: 20, n: n.rate / 120 };
  if (i === 'LiquidOil') return { m: 'OilPump', per: 120 * p, mw: 40, n: n.rate / (120 * p) };
  if (i === 'NitrogenGas') return { m: 'FrackingExtractor', per: 60 * p, mw: 0, base: n.sh ? 0 : n.bs ?? 150 * Math.max(1, Math.ceil(n.rate / 800 - 1e-3)), n: n.ex ?? n.rate / (60 * p) }; // un pressuriseur par puits : environ 800/min
  if (i in RAW) return { m: 'MinerMk' + mk, per: 30 * 2 ** mk * p, mw: [5, 15, 45][mk - 1], n: n.rate / (30 * 2 ** mk * p) };
  return null;
}

function compute(plan, set = { mk: 2 }) {
  const N = Object.fromEntries(plan.nodes.map(n => [n.id, n])), st = {};
  for (const n of plan.nodes) st[n.id] = { make: makes(n), need: needs(n), got: {}, used: {} };
  const flow = {}, bad = plan.man ? flowMan(plan, N, st, flow, set) : [];
  if (!plan.man) plan.links = plan.links.filter(l => N[l.a] && N[l.b] && l.i in st[l.a].make && l.i in st[l.b].need), plan.links.forEach(l => flow[l.id] = 0);
  if (!plan.man) for (const item of new Set(plan.links.map(l => l.i))) {
    const ls = plan.links.filter(l => l.i === item), cap = lineCap(item) * 1.001;
    for (const pass of [0, 1]) { // d'abord les besoins précis, puis ce qui absorbe les restes
      const E = ls.filter(l => pass || st[l.b].need[item] < Infinity);
      const S = id => st[id].make[item] - (st[id].used[item] || 0), D = id => (st[id].need[item] === Infinity && N[id].g ? cap : st[id].need[item]) - (st[id].got[item] || 0); // un broyeur parmi d'autres ne prend que son convoyeur
      const push = (l, f) => { flow[l.id] += f; st[l.a].used[item] = (st[l.a].used[item] || 0) + f; st[l.b].got[item] = (st[l.b].got[item] || 0) + f; };
      // plan éclaté : le débit exact de chaque lien est déjà connu ; sinon répartition au prorata…
      if (E.length && E.every(l => l.q > 0)) { for (const l of E) if (!flow[l.id]) push(l, Math.max(0, Math.min(l.q, S(l.a), D(l.b)))); }
      else if (!pass) {
        const by = {}, want = {}; E.forEach(l => (by[l.a] ||= []).push(l));
        const f0 = E.map(l => { const s = by[l.a].reduce((q, x) => q + D(x.b), 0); return Math.min(D(l.b), s ? S(l.a) * D(l.b) / s : 0); });
        E.forEach((l, k) => want[l.b] = (want[l.b] || 0) + f0[k]);
        const over = Object.fromEntries(Object.keys(want).map(b => [b, Math.min(1, D(b) / want[b] || 0)]));
        E.forEach((l, k) => push(l, f0[k] * over[l.b]));
      }
      // …puis flot maximal (chemins augmentants)
      const adj = {}; for (const l of E) { (adj[l.a] ||= []).push(l); (adj[l.b] ||= []).push(l); }
      for (let it = 0; it < 400; it++) {
        const from = {}, q = [];
        for (const l of E) if (S(l.a) > 1e-6 && !(l.a in from)) { from[l.a] = null; q.push(l.a); }
        let end = null;
        for (let h = 0; h < q.length && !end; h++) {
          const u = q[h];
          for (const l of adj[u]) {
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
  const tot = { use: 0, gen: 0, machines: 0, raw: {}, make: {}, points: 0, via: {} }, issues = []; // via : matières brutes extraites ailleurs, déjà comprises dans raw
  for (const n of plan.nodes) {
    const s = st[n.id]; s.miss = {}; s.left = {}; plan.man ? POSED.add(n) : POSED.delete(n); if (isEnd(n)) ENDS.set(n, linesFor(n.item, n.rate || s.got[n.item] || 0));
    for (const i in s.need) if (s.need[i] < Infinity && s.need[i] - (s.got[i] || 0) > Math.max(.01, s.need[i] * 1e-4)) s.miss[i] = s.need[i] - (s.got[i] || 0);
    for (const i in s.make) if (s.make[i] - (s.used[i] || 0) > Math.max(.01, s.make[i] * 1e-4)) s.left[i] = s.make[i] - (s.used[i] || 0);
    const outs = Object.keys(s.make);
    // un sous-produit coincé bloque la machine ; un produit final libre est normal
    s.block = n.k === 'r' ? Object.keys(s.left).filter(i => s.left[i] > .02 && (outs.length > 1 && i !== mainOut(n) || RATE[n.r].gen)) : []; // sous 0,02/min : poussière d'arrondi, il faudrait des jours pour bloquer la machine
    s.mw = 0;
    if (n.k === 'r') { const r = RATE[n.r]; tot.machines += n.n; if (r.gen) { s.mw = -r.out.Power * amount(n); tot.gen -= s.mw; } else { s.mw = n.n * r.mw * (n.c / 100) ** 1.321929; tot.use += s.mw; } }
    if (n.k === 'src') { tot.raw[n.item] = (tot.raw[n.item] || 0) + n.rate; const e = extractor(n, set.mk); s.ext = e; if (e) { s.mw = (e.base || 0) + e.mw * e.n; tot.use += s.mw; tot.machines += n.sh ? 0 : n.item === 'NitrogenGas' ? bats(e.n) : count(n, set.mk); } }
    if (n.k === 'sink') { const k = count(n); s.mw = 30 * k; tot.use += 30 * k; tot.machines += k; const p = (s.got[n.item] || 0) * ITEMS[n.item][2]; s.points = p; tot.points += p; }
    if (n.k === 'out') tot.make[n.item] = (tot.make[n.item] || 0) + (s.got[n.item] || 0);
    if (n.via && fixVia(n).via) { s.hop = hop(n, n.k === 'src' ? n.rate : n.rate || s.got[n.item] || 0); s.mw = s.hop.k * s.hop.mw; tot.use += s.mw; if (n.via === 'train' && !tot.halt) { tot.halt = 1; tot.use += HALTMW; } if (n.k === 'src' && n.item in RAW) tot.via[n.item] = (tot.via[n.item] || 0) + n.rate; }
    for (const i in s.miss) issues.push({ id: n.id, t: 'miss', i, q: s.miss[i] });
    for (const i of s.block) issues.push({ id: n.id, t: 'block', i, q: s.left[i] });
  }
  for (const { l, i } of bad) issues.push({ id: l.b, t: 'mix', i, l: l.id });
  return { st, flow, tot, issues, N };
}

// Ce qu'une usine prend elle-même sur la carte : ce qui arrive par une gare se compte là où il est extrait.
const mined = t => { const o = { ...t.raw }; for (const i in t.via) o[i] = Math.max(0, o[i] - t.via[i]); return o; };
// Ce qu'un nœud envoie au broyeur faute de mieux reste disponible pour un vrai besoin.
const spare = (plan, C) => { const o = {}; for (const l of plan.links) { const b = C.N[l.b]; if (b?.k === 'sink' && !b.main && C.flow[l.id] > .005) { const e = o[l.a] ||= {}; e[l.i] = (e[l.i] || 0) + C.flow[l.id]; } } return o; };
// Relie ce qui dépasse à ce qui manque. `focus` limite aux liens touchant ces nœuds.
function autolink(plan, focus) {
  if (plan.man) return;
  const C = compute(plan), left = {}, miss = {}, sp = spare(plan, C);
  for (const n of plan.nodes) { const s = C.st[n.id], Z = sp[n.id] || {}; for (const i in s.make) { const q = s.left[i] || 0, z = (Z[i] || 0) + (q ? 0 : Math.max(0, s.make[i] - (s.used[i] || 0))); if (q + z > .01) (left[i] ||= []).push({ n, q, z }); } // z : au broyeur, ou reste négligeable d'une grosse source ; ne sert qu'à un besoin précis
    for (const [i, q] of Object.entries(C.st[n.id].miss)) (miss[i] ||= []).push({ n, q }); if (n.k !== 'r' && n.k !== 'src' && C.st[n.id].need[n.item] === Infinity) (miss[n.item] ||= []).push({ n, q: Infinity }); }
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const i in left) {
    const S = left[i], D = (miss[i] || []).sort((a, b) => b.q === a.q ? 0 : a.q === Infinity ? 1 : b.q === Infinity ? -1 : b.q - a.q);
    const join = (s, d) => {
      const f = Math.min(d.q < Infinity ? s.q + s.z : s.q, d.q); if (f < .005 || s.n === d.n) return;
      if (focus && !focus.has(s.n.id) && !focus.has(d.n.id)) return;
      if (!plan.links.some(l => l.a === s.n.id && l.b === d.n.id && l.i === i)) plan.links.push({ id: uid(), a: s.n.id, b: d.n.id, i });
      s.q -= f; d.q -= f; if (s.q < 0) { s.z += s.q; s.q = 0; }
    };
    for (const d of D) { const s = S.find(s => s.q && Math.abs(s.q - d.q) < .01); if (s) join(s, d); }
    for (const d of D) for (const s of [...S].sort((a, b) => near(a.n, d.n) - near(b.n, d.n))) { if (d.q < .005) break; join(s, d); }
  }
  for (const n of plan.nodes) ENDS.delete(n); // les débits viennent de changer
}

// ---- Plan éclaté : un dessin par machine, avec les branchements exacts ----
// Un bâtiment replié porte n machines. Déplié, il devient n bâtiments d'une machine qui partagent le même groupe `g`.
// Un puits d'azote reste en un seul bloc par tuyau : ses extracteurs partagent un pressuriseur.
// Fin de ligne : un bâtiment par convoyeur ou tuyau. Arrivée : autant de foreuses que le débit l'exige, et jamais plus d'un convoyeur chacune.
const count = (n, mk) => {
  if (n.k in LOGI) return 0; if (n.via || n.sh) return 1; /* une gare et ses quais restent un seul dessin, marqué ×3 */ if (n.k === 'r') return n.n; if (isEnd(n)) return n.n || (n.g || POSED.has(n) ? 1 : n.rate ? linesFor(n.item, n.rate) : ENDS.get(n) || 1);
  return Math.max(POSED.has(n) ? 1 : linesFor(n.item, n.rate), n.item === 'NitrogenGas' ? 1 : Math.ceil((extractor(n, mk)?.n || 1) - 1e-3));
};
// Un groupe éclaté trop gros pour un convoyeur se coupe en lignes indépendantes, pleines sauf la dernière. perLine : machines par ligne ; n : une de ses machines.
const perLine = (n, size) => { if (isEnd(n)) return 1; let per = size; for (const o of [needs(n), makes(n)]) for (const i in o) per = Math.min(per, Math.max(1, Math.floor(lineCap(i) * 1.001 / o[i]))); return per; }, cuts = (n, size) => Math.ceil(size / perLine(n, size));
let lanesKey = p => { if (p.eq || p.man) return ''; const G = {}; for (const n of p.nodes) if (n.g) { const e = G[n.g] ||= [n, 0, {}]; e[1]++; if (n.md !== undefined) e[2][n.md] = (e[2][n.md] || 0) + 1; } return Object.keys(G).map(g => { const [n, k, m] = G[g], M = Object.values(m); return [g, cuts(n, k), ...(M.length ? [M.length + 'x' + M[0]] : [])]; }).filter(e => e[1] > 1 || e[2]).sort().join(); }; // coupes à respecter ; tidy note dans `ln` celles qu'il a dessinées
// Une usine trop grosse pour un convoyeur se partage si possible en ateliers complets, sans aucun convoyeur entre eux : chacun a ses foreuses, ses machines et ses conteneurs.
// Le nombre total de bâtiments et le débit ne changent pas ; la cadence peut se répartir autrement (des ateliers à plein, le dernier au ralenti). Rend, par nœud, [[part, bâtiments]…].
function shops(plan, C, parts, mk) {
  const up = {}, root = x => { while (up[x] !== undefined) x = up[x]; return x; }, out = {}, H = {}; for (const l of plan.links) { const a = root(l.a), b = root(l.b); if (a !== b) up[a] = b; } for (const id in C.N) (H[root(id)] ||= []).push(C.N[id]);
  for (const N of Object.values(H)) {
    if (N.some(n => !parts[n.id])) continue; const lines = Math.max(...N.map(n => cuts(parts[n.id][0], parts[n.id].length))); if (lines < 2) continue;
    // ce qu'une machine peut faire au plus : pleine cadence (ou celle choisie), sans dépasser son convoyeur
    const top = Object.fromEntries(N.filter(n => n.k === 'r').map(n => { const o = [needs(n), makes(n)], a = amount(n); let t = Math.max(100, n.c) / 100; for (const e of o) for (const i in e) t = Math.min(t, lineCap(i) * a / e[i]); return [n.id, Math.max(t, n.c / 100)]; }));
    const need = (n, f) => { if (f < 1e-9) return 0; if (n.k === 'r') return bats(f * amount(n) / top[n.id]); if (isEnd(n)) return linesFor(n.item, f * (n.rate || C.st[n.id].got[n.item] || 0)); if (n.item !== 'NitrogenGas') return count({ ...n, rate: n.rate * f }, mk); const k = parts[n.id].length * f; return Math.abs(k - Math.round(k)) < 1e-6 ? Math.round(k) : NaN; };
    const power = (n, f, k) => k ? RATE[n.r].mw * k * (f * amount(n) / k) ** 1.321929 : 0, R = N.filter(n => n.k === 'r' && !RATE[n.r].gen), base = R.reduce((s, n) => s + power(n, 1, n.n), 0), F = new Set();
    for (let m = 2; m <= lines; m++) F.add(1 / m); for (const n of [...N].filter(n => n.k === 'r').sort((a, b) => b.n - a.n).slice(0, 4)) for (let j = 1, u = top[n.id] / amount(n), z = Math.ceil(n.n / 1500); j * u <= .5; j += z) if (j * u > .97 / lines) F.add(j * u);
    // On retient la part qui donne le plus d'ateliers pareils, puis on recommence avec le reste.
    const L = [...F].filter(f => f > .97 / lines && f < .5 + 1e-9).sort((a, b) => a - b), Q = []; let rest = 1, left = N.map(n => parts[n.id].length);
    for (let turn = 0; turn < 6; turn++) {
      let best = null; for (const f of L) {
        let q = Math.floor(rest / f + 1e-6); if (q < 1 || best && q <= best.q || q < 2 && rest - f < 1e-9) continue; const k = N.map(n => need(n, f)); if (k.some((v, j) => !(v <= left[j]))) continue; q = Math.min(q, ...k.map((v, j) => Math.floor(left[j] / v)));
        for (const lo = best ? best.q : 0; q > lo; q--) { const r = rest - q * f; if (r > 1e-9 && r < 1e-4) continue; if (N.every((n, j) => q * k[j] + need(n, r) === left[j])) { best = { f, q, k }; break; } }
      }
      if (!best || best.q === 1 && rest - best.f < 1e-9) break; for (let j = 0; j < best.q; j++) Q.push(best.f); rest -= best.q * best.f; left = left.map((v, j) => v - best.q * best.k[j]); if (rest < 1e-9) break;
    }
    if (!Q.length) continue; if (rest > 1e-9) Q.push(rest); Q.sort((a, b) => b - a); // les plus gros d'abord
    if (Math.abs(R.reduce((s, n) => s + Q.reduce((t, f) => t + power(n, f, need(n, f)), 0), 0) - base) > base * 9e-4) continue; // courant inchangé à moins d’un millième
    N.forEach(n => out[n.id] = Q.map(f => [f, need(n, f)]));
  }
  return out;
}
const builtFirst = (n, mk) => isEnd(n) && n.ps.length !== count(n, mk) ? [...n.ps].sort((a, b) => !!b[2] - !!a[2]) : n.ps; // moins de broyeurs qu'avant : on garde ceux qui sont construits
function unfold(plan, mk = 2) {
  fitLines(plan); if (plan.nodes.some(n => isEnd(n) && !n.g && !n.rate)) compute(plan, { mk });
  for (const n of plan.nodes) if (n.ps && !n.g) { n.ps = builtFirst(n, mk); if (count(n, mk) < 2 && isEnd(n)) n.done = n.ps[0][2]; }
  // un groupe réduit à une seule machine reprend une de ses places, pas leur milieu
  for (const n of plan.nodes) if (n.ps && (plan.x && !n.x0 || n.x1) && count(n, mk) === 1) { const q = n.ps.find(q => q[2]) || n.ps[0]; if (q && q[0] !== null) [n.x, n.y] = q; n.done = !!q?.[2]; delete n.ps; }
  const cut = plan.nodes.filter(n => (plan.x && !n.x0 || n.x1) && count(n, mk) > 1); if (!cut.length) return false;
  let raw = false; const C = compute(plan, { mk }), parts = {}, axis = plan.h ? 'y' : 'x';
  for (const n of cut) {
    const k = count(n, mk), g = n.g || n.id, was = n.ps || [], P = parts[n.id] = [], well = n.item === 'NitrogenGas' && n.k === 'src' && Math.ceil(C.st[n.id].ext.n - 1e-3);
    for (let j = 0; j < k; j++) { const p = { ...n, id: `${n.id}_${j}`, g, x1: true, done: was[j] ? !!was[j][2] : !!n.done && !was.length }; delete p.ps; if (n.k === 'r') p.n = 1; else p.rate = n.rate ? n.rate / k : n.rate; if (well) { p.ex = Math.floor(well * (j + 1) / k) - Math.floor(well * j / k); p.bs = C.st[n.id].ext.base / k; } if (was[j] && was[j][0] !== null) [p.x, p.y] = was[j]; else { p.x = n.x; p.y = n.y; if (was.length && was[0][0] !== null) p.new = true; else raw = true; } P.push(p); }
    if (isEnd(n) && n.rate) P.forEach((p, j) => p.rate = j < k - 1 ? lineCap(n.item) : n.rate - (k - 1) * lineCap(n.item)); // pleins, sauf le dernier
  }
  const shop = plan.eq ? {} : shops(plan, C, parts, mk);
  for (const id in shop) { const n = C.N[id]; let k = 0; shop[id].forEach(([f, c], m) => { for (let j = 0; j < c; j++) { const p = parts[id][k++], cap = lineCap(n.item || 'IronPlate'); p.md = m; if (n.k === 'r') p.c = f * amount(n) / c * 100; else if (n.item !== 'NitrogenGas' && n.rate) p.rate = !isEnd(n) ? n.rate * f / c : j < c - 1 ? cap : n.rate * f - (c - 1) * cap; } }); }
  plan.nodes = plan.nodes.flatMap(n => parts[n.id] || [n]);
  // Chaque débit occupe un segment sur la sortie du groupe et un autre sur l'entrée du suivant : on relie les machines dont les segments se touchent.
  const L = [], near = l => C.N[l.a][axis] * 1e3 + C.N[l.b][axis], order = [...plan.links].sort((p, q) => near(p) - near(q)), done = {}; let at = {}; const seg = (id, i, io, q) => { const k = id + i + io, s = at[k] || 0; at[k] = s + q; return s; };
  for (const l0 of order) {
    const F = shop[l0.a] || [[1]]; for (let m = 0; m < F.length; m++) {
    const f = F[m][0], part = id => { const P = parts[id]; if (!P || F.length < 2) return P; const E = shop[id], k = E.slice(0, m).reduce((s, e) => s + e[1], 0); return P.slice(k, k + E[m][1]); }, l = m ? { ...l0, id: uid() } : l0, A = part(l.a), B = part(l.b); at = done[m] ||= {}; if (!A && !B) { L.push(l); continue; }
    const q = C.flow[l0.id] * f; if (q < 1e-6) { L.push({ ...l, a: A ? A[0].id : l.a, b: B ? B[0].id : l.b }); continue; }
    // Tout ce groupe va aux mêmes broyeurs ou conteneurs : chaque ligne entière va au sien.
    if (A && B && isEnd(C.N[l.b]) && plan.links.every(o => o === l0 || o.i !== l.i || o.a !== l.a && o.b !== l.b)) {
      const per = perLine(A[0], A.length), K = Math.ceil(A.length / per), cap = lineCap(l.i) * 1.001, one = q / A.length, room = B.map(() => cap), S = Array.from({ length: K }, () => []); A.forEach((n, j) => S[Math.floor(j / per)].push(n));
      const bin = K >= B.length && S.map((p, j) => { const e = p.length * one, b = K === B.length ? j : room.findIndex(r => r >= e); if (b < 0 || room[b] < e) return -1; room[b] -= e; return b; });
      if (bin && !bin.includes(-1) && room.every(r => r < cap)) { let k = 0; const all = C.N[l.b].rate * f; if (all) B.forEach((n, b) => n.rate = (cap - room[b]) / q * all); S.forEach((p, j) => p.forEach(n => L.push({ ...l, q: one, id: k++ ? uid() : l.id, a: n.id, b: B[bin[j]].id }))); continue; }
    }
    const ca = A ? C.st[l.a].make[l.i] * f / A.length : Infinity, cb = !B ? Infinity : isEnd(C.N[l.b]) ? lineCap(l.i) : C.st[l.b].need[l.i] * f / B.length;
    let x = seg(l.a, l.i, 'o', q), y = seg(l.b, l.i, 'i', q), r = q, k = 0;
    while (r > q * 1e-6 && k < 4000) {
      const ia = A ? Math.min(A.length - 1, Math.floor(x / ca + 1e-6)) : 0, ib = B ? Math.min(B.length - 1, Math.floor(y / cb + 1e-6)) : 0;
      const d = Math.min(r, A && ia < A.length - 1 ? (ia + 1) * ca - x : r, B && ib < B.length - 1 ? (ib + 1) * cb - y : r);
      L.push({ ...l, q: d, id: k++ ? uid() : l.id, a: A ? A[ia].id : l.a, b: B ? B[ib].id : l.b }); if (!(d > 1e-9)) break; x += d; y += d; r -= d;
    }
  }
  }
  const seen = new Set(); plan.links = L.filter(l => { const k = l.a + '>' + l.b + '>' + l.i; return !seen.has(k) && seen.add(k); });
  for (const n of plan.nodes) if (n.new) { delete n.new; [n.x, n.y] = nearestFree({ nodes: plan.nodes.filter(m => m !== n && !m.new) }, n.x, n.y); }
  return raw ? 'tidy' : 'ok'; // « tidy » : un groupe vient d'être éclaté, il faut ranger
}
// Replie tous les groupes (ou un seul). Renvoie la correspondance ancien → nouveau.
function fold(plan, only) {
  const G = {}, to = {}, one = {}; for (const n of plan.nodes) if (n.g && (!only || n.g === only)) (G[n.g] ||= []).push(n);
  for (const g in G) {
    const P = G[g], n = one[g] = { ...P[0], id: g, ps: P.map(p => [p.x, p.y, !!p.done]), done: P.every(p => p.done), x: Math.round(P.reduce((s, p) => s + p.x, 0) / P.length), y: Math.round(P.reduce((s, p) => s + p.y, 0) / P.length) };
    if (n.k === 'r') { const a = P.reduce((s, p) => s + amount(p), 0); n.n = P.reduce((s, p) => s + p.n, 0); n.c = a / n.n * 100; } else n.rate = P.reduce((s, p) => s + p.rate, 0); delete n.ex; delete n.bs; delete n.md;
    delete n.g; P.forEach(p => to[p.id] = g);
  }
  plan.nodes = plan.nodes.flatMap(n => { if (!(n.id in to)) return [n]; const g = to[n.id], m = one[g]; one[g] = null; return m ? [m] : []; });
  const seen = new Set(); plan.links = plan.links.map(({ q, ...l }) => ({ ...l, a: to[l.a] || l.a, b: to[l.b] || l.b })).filter(l => { const k = l.a + '>' + l.b + '>' + l.i; return !seen.has(k) && seen.add(k); });
  return to;
}
const gauge = p => { if (!p.man && p.nodes.some(n => isEnd(n) && !n.g && !n.rate && !ENDS.has(n))) compute(p); return p; }; // combien de broyeurs ? il faut savoir ce qui arrive
let machines = (plan, mk) => gauge(plan).nodes.reduce((s, n) => s + count(n, mk), 0);

// ---- Usine géante : plus de LOT dessins une fois éclatée ----
// En mémoire, chaque machine existe. Sur l'appareil et dans Annuler, on ne garde que les groupes : la disposition se recalcule, toujours la même.
// Seul ce que la personne a changé est noté : `ps` (places et état des machines d'un groupe touché), `mv` (bâtiment seul déplacé), `fr` (posé à la main, hors rangement).
const LOT = 300, HOME = new WeakMap(); // HOME : la place prévue de chaque machine
const lot = p => !p.man && p.nodes.length > LOT && p.nodes.some(n => n.g);
let drawn = (p, mk) => gauge(p).nodes.reduce((s, n) => s + (n.g ? 1 : p.x && !n.x0 || n.x1 ? Math.max(1, count(n, mk)) : 1), 0); // dessins, une fois éclaté ce qui doit l'être
const away = n => { const h = HOME.get(n); return !!h && (h[0] !== n.x || h[1] !== n.y); }, tight = q => +q.toPrecision(12);
function shrink(plan, clear) { // forme compacte, sans toucher au plan ; clear : oublie les déplacements
  const G = {}, to = {}, nodes = [];
  for (const n of plan.nodes) if (n.g) { if (!G[n.g]) nodes.push(G[n.g] = []); G[n.g].push(n); to[n.id] = n.g; } else { const m = { ...n }; if (clear) { delete m.fr; delete m.mv; delete m.ps; } else if (!m.fr && away(n)) m.mv = [n.x, n.y]; nodes.push(m); }
  const seen = new Set(), links = []; for (const { q, ...l } of plan.links) { const a = to[l.a] || l.a, b = to[l.b] || l.b, k = a + '>' + b + '>' + l.i; if (!seen.has(k)) { seen.add(k); links.push({ ...l, a, b }); } }
  return { links, nodes: nodes.map(P => {
    if (!Array.isArray(P)) return P; const n = { ...P[0], id: P[0].g }, d = P.filter(p => p.done).length, mid = k => Math.round(P.reduce((s, p) => s + p[k], 0) / P.length); delete n.g; delete n.new; delete n.ex; delete n.bs; delete n.md; n.x = mid('x'); n.y = mid('y'); n.done = d === P.length;
    if (n.k === 'r') { const c = P[0].c; n.n = P.length; if (P.some(p => p.c !== c || p.n > 1)) { n.n = P.reduce((s, p) => s + p.n, 0); n.c = tight(P.reduce((s, p) => s + amount(p), 0) / n.n * 100); } } else n.rate = tight(P.reduce((s, p) => s + p.rate, 0));
    if (d && d < P.length || !clear && P.some(away)) n.ps = P.map(p => [p.x, p.y, !!p.done]); return n;
  }) };
}
// Déploie une forme compacte. Le résultat ne dépend que des groupes et des liens : recharger ou annuler rend exactement la même usine.
function expand(plan, mk = 2, keep = true) {
  fitLines(plan); compute(plan, { mk }); const O = {}, K = {}, ix = {}; plan.nodes.forEach((n, k) => { ix[n.id] = k; if (n.ps || n.mv) O[n.id] = { ps: n.ps && builtFirst(n, mk), mv: n.mv }; delete n.ps; delete n.mv; if (n.fr && count(n, mk) > 1) delete n.fr; });
  plan.links = plan.links.filter(l => l.a in ix && l.b in ix).sort((p, q) => ix[p.a] - ix[q.a] || ix[p.b] - ix[q.b] || (p.i < q.i ? -1 : p.i > q.i ? 1 : 0));
  const put = () => { plan.rt = []; tidy(plan, plan.nodes.filter(n => !n.fr)); }; put(); unfold(plan, mk); put();
  for (const n of plan.nodes) {
    if (!n.fr) HOME.set(n, [n.x, n.y]); const o = O[n.g || n.id]; if (!o) continue; if (o.mv) { if (keep) [n.x, n.y] = o.mv; continue; }
    const j = n.g ? K[n.g] = (K[n.g] ?? -1) + 1 : 0, s = o.ps[j]; if (!s) { n.done = o.ps.every(e => e[2]); continue; } n.done = !!s[2]; if (keep && s[0] != null) [n.x, n.y] = s;
  }
  // places notées pour une autre disposition (équipement changé depuis) : elles se recouvriraient, on garde le rangement
  if (keep) { const N = plan.nodes.filter(n => !n.fr), ok = seats(N); if (N.some(n => !ok(n.x, n.y, n))) N.forEach(n => [n.x, n.y] = HOME.get(n)); }
  for (const n of plan.nodes) if (n.fr) [n.x, n.y] = nearestFree({ nodes: plan.nodes.filter(m => m !== n) }, n.x, n.y); // posé à la main : il s'écarte si le rangement lui passe dessus
  return plan;
}
const lite = p => { if (!lot(p)) return p; const { rt, ...q } = p; return { ...q, ...shrink(p) }; }; // ce qui part en sauvegarde
// Ce qui fixe la disposition. `all` : tout ce qui n'est pas une place ou un état.
const sig = (c, p, all) => JSON.stringify([lineCap('IronPlate'), lineCap('Water'), p.h ? 1 : 0, p.x ? 1 : 0, p.eq ? 1 : 0, c.nodes.map(({ x, y, ps, mv, done, ...n }) => all ? n : [n.id, n.r || n.item, n.n, n.x0, n.x1, n.fr, n.c, n.rate, n.pur]), c.links.map(l => l.a + '>' + l.b + '>' + l.i).sort()]);
// Remet une forme compacte dans une usine déjà déployée de même structure : seules les places et les états changent.
function putBack(plan, c) {
  const M = {}, K = {}; c.nodes.forEach(n => M[n.id] = n);
  for (const n of plan.nodes) { const m = M[n.g || n.id], j = n.g ? K[n.g] = (K[n.g] ?? -1) + 1 : 0, s = m.ps?.[j], h = HOME.get(n); n.done = s ? !!s[2] : !!m.done; if (n.fr) { n.x = m.x; n.y = m.y; } else [n.x, n.y] = s && s[0] !== null ? s : m.mv || h; }
}

// Disposition en arbre : ressources d'abord, produit fini à la fin. Les machines d'un même groupe restent en bloc.
function tidy(plan, nodes = plan.nodes, ox = 0, oy = 0) {
  if (!nodes.length) return; const U = {}, of = {}; // plan.h : l'arbre coule de gauche à droite (paysage)
  for (const n of nodes) if (n.ps) n.ps = n.ps.map(q => [null, null, q[2]]); // un groupe replié oublie ses anciennes places, pas ses machines construites
  for (const n of nodes) { const u = of[n.id] = n.g || n.id; (U[u] ||= []).push(n); }
  // un groupe trop gros pour un convoyeur devient plusieurs lignes indépendantes, chacune avec les siens
  let many = false; if (!plan.eq) for (const u of Object.keys(U)) {
    const P = U[u], shop = P[0].md !== undefined, per = P[0].g ? perLine(P[0], P.length) : P.length; if (per >= P.length && !shop) continue; const no = n => +n.id.slice(n.id.lastIndexOf('_') + 1); P.sort((a, b) => no(a) - no(b)); delete U[u]; many = true;
    let m, k = 0, w = per; for (const n of P) { if (shop && n.md !== m) { m = n.md; k = 0; w = perLine(n, P.length); } const v = of[n.id] = u + '#' + (shop ? m + '.' : '') + Math.floor(k++ / w); (U[v] ||= []).push(n); }
  }
  if (nodes.length >= plan.nodes.filter(n => !n.fr).length) plan.ln = lanesKey(plan);
  const us = Object.keys(U), isSrc = u => U[u][0].k === 'src', L = [], had = new Set(); for (const l of plan.links) { const a = of[l.a], b = of[l.b], k = a + '>' + b; if (a && b && a !== b && !had.has(k)) { had.add(k); L.push([a, b]); } }
  const out = {}, seen = {}, E = []; us.forEach(u => out[u] = []); L.forEach(([a, b]) => out[a].push(b));
  const indeg = Object.fromEntries(us.map(u => [u, 0])); L.forEach(l => indeg[l[1]]++);
  const dfs = u => { seen[u] = 1; for (const v of out[u]) { if (seen[v] === 1) continue; E.push([u, v]); if (!seen[v]) dfs(v); } seen[u] = 2; };
  [...us].sort((a, b) => isSrc(b) - isSrc(a) || indeg[a] - indeg[b]).forEach(u => seen[u] || dfs(u));
  const lay = {}; us.forEach(u => lay[u] = 0);
  for (let k = 0, ch = true; ch && k < us.length + 2; k++) { ch = false; for (const [a, b] of E) if (lay[b] < lay[a] + 1) { lay[b] = lay[a] + 1; ch = true; } }
  // rapprocher chaque arrivée de son premier usage
  for (const u of us) { const t = E.filter(e => e[0] === u).map(e => lay[e[1]]); if (t.length && !E.some(e => e[1] === u)) lay[u] = Math.min(...t) - 1; }
  const keep = (plan.rt || []).filter(r => !Object.keys(r.at).some(id => of[id]) && Object.keys(r.at).some(id => plan.nodes.some(n => n.id === id)));
  if (plan.eq) { plan.rt = keep; loose(plan, us, U, E, lay, ox, oy); } else plan.rt = keep.concat(columns(plan, us, U, of, lay, L, ox, oy, many));
}
// Des lignes sans aucun convoyeur entre elles se rangent en colonnes, pour approcher la forme de l'écran : la première en haut à gauche, puis de haut en bas (debout : de gauche à droite).
// Une usine d'un seul tenant garde sa disposition ; plusieurs blocs différents ne se rangent que si l'ensemble serait trop étiré.
function columns(plan, us, U, of, lay, L, ox, oy, many) {
  const all = () => manifold(plan, us, U, of, lay, ox, oy); if (!plan.nodes.some(n => n.g)) return all();
  // Un seul bloc coupé en lignes et trop haut : des rangées plus longues, puis des étapes étalées sur plusieurs rangs, que les convoyeurs longent par leurs passages.
  const draw = (g, list, y, x0, y0) => {
    const go = (y, fit) => { const rt = manifold(fit ? { ...g, fit } : g, list, U, of, y, x0, y0), b = span({ us: list }, rt); return { rt, b, fit, q: (b[2] - b[0]) / (b[3] - b[1]), at: M.map(n => [n.x, n.y]) }; }, M = list.flatMap(u => U[u]), use = r => { M.forEach((n, k) => [n.x, n.y] = r.at[k]); return r; };
    let r = go(y); if (r.q > .9 || !list.some(u => u.includes('#'))) return r; if (M.length <= LOT) { const t = go(y, true); if (t.q > r.q) r = t; }
    if (r.q < .75) {
      use(r); const T = []; for (const u of list) { const c = U[u].map(n => x ? n.x : n.y), a = U[u].map(n => x ? n.y : n.x), t = T[y[u]] ||= { w: 0, h: 0, L: [] }, h = Math.max(...c) - Math.min(...c) + W + 2.5; t.L.push([u, Math.min(...c), h]); t.h += h; t.w = Math.max(t.w, Math.max(...a) - Math.min(...a) + W); }
      const K = T.filter(Boolean), lane = Math.max(2, (r.b[2] - r.b[0] - K.reduce((s, t) => s + t.w, 0)) / K.length), top = Math.max(...K.map(t => t.h)); let H = top; const wide = H => K.reduce((s, t) => s + (t.w + lane) * Math.ceil(t.h / H), 0); for (let k = 1; k < 60 && wide(H) < H * 1.5; k++) H = top / (1 + k / 4);
      const z = {}; let o = 0; for (const t of K) { const n = Math.ceil(t.h / H - 1e-9); let c = 0; for (const [u, , h] of t.L.sort((p, q) => p[1] - q[1])) { z[u] = o + Math.min(n - 1, Math.floor((c + h / 2) / t.h * n)); c += h; } o += n; }
      const t = go(z, r.fit); if (t.q > r.q) r = t;
    }
    return use(r);
  };
  const up = {}, root = x => { while (up[x] !== undefined) x = up[x]; return x; }; for (const [a, b] of L) { const p = root(a), q = root(b); if (p !== q) up[p] = q; }
  const G = new Map(); for (const u of us) { const r = root(u); (G.get(r) || G.set(r, { us: [], links: [], h: plan.h, wide: plan.wide }).get(r)).us.push(u); } const x = plan.h ? 0 : 1, span = (g, rt) => { const b = [1e9, 1e9, -1e9, -1e9], put = (...p) => { b[0] = Math.min(b[0], p[x]); b[1] = Math.min(b[1], p[1 - x]); b[2] = Math.max(b[2], p[x]); b[3] = Math.max(b[3], p[1 - x]); }; for (const u of g.us) for (const n of U[u]) { put(n.x, n.y); put(n.x + W, n.y + W); } for (const r of rt) for (const s of [...r.seg, ...r.drop.map(d => d.slice(1))]) { put(s[0], s[1]); put(s[2], s[3]); } return b; }, far = (w, h) => Math.abs(Math.log(w / h / WIDE));
  if (G.size < 2) return many ? draw(plan, us, lay, ox, oy).rt : all();
  if (!many) { const rt = all(), b = span({ us }, rt), q = (b[2] - b[0]) / (b[3] - b[1]); if (q > .6 && q < 3) return rt; }
  for (const l of plan.links) if (of[l.a] && of[l.b]) G.get(root(of[l.a])).links.push(l);
  // chaque ligne est dessinée seule, à l'origine
  const no = g => Math.min(...g.us.map(u => { const m = /#(\d+)\.?(\d*)$/.exec(u); return m ? +m[1] + (m[2] ? +m[2] / 1e4 : 0) : 1e9; })), B = [...G.values()].map((g, k) => { const lo = Math.min(...g.us.map(u => lay[u])), y = Object.fromEntries(g.us.map(u => [u, lay[u] - lo])); Object.assign(g, draw(g, g.us, y, 0, 0)); return { g, k, n: no(g), w: g.b[2] - g.b[0], h: g.b[3] - g.b[1] }; }).sort((p, q) => p.n - q.n || p.k - q.k);
  // le nombre de colonnes qui approche le mieux la forme voulue
  const A = 5, S = 2, sum = B.reduce((s, b) => s + b.h + S, 0), big = Math.max(...B.map(b => b.h + S)); let best = null;
  const fill = H => { const K = [[]]; let h = 0; for (const b of B) { if (h && h + b.h + S > H + .01) { K.push([]); h = 0; } K[K.length - 1].push(b); h += b.h + S; } return K; };
  for (let c = 1; c <= B.length; c++) {
    let H = Math.max(big, sum / c), K = fill(H); while (K.length > c) K = fill(H = Math.min(...K.slice(0, -1).map((k, i) => k.reduce((s, b) => s + b.h + S, 0) + K[i + 1][0].h + S))); // la plus petite hauteur qui suffit
    const w = K.reduce((s, k) => s + Math.max(...k.map(b => b.w)) + A, -A), h = Math.max(...K.map(k => k.reduce((s, b) => s + b.h + S, -S))), f = far(w, h); if (!best || f < best.f - 1e-9) best = { f, K }; else if (w / h > WIDE * 3) break;
  }
  const rt = []; let a = 0; for (const k of best.K) {
    let c = 0; for (const { g, w, h } of k) {
      const R2 = v => Math.round(v * 100) / 100, da = a - g.b[0], dc = c - g.b[1], dx = R2(ox + (plan.h ? da : dc)), dy = R2(oy + (plan.h ? dc : da)), at = ([p, q]) => [R2(p + dx), R2(q + dy)]; c += h + S;
      for (const u of g.us) for (const n of U[u]) [n.x, n.y] = at([n.x, n.y]);
      for (const r of g.rt) { r.seg = r.seg.map(s => [...at(s), ...at(s.slice(2))]); r.drop = r.drop.map(s => [s[0], ...at(s.slice(1)), ...at(s.slice(3))]); r.dot = r.dot.map(d => [...at(d), d[2]]); for (const id in r.at) r.at[id] = at(r.at[id]); if (r.chip) r.chip = at(r.chip); rt.push(r); }
    } a += Math.max(...k.map(b => b.w)) + A;
  }
  return rt;
}
const WIDE = 1.65; // forme visée : longueur dans le sens du courant sur largeur
// Place des éléments sur chaque couche au plus près de leurs voisins, sans chevauchement.
function order(R, nb, half, sweeps = 24) {
  const pos = {}; R.forEach(r => { let c = 0; r.forEach(u => { pos[u] = c + half(u); c += 2 * half(u); }); r.forEach(u => pos[u] -= c / 2); });
  const avg = u => nb[u]?.length ? nb[u].reduce((s, v) => s + pos[v], 0) / nb[u].length : pos[u];
  for (let k = 0; k < sweeps; k++) for (const r of k % 2 ? [...R].reverse() : R) {
    const w = r.map(u => [u, avg(u)]).sort((a, b) => a[1] - b[1]);
    const p = w.map(x => x[1]); for (let i = 1; i < p.length; i++) p[i] = Math.max(p[i], p[i - 1] + half(w[i][0]) + half(w[i - 1][0]));
    const sh = p.reduce((s, v, i) => s + v - w[i][1], 0) / p.length;
    w.forEach(([u], i) => pos[u] = p[i] - sh); r.splice(0, r.length, ...w.map(x => x[0]));
  }
  return pos;
}
// Mode équilibré : blocs de machines, un lien par branchement exact.
function loose(plan, us, U, E, lay, ox, oy) {
  const H = plan.h, N = us.reduce((s, u) => s + U[u].length, 0), big = Math.max(...us.map(u => U[u].length)), wrap = big < 2 ? 1 : Math.max(H ? 5 : 4, Math.min(H ? 10 : 6, Math.ceil(Math.sqrt(N) * (H ? .7 : .55))));
  const colsOf = u => Math.ceil(U[u].length / wrap), half = u => Math.min(wrap, U[u].length) * 2, rows = []; us.forEach(u => (rows[lay[u]] ||= []).push(u));
  const R = rows.filter(Boolean), nb = {}; us.forEach(u => nb[u] = []); E.forEach(([a, b]) => { nb[a].push(b); nb[b].push(a); });
  const pos = order(R, nb, half), min = Math.min(...us.map(u => pos[u] - half(u))), step = H ? 6 : 5; let along = 0;
  R.forEach(r => {
    let last = 0; const deep = Math.max(...r.map(colsOf));
    r.forEach(u => {
      let t = Math.round(pos[u] - half(u) - min); if (t < last) t = last; last = t + 2 * half(u);
      U[u].forEach((n, i) => { const c = Math.floor(i / wrap), w = t + (i % wrap) * 4, d = along + c * 5; n.x = H ? ox + d : ox + w; n.y = H ? oy + w : oy + d; });
    });
    along += step + (deep - 1) * 5;
  });
}
// Mode manifold : chaque groupe forme des rangées serrées, longées par une ligne d'entrée par ingrédient et une ligne de sortie,
// et tous les trajets sont à angle droit. Repère interne : a = sens du courant, c = travers. Rend les tracés [{i, seg, drop, dot, chip, at}].
function manifold(plan, us, U, of, lay, ox, oy) {
  const T = 3, G = plan.wide ? 1.5 : .5, R2 = v => Math.round(v * 100) / 100, ins = {}, outs = {}, nets = {}; us.forEach(u => { ins[u] = []; outs[u] = []; });
  for (const l of plan.links) { const a = of[l.a], b = of[l.b]; if (!a || !b || a === b) continue; if (!outs[a].includes(l.i)) outs[a].push(l.i); if (!ins[b].includes(l.i)) ins[b].push(l.i); const t = (nets[a + '>' + l.i] ||= { a, i: l.i, to: new Set() }).to; t.add(b); }
  const NL = Object.values(nets), one = u => U[u].length < 2; let flat = plan.h ? 1.3 : .9; const huge = plan.fit || us.reduce((s, u) => s + U[u].length, 0) > LOT, most = huge ? 48 : 8, cols = u => one(u) ? 1 : Math.max(2, Math.min(most, Math.ceil(Math.sqrt(U[u].length * flat)))), rowsN = u => Math.ceil(U[u].length / cols(u));
  const rowH = u => T + G * (ins[u].length + outs[u].length) + G, high = u => one(u) ? T + 1 : rowsN(u) * rowH(u) + 1, wide = u => cols(u) * (T + G) - G;
  // usine géante : des rangées plus ou moins longues, pour que l'ensemble tienne à peu près dans un écran
  if (huge) { const size = k => { flat = k; const w = [], h = []; us.forEach(u => { const L = lay[u]; w[L] = Math.max(w[L] || 0, wide(u)); h[L] = (h[L] || 0) + high(u); }); return w.reduce((s, v) => s + (v || 0) + 3, 0) / Math.max(...h.filter(Boolean)); }, want = plan.h ? 1.5 : 1.3, gap = k => Math.abs(Math.log(size(k) / want)); flat = [.3, .5, .9, 1.3, 2, 3, 4.5, 7, 11].reduce((a, b) => gap(b) < gap(a) ? b : a); }
  // couches, avec un passage réservé pour chaque trajet qui saute une couche
  const rows = []; us.forEach(u => (rows[lay[u]] ||= []).push(u)); for (let k = 0; k < rows.length; k++) rows[k] ||= [];
  const nb = {}, dum = new Set(), tie = (a, b) => { (nb[a] ||= []).push(b); (nb[b] ||= []).push(a); };
  NL.forEach((n, k) => { n.k = k; const f = [...n.to].filter(b => lay[b] > lay[n.a]), top = Math.max(lay[n.a], ...f.map(b => lay[b])); n.rep = { [lay[n.a]]: n.a }; for (let L = lay[n.a] + 1; L < top; L++) { const d = `~${k}~${L}`; dum.add(d); rows[L].push(d); n.rep[L] = d; tie(n.rep[L - 1], d); } f.forEach(b => tie(n.rep[lay[b] - 1], b)); n.fwd = f; n.back = [...n.to].filter(b => lay[b] <= lay[n.a]); });
  const half = u => dum.has(u) ? .5 : high(u) / 2, pos = order(rows, nb, half, 30), all = rows.flat(), min = Math.min(...all.map(u => pos[u] - half(u))), top = {};
  let bottom = 0; rows.forEach(r => { let last = 0; r.forEach(u => { let t = Math.round((pos[u] - half(u) - min) * 2) / 2; if (t < last) t = last; top[u] = t; last = t + 2 * half(u); bottom = Math.max(bottom, last); }); });
  // usine géante : les bandes vides d'un bord à l'autre sont resserrées
  if (huge) { const I = all.map(u => [top[u], top[u] + 2 * half(u), u]).sort((a, b) => a[0] - b[0]); let end = 0, cut = 0; for (const [t, e, u] of I) { if (t - end > 2) cut += t - end - 2; top[u] = t - cut; end = Math.max(end, e); } bottom -= cut; }
  // l'ordre des lignes d'entrée suit la provenance, pour limiter les croisements
  const mid = u => top[u] + half(u); us.forEach(b => { const from = i => { const v = NL.filter(n => n.i === i && n.to.has(b)).map(n => mid(n.rep[lay[b] - 1] || n.a)); return v.reduce((s, x) => s + x, 0) / v.length; }; ins[b].sort((i, j) => one(b) ? from(i) - from(j) : from(j) - from(i)); });
  const mc = (u, r) => one(u) ? top[u] + .5 : top[u] + .5 + r * rowH(u) + G * ins[u].length;
  const inC = (u, i) => { const j = ins[u].indexOf(i); return one(u) ? [mc(u, 0) + T * (j + 1) / (ins[u].length + 1)] : Array.from({ length: rowsN(u) }, (_, r) => mc(u, r) - G * (j + 1)); };
  const outC = (u, i) => { const j = outs[u].indexOf(i); return one(u) ? [mc(u, 0) + T * (j + 1) / (outs[u].length + 1)] : Array.from({ length: rowsN(u) }, (_, r) => mc(u, r) + T + G * (j + 1)); };
  // canaux entre les couches : chaque trajet y reçoit sa propre voie
  const ch = rows.map(() => []); ch[-1] = []; let lanes = 0; const use = (L, n, l, r, via, wl = [], wr = [], wv = 0) => { const own = n.ch ||= {}; let e = own[L]; if (!e) ch[L].push(e = own[L] = { n, l: [], r: [], via: [], wl: [], wr: [], wv: [] }); e.l.push(...l); e.r.push(...r); if (via !== undefined) { e.via.push(via); e.wv.push(wv); } e.wl.push(...wl); e.wr.push(...wr); return e; };
  // débit de chaque rangée : il dit plus loin où une ligne se divise et où elle se réunit
  const exact = new Map(); for (const l of plan.links) if (l.q > 0 && of[l.a] && of[l.b]) for (const k of [of[l.a] + '|' + l.i + '|o' + l.a, of[l.a] + '|' + l.i + '|i' + l.b]) exact.set(k, (exact.get(k) || 0) + l.q); // un débit par lien, quand il est connu : une machine peut avoir deux provenances
  const flowOf = (u, n, f) => { const q = cols(u), v = m => { const x = exact.get(n.a + '|' + n.i + (f === makes ? '|o' : '|i') + m.id) ?? f(m)[n.i]; return x > 0 && x < Infinity ? x : 1e-3; }; return Array.from({ length: one(u) ? 1 : rowsN(u) }, (_, r) => (one(u) ? U[u] : U[u].slice(r * q, r * q + q)).reduce((s, m) => s + v(m), 0)); }, sum_ = L => L.reduce((s, x) => s + x, 0);
  for (const n of NL) {
    for (const L in n.rep) { const u = n.rep[L], nx = n.rep[+L + 1], B = n.fwd.filter(b => lay[b] === +L + 1), r = B.flatMap(b => inC(b, n.i)), wr = B.flatMap(b => flowOf(b, n, needs)); if (nx) { r.push(mid(nx)); wr.push(sum_(n.fwd.filter(b => lay[b] > +L + 1).flatMap(b => flowOf(b, n, needs)))); } if (r.length) use(+L, n, dum.has(u) ? [mid(u)] : outC(u, n.i), r, undefined, dum.has(u) ? [1] : flowOf(u, n, makes), wr); }
    if (n.back.length) { n.bc = bottom + .5 + G * lanes++; const had = n.ch?.[lay[n.a]]; use(lay[n.a], n, had ? [] : outC(n.a, n.i), [], n.bc, had ? [] : flowOf(n.a, n, makes), [], sum_(n.back.flatMap(b => flowOf(b, n, needs)))); for (const b of n.back) { const w = flowOf(b, n, needs); use(lay[b] - 1, n, [], inC(b, n.i), n.bc, [], w, sum_(w)); } }
  }
  const start = [], width = []; let at = 0;
  const place = L => {
    const S = ch[L]; S.forEach(e => { const c = [...e.l, ...e.r, ...e.via]; e.lo = Math.min(...c); e.hi = Math.max(...c); e.flat = !e.via.length && e.hi - e.lo < .02; e.l0 = Math.min(...e.l); e.l1 = Math.max(...e.l); e.r0 = Math.min(...e.r); e.r1 = Math.max(...e.r); });
    const M = S.filter(e => !e.flat), pre = new Map(M.map(e => [e, M.filter(o => o !== e && o.l0 < e.r1 + .3 && o.l1 > e.r0 - .3 && o.l.some(x => e.r.some(y => Math.abs(x - y) < .3)))])), done = new Set(), at_ = []; let left = M.sort((p, q) => p.lo - q.lo), max = 0;
    while (left.length) { const e = left.find(e => pre.get(e).every(o => done.has(o))) || left[0]; left = left.filter(o => o !== e); let t = Math.max(1, ...pre.get(e).filter(o => done.has(o)).map(o => o.t + 1)); while (at_[t]?.some(o => o.lo < e.hi + .4 && e.lo < o.hi + .4)) t++; e.t = t; max = Math.max(max, t); done.add(e); (at_[t] ||= []).push(e); }
    const w = Math.max(S.length ? 2 : L < 0 ? 0 : 1, (max + 1) * G), pad = (w - (max + 1) * G) / 2; M.forEach(e => e.a = at + pad + e.t * G); at += w;
  };
  place(-1); rows.forEach((r, L) => { start[L] = at; width[L] = Math.max(0, ...r.filter(u => !dum.has(u)).map(wide)); at += width[L]; place(L); });
  // machines
  const xy = (a, c) => plan.h ? [R2(ox + a), R2(oy + c)] : [R2(ox + c), R2(oy + a)];
  us.forEach(u => U[u].forEach((n, k) => { const q = cols(u); n.ma = start[lay[u]] + (k % q) * (T + G); n.mc = mc(u, Math.floor(k / q)); [n.x, n.y] = xy(n.ma, n.mc); }));
  // Sur une colonne, chaque point divise ou réunit selon le sens du débit de part et d'autre.
  const forks = (e, home) => { const I = new Map(), O = new Map(), add = (M, c, w) => M.set(c, (M.get(c) || 0) + w); e.l.forEach((c, k) => add(I, c, e.wl[k])); e.r.forEach((c, k) => add(O, c, e.wr[k])); e.via.forEach((c, k) => add(home ? O : I, c, e.wv[k])); const i0 = sum_([...I.values()]), o0 = sum_([...O.values()]), eps = 1e-6; let f = 0; return [...new Set([...e.l, ...e.r, ...e.via])].sort((a, b) => a - b).map(c => { const g = f + (I.get(c) || 0) / i0 - (O.get(c) || 0) / o0, i = I.has(c) + (f > eps) + (g < -eps), o = O.has(c) + (f < -eps) + (g > eps); f = g; return [c, i > 1 && o > 1 ? 2 : i > 1 ? 1 : 0]; }); };
  const res = NL.map(n => {
    const o = { i: n.i, seg: [], drop: [], dot: [], at: {}, chip: null }, seg = (a, c, b, d) => { if (Math.abs(a - b) + Math.abs(c - d) > .01) o.seg.push([...xy(a, c), ...xy(b, d)]); }, dot = (a, c, k) => o.dot.push([...xy(a, c), k]); // k : 0 séparateur, 1 fusionneur, 2 les deux
    const row = (u, out) => { const L = out ? outs[u] : ins[u], j = L.indexOf(n.i), q = cols(u), e = start[lay[u]] + wide(u); (out ? outC : inC)(u, n.i).forEach((c, r) => {
      const ms = U[u].slice(r * q, r * q + q); ms.forEach(m => o.at[m.id] = [m.x, m.y]); if (one(u)) { const a = out ? ms[0].ma + T : ms[0].ma; o.drop.push([ms[0].id, ...xy(a, c), ...xy(a, c)]); return; }
      const p = m => m.ma + T * (j + 1) / (L.length + 1), first = p(ms[0]), last = p(ms[ms.length - 1]); if (out) seg(first, c, e, c); else seg(start[lay[u]], c, last, c);
      ms.forEach((m, k) => { const a = p(m), z = out ? m.mc + T : m.mc; o.drop.push(out ? [m.id, ...xy(a, z), ...xy(a, c)] : [m.id, ...xy(a, c), ...xy(a, z)]); if (out ? k > 0 : k < ms.length - 1) dot(a, c, +out); });
    }); };
    row(n.a, true); n.to.forEach(b => row(b, false));
    for (const L in n.rep) if (dum.has(n.rep[L])) seg(start[L], mid(n.rep[L]), start[L] + width[L], mid(n.rep[L]));
    for (let L = -1; L < rows.length; L++) { const e = n.ch?.[L]; if (!e) continue;
      const s = L < 0 ? 0 : start[L] + width[L], z = L + 1 < rows.length ? start[L + 1] : at, from = n.rep[L] === n.a ? start[L] + wide(n.a) : s;
      if (e.flat) { seg(from, e.l[0], z, e.r[0]); if (!o.chip) o.chip = xy((s + z) / 2, e.l[0]); continue; }
      const src = e.l.length ? e.l : e.via, m = src.reduce((x, y) => x + y, 0) / src.length; e.l.forEach(c => seg(from, c, e.a, c)); e.r.forEach(c => seg(e.a, c, z, c));
      if (e.lo < m) seg(e.a, m, e.a, e.lo); if (e.hi > m) seg(e.a, m, e.a, e.hi); forks(e, L === lay[n.a]).forEach(([c, k]) => { if (c > e.lo + .01 && c < e.hi - .01) dot(e.a, c, k); });
      if (e.via.length && L !== lay[n.a]) { const f = n.ch[lay[n.a]]; seg(f.a, n.bc, e.a, n.bc); }
      if (!o.chip) o.chip = e.l.length === 1 ? xy(plan.h ? (from + e.a) / 2 : e.a, plan.h ? e.l[0] : (e.lo + e.hi) / 2) : xy(e.a, (e.lo + e.hi) / 2);
    }
    return o;
  });
  us.forEach(u => U[u].forEach(n => { delete n.ma; delete n.mc; })); return res;
}
// Un lien est « tracé » si ses deux bouts font partie d'un même trajet de manifold.
const covers = (r, l) => r.i === l.i && l.a in r.at && l.b in r.at;
const neat = p => { if (p.eq || !p.rt) return false; const by = {}, at = {}; p.rt.forEach(r => { (by[r.i] ||= []).push(r); for (const id in r.at) at[id] ||= r.at[id]; }); return p.links.every(l => by[l.i]?.some(r => covers(r, l))) && p.nodes.every(n => { const a = at[n.id]; return !a || a[0] === n.x && a[1] === n.y; }); };

// Place libre ? Les nœuds sont rangés par carreaux de la taille d'une machine : seuls les carreaux voisins sont regardés.
function seats(nodes) {
  const G = new Map(), key = (i, j) => i * 65536 + j, at = v => Math.floor(v / W); for (const n of nodes) { const k = key(at(n.x), at(n.y)), L = G.get(k); L ? L.push(n) : G.set(k, [n]); }
  return (x, y, me) => { const i = at(x), j = at(y); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const n of G.get(key(a, b)) || []) if (n !== me && Math.abs(n.x - x) < W && Math.abs(n.y - y) < W) return false; return true; };
}
function nearestFree(plan, x, y) {
  const ok = seats(plan.nodes.length > LOT ? plan.nodes.filter(n => Math.abs(n.x - x) < 64 && Math.abs(n.y - y) < 64) : plan.nodes);
  for (let r = 0; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy += Math.abs(dx) === r ? 1 : 2 * r) if (ok(x + dx, y + dy)) return [x + dx, y + dy];
  return [x, y];
}

// Transforme une solution du moteur en nœuds. Avec `merge`, agrandit les bâtiments déjà posés.
function build(plan, sol, goals, { merge = false, out = true, mine } = {}) {
  const add = [], base = merge ? plan.nodes : [];
  const get = (f, mk) => { const e = base.find(f); if (e) return e; const n = mk(); add.push(n); return n; };
  for (const [r, a] of Object.entries(sol.recipes)) { const n = get(n => n.k === 'r' && n.r === r, () => newRecipe(r, 1e-9, 0, 0)); setAmount(n, (add.includes(n) ? 0 : amount(n)) + a); }
  for (const [item, q] of Object.entries(sol.raw)) { const n = get(n => n.k === 'src' && n.item === item && !n.sh && !n.via, () => ({ id: uid(), k: 'src', item, rate: 0, x: 0, y: 0 })); n.rate += q; }
  mine?.(add); // une partie peut venir de foreuses déjà bâties ailleurs (miners.js)
  if (out) for (const item in goals) if (item !== 'Power') add.push({ id: uid(), k: 'out', item, rate: goals[item] * sol.t, x: 0, y: 0 });
  // reste solide : au broyeur, ou en stockage s'il le refuse (déchets radioactifs)
  for (const item in sol.surplus) if (sol.surplus[item] > .01 && !fluid(item) && !(item in goals)) { const k = ITEMS[item][2] > 0 ? 'sink' : 'out'; get(n => n.k === k && n.item === item && !n.rate && !n.via, () => ({ id: uid(), k, item, rate: 0, x: 0, y: 0 })); }
  plan.nodes.push(...add); autolink(plan);
  // Un débit trop infime pour être relié (moins de 0,01/min) ne mérite pas de bâtiment : on retire les nouveaux venus sans débouché, puis ceux qui ne servaient qu'à eux.
  for (let gone = true; gone;) {
    const from = new Set(plan.links.map(l => l.a)), D = new Set(add.filter(n => (n.k === 'src' || n.k === 'r' && !RATE[n.r].gen) && !from.has(n.id) && Object.values(makes(n)).every(q => q < .02)).map(n => n.id));
    gone = D.size > 0; if (!gone) break; plan.nodes = plan.nodes.filter(n => !D.has(n.id)); plan.links = plan.links.filter(l => !D.has(l.b)); for (let i = add.length; i--;) if (D.has(add[i].id)) add.splice(i, 1);
  }
  return add;
}

// Complète tout ce qui manque en amont (ou pour un seul nœud).
function complete(plan, only, q = {}) { // q : recettes permises, comme pour solve
  // le bâtiment visé et tout ce qui l'alimente déjà
  let set = null;
  if (only) { set = new Set([only]); for (const id of set) for (const l of plan.links) if (l.b === id) set.add(l.a); }
  autolink(plan, set);
  const C = compute(plan), D = {}, free = {}; for (const o of Object.values(spare(plan, C))) for (const i in o) free[i] = (free[i] || 0) + o[i];
  for (const n of plan.nodes) {
    const s = C.st[n.id];
    if (!set || set.has(n.id)) for (const i in s.miss) D[i] = (D[i] || 0) + s.miss[i];
    for (const i in s.left) free[i] = (free[i] || 0) + s.left[i];
  }
  if (!Object.keys(D).length) return { ok: true, add: [] };
  const sol = solve({ goals: D, free, ...q });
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
  for (const i of new Set(src.map(n => n.item))) { let g = src.filter(n => n.item === i), q = s.raw[i] || 0; const lent = g.filter(n => n.sh).reduce((a, n) => a + n.rate, 0); if (lent && q >= lent && g.some(n => !n.sh)) { g = g.filter(n => !n.sh); q -= lent; } const cur = g.reduce((a, n) => a + n.rate, 0); /* ce qui est emprunté ailleurs ne bouge pas : seules les foreuses d'ici s'ajustent */ g.forEach(n => q < 1e-6 ? drop.add(n.id) : n.rate = cur ? n.rate * q / cur : q / g.length); }
  for (const i in s.raw) if (!src.some(n => n.item === i)) { const [x, y] = nearestFree(plan, plan.nodes[0].x, Math.min(...plan.nodes.flatMap(n => [n.y, ...(n.ps || []).map(q => q[1] ?? n.y)])) - 5); const n = { id: uid(), k: 'src', item: i, rate: s.raw[i], x, y }; plan.nodes.push(n); add.push(n); }
  plan.nodes = plan.nodes.filter(n => !drop.has(n.id)); plan.links = plan.links.filter(l => !drop.has(l.a) && !drop.has(l.b));
  autolink(plan); return true;
}

// Cadenas des ratios : tout ce qui est relié suit la même proportion.
function scaleChain(plan, id, k) {
  const seen = new Set([id]), q = [id];
  while (q.length) { const u = q.pop(); for (const l of plan.links) for (const v of l.a === u ? [l.b] : l.b === u ? [l.a] : []) if (v && !seen.has(v)) { seen.add(v); q.push(v); } }
  for (const n of plan.nodes) if (seen.has(n.id) && n.id !== id) { if (n.k === 'r') setAmount(n, amount(n) * k); else if (n.rate) n.rate *= k; }
}
