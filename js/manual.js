// Mode manuel : convoyeurs et tuyaux posés un par un, séparateurs, fusionneurs et jonctions réels. Aucun accès au DOM.
/* plan.man = true. Nœuds en plus : 'split' (1 entrée, 3 sorties), 'merge' (3 entrées, 1 sortie), 'tee' (jonction de tuyaux, 4 côtés).
   lien : {id, a, ap, b, bp, pts:[[x, y]…], mk?, par?, fl?} ; a ou b vaut null quand le bout est libre. par : lignes en parallèle. ap/bp : 'o:pièce', 'i:pièce' ou 's0'…'s3' (côté d'un nœud logistique).
   Les coordonnées sont en cases. Un nœud logistique fait une case. split.ov : côté qui ne reçoit que le surplus (séparateur intelligent) ; merge.ov : côté servi en premier (groupeur prioritaire). n.rot : côté des entrées d'une machine (0 gauche, 1 haut, 2 droite, 3 bas). */
const LOGI = { split: { in: 1, out: 3 }, merge: { in: 3, out: 1 }, tee: { in: 3, out: 3 } };
const isLogi = n => n.k in LOGI, sizeOf = n => isLogi(n) ? 1 : W, SIDES = [[-1, 0], [0, -1], [1, 0], [0, 1]];
const r2 = v => Math.round(v * 100) / 100;

// Tous les branchements possibles d'un nœud, avec leur position et leur direction vers l'extérieur.
function ports(n) {
  if (isLogi(n)) return SIDES.map(([dx, dy], k) => ({ p: 's' + k, io: 'any', x: r2(n.x + .5 + dx / 2), y: r2(n.y + .5 + dy / 2), dx, dy, fl: n.k === 'tee' }));
  const ins = n.k === 'r' ? Object.keys(RATE[n.r].netIn) : n.k === 'src' ? [] : [n.item], outs = n.k === 'r' ? Object.keys(RATE[n.r].netOut).filter(i => i !== 'Power') : n.k === 'src' ? [n.item] : [], rot = n.rot || 0;
  const sort = (L, o) => o ? [...L].sort((a, b) => o.indexOf(a) - o.indexOf(b)) : L;
  const side = (L, s, io) => L.map((i, k) => { const [dx, dy] = SIDES[s], t = W * (k + 1) / (L.length + 1); return { p: io[0] + ':' + i, io, i, fl: fluid(i), dx, dy, x: r2(n.x + (dx ? (dx > 0 ? W : 0) : t)), y: r2(n.y + (dy ? (dy > 0 ? W : 0) : t)) }; });
  return [...side(sort(ins, n.pi), rot, 'in'), ...side(sort(outs, n.po), (rot + 2) % 4, 'out')];
}
const portOf = (n, p) => n && ports(n).find(q => q.p === p);
const linksAt = (plan, id) => plan.links.filter(l => l.a === id || l.b === id);
const portBusy = (plan, id, p, skip) => plan.links.some(l => l !== skip && (l.a === id && l.ap === p || l.b === id && l.bp === p));

