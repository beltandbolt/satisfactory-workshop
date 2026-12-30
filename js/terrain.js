// Relief en 3D reconstruit à partir de l'altitude connue des filons, puits, geysers et objets à ramasser (js/world.js).
// Aucune donnée ni image du jeu : entre deux points connus, la forme du terrain est une estimation.
const TER = { X0: -3400, Y0: -3500, CELL: 16, NX: 500, NY: 432, SEA: -17 }; // mètres
// Biomes : cases et notes d'après le wiki officiel (page World, carte 1.0) ; grille de 1 024 m dont l'origine est le coin sud-ouest.
// [nom fr, nom anglais, couleur, cases [x, y…], biomasse 0-4, terrain 0-4, danger 0-4, ce qui le distingue, créatures signalées]
const BIOMES = [
  ['Champs d’herbe', 'Grass Fields', '#8fbf4f', [2.5, .5, 2.8, .25, 2.15, .7], 2, 0, 1, 'Grande plaine ouverte avec des arches de pierre. Zone de départ conseillée pour débuter. Une grotte à deux entrées cache de l’uranium.', ['hog']],
  ['Forêt du sud', 'Southern Forest', '#4f8f4a', [3.45, .4, 3.6, 1.05], 3, 3, 2, 'Forêt dense et accidentée. Les dardeurs y sortent surtout la nuit.', ['sting']],
  ['Cratère bleu', 'Blue Crater', '#3f8f9a', [4.4, .4, 4.5, 1.2], 2, 3, 3, 'Cratère couvert de champignons, avec du pétrole et de l’azote.', []],
  ['Falaises de l’abysse', 'Abyss Cliffs', '#7c7f8c', [5.6, 1.4], 0, 4, 1, 'Hautes falaises presque sans végétation, au bord du vide.', []],
  ['Aiguilles de la jungle', 'Jungle Spires', '#5f9f6a', [1.5, 1.4], 2, 4, 2, 'Ravins, pierres en arc et la plus haute grotte du monde, où vivent des doggos lézards.', []],
  ['Forêt d’arbres-serpents', 'Snaketree Forest', '#a9b04a', [2.5, 1.5], 2, 2, 1, 'Voisine des Champs d’herbe, avec des arbres tordus.', []],
  ['Forêt des dunes est', 'Eastern Dune Forest', '#c9b468', [3.45, 1.75, 4.3, 1.9], 2, 1, 1, 'Des dunes séparées par de fines bandes d’herbe.', ['sting']],
  ['Forêt des dunes ouest', 'Western Dune Forest', '#d0bd7a', [1.3, 2.5, 1.9, 1.85], 2, 2, 1, 'Du sable, des lacs et une petite cascade : bon endroit pour l’électricité au charbon. Plus hostile la nuit.', []],
  ['Plages de l’ouest', 'Western Beaches', '#e3d39a', [.55, 1.4, .6, 2.45], 1, 1, 2, 'Chapelet d’îles sur la côte ouest, très riche en pétrole.', []],
  ['Jungle rouge', 'Red Jungle', '#b5543f', [1.95, 2.6, 2.4, 2.4], 4, 4, 4, 'Jungle épaisse, riche en ressources, mais pleine de créatures dangereuses.', []],
  ['Champs de bambous rouges', 'Red Bamboo Fields', '#cf7a5a', [2.9, 2.45, 3.3, 2.7], 4, 3, 4, 'Bambous serrés où la visibilité est mauvaise.', ['spit', 'sting']],
  ['Forêt des titans', 'Titan Forest', '#3f6f4a', [3.95, 2.6, 4.6, 2.75, 5.15, 3.15], 2, 4, 4, 'Arbres géants indestructibles, avec de grandes grottes cachées dessous.', []],
  ['Marais', 'Swamp', '#5f6f3f', [5.7, 2.5], 2, 4, 4, 'Gaz toxique partout : apporte un masque à gaz. De l’uranium se cache derrière la grande cascade.', ['stingE', 'spitA']],
  ['Désert rocheux', 'Rocky Desert', '#cf9a5f', [.5, 3.5, .7, 4.4, 1.5, 4.4, 1.35, 3.75], 2, 2, 2, 'Zone de départ. Contient le plus haut sommet du monde, avec de l’uranium dessus, et la plus longue grotte.', []],
  ['Lacs des cratères', 'Crater Lakes', '#6fa5a0', [2.4, 3.5], 2, 2, 2, 'Hautes terres percées de cratères, qui mènent aux Champs de bambous rouges.', []],
  ['Forêt du lac', 'Lake Forest', '#5f9f7f', [3.5, 3.4], 2, 2, 2, 'Une forêt autour d’un grand lac, avec un petit marécage près de la falaise.', []],
  ['Canyons du labyrinthe', 'Maze Canyons', '#b58a6a', [4.5, 3.55], 1, 3, 1, 'Ponts de pierre empilés comme un labyrinthe. Piliers toxiques sur les hauteurs. Bon endroit pour le charbon.', []],
  ['Forêt du nord', 'Northern Forest', '#6faf5f', [2.4, 4.45, 3.2, 4.25], 3, 2, 1, 'Zone de départ. Collines herbeuses : prévois des fondations, le sol est inégal.', []],
  ['Canyons du désert', 'Desert Canyons', '#d2a06a', [4.3, 4.45], 1, 2, 2, 'Un long canyon avec des champignons de pierre indestructibles.', []],
  ['Côte des aiguilles', 'Spire Coast', '#7f9fb0', [3.4, 5.3, 4.5, 5.35, 5.15, 5.7], 2, 3, 1, 'Côte aux hautes mesas, cascades et grottes à plusieurs étages.', []],
  ['Désert de dunes', 'Dune Desert', '#e6c57a', [5.7, 4.3, 6.4, 4.5, 6.4, 3.5, 5.95, 5.2, 6.6, 5.35], 1, 1, 1, 'Zone de départ. Immense désert plein de fer, mais presque sans plantes à brûler au début.', []],
].map(b => ({ fr: b[0], en: b[1], c: b[2], at: b[3].reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(2950 - 1024 * v) : a.push([-3247 + 1024 * v]), a), []), bio: b[4], hard: b[5], foe: b[6], d: b[7], mobs: b[8] }));