// ---- Tracé à angle droit ----
const tidyPts = pts => { // retire les doublons et les points alignés
  const o = []; for (const q of pts) { const p = [r2(q[0]), r2(q[1])], a = o[o.length - 1], b = o[o.length - 2]; if (a && Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]) < .015) continue; if (b && (Math.abs(a[0] - b[0]) < .015 && Math.abs(p[0] - a[0]) < .015 && (a[1] - b[1]) * (p[1] - a[1]) > 0 || Math.abs(a[1] - b[1]) < .015 && Math.abs(p[1] - a[1]) < .015 && (a[0] - b[0]) * (p[0] - a[0]) > 0)) o.pop(); o.push(p); }
  return o.length > 1 ? o : [pts[0].map(r2), pts[pts.length - 1].map(r2)];
};
// Cherche le tracé le plus simple entre A et B {x, y, dx, dy} ; sans direction (0, 0), le bout est libre.
// Il contourne les machines, évite de longer un autre convoyeur et préfère peu de virages et de croisements. own : lien à ignorer.
function route(plan, A, B, own) {
  const st = .5, s = [r2(A.x + (A.dx || 0) * st), r2(A.y + (A.dy || 0) * st)], e = [r2(B.x + (B.dx || 0) * st), r2(B.y + (B.dy || 0) * st)], F = 5, x0 = Math.min(s[0], e[0]) - F, x1 = Math.max(s[0], e[0]) + F, y0 = Math.min(s[1], e[1]) - F, y1 = Math.max(s[1], e[1]) + F;
  const box = [], hs = [], vs = []; for (const n of plan?.nodes || []) { const z = sizeOf(n); if (n.x < x1 && n.x + z > x0 && n.y < y1 && n.y + z > y0) box.push([n.x, n.y, n.x + z, n.y + z]); }
  for (const l of plan?.links || []) if (l !== own && l.pts) for (let i = 1; i < l.pts.length; i++) { const p = l.pts[i - 1], q = l.pts[i], a = Math.min(p[0], q[0]), b = Math.max(p[0], q[0]), c = Math.min(p[1], q[1]), d = Math.max(p[1], q[1]); if (a < x1 && b > x0 && c < y1 && d > y0) d - c < .02 ? hs.push([c, a, b]) : vs.push([a, c, d]); }
  // lignes de la grille : les deux bouts, le milieu, le tour des machines et le bord des convoyeurs voisins
  const lines = (a, b, v) => { const lo = Math.min(a, b), hi = Math.max(a, b), far = x => x < lo ? lo - x : x > hi ? x - hi : 0, L = a === b ? [a] : [a, b], M = v.sort((p, q) => far(p) - far(q)); for (const x of [(a + b) / 2, lo - 1, hi + 1, ...M]) if (far(x) <= F && L.length < 56 && !L.some(y => Math.abs(x - y) < .2)) L.push(r2(x)); return L.sort((p, q) => p - q); };
  const X = lines(s[0], e[0], [...box.flatMap(b => [b[0] - st, b[2] + st]), ...vs.flatMap(v => [v[0] - st, v[0] + st])]), Y = lines(s[1], e[1], [...box.flatMap(b => [b[1] - st, b[3] + st]), ...hs.flatMap(h => [h[0] - st, h[0] + st])]), nx = X.length, ny = Y.length, N = nx * ny;
  // coût de chaque tronçon : longueur, puis machines traversées, convoyeurs longés ou croisés
  const H = new Float64Array(N), Z = new Float64Array(N); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { H[j * nx + i] = i + 1 < nx ? X[i + 1] - X[i] : 1e9; Z[j * nx + i] = j + 1 < ny ? Y[j + 1] - Y[j] : 1e9; }
  const lay = (T, U, u, V, v, w, c0, c1, a, b, k) => { for (let j = 0; j < v; j++) if (V[j] > c0 && V[j] < c1) for (let i = 0; i + 1 < u; i++) { const m = Math.min(U[i + 1], b) - Math.max(U[i], a); if (m > .01) T[w ? i * nx + j : j * nx + i] += m * k; } };
  for (const b of box) { lay(H, X, nx, Y, ny, 0, b[1] + .02, b[3] - .02, b[0] + .02, b[2] - .02, 40); lay(Z, Y, ny, X, nx, 1, b[0] + .02, b[2] - .02, b[1] + .02, b[3] - .02, 40); lay(H, X, nx, Y, ny, 0, b[1] - .3, b[3] + .3, b[0], b[2], .8); lay(Z, Y, ny, X, nx, 1, b[0] - .3, b[2] + .3, b[1], b[3], .8); }
  for (const h of hs) { lay(H, X, nx, Y, ny, 0, h[0] - .32, h[0] + .32, h[1], h[2], 4); for (let j = 0; j + 1 < ny; j++) if (Y[j] < h[0] && Y[j + 1] >= h[0]) for (let i = 0; i < nx; i++) if (X[i] > h[1] - .1 && X[i] < h[2] + .1) Z[j * nx + i] += .9; }
  for (const v of vs) { lay(Z, Y, ny, X, nx, 1, v[0] - .32, v[0] + .32, v[1], v[2], 4); for (let i = 0; i + 1 < nx; i++) if (X[i] < v[0] && X[i + 1] >= v[0]) for (let j = 0; j < ny; j++) if (Y[j] > v[1] - .1 && Y[j] < v[2] + .1) H[j * nx + i] += .9; }
  // plus court chemin ; état = case × direction (0 gauche, 1 haut, 2 droite, 3 bas)
  const dirOf = (x, y) => x < 0 ? 0 : y < 0 ? 1 : x > 0 ? 2 : y > 0 ? 3 : -1, d0 = dirOf(A.dx, A.dy), d1 = dirOf(-B.dx || 0, -B.dy || 0), turn = (a, b) => a < 0 || b < 0 || a === b ? 0 : (a + 2) % 4 === b ? 60 : 1.3, S = Y.indexOf(s[1]) * nx + X.indexOf(s[0]), T = Y.indexOf(e[1]) * nx + X.indexOf(e[0]);
  const G = new Float64Array(N * 4).fill(1e9), from = new Int32Array(N * 4).fill(-1), Q = [], put = (f, k) => { let i = Q.length; Q.push([f, k]); while (i) { const p = i - 1 >> 1; if (Q[p][0] <= Q[i][0]) break; [Q[p], Q[i]] = [Q[i], Q[p]]; i = p; } }, pop = () => { const r = Q[0], z = Q.pop(); if (Q.length) { Q[0] = z; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[i][0] <= Q[c][0]) break; [Q[c], Q[i]] = [Q[i], Q[c]]; i = c; } } return r; };
  const h = c => Math.abs(X[c % nx] - e[0]) + Math.abs(Y[c / nx | 0] - e[1]); let end = -1, best = 1e9; if (S === T) return tidyPts([[A.x, A.y], s, [B.x, B.y]]);
  for (let d = 0; d < 4; d++) { G[S * 4 + d] = turn(d0, d); put(G[S * 4 + d] + h(S), S * 4 + d); }
  while (Q.length) {
    const [f, k] = pop(), c = k >> 2, d = k & 3, g = G[k]; if (f >= best) break; if (f > g + h(c) + 1e-9) continue; if (c === T) { const t = g + turn(d, d1); if (t < best) { best = t; end = k; } continue; }
    const i = c % nx, j = c / nx | 0; for (let q = 0; q < 4; q++) { if ((q + 2) % 4 === d) continue; const o = q === 0 ? i ? c - 1 : -1 : q === 2 ? i + 1 < nx ? c + 1 : -1 : q === 1 ? j ? c - nx : -1 : j + 1 < ny ? c + nx : -1; if (o < 0) continue; const w = g + (c === S && d !== q ? 1e9 : turn(d, q)) + (q === 0 ? H[o] : q === 2 ? H[c] : q === 1 ? Z[o] : Z[c]); if (w < G[o * 4 + q] - 1e-9) { G[o * 4 + q] = w; from[o * 4 + q] = k; put(w + h(o), o * 4 + q); } }
  }
  const P = []; for (let k = end; k >= 0; k = from[k]) P.push([X[(k >> 2) % nx], Y[(k >> 2) / nx | 0]]); return tidyPts([[A.x, A.y], ...P.reverse(), [B.x, B.y]]);
}
// Colle un bout du tracé sur (x, y) sans déplacer le reste.
function fixEnd(pts, port, start) {
  const P = start ? [...pts].reverse() : [...pts], n = P.length, e = P[n - 1], q = P[n - 2]; if (Math.abs(e[0] - port.x) + Math.abs(e[1] - port.y) < .015) return pts;
  P.pop(); const horiz = Math.abs(q[1] - e[1]) < .015; // dernier segment horizontal ?
  if (port.dx) { if (horiz && Math.abs(q[1] - port.y) > .015) { const x = port.x + port.dx * .35; P.push([x, q[1]], [x, port.y]); } else if (!horiz) P.push([q[0], port.y]); } else if (port.dy) { if (!horiz && Math.abs(q[0] - port.x) > .015) { const y = port.y + port.dy * .35; P.push([q[0], y], [port.x, y]); } else if (horiz) P.push([port.x, q[1]]); }
  P.push([port.x, port.y]); const r = tidyPts(P); return start ? r.reverse() : r;
}

// ---- Débits ----
// Partage égal entre des côtés plafonnés : ce qu'un côté refuse va aux autres. Part du côté k s'il en voulait autant que possible.
const fair = (total, caps, k) => { let left = total, m = caps.length, out = 0; for (let ch = true; ch;) { ch = false; const s = left / m; for (let j = 0; j < caps.length; j++) if (j !== k && !(out >> j & 1) && caps[j] <= s + 1e-12) { left -= caps[j]; m--; out |= 1 << j; ch = true; } } return left / m; };
const capOf = (l, set) => (l.fluid ? PIPES : BELTS)[l.mk !== undefined ? l.mk : (l.fluid ? set.pipe : set.belt) ?? 9] * (l.par || 1) || Infinity;
// Tuyaux : un réseau relié partage son fluide dans les deux sens (l.rev : le débit va de b vers a).
function pipes(plan, N, st, flow, set, bad) {
  const item = p => p && p[1] === ':' ? p.slice(2) : null, P = plan.links.filter(l => { delete l.rev; return l.fluid || [l.a, l.b].some(id => id && N[id].k === 'tee'); }), up = {}, root = x => up[x] === undefined || up[x] === x ? x : up[x] = root(up[x]), end = (l, s) => l[s] ? N[l[s]].k === 'tee' ? l[s] : l[s] + '|' + l[s + 'p'] : l.id + s, G = {};
  P.forEach(l => { l.fluid = true; const a = root(end(l, 'a')), b = root(end(l, 'b')); if (a !== b) up[a] = b; }); P.forEach(l => (G[root(end(l, 'a'))] ||= []).push(l));
  for (const g of Object.values(G)) {
    const S = {}, D = {}; for (const l of g) for (const [s, p] of [['a', 'ap'], ['b', 'bp']]) { const i = l[s] && item(l[p]); if (!i) continue; (l[p][0] === 'o' ? S : D)[end(l, s)] = [l[s], i, l[p][0] === 'o' ? st[l[s]].make[i] || 0 : st[l[s]].need[i] || 0]; }
    const kinds = new Set(Object.values(S).map(x => x[1])), i = kinds.size ? [...kinds][0] : Object.values(D)[0]?.[1] || null; g.forEach(l => { l.i = kinds.size > 1 ? '*' : i; l.fl = {}; }); if (!kinds.size) continue;
    if (kinds.size > 1) { bad.push({ l: g[0], i: '*' }); continue; } for (const l of g) for (const s of ['a', 'b']) { const d = D[end(l, s)]; if (d && d[1] !== i) bad.push({ l: { ...l, b: d[0] }, i }); }
    const adj = {}; g.forEach(l => { const a = end(l, 'a'), b = end(l, 'b'); (adj[a] ||= []).push([l, b, 1]); (adj[b] ||= []).push([l, a, -1]); }); const left = {}, want = {}, fin = k => D[k][2] < Infinity, wants = Object.keys(D).filter(k => D[k][1] === i).sort((a, b) => fin(b) - fin(a)); for (const k in S) left[k] = S[k][2]; for (const k of wants) want[k] = Math.min(1e9, D[k][2]);
    // chaque preneur se sert à son tour, au plus proche, par tranches ; puis chemins augmentants
    // une livraison sans objectif (conteneur ou gare qui prend tout) ne passe qu'après les besoins précis
    const all = wants.reduce((s, k) => s + (fin(k) ? want[k] : 0), 0), have = Object.values(left).reduce((s, q) => s + q, 0), part = all ? Math.min(1, have / all) : 0;
    for (const [lim, last] of [[part, 0], [1, 1]]) for (const k of wants) for (let it = 0; it < 200 && (last || fin(k)); it++) {
      const need = want[k] - (fin(k) ? D[k][2] * (1 - lim) : 0); if (!(need > 1e-7)) break; const from = { [k]: null }, q = [k]; let src = null;
      for (let h = 0; h < q.length && !src; h++) { if (left[q[h]] > 1e-9) { src = q[h]; break; } for (const [l, o, s] of adj[q[h]] || []) if (!(o in from) && capOf(l, set) + s * flow[l.id] > 1e-9) { from[o] = [l, q[h], s]; q.push(o); } }
      if (!src) break; let f = Math.min(need, left[src]); for (let u = src; from[u]; u = from[u][1]) f = Math.min(f, capOf(from[u][0], set) + from[u][2] * flow[from[u][0].id]); for (let u = src; from[u]; u = from[u][1]) flow[from[u][0].id] -= from[u][2] * f; left[src] -= f; want[k] -= f;
    }
    for (const k in S) { const u = S[k][2] - left[k]; if (u > 1e-9) st[S[k][0]].used[i] = (st[S[k][0]].used[i] || 0) + u; } for (const k of wants) { const u = Math.min(1e9, D[k][2]) - want[k]; if (u > 1e-9) st[D[k][0]].got[i] = (st[D[k][0]].got[i] || 0) + u; }
    for (const l of g) { if (flow[l.id] < 0) { flow[l.id] = -flow[l.id]; l.rev = true; } l.fl[i] = flow[l.id]; }
  }
}
// Remplit flow, st.got et st.used. Rend les convoyeurs qui apportent une pièce refusée.
function flowMan(plan, N, st, flow, set) {
  const L = plan.links, IN = {}, OUT = {}, T = {}; L.forEach(l => { if (!N[l.a]) l.a = null; if (!N[l.b]) l.b = null; if (l.a) (OUT[l.a] ||= []).push(l); if (l.b) (IN[l.b] ||= []).push(l); T[l.id] = new Set(); flow[l.id] = 0; l.fl = {}; });
  const itemAt = p => p && p[1] === ':' ? p.slice(2) : null;
  // quelles pièces circulent où
  const go = L.filter(l => l.a && itemAt(l.ap)).map(l => [l, itemAt(l.ap)]); while (go.length) { const [l, i] = go.pop(); if (T[l.id].has(i)) continue; T[l.id].add(i); if (l.b && isLogi(N[l.b])) for (const m of OUT[l.b] || []) go.push([m, i]); }
  L.forEach(l => { if (N[l.a]?.k === 'tee' || N[l.b]?.k === 'tee') return; const t = [...T[l.id]]; l.i = t.length === 1 ? t[0] : t.length ? '*' : l.a === null && itemAt(l.bp) || null; l.fluid = t.length ? fluid(t[0]) : l.bp && itemAt(l.bp) ? fluid(itemAt(l.bp)) : [l.a, l.b].some(id => id && N[id].k === 'tee'); });
  const bad = [];
  pipes(plan, N, st, flow, set, bad);
  // Chaque bout de convoyeur a une offre (ce que l'amont peut pousser) et une place (ce que l'aval accepte) ; on affine jusqu'à l'équilibre.
  for (const item of new Set(L.filter(l => !l.fluid).flatMap(l => [...T[l.id]]))) {
    const E = L.filter(l => !l.fluid && l.a && l.b && T[l.id].has(item)), n = E.length, room = E.map(l => Math.max(0, Math.min(1e9, capOf(l, set)) - flow[l.id])), acc = new Float64Array(n), off = new Float64Array(n), K = {}, seen = {}, O = [];
    const knot = id => K[id] ||= { id, i: [], o: [], ov: N[id].ov, k: 0 }; E.forEach((l, e) => { if (isLogi(N[l.a])) knot(l.a).o.push(e); else off[e] = Math.min(room[e], itemAt(l.ap) === item ? st[l.a].make[item] || 0 : 0); if (isLogi(N[l.b])) knot(l.b).i.push(e); else acc[e] = Math.min(room[e], itemAt(l.bp) === item ? st[l.b].need[item] || 0 : 0); });
    for (const r of Object.values(K)) { if (seen[r.id]) continue; seen[r.id] = 1; const S = [[r, 0]]; while (S.length) { const t = S[S.length - 1], e = t[0].o[t[1]++]; if (e === undefined) { O.push(t[0]); S.pop(); continue; } const b = E[e].b; if (K[b] && !seen[b]) { seen[b] = 1; S.push([K[b], 0]); } } } // aval d'abord
    for (const q of O) { q.v = q.o.findIndex(e => E[e].ap === q.ov); q.w = q.i.findIndex(e => E[e].bp === q.ov); }
    for (let it = 0, d = 1; it < 400 && d > 1e-7; it++) {
      d = 0; const put = (o, e, v) => { v = Math.min(room[e], v); const x = Math.abs(o[e] - v); if (x > d) d = x; o[e] = v; };
      for (const q of O) { let can = 0; for (const e of q.o) can += acc[e]; const top = q.w < 0 ? 0 : Math.min(can, off[q.i[q.w]]), give = q.i.map((e, k) => k === q.w ? 0 : off[e]); q.i.forEach((e, k) => put(acc, e, k === q.w ? can : fair(can - top, give, k))); }
      for (let z = O.length - 1; z >= 0; z--) { const q = O[z]; let come = 0; for (const e of q.i) come += Math.min(off[e], acc[e]); const cap = q.o.map((e, k) => k === q.v ? 0 : acc[e]); q.o.forEach((e, k) => put(off, e, k === q.v ? Math.max(0, come - cap.reduce((s, c) => s + c, 0)) : fair(come, cap, k))); }
    }
    // une boucle de convoyeurs peut ne jamais se stabiliser : on ramène chaque carrefour à « ce qui entre sort »
    const F = E.map((l, e) => Math.min(off[e], acc[e])), sum = L => L.reduce((s, e) => s + F[e], 0); for (let it = 0, ch = true; ch && it < 300; it++) { ch = false; for (const q of O) { const i = sum(q.i), o = sum(q.o); if (Math.abs(i - o) < 1e-6) continue; ch = true; const [L, k] = i > o ? [q.i, o / i] : [q.o, i / o]; L.forEach(e => F[e] *= k); } }
    E.forEach((l, e) => { const f = F[e]; if (f > 1e-6) { l.fl[item] = f; flow[l.id] += f; if (!isLogi(N[l.a])) st[l.a].used[item] = (st[l.a].used[item] || 0) + f; if (!isLogi(N[l.b])) st[l.b].got[item] = (st[l.b].got[item] || 0) + f; } if (!isLogi(N[l.b]) && itemAt(l.bp) !== item) bad.push({ l, i: item }); });
  }
  return bad;
}