const Terrain = (() => {
  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t; };
  const ridge = (x, y) => { let s = 0, a = .5; for (let k = 0; k < 4; k++) { s += a * (1 - Math.abs(2 * noise(x, y) - 1)); x = x * 2.03 + 17; y = y * 2.03 + 5; a *= .5; } return s; };

  // Triangulation de Delaunay (Bowyer-Watson, points triés, recherche par marche).
  function delaunay(P) {
    const n = P.length, X = P.map(p => p[0]).concat(-6e4, 6e4, 0), Y = P.map(p => p[1]).concat(-6e4, -6e4, 9e4), T = [[n, n + 1, n + 2, -1, -1, -1]]; let last = 0;
    const o = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
    const inc = (t, p) => { const [a, b, c] = t, ax = X[a] - X[p], ay = Y[a] - Y[p], bx = X[b] - X[p], by = Y[b] - Y[p], cx = X[c] - X[p], cy = Y[c] - Y[p]; return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 0; };
    const find = p => { let t = last; for (let k = 0; k < 1e4; k++) { const q = T[t]; if (o(q[0], q[1], p) < 0) t = q[3]; else if (o(q[1], q[2], p) < 0) t = q[4]; else if (o(q[2], q[0], p) < 0) t = q[5]; else return t; if (t < 0) break; } return T.findIndex(q => q && o(q[0], q[1], p) >= 0 && o(q[1], q[2], p) >= 0 && o(q[2], q[0], p) >= 0); };
    P.map((p, i) => i).sort((a, b) => Math.floor(P[a][1] / 300) - Math.floor(P[b][1] / 300) || (Math.floor(P[a][1] / 300) % 2 ? P[b][0] - P[a][0] : P[a][0] - P[b][0])).forEach(p => {
      const bad = [find(p)], S = new Set(bad); for (let k = 0; k < bad.length; k++) for (let e = 3; e < 6; e++) { const m = T[bad[k]][e]; if (m >= 0 && !S.has(m) && inc(T[m], p)) { S.add(m); bad.push(m); } }
      const E = []; for (const t of bad) for (let e = 0; e < 3; e++) { const m = T[t][3 + e]; if (!S.has(m)) E.push([T[t][e], T[t][(e + 1) % 3], m, t]); }
      const by = {}; bad.forEach(t => T[t] = null);
      for (const [a, b, m, was] of E) { const id = T.length; T.push([a, b, p, m, -1, -1]); by[a] = id; if (m >= 0) for (let e = 0; e < 3; e++) if (T[m][e] === b && T[m][(e + 1) % 3] === a) T[m][3 + e] = id; last = id; }
      for (const a in by) { const t = T[by[a]], nx = by[t[1]]; t[4] = nx; T[nx][5] = by[a]; }
    });
    return T.filter(t => t && t[0] < n && t[1] < n && t[2] < n);
  }
  const raster = (P, T, V, out, long = 1e9) => {
    const { X0, Y0, CELL, NX, NY } = TER;
    for (const [a, b, c] of T) {
      const [ax, ay] = P[a], [bx, by] = P[b], [cx, cy] = P[c], d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!d || Math.max(Math.hypot(ax - bx, ay - by), Math.hypot(bx - cx, by - cy), Math.hypot(cx - ax, cy - ay)) > long) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / CELL)), i1 = Math.min(NX - 1, (Math.max(ax, bx, cx) - X0) / CELL), j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - Y0) / CELL)), j1 = Math.min(NY - 1, (Math.max(ay, by, cy) - Y0) / CELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * CELL, y = Y0 + j * CELL, v = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / d, w = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d; if (v >= -1e-9 && w >= -1e-9 && v + w <= 1 + 1e-9) out[j * NX + i] = V[a] + (V[b] - V[a]) * v + (V[c] - V[a]) * w; }
    }
  };
  const blur = (A, r, n = 2) => { const { NX, NY } = TER, B = new Float32Array(A.length); for (let k = 0; k < n; k++) { for (let j = 0; j < NY; j++) { let s = 0; const g = i => A[j * NX + Math.max(0, Math.min(NX - 1, i))]; for (let i = -r; i <= r; i++) s += g(i); for (let i = 0; i < NX; i++) { B[j * NX + i] = s / (2 * r + 1); s += g(i + r + 1) - g(i - r); } } for (let i = 0; i < NX; i++) { let s = 0; const g = j => B[Math.max(0, Math.min(NY - 1, j)) * NX + i]; for (let j = -r; j <= r; j++) s += g(j); for (let j = 0; j < NY; j++) { A[j * NX + i] = s / (2 * r + 1); s += g(j + r + 1) - g(j - r); } } } return A; };

  let R = null;
  // Un point est « au sol », « sous terre » ou « perché » selon qu'il s'accorde ou non avec ses voisins.
  function sort(pts) {
    const G = {}, key = (x, y) => Math.floor(x / 200) + ',' + Math.floor(y / 200); pts.forEach((p, i) => (G[key(p[0], p[1])] ||= []).push(i));
    const near = (p, r) => { const o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const i of G[key(p[0] + a * 200, p[1] + b * 200)] || []) { const d = Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]); if (d < r && pts[i] !== p) o.push([i, d]); } return o; };
    const kind = new Int8Array(pts.length), med = pts.map(p => { const v = near(p, 200).map(([i]) => pts[i][2]).sort((a, b) => a - b); return v.length > 2 ? v[v.length >> 1] : null; });
    for (let k = 0; k < 6; k++) {
      const hit = []; pts.forEach((p, i) => { if (kind[i]) return; for (const [j, d] of near(p, 45)) if (!kind[j] && Math.abs(p[2] - pts[j][2]) > 9 + d * 1.5) hit.push([i, j]); }); if (!hit.length) break;
      const done = new Set(); for (const [i, j] of hit) { if (done.has(i) || done.has(j)) continue; const e = q => med[q] === null ? 0 : Math.abs(pts[q][2] - med[q]), lo = pts[i][2] < pts[j][2] ? i : j, w = Math.abs(e(i) - e(j)) < 4 ? lo : e(i) > e(j) ? i : j; kind[w] = w === lo ? -1 : 1; done.add(w); }
    }
    // entouré de tous côtés par du terrain nettement plus haut : grotte
    pts.forEach((p, i) => { if (kind[i]) return; const s = new Set(); for (const [j, d] of near(p, 170)) if (!kind[j] && pts[j][2] - p[2] > 25 + d * .55) s.add(Math.floor((Math.atan2(pts[j][1] - p[1], pts[j][0] - p[0]) + Math.PI) / (Math.PI / 3))); if (s.size >= 4) kind[i] = -1; });
    return kind;
  }
  function make() {
    if (R) return R; const { X0, Y0, CELL, NX, NY, SEA } = TER, N = NX * NY;
    const src = []; NODES.forEach((n, i) => src.push([n[2], n[3], n[4], 'n', i])); for (const f in FINDS) FINDS[f].forEach((p, i) => src.push([p[0], p[1], p[2], f, i]));
    const kind = sort(src), seen = new Set(), P = [], V = []; src.forEach((p, i) => { if (kind[i]) return; const k = Math.round(p[0] / 4) + ',' + Math.round(p[1] / 4); if (seen.has(k)) return; seen.add(k); P.push([p[0] + hash(i, 1) * .01, p[1] + hash(i, 2) * .01]); V.push(p[2]); });
    // terre ferme : à portée d'un point connu, avec une côte découpée par du bruit
    const land = new Float32Array(N), far = new Float32Array(N).fill(1e9);
    for (const p of src) { const ci = (p[0] - X0) / CELL, cj = (p[1] - Y0) / CELL, r = 26; for (let j = Math.max(0, Math.ceil(cj - r)); j <= Math.min(NY - 1, cj + r); j++) for (let i = Math.max(0, Math.ceil(ci - r)); i <= Math.min(NX - 1, ci + r); i++) { const u = i - ci, v = j - cj, d = Math.sqrt(u * u + v * v) * CELL, k = j * NX + i; if (d < far[k]) far[k] = d; } }
    for (let k = 0; k < N; k++) land[k] = far[k] < 330 ? 1 : 0; blur(land, 4);
    // points de rivage tout autour pour que la triangulation descende vers la mer
    const Q = P.slice(), W = V.slice(); for (let j = 0; j < NY; j += 9) for (let i = 0; i < NX; i += 9) { const k = j * NX + i; if (land[k] < .12) { Q.push([X0 + i * CELL + hash(i, j), Y0 + j * CELL + hash(j, i)]); W.push(SEA); } }
    const T = delaunay(Q), H = new Float32Array(N).fill(SEA); raster(Q, T, W, H); const base = H.slice(); blur(H, 1, 2);
    const soft = blur(base.slice(), 7, 2), rough = new Float32Array(N); for (let k = 0; k < N; k++) rough[k] = Math.abs(base[k] - soft[k]); blur(rough, 5, 2);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, a = Math.min(46, 5 + rough[k] * 2.4), x = i / 15, y = j / 15, w = noise(x * .8 + 40, y * .8) * 2; H[k] += (ridge(x + w, y + w) - .55) * a; const st = 24, u = H[k] / st, f = u - Math.floor(u), q = Math.min(1, rough[k] / 16); H[k] += (Math.floor(u) + (f < .5 ? 4 * f * f * f : 1 - (2 - 2 * f) ** 3 / 2) - u) * st * q * .55; } // paliers rocheux
    // le sol repasse exactement par chaque altitude connue
    const at = (A, x, y) => { const u = Math.max(0, Math.min(NX - 1.001, (x - X0) / CELL)), v = Math.max(0, Math.min(NY - 1.001, (y - Y0) / CELL)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + NX] * (1 - a) + A[k + NX + 1] * a) * b; };
    for (let it = 0; it < 3; it++) { const D = new Float32Array(N); raster(Q, T, Q.map((p, i) => i < P.length ? W[i] - at(H, p[0], p[1]) : 0), D); for (let k = 0; k < N; k++) H[k] += D[k]; }
    // land : 0 en mer, 1 à terre. La mer est plate ; le sol peut descendre plus bas qu'elle à l'intérieur des terres.
    for (let k = 0; k < N; k++) { const i = k % NX, j = k / NX | 0, l = land[k] + (noise(i / 9, j / 9) - .5) * .34 + (noise(i / 3, j / 3) - .5) * .1, on = far[k] < 60 ? 1 : Math.max(0, Math.min(1, (l - .42) / .16)); land[k] = on; H[k] = H[k] * on + SEA * (1 - on); }
    // biomes : case la plus proche, frontière adoucie par du bruit
    const S = []; BIOMES.forEach((b, i) => b.at.forEach(p => S.push([p[0], p[1], i]))); const B = new Uint8Array(N), E = new Float32Array(N); // E : distance à la frontière
    const best = new Float64Array(BIOMES.length);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i; if (!land[k]) { B[k] = 255; E[k] = 1e3; continue; }
      const x = X0 + i * CELL + (noise(i / 22, j / 22) - .5) * 420 + (noise(i / 7, j / 7) - .5) * 90, y = Y0 + j * CELL + (noise(i / 22 + 90, j / 22) - .5) * 420 + (noise(i / 7, j / 7 + 50) - .5) * 90;
      best.fill(1e18); for (const s of S) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < best[s[2]]) best[s[2]] = d; }
      let w = 0; for (let q = 1; q < best.length; q++) if (best[q] < best[w]) w = q; let e = 1e18; for (let q = 0; q < best.length; q++) if (q !== w && best[q] < e) e = best[q];
      B[k] = w; E[k] = (Math.sqrt(e) - Math.sqrt(best[w])) / 2;
    }
    // vraie distance à la frontière la plus proche (balayage en deux passes), en mètres
    const hit = (q, b) => q >= 0 && q < N && B[q] !== 255 && B[q] !== b;
    for (let k = 0; k < N; k++) { const i = k % NX, b = B[k]; E[k] = b !== 255 && (hit(i ? k - 1 : k, b) || hit(i < NX - 1 ? k + 1 : k, b) || hit(k - NX, b) || hit(k + NX, b)) ? CELL / 2 : 1e4; }
    for (const [from, to, d] of [[0, N, 1], [N - 1, -1, -1]]) for (let k = from; k !== to; k += d) { const i = k % NX, o = k - d * NX; let e = E[k]; if (i && E[k - 1] + CELL < e) e = E[k - 1] + CELL; if (i < NX - 1 && E[k + 1] + CELL < e) e = E[k + 1] + CELL; if (o >= 0 && o < N) { if (E[o] + CELL < e) e = E[o] + CELL; if (i && E[o - 1] + 1.414 * CELL < e) e = E[o - 1] + 1.414 * CELL; if (i < NX - 1 && E[o + 1] + 1.414 * CELL < e) e = E[o + 1] + 1.414 * CELL; } E[k] = e; }
    // lumière : pente et creux
    const A = blur(H.slice(), 5, 2), shade = new Float32Array(N); for (let k = 0; k < N; k++) shade[k] = Math.max(-1, Math.min(1, (H[k] - A[k]) / 26));
    const height = (x, y) => at(H, x, y), K = {}; src.forEach((p, i) => { const d = p[2] - height(p[0], p[1]); K[p[3] + p[4]] = kind[i] < 0 && d < -4 ? -1 : d > 12 ? 1 : 0; });
    const biome = (x, y) => { const i = Math.round((x - X0) / CELL), j = Math.round((y - Y0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NY || B[j * NX + i] === 255 ? -1 : B[j * NX + i]; };
    const mid = BIOMES.map((b, w) => { let x = 0, y = 0, n = 0; for (let k = 0; k < N; k += 7) if (B[k] === w) { x += k % NX; y += k / NX | 0; n++; } const q = n ? [X0 + x / n * CELL, Y0 + y / n * CELL] : b.at[0]; return biome(...q) === w ? q : b.at[0]; });
    return R = { H, B, E, land, shade, height, biome, mid, kind: (t, i) => K[t + i], under: Object.values(K).filter(v => v < 0).length, high: Object.values(K).filter(v => v > 0).length, tris: T, ground: P.map((p, i) => [...p, V[i]]) };
  }
  return { make };
})();
if (typeof module !== 'undefined') module.exports = { TER, BIOMES, Terrain };