// ---- Une usine bâtie automatiquement devient un plan manuel : mêmes machines, mais de vrais séparateurs et fusionneurs ----
function toManual(plan, set = { mk: 2 }) {
  const C = compute(plan, set), N = C.N, links = [], add = [], key = (x, y) => Math.round(x * 100) + ',' + Math.round(y * 100), done = new Set(), EPS = .015;
  const seat = {}; // id → { in: [[pièce, x, y]], out: […] } : où le tracé automatique touche la machine
  // plusieurs provenances pour une même entrée : leurs tracés forment un seul réseau, avec un fusionneur
  const nets = []; for (const r of plan.rt || []) { const ids = new Set(plan.links.filter(l => covers(r, l)).flatMap(l => ['o' + l.a, 'i' + l.b])), hit = nets.filter(n => n.i === r.i && [...ids].some(x => n.ids.has(x))), m = { i: r.i, rs: [r], ids }; for (const n of hit) { m.rs.push(...n.rs); n.ids.forEach(x => ids.add(x)); nets.splice(nets.indexOf(n), 1); } nets.push(m); }
  for (const net of nets) {
    const r = { i: net.i, seg: net.rs.flatMap(r => r.seg), drop: net.rs.flatMap(r => r.drop), dot: net.rs.flatMap(r => r.dot) }; if (net.rs.some(r => !plan.links.some(l => covers(r, l)))) continue;
    const ls = plan.links.filter(l => C.flow[l.id] > 1e-6 && net.rs.some(r => covers(r, l))); if (!ls.length) continue; ls.forEach(l => done.add(l.id));
    const segs = [...r.seg], term = [], sup = {}, dem = {}; ls.forEach(l => { sup[l.a] = (sup[l.a] || 0) + C.flow[l.id]; dem[l.b] = (dem[l.b] || 0) + C.flow[l.id]; });
    const once = new Set(); for (const [id, x, y, x2, y2] of r.drop) { const n = N[id]; if (!n) continue; const near = (a, b) => a > n.x - EPS && a < n.x + W + EPS && b > n.y - EPS && b < n.y + W + EPS && (Math.min(Math.abs(a - n.x), Math.abs(a - n.x - W)) < EPS || Math.min(Math.abs(b - n.y), Math.abs(b - n.y - W)) < EPS), m = near(x, y) ? [x, y] : [x2, y2]; if (Math.abs(x - x2) + Math.abs(y - y2) > EPS) segs.push([x, y, x2, y2]); const isOut = id in sup && !(id in dem) || id in sup && !once.has(id + 'o'), io = isOut ? 'out' : id in dem ? 'in' : null; if (!io || once.has(id + io[0])) continue; once.add(id + io[0]); term.push({ id, io, x: m[0], y: m[1] }); }
    if (!term.some(t => t.io === 'out') || !term.some(t => t.io === 'in')) { ls.forEach(l => done.delete(l.id)); continue; }
    const pt = {}, pin = (x, y) => pt[key(x, y)] ||= { x, y, e: [] }; segs.forEach(s => { pin(s[0], s[1]); pin(s[2], s[3]); }); r.dot.forEach(d => pin(...d)); term.forEach(t => pin(t.x, t.y).t = t);
    const V = Object.values(pt), had = new Set(), E = [];
    for (const [x, y, x2, y2] of segs) { const h = Math.abs(y - y2) < EPS, on = V.filter(v => h ? Math.abs(v.y - y) < EPS && v.x > Math.min(x, x2) - EPS && v.x < Math.max(x, x2) + EPS : Math.abs(v.x - x) < EPS && v.y > Math.min(y, y2) - EPS && v.y < Math.max(y, y2) + EPS).sort((a, b) => h ? a.x - b.x : a.y - b.y); for (let k = 1; k < on.length; k++) { const a = on[k - 1], b = on[k], q = key(a.x, a.y) + '|' + key(b.x, b.y); if (had.has(q)) continue; had.add(q); const e = { a, b, f: 0 }; E.push(e); a.e.push(e); b.e.push(e); } }
    // arbre couvrant, puis débit net de chaque branche : il en donne le sens
    const root = V.find(v => v.t?.io === 'out'), seen = new Set([root]), order = [root]; root.up = null; for (let k = 0; k < order.length; k++) { const v = order[k]; for (const e of v.e) { const o = e.a === v ? e.b : e.a; if (!seen.has(o)) { seen.add(o); o.up = e; o.par = v; order.push(o); } } }
    if (term.some(t => !seen.has(pt[key(t.x, t.y)]))) { ls.forEach(l => done.delete(l.id)); continue; }
    order.forEach(v => v.net = v.t ? v.t.io === 'out' ? sup[v.t.id] : -dem[v.t.id] : 0); for (let k = order.length - 1; k > 0; k--) { const v = order[k]; v.par.net += v.net; v.up.f = v.up.a === v ? v.net : -v.net; v.up.ok = 1; }
    const live = E.filter(e => e.ok && Math.abs(e.f) > 1e-6), inn = new Map(V.map(v => [v, []])), out = new Map(V.map(v => [v, []])); live.forEach(e => { const [a, b] = e.f > 0 ? [e.a, e.b] : [e.b, e.a]; e.from = a; e.to = b; out.get(a).push(e); inn.get(b).push(e); });
    // carrefours : 1 entrée = séparateur, sinon fusionneur ; plusieurs des deux = les deux, côte à côte
    const fl = fluid(r.i), hub = new Map(); for (const v of V) { const i = inn.get(v).length, o = out.get(v).length; if (v.t || i + o < 3) continue; const mk = (k, dx) => { const n = { id: uid(), k: fl ? 'tee' : k, x: r2(v.x - .5 + dx), y: r2(v.y - .5) }; add.push(n); return n; }; if (fl || i === 1 || o === 1) { const n = mk(i === 1 ? 'split' : 'merge', 0); hub.set(v, [n, n]); } else { const m = mk('merge', -.75), s = mk('split', .75); hub.set(v, [m, s]); links.push({ id: uid(), a: m.id, ap: 's2', b: s.id, bp: 's0', pts: [[m.x + 1, m.y + .5], [s.x, s.y + .5]] }); } }
    const sideTo = (n, q, busy) => { const cx = n.x + .5, cy = n.y + .5, want = Math.abs(q[0] - cx) > Math.abs(q[1] - cy) ? (q[0] < cx ? 0 : 2) : q[1] < cy ? 1 : 3; return [want, (want + 1) % 4, (want + 3) % 4, (want + 2) % 4].find(s => !busy.has(n.id + s)) ?? want; }, busy = new Set(links.flatMap(l => [l.ap?.[0] === 's' && l.a + l.ap[1], l.bp?.[0] === 's' && l.b + l.bp[1]]).filter(Boolean));
    for (const v of V) if (v.t && out.get(v).length || hub.has(v)) for (const e0 of out.get(v)) {
      const pts = [[v.x, v.y]]; let e = e0, z = e.to; pts.push([z.x, z.y]); while (!z.t && !hub.has(z)) { e = out.get(z)[0]; if (!e) break; z = e.to; pts.push([z.x, z.y]); }
      const l = { id: uid(), a: null, b: null, pts: tidyPts(pts) };
      if (v.t) { l.a = v.t.id; l.ap = 'o:' + r.i; } else { const n = hub.get(v)[1], s = sideTo(n, l.pts[1], busy); busy.add(n.id + s); l.a = n.id; l.ap = 's' + s; }
      if (z.t) { l.b = z.t.id; l.bp = 'i:' + r.i; } else if (hub.has(z)) { const n = hub.get(z)[0], s = sideTo(n, l.pts[l.pts.length - 2], busy); busy.add(n.id + s); l.b = n.id; l.bp = 's' + s; }
      links.push(l);
    }
    term.forEach(t => ((seat[t.id] ||= { in: [], out: [] })[t.io]).push([r.i, t.x, t.y]));
  }
  // orientation des machines et ordre de leurs branchements, d'après le tracé
  for (const id in seat) { const n = N[id], s = seat[id], first = s.in[0] || s.out[0], [, x, y] = first, sd = Math.abs(x - n.x) < EPS ? 0 : Math.abs(y - n.y) < EPS ? 1 : Math.abs(x - n.x - W) < EPS ? 2 : 3; n.rot = s.in[0] ? sd : (sd + 2) % 4; const o = L => L.sort((a, b) => a[1] + a[2] - b[1] - b[2]).map(q => q[0]); if (s.in.length > 1) n.pi = o(s.in); if (s.out.length > 1) n.po = o(s.out); }
  for (const n of plan.nodes) if (!(n.id in seat)) n.rot = plan.h ? 0 : 1;
  const all = Object.fromEntries([...plan.nodes, ...add].map(n => [n.id, n]));
  for (const l of links) { const A = portOf(all[l.a], l.ap), B = portOf(all[l.b], l.bp); if (A) l.pts = fixEnd(l.pts, A, true); if (B) l.pts = fixEnd(l.pts, B, false); }
  plan.nodes.push(...add); const rest = plan.links.filter(l => !done.has(l.id) && C.flow[l.id] > 1e-6); plan.links = links; plan.man = true; plan.x = false; plan.nodes.forEach(n => { if (isEnd(n) && !n.g && count(n) > 1) n.n = count(n); delete n.g; delete n.md; delete n.x1; delete n.x0; delete n.ps; }); plan.rt = [];
  // deux carrefours trop proches se recouvriraient : l'un se décale et ses convoyeurs sont retracés
  const off = Array.from({ length: 25 * 25 }, (_x, k) => [(k % 25 - 12) / 4, (Math.floor(k / 25) - 12) / 4]).sort((p, q) => Math.hypot(...p) - Math.hypot(...q)), clash = (n, x, y, g) => plan.nodes.some(m => { if (m === n) return false; const z = sizeOf(m); return x < m.x + z + g && m.x < x + 1 + g && y < m.y + z + g && m.y < y + 1 + g; });
  for (const n of add) if (clash(n, n.x, n.y, -.01)) { const o = off.find(([x, y]) => !clash(n, n.x + x, n.y + y, .49)) || off.find(([x, y]) => !clash(n, n.x + x, n.y + y, -.01)); if (!o) continue; n.x = r2(n.x + o[0]); n.y = r2(n.y + o[1]); for (const l of linksAt(plan, n.id)) l.pts = route(plan, portOf(all[l.a], l.ap), portOf(all[l.b], l.bp), l); }
  // liens hors manifold : direct si les deux branchements sont libres, sinon par un séparateur ou un fusionneur
  for (const l of rest) join2(plan, l.a, l.b, l.i);
  // lignes en parallèle là où un seul convoyeur ou tuyau ne suffit pas
  const widen = () => { const c = compute(plan, set); plan.links.forEach(l => { const q = Math.max(1, Math.ceil(c.flow[l.id] / capOf({ ...l, par: 1 }, set) - 1e-3)); if (q > 1) l.par = q; else delete l.par; }); return compute(plan, set); };
  plan.links.forEach(l => l.par = 99); let c1 = widen(); const t0 = Date.now(), late = ms => Date.now() - t0 > ms;
  // là où le partage égal laisse une machine à court, des priorités : surplus d'un séparateur, entrée prioritaire d'un groupeur
  for (const i of new Set(c1.issues.filter(x => x.t === 'miss' && x.q > .01 && !fluid(x.i)).map(x => x.i))) {
    const L = plan.links.filter(l => l.i === i), ids = new Set(L.flatMap(l => [l.a, l.b])), sub = { man: true, nodes: plan.nodes.filter(n => ids.has(n.id)), links: L }, by = Object.fromEntries(sub.nodes.map(n => [n.id, n])), outs = {}, ins = {}; L.forEach(l => { l.was = l.par; l.par = 99; (outs[l.a] ||= []).push(l); (ins[l.b] ||= []).push(l); });
    const lack = () => compute(sub, set).issues.reduce((s, x) => s + (x.t === 'miss' && x.i === i ? x.q : 0), 0), leads = (l, k, d = 0) => { const n = by[l.b]; return n?.k === k || n?.k === 'split' && d < 40 && (outs[n.id] || []).some(m => leads(m, k, d + 1)); };
    const S = sub.nodes.filter(n => n.k === 'split' && outs[n.id]?.length > 1 || n.k === 'merge' && ins[n.id]?.length > 1), opt = n => n.k === 'split' ? outs[n.id].map(l => l.ap) : ins[n.id].map(l => l.bp); let was = lack();
    // un séparateur qui alimente aussi un groupeur ou un broyeur sert d'abord sa machine
    const first = S.filter(n => n.k === 'split').filter(n => { const k = outs[n.id].filter(l => leads(l, 'sink')), o = k.length ? k : outs[n.id].filter(l => leads(l, 'merge')); if (o.length === 1) n.ov = o[0].ap; return n.ov; }), q = lack(); if (q > was - 1e-6) first.forEach(n => delete n.ov); else was = q;
    for (let r = 0, ch = true; ch && r < 4; r++) { ch = false; for (const n of S) { if (was <= .01 || late(1200)) break; let k = n.ov; for (const v of [undefined, ...opt(n)]) { if (v === k) continue; n.ov = v; const q = lack(); if (q < was - 1e-6) { was = q; k = v; ch = true; } } if (k) n.ov = k; else delete n.ov; } }
    // parfois deux réglages ne servent qu'ensemble
    pair: for (const n of S) for (const m of S) { if (was <= .01) break pair; if (m === n) break; const a = n.ov, b = m.ov; for (const v of opt(n)) for (const w of opt(m)) { if (late(1200)) { n.ov = a; m.ov = b; break pair; } n.ov = v; m.ov = w; const q = lack(); if (q < was - 1e-6) { was = q; continue pair; } } n.ov = a; m.ov = b; }
    S.forEach(n => { if (!n.ov) delete n.ov; });
    for (const n of S) if (n.ov && !late(1500)) { const o = n.ov; delete n.ov; if (lack() > was + 1e-4) n.ov = o; }
    L.forEach(l => { if (l.was) l.par = l.was; else delete l.par; delete l.was; }); c1 = null;
  }
  if (!c1) { plan.links.forEach(l => l.par = 99); widen(); }
  return plan;
}
// Place un séparateur, un fusionneur ou une jonction sur un convoyeur, au plus près du point donné, coins compris, sans recouvrir une machine. Rend le nœud.
// Aucune place sur le tracé : il se pose à côté et le convoyeur passe par lui.
function insertOn(plan, l, k, at, id = uid()) {
  const L = l.pts, Z = plan.nodes.map(n => [n.x, n.y, sizeOf(n)]), hit = (x, y, g = .02) => Z.some(([a, b, z]) => x + .5 > a + g && x - .5 < a + z - g && y + .5 > b + g && y - .5 < b + z - g), last = L.length - 1; let best = null;
  const over = (x, y) => plan.links.reduce((s, m) => s + (m !== l && m.pts.some((q, i) => { const p = m.pts[i - 1]; return p && Math.max(p[0], q[0]) > x - .5 && Math.min(p[0], q[0]) < x + .5 && Math.max(p[1], q[1]) > y - .5 && Math.min(p[1], q[1]) < y + .5; })), 0);
  const test = (x, y, i, c, bad) => { const d = Math.hypot(x - at[0], y - at[1]) + bad; if ((!best || d < best.d) && !hit(x, y)) { const e = d + over(x, y) * .6; if (!best || e < best.d) best = { d: e, x, y, i, c }; } };
  for (let i = 1; i <= last; i++) { const p = L[i - 1], q = L[i], n = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), ux = Math.sign(r2(q[0] - p[0])), uy = Math.sign(r2(q[1] - p[1])), t0 = Math.max(0, Math.min(n, (at[0] - p[0]) * ux + (at[1] - p[1]) * uy)); // t : distance depuis le début du segment
    for (const t of [t0, ...Array.from({ length: Math.min(400, Math.floor(n * 4) + 1) }, (_x, j) => j / 4), 1, n - 1, .7, n - .7, n / 2]) { const lo = i === 1 ? .5 : .7, hi = n - (i === last ? .5 : .7); if (t < lo - .001 || t > hi + .001) continue; test(p[0] + ux * t, p[1] + uy * t, i, 0, (i === 1 && t < .95 || i === last && t > n - .95 ? 3 : 0)); }
    if (i < last) { const o = L[i + 1], m = Math.abs(o[0] - q[0]) + Math.abs(o[1] - q[1]); if (n >= .5 && m >= .5) test(q[0], q[1], i, 1, .2); } }
  const n = { id, k }, z = { ...l, id: uid() }, side = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 0 : 2 : dy < 0 ? 1 : 3; delete z.fl; let s, t;
  if (best) { n.x = r2(best.x - .5); n.y = r2(best.y - .5); const p = L[best.i - 1], q = L[best.c ? best.i + 1 : best.i]; s = side(p[0] - best.x, p[1] - best.y); t = side(q[0] - best.x, q[1] - best.y); }
  else { let c = null; for (let r = 0; r <= 80 && !c; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const x = Math.round(at[0] * 2 + i) / 2, y = Math.round(at[1] * 2 + j) / 2, d = Math.hypot(x - at[0], y - at[1]) + over(x, y) * .3; if (!hit(x, y, -.3) && (!c || d < c[2])) c = [x, y, d]; } const [x, y] = c || at; n.x = r2(x - .5); n.y = r2(y - .5); s = side(L[0][0] - x, L[0][1] - y); t = side(L[last][0] - x, L[last][1] - y); if (t === s) t = (s + 2) % 4; }
  plan.nodes.push(n); const I = portOf(n, 's' + s), O = portOf(n, 's' + t);
  if (best) { z.pts = tidyPts([[O.x, O.y], ...L.slice(best.i + best.c)]); l.pts = tidyPts([...L.slice(0, best.i), [I.x, I.y]]); }
  else { const at_ = (id, p, e) => id && portOf(plan.nodes.find(m => m.id === id), p) || { x: e[0], y: e[1] }, A = at_(l.a, l.ap, L[0]), B = at_(l.b, l.bp, L[last]); l.pts = route(plan, A, I, l); z.pts = route(plan, O, B, l); }
  Object.assign(z, { a: n.id, ap: O.p }); l.b = n.id; l.bp = I.p; plan.links.push(z); return n;
}
// Branchement libre d'un nœud pour recevoir ou envoyer une pièce, le plus proche d'un point.
const freePort = (plan, n, io, i, near, fl) => freePorts(plan, n, io, i, fl).sort((a, b) => Math.hypot(a.x - near[0], a.y - near[1]) - Math.hypot(b.x - near[0], b.y - near[1]))[0] || null;
function freePorts(plan, n, io, i, fl) {
  const used = linksAt(plan, n.id), nin = used.filter(l => l.b === n.id).length, nout = used.filter(l => l.a === n.id).length;
  if (isLogi(n)) { if (fl !== undefined && fl !== (n.k === 'tee')) return []; const m = LOGI[n.k]; if (n.k !== 'tee' && (io === 'in' ? nin >= m.in : nout >= m.out)) return []; }
  return ports(n).filter(p => (p.io === 'any' || p.io === io) && (!p.i || !i || i === '*' || p.i === i) && (fl === undefined || p.fl === fl) && !portBusy(plan, n.id, p.p));
}
// Longueur et virages d'un convoyeur entre deux branchements, sans chercher le tracé : une ligne droite l'emporte.
const bend = (a, b) => { const x = b.x - a.x, y = b.y - a.y; return Math.abs(x) + Math.abs(y) + (x * a.dx + y * a.dy < .2 ? 8 : 0) + (x * b.dx + y * b.dy > -.2 ? 8 : 0) + (a.dx === -b.dx && a.dy === -b.dy ? Math.abs(x * a.dy - y * a.dx) < .02 ? 0 : 2.6 : 1.3); };
// Relie deux nœuds. Branchement déjà pris : un séparateur ou un fusionneur est ajouté sur le convoyeur en place.
function join2(plan, a, b, i) {
  const N = Object.fromEntries(plan.nodes.map(n => [n.id, n])), A = N[a], B = N[b]; if (!A || !B) return null; const fl = fluid(i), ca = [A.x + sizeOf(A) / 2, A.y + sizeOf(A) / 2], cb = [B.x + sizeOf(B) / 2, B.y + sizeOf(B) / 2];
  const end = (n, io, near) => { let p = freePort(plan, n, io, i, near, fl); if (p) return [n, p]; const l = plan.links.find(l => io === 'out' ? l.a === n.id && l.ap === 'o:' + i : l.b === n.id && l.bp === 'i:' + i); if (!l) return null; const o = N[io === 'out' ? l.b : l.a], q = o && isLogi(o) && freePort(plan, o, io, i, near, fl); if (q) return [o, q]; const e = io === 'out' ? l.pts[0] : l.pts[l.pts.length - 1], m = insertOn(plan, l, fl ? 'tee' : io === 'out' ? 'split' : 'merge', e); N[m.id] = m; p = freePort(plan, m, io, i, near, fl); return p && [m, p]; };
  let s, t, d = 1e9; for (const p of freePorts(plan, A, 'out', i, fl)) for (const q of freePorts(plan, B, 'in', i, fl)) if (bend(p, q) < d) { d = bend(p, q); s = [A, p]; t = [B, q]; }
  if (!s && fl && !freePort(plan, A, 'out', i, cb, fl) && !freePort(plan, B, 'in', i, ca, fl)) { const x = plan.links.find(l => l.a === a && l.ap === 'o:' + i), y = plan.links.find(l => l.b === b && l.bp === 'i:' + i); if (x && y && (x === y || x.b === y.a)) return null; } // déjà réunis par le même croisement : un tuyau de plus reviendrait sur lui-même
  if (!s) { s = end(A, 'out', cb); t = s && end(B, 'in', ca); } if (!s || !t || s[0] === t[0]) return null; const l = { id: uid(), a: s[0].id, ap: s[1].p, b: t[0].id, bp: t[1].p, pts: route(plan, s[1], t[1]) }; plan.links.push(l); return l;
}
// Nouvelle recette : chaque convoyeur garde son branchement s'il existe encore, sinon son bout devient libre.
function reseat(plan, n) { delete n.pi; delete n.po; for (const l of plan.links) for (const s of ['a', 'b']) if (l[s] === n.id) { const q = portOf(n, l[s + 'p']); if (q) l.pts = fixEnd(l.pts, q, s === 'a'); else { l[s] = null; delete l[s + 'p']; } } }
// Retour à l'automatique : les nœuds logistiques disparaissent ; les machines identiques se regroupent, puis l'app relie et range tout.
function toAuto(plan, x = plan.x, mk = 2) {
  const G = new Map(), keep = []; for (const n of plan.nodes) { if (isLogi(n)) continue; for (const k of ['rot', 'pi', 'po', 'g', 'x1', 'x0', 'ps', 'ov', 'ex', 'bs', 'md']) delete n[k]; if (isEnd(n)) delete n.n; const k = n.k === 'r' ? 'r' + n.r + Math.round(n.c) : n.k + n.item + (n.pur || 'norm') + !!n.rate + (n.via ? n.via + n.rt : '') + (n.from || ''); if (G.has(k)) G.get(k).push(n); else { G.set(k, [n]); keep.push(n); } }
  for (const L of G.values()) { const [n] = L; if (L.length < 2) continue; const a = L.reduce((s, m) => s + (m.k === 'r' ? amount(m) : m.rate), 0), ps = !n.via && L.some(m => m.done) && L.reduce((s, m) => s + count(m, mk), 0) <= 300 && L.flatMap(m => Array.from({ length: count(m, mk) }, () => [m.x, m.y, !!m.done])); if (n.k === 'r') { n.n = L.reduce((s, m) => s + m.n, 0); n.c = a / n.n * 100; } else n.rate = a; if (ps) n.ps = ps; n.done = L.every(m => m.done); }
  plan.man = false; plan.x = !!x; plan.nodes = keep; plan.links = []; plan.rt = []; autolink(plan); if (x && machines(plan, mk) <= 300) unfold(plan, mk); tidy(plan); return plan;
}
