// Usine géante (plus de LOT dessins) : seul ce qui est à l'écran existe dans la page.
// Le fond est peint par carreaux (lignes, machines, étiquettes de groupe vues de loin) ; de près, les vraies machines de app.js se posent par-dessus.
const BIG = { on: false };
{
const E = App.ed, { $, CELL, SZ, V, nf, name } = E, S = App.S, field = $('#field'), host = $('#tiles'), PX = 512, CELLS = 16, FAR = .3, dpr = () => Math.min(2, window.devicePixelRatio || 1);
const now = () => performance.now(), dark = () => document.documentElement.dataset.theme === 'dark';
let key = '', rev = 0, nodes, lines, nets, chips, groups, hidden = null, cur = null, old = null, raf = 0, zoomed = 0, moved = 0, last = [0, 0, 0], done = null;

// ---- Index : retrouver vite ce qui touche une zone ----
const cellKey = (x, y) => (x + 2048) * 4096 + y + 2048, put = (m, k, v) => { const L = m.get(k); L ? L.push(v) : m.set(k, [v]); };
function index() {
  const P = E.P, C = E.C, by = {}, c = v => v * CELL; nodes = new Map(); lines = new Map(); nets = []; chips = []; const G = {};
  for (const n of P.nodes) { put(nodes, cellKey(Math.floor(n.x / CELLS), Math.floor(n.y / CELLS)), n); if (n.g) (G[n.g] ||= []).push(n); }
  // une étiquette par groupe, et par colonne s'il est réparti sur plusieurs
  groups = []; const ax = P.h ? 'x' : 'y'; for (const L of Object.values(G)) { let g = null; for (const n of L.sort((a, b) => a[ax] - b[ax])) { if (!g || n[ax] > g.end + 12) groups.push(g = { n, k: 0, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }); g.end = n[ax] + W; g.k++; g.x0 = Math.min(g.x0, n.x); g.y0 = Math.min(g.y0, n.y); g.x1 = Math.max(g.x1, n.x + W); g.y1 = Math.max(g.y1, n.y + W); } }
  const line = (net, a, b, x, y, m) => { const s = { net, a, b, x, y, m, z: 0 }, S_ = CELL * CELLS, i1 = Math.floor(Math.max(a, x) / S_), j1 = Math.floor(Math.max(b, y) / S_); for (let i = Math.floor(Math.min(a, x) / S_); i <= i1; i++) for (let j = Math.floor(Math.min(b, y) / S_); j <= j1; j++) put(lines, cellKey(i, j), s); };
  const net = (l, q, w) => { const f = fluid(l.i), n = { k: nets.length, l, q, f, c: E.line(l.i), w: w ? f ? [19, 12.5, 2] : [17, 12, 4] : f ? [15, 8.5, 2] : [13, 8, 3.5], mk: E.mkOf(l.i, q), dot: new Map() }; nets.push(n); return n; };
  if (!P.eq) for (const r of P.rt || []) (by[r.i] ||= []).push({ r, ls: [] }); const rest = [];
  for (const l of P.links) { const t = by[l.i]?.find(t => covers(t.r, l)); t ? t.ls.push(l) : rest.push(l); }
  for (const r of P.eq ? [] : P.rt || []) {
    const { ls } = by[r.i].find(t => t.r === r); if (!ls.length) continue; const n = net(ls[0], ls.reduce((s, l) => s + C.flow[l.id], 0)), live = new Set(), from = new Set(); for (const l of ls) { live.add(l.a); live.add(l.b); from.add(l.a); }
    for (const s of r.seg) line(n, c(s[0]), c(s[1]), c(s[2]), c(s[3]), 1);
    for (const [id, x, y, x2, y2] of r.drop) { const m = C.N[id], a = r.at[id]; if (!m || !live.has(id)) continue; if (m.x === a[0] && m.y === a[1]) { if (x !== x2 || y !== y2) line(n, c(x), c(y), c(x2), c(y2), 0); continue; } const o = from.has(id), px = c(o ? x2 : x), py = c(o ? y2 : y), mx = c(m.x) + SZ / 2, my = c(m.y) + SZ / 2; line(n, mx, my, px, my, 0); line(n, px, my, px, py, 0); } // machine déplacée : un coude la rattache
    for (const [x, y] of r.dot) put(n.dot, cellKey(Math.floor(x / CELLS), Math.floor(y / CELLS)), [c(x), c(y)]);
    if (r.chip) chips.push({ l: n.l, q: n.q, at: r.chip.map(c) });
  }
  if (P.eq) { const off = E.shifts(), k = {}; for (const l of rest) { const v = E.curve(C.N[l.a], C.N[l.b], off[l.id].a, off[l.id].b), q = C.flow[l.id], n = net(l, q, 1), j = k[l.b] = (k[l.b] || 0) + 1; let p = v.at(0); for (let t = 1; t <= 12; t++) { const z = v.at(t / 12); line(n, ...p, ...z, 0); p = z; } n.tx = [.2, .8].map(v.at); chips.push({ l, q, at: v.at([.5, .36, .64][j % 3]) }); } }
  else for (const l of rest) { const { xy, z } = E.elbow(l), q = C.flow[l.id], n = net(l, q); for (let i = 1; i < xy.length; i++) line(n, ...xy[i - 1], ...xy[i], 1); chips.push({ l, q, at: z }); }
}
// Machines qui touchent un rectangle, en cases
function within(x0, y0, x1, y1, fn) { for (let i = Math.floor((x0 - W) / CELLS); i <= Math.floor(x1 / CELLS); i++) for (let j = Math.floor((y0 - W) / CELLS); j <= Math.floor(y1 / CELLS); j++) for (const n of nodes.get(cellKey(i, j)) || []) if (n.x < x1 && n.x + W > x0 && n.y < y1 && n.y + W > y0) fn(n); }

// ---- Images : une petite copie nette par taille, partagée par toutes les machines pareilles ----
const pics = new Map(), stamps = new Map(); let late = 0, wait_ = 0;
function pic(id) {
  const k = id + REALPICS; let p = pics.get(k); if (p) return p; p = { m: [] }; pics.set(k, p); wait_++; const im = new Image(), src = picOf(id); im.onerror = () => { wait_--; };
  const cut = () => { wait_--; for (const z of [128, 48, 16]) { const c = document.createElement('canvas'), r = (im.width || 96) / (im.height || 96), g = c.getContext('2d'), b = p.m[0]; c.width = c.height = z; g.imageSmoothingQuality = 'high'; const w = r > 1 ? z : z * r, h = r > 1 ? z / r : z; b ? g.drawImage(b, 0, 0, z, z) : g.drawImage(im, (z - w) / 2, (z - h) / 2, w, h); p.m.unshift(c); } if (BIG.on) { clearTimeout(late); late = setTimeout(() => { late = 0; stamps.clear(); if (BIG.on) fresh(); }, 40); } };
  im.onload = () => im.decode().catch(() => {}).then(cut);
  im.src = src || 'data:image/svg+xml,' + encodeURIComponent(id.startsWith('m:') ? `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">${DRAW[id.slice(2)]()}</svg>` : `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${META[id] || id === 'Power' ? itemSvg(id) : document.getElementById('i-' + id)?.innerHTML || itemSvg('Power')}</svg>`); return p;
}
const paint = (g, id, x, y, z, px) => { const m = pic(id).m; if (m.length) g.drawImage(m.find(c => c.width >= px) || m[m.length - 1], x, y, z, z); };
// Ce qu'il faut savoir d'une machine pour la peindre, calculé une fois par dessin. Le texte n'est préparé que de près.
let gist = new Map(); const look = n => { let o = gist.get(n); if (!o) { const s = E.C.st[n.id], r = n.k === 'r' && RATE[n.r], it = r?.gen ? Object.keys(r.in)[0] : mainOut(n), ct = E.tally(n), m = 'm:' + E.sprite(n); let bad = s.block.length ? 1 : 0; for (const _i in s.miss) bad = 2; gist.set(n, o = { it, m, ct: ct > 1 ? ct : 0, bad, tone: META[it] || it === 'Water' ? E.color(it) : '#e0a23c', k: [n.k, m, it, bad, !!n.done, ct > 1 ? ct : 0].join('|') }); } return o; };
const CARD = () => dark() ? { r: ['#b4b9c2', '#70757f'], src: ['#86aed3', '#40709c'], out: ['#ffab4d', '#d17410'] } : { r: ['#d3d0c6', '#b3afa3'], src: ['#c5ab82', '#a88c60'], out: ['#f8c98f', '#d99a4e'] };
let FONT = ''; const PAD = 15;
// Le dessin d'une machine : sa carte habituelle de près, un bloc à la couleur de son produit vu de loin.
function stamp(n, L, z) {
  const far = z < FAR, o = look(n), { m, bad, tone } = o; if (!far && !o.f) o.f = E.face(n); const f = o.f, k = far ? o.k + L : o.k + '|' + f.lab + f.rate + L + cur.tiny; let c = stamps.get(k); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = Math.max(1, Math.ceil((SZ + PAD * 2) * L)); const g = c.getContext('2d'); g.setTransform(L, 0, 0, L, PAD * L, PAD * L); stamps.set(k, c); if (stamps.size > 1500) stamps.clear();
  const box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, [bg, edge] = CARD()[n.k] || CARD().r; if (n.done) g.globalAlpha = .72;
  if (far) { // bloc de couleur, cerné ; rouge s'il manque quelque chose
    const e = Math.max(4, 1 / L); box(0, 0, SZ, SZ, 14, bad === 2 ? '#c02f25' : tint(tone, -.35)); box(e, e, SZ - 2 * e, SZ - 2 * e, 10, tint(tone, .3)); const q = SZ * L < 24 ? 92 : 116; paint(g, m, (SZ - q) / 2, (SZ - q) / 2 - 2, q, q * L); return c;
  }
  box(2, 11, SZ - 4, SZ - 4, 12, '#00000026'); box(0, 0, SZ, SZ, 14, edge); box(2, 2, SZ - 4, SZ - 9, [12, 12, 8, 8], bg); paint(g, m, 23, 0, 98, 98 * L);
  g.fillStyle = INK; g.beginPath(); g.arc(16, 16, 28.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 26, 0, 7); g.fill(); paint(g, f.it, -5, -5, 42, 42 * L);
  const text = (t, x, y, px, w, col = '#26282c') => { g.font = `${w} ${px}px ${FONT}`; g.fillStyle = col; g.textAlign = 'center'; g.fillText(t, x, y); }, { tiny } = cur, rate = f.rate.replace(tiny ? /( ?m³)?\/min$/ : /$^/, '');
  if (f.ct > 1) { const px = tiny ? 28 : 21, h = tiny ? 38 : 32; g.font = `800 ${px}px ${FONT}`; const t = '×' + f.ct, w = Math.max(42, g.measureText(t).width + 16); box(SZ + 8 - w, -8, w, h, 9, INK); text(t, SZ + 8 - w / 2, -8 + h * .73, px, 800, '#fff'); }
  if (tiny) text(rate, SZ / 2, 126, 29, 800); else { text(rate, SZ / 2, 129, 19, 800); g.font = `700 14.5px ${FONT}`; const L2 = ['']; for (const w of f.lab.split(' ')) { const t = L2[L2.length - 1] + (L2[L2.length - 1] ? ' ' : '') + w; g.measureText(t).width > 136 && L2[L2.length - 1] ? L2.push(w) : L2[L2.length - 1] = t; } L2.forEach((t, i) => text(t, SZ / 2, 111 - (L2.length - 1 - i) * 16, 14.5, 700)); }
  return c;
}

// ---- Carreaux ----
const spare = [], layer = z => { const el = document.createElement('div'); host.append(el); return { z, L: z * dpr(), tiny: $('#world').classList.contains('far'), el, m: new Map() }; };
const toss = l => { if (!l) return; for (const c of l.m.values()) if (spare.length < 40) spare.push(c); l.el.remove(); l.m.clear(); };
function fresh(z = cur?.z || V.s) { if (old && cur?.m.size) toss(old), old = null; if (cur) { if (old) toss(cur); else old = cur; } cur = layer(z); ask(); } // l'ancien fond reste en place tant que le nouveau n'est pas prêt
function tile(i, j) {
  const { L, z } = cur, c = spare.pop() || document.createElement('canvas'), g = c.getContext('2d'), T = PX / L, X0 = i * T, Y0 = j * T, X1 = X0 + T, Y1 = Y0 + T, far = z < FAR; if (c.width !== PX) c.width = c.height = PX; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, PX, PX); g.setTransform(L, 0, 0, L, -X0 * L, -Y0 * L);
  // lignes, réseau par réseau pour garder les croisements
  const S_ = CELL * CELLS, by = new Map(), mark = ++rev, i0 = Math.floor((X0 - 20) / S_), i1 = Math.floor((X1 + 20) / S_), j0 = Math.floor((Y0 - 20) / S_), j1 = Math.floor((Y1 + 20) / S_), fine = z > .05;
  for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) for (const s of lines.get(cellKey(a, b)) || []) if (s.z !== mark) { s.z = mark; if (Math.max(s.a, s.x) < X0 - 20 || Math.min(s.a, s.x) > X1 + 20 || Math.max(s.b, s.y) < Y0 - 20 || Math.min(s.b, s.y) > Y1 + 20 || !fine && !s.m && !E.P.eq) continue; put(by, far ? s.net.f ? s.net.c : 's' : s.net, s); }
  const path = L_ => { g.beginPath(); for (const s of L_) { g.moveTo(s.a, s.b); g.lineTo(s.x, s.y); } }; g.lineCap = 'round'; g.setLineDash([]);
  if (far) for (const [k, L_] of by) { path(L_); g.strokeStyle = k === 's' ? E.line('*') : k; g.lineWidth = Math.max(11, 1.3 / z); g.stroke(); }
  else for (const [n, L_] of [...by].sort((p, q) => p[0].k - q[0].k)) {
    path(L_); g.strokeStyle = dark() ? '#0b0c0d' : INK; g.lineWidth = n.w[0]; g.stroke(); if (n.f) { g.strokeStyle = E.CASE; g.lineWidth = n.w[0] - 3; g.stroke(); } g.strokeStyle = n.c; g.lineWidth = n.w[1]; g.stroke(); g.setLineDash(n.f ? [12, 26] : [2, 22]); g.strokeStyle = n.f ? '#ffffffa6' : tint(n.c, .6); g.lineWidth = n.w[2]; g.stroke(); g.setLineDash([]);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) for (const [x, y] of n.dot.get(cellKey(a, b)) || []) { g.fillStyle = n.f ? E.CASE : tint(n.c, .45); g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - 6, y - 6, 12, 12, 3); g.fill(); g.stroke(); }
    const small = cur.tiny; g.font = `800 ${small ? 21 : 13}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const word = (x, y, v) => { if (x < X0 - 40 || x > X1 + 40 || y < Y0 - 40 || y > Y1 + 40) return; g.save(); g.translate(x, y); if (v) g.rotate(-Math.PI / 2); g.strokeStyle = INK; g.lineWidth = small ? 5 : 4; g.strokeText(n.mk, 0, 0); g.fillStyle = '#fff'; g.fillText(n.mk, 0, 0); g.restore(); };
    for (const s of L_) { if (!s.m) continue; const l = Math.abs(s.a - s.x) + Math.abs(s.b - s.y); if (l < 96) continue; const q = Math.max(1, Math.round(l / 330)); for (let k = 0; k < q; k++) { const t = (k + .25) / q; word(s.a + (s.x - s.a) * t, s.b + (s.y - s.b) * t, Math.abs(s.a - s.x) < 1); } } // mêmes places que marks()
    if (n.tx) for (const [x, y] of n.tx) word(x, y);
  }
  // machines
  g.textBaseline = 'alphabetic'; const w = PAD / CELL, dots = SZ * L < 6; g.setTransform(1, 0, 0, 1, 0, 0);
  within(X0 / CELL - w, Y0 / CELL - w, X1 / CELL + w, Y1 / CELL + w, n => {
    if (n.id === hidden || !far && n.done && els.has(n.id)) return; const x = (n.x * CELL - X0) * L, y = (n.y * CELL - Y0) * L;
    if (dots) { const o = look(n); g.fillStyle = o.bad === 2 ? '#c02f25' : o.tone; g.fillRect(x, y, SZ * L, SZ * L); return; }
    const s = stamp(n, L, z); z < .2 ? g.drawImage(s, x - PAD * L, y - PAD * L) : g.drawImage(s, Math.round(x - PAD * L), Math.round(y - PAD * L));
  });
  // vue de loin : une étiquette par groupe, à taille d'écran
  if (far) { const d = dpr(); for (const o of groups) if (o.k > 1) {
    const x = ((o.x0 + o.x1) / 2 * CELL - X0) * L, y = ((o.y0 + o.y1) / 2 * CELL - Y0) * L, bw = (o.x1 - o.x0) * CELL * L, bh = (o.y1 - o.y0) * CELL * L, r = Math.min(17 * d, Math.max(6 * d, Math.min(bw, bh) * .42)); if (Math.max(bw, bh) < 8 * d || x < -90 * d || x > PX + 90 * d || y < -r - 9 || y > PX + r + 9) continue;
    const t = '×' + nf(o.k), wide = r > 10 * d && (g.font = `800 ${r * .95}px ${FONT}`, g.measureText(t).width), full = wide && r * 2.2 + wide + r * .6 < bw * 1.05, W_ = full ? r * 2.2 + wide + r * .5 : r * 2; g.fillStyle = INK; g.beginPath(); g.roundRect(x - W_ / 2 - 1.5 * d, y - r - 1.5 * d, W_ + 3 * d, r * 2 + 3 * d, r + 1.5 * d); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - W_ / 2, y - r, W_, r * 2, r); g.fill();
    paint(g, look(o.n).it, x - W_ / 2 + r * .25, y - r * .75, r * 1.5, r * 1.5); if (full) { g.fillStyle = '#26282c'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x - W_ / 2 + r * 2, y + r * .06); g.textBaseline = 'alphabetic'; }
  } }
  c.style.cssText = `left:${i * PX / dpr()}px;top:${j * PX / dpr()}px;width:${PX / dpr()}px;height:${PX / dpr()}px`; return c;
}

// ---- Vraies machines et débits, de près ----
const els = new Map(), chs = new Map(), tpl = document.createElement('template');
const near = () => V.s >= Math.max(FAR, Math.sqrt(innerWidth * innerHeight / 9e6)); // jamais plus d'environ 250 machines à la fois
const make = html => { tpl.innerHTML = html; return tpl.content.firstElementChild; };
function seat(n) { const h = E.nodeHtml(n); let o = els.get(n.id); if (o?.h === h) return o.e; const e = make(h); o ? o.e.replaceWith(e) : $('#nodes').append(e); els.set(n.id, { e, h, n }); return e; }
const wipe = () => { if (els.size) { els.clear(); $('#nodes').textContent = ''; } if (chs.size) { chs.clear(); $('#chips').textContent = ''; } };
let todo = [], span = null;
function live(end, calm) { // vrai s'il reste à faire ; pendant un mouvement, le fond suffit : les machines arrivent à l'arrêt
  if (!near()) { span = null; todo = []; wipe(); return false; }
  const m = 120 / V.s, x0 = -V.x / V.s, y0 = -V.y / V.s, x1 = x0 + innerWidth / V.s, y1 = y0 + innerHeight / V.s;
  if (!calm && els.size) return true; if (!span || x0 < span[0] || y0 < span[1] || x1 > span[2] || y1 > span[3] || span[4] !== V.s) { // la vue sort de la zone préparée
    span = [x0 - m, y0 - m, x1 + m, y1 + m, V.s]; const c = v => v / CELL, k = 2 * m, cx = c((x0 + x1) / 2), cy = c((y0 + y1) / 2); todo = []; within(...span.slice(0, 4).map(c), n => { const o = els.get(n.id); if (!o || o.n !== n || o.v !== seen_) todo.push(n); }); todo.sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy));
    for (const [id, { e, n }] of els) if (id !== E.sel && (n.x * CELL + SZ < x0 - k || n.x * CELL > x1 + k || n.y * CELL + SZ < y0 - k || n.y * CELL > y1 + k)) { e.remove(); els.delete(id); }
    const far = $('#world').classList.contains('far'); chips.forEach((h, i) => { const [x, y] = h.at, on = !far && x > span[0] && x < span[2] && y > span[1] && y < span[3], e = chs.get(i); if (on && !e) { const e = make(E.chip(h.l, h.q, h.at)); $('#chips').append(e); chs.set(i, e); } else if (!on && e) { e.remove(); chs.delete(i); } });
  }
  while (todo.length && now() < end) { const n = todo.pop(); seat(n); const o = els.get(n.id); o.v = seen_; o.n = n; } return todo.length > 0;
}
let seen_ = 0; // numéro du dessin en cours

// ---- Une image : placer le fond, peindre ce qui manque, poser les machines ----
const ask = () => { if (!raf && BIG.on) raf = requestAnimationFrame(step); };
function step() {
  raf = 0; if (!BIG.on) return; const t0 = now(), d = dpr(); if (V.s !== last[2]) zoomed = moved = t0; else if (V.x !== last[0] || V.y !== last[1]) moved = t0; last = [V.x, V.y, V.s];
  const g = 2 * CELL * V.s, B = floor(); if (B.g !== g) { B.g = g; B.style.background = g < 9 ? 'none' : ''; B.style.backgroundSize = `${g}px ${g}px`; } B.style.transform = `translate(${((V.x % g) + g) % g}px,${((V.y % g) + g) % g}px)`; // damier : un calque qui glisse, jamais repeint
 
  const k = V.s / cur.z, rest = t0 - zoomed > 140; if (k !== 1 && (rest || k > 2 || k < .5)) fresh(V.s);
  for (const l of [cur, old]) if (l) { const s = V.s / l.z; l.el.style.transform = `translate(${s === 1 ? Math.round(V.x * d) / d : V.x}px,${s === 1 ? Math.round(V.y * d) / d : V.y}px) scale(${s})`; }
  const T = PX / cur.L * V.s, i0 = Math.floor(-V.x / T), j0 = Math.floor(-V.y / T), i1 = Math.floor((innerWidth - V.x) / T), j1 = Math.floor((innerHeight - V.y) / T), cx = (innerWidth / 2 - V.x) / T - .5, cy = (innerHeight / 2 - V.y) / T - .5, L = [];
  const want = r => { for (let i = i0 - r; i <= i1 + r; i++) for (let j = j0 - r; j <= j1 + r; j++) if (!cur.m.has(i + ',' + j)) L.push([i, j]); L.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); }, end = t0 + 6; want(0); let more = L.length > 0, n = 0; const ahead = !more; if (ahead) want(1);
  for (const [i, j] of L) { if (n && (ahead || now() > end)) break; const c = tile(i, j); cur.m.set(i + ',' + j, c); cur.el.append(c); n++; }
  if (n < L.length) more = true; else if (!ahead) more = true; if (ahead || n >= L.length) { if (old) { toss(old); old = null; } if (done && !wait_ && !late) { const f = done; done = null; f(); } }
  if (cur.m.size > 70) for (const [q, c] of cur.m) { const [i, j] = q.split(','); if (i < i0 - 2 || i > i1 + 2 || j < j0 - 2 || j > j1 + 2) { c.remove(); cur.m.delete(q); if (spare.length < 40) spare.push(c); } }
  const calm = t0 - moved > 140; if (live(Math.max(end, now() + 3), calm)) more = true; ring(); if (more || !rest || !calm) ask();
}
const wake = () => { zoomed = moved = -1e9; last = [V.x, V.y, V.s]; }, floor = () => $('#bfloor') || (host.insertAdjacentHTML('afterbegin', '<i id="bfloor"></i>'), $('#bfloor'));
// Contour du bâtiment choisi, quand on le voit de trop loin pour qu'il ait sa vraie carte
function ring() { let e = $('#bsel'); const n = !near() && E.sel && E.C.N[E.sel]; if (!n) return e?.remove(); if (!e) { e = document.createElement('i'); e.id = 'bsel'; $('#world').append(e); } e.style.cssText = `left:${n.x * CELL}px;top:${n.y * CELL}px;outline-width:${4 / V.s}px`; }

// ---- Appelé par app.js ----
// Prépare les images à l'avance, sans gêner : éclater ira plus vite.
BIG.warm = () => { clearTimeout(BIG.warm.t); BIG.warm.t = setTimeout(() => { if (!E.P.man) for (const n of E.P.nodes) if (E.C.st[n.id]) { pic('m:' + E.sprite(n)); pic(n.k === 'r' && RATE[n.r].gen ? Object.keys(RATE[n.r].in)[0] : mainOut(n)); } }, 600); };
BIG.view = () => { if (BIG.on) ask(); };
BIG.draw = () => {
  const k = [E.P.id, E.rev, dark(), Object.values(E.kit()).join(), LANG, REALPICS, Object.keys(PICS).length].join('|'), w = $('#world'); FONT ||= getComputedStyle(document.body).fontFamily;
  if (!BIG.on) { BIG.on = true; key = ''; field.classList.add('giant'); $('#nodes').textContent = $('#chips').textContent = $('#ports').textContent = ''; els.clear(); chs.clear(); } $('#belts').innerHTML = '<path id="wire" d=""/>'; w.classList.remove('man'); w.classList.add('still', 'giant'); w.classList.toggle('h', !!E.P.h);
  if (k === key) { if (hidden) { els.get(hidden)?.e.remove(); els.delete(hidden); hidden = null; span = null; fresh(); } for (const { e } of els.values()) e.classList.toggle('sel', e.dataset.node === E.sel); for (const o of els.values()) o.h = null; const n = E.sel && E.C.N[E.sel]; if (n && near()) seat(n); return ask(); }
  const gone = key.split('|')[0] !== E.P.id; key = k; hidden = null; stamps.clear(); gist = new Map(); index(); seen_++; span = null; for (const e of chs.values()) e.remove(); chs.clear(); for (const [id, o] of els) if (E.C.N[id] !== o.n) { o.e.remove(); els.delete(id); } if (gone) { toss(old); toss(cur); old = cur = null; } wake(); fresh(V.s);
};
BIG.off = () => { if (!BIG.on) return; BIG.on = false; key = ''; field.classList.remove('giant'); $('#bfloor')?.remove(); cancelAnimationFrame(raf); raf = 0; toss(old); toss(cur); old = cur = null; spare.length = 0; stamps.clear(); els.clear(); chs.clear(); $('#bsel')?.remove(); $('#world').classList.remove('giant'); nodes = lines = nets = chips = groups = null; if (done) { const f = done; done = null; f(); } };
BIG.hit = (x, y) => { if (!BIG.on) return null; const [a, b] = E.toWorld(x, y).map(v => v / CELL); let r = null; within(a, b, a + 1e-6, b + 1e-6, n => r = n); return r; };
// Ce qui est sous le doigt : la vraie machine de près ; de loin, un simple repère (`far`), qu'on choisit sans pouvoir le déplacer par mégarde.
BIG.at = (x, y) => { const n = BIG.hit(x, y); return n && (near() ? seat(n) : { far: true, dataset: { node: n.id } }); };
BIG.lift = id => { if (!BIG.on) return; hidden = id; for (const l of [cur]) { const n = E.C.N[id], T = PX / l.L, p = PAD; for (let i = Math.floor((n.x * CELL - p) / T); i <= Math.floor((n.x * CELL + SZ + p) / T); i++) for (let j = Math.floor((n.y * CELL - p) / T); j <= Math.floor((n.y * CELL + SZ + p) / T); j++) { const c = l.m.get(i + ',' + j); if (c) { const e = tile(i, j); c.replaceWith(e); l.m.set(i + ',' + j, e); } } } };
BIG.belt = (x, y) => { if (V.s < .12) return null; const [a, b] = E.toWorld(x, y), t = 11 / V.s, S_ = CELL * CELLS; let r = null, d0 = t; for (let i = Math.floor((a - t) / S_); i <= Math.floor((a + t) / S_); i++) for (let j = Math.floor((b - t) / S_); j <= Math.floor((b + t) / S_); j++) for (const s of lines.get(cellKey(i, j)) || []) { if (!s.m) continue; const d = Math.hypot(Math.max(Math.min(s.a, s.x) - a, 0, a - Math.max(s.a, s.x)), Math.max(Math.min(s.b, s.y) - b, 0, b - Math.max(s.b, s.y))); if (d < d0) { d0 = d; r = s.net.l; } } return r; };
// Long travail : un message et une barre qui bouge, posés avant de commencer et retirés quand tout est peint.
BIG.wait = (n, fn) => {
  if (n < 700) return fn(); let e = $('#bwait'); if (e) return; e = document.createElement('div'); e.id = 'bwait'; e.setAttribute('role', 'status'); e.innerHTML = `<p>${_`Pose de ${nf(n)} machines…`}</p><div class="bar"><i></i></div>`; document.body.append(e);
  requestAnimationFrame(() => setTimeout(() => { try { fn(); } finally { const end = () => e.remove(); if (BIG.on) done = end; else end(); setTimeout(end, 6000); } }, 30));
};
document.fonts?.addEventListener?.('loadingdone', () => { stamps.clear(); if (BIG.on) fresh(); }); // la police arrive après la page

new MutationObserver(() => { if (BIG.on && S.view === 'build') BIG.draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); // clair ou sombre : les cartes changent de teinte

// ---- Mode manuel : au-delà de LOT machines, il garde une icône par étape ----
const convert = MAN.convert, man = App.A.man; let kept = false;
MAN.convert = () => { const p = E.P; kept = !p.man && machines(p, S.set.mk) > LOT; if (kept && p.nodes.some(n => n.g)) { fold(p); p.nodes.forEach(n => { delete n.ps; delete n.x1; delete n.x0; }); } if (kept) p.x = false; convert(); };
App.A.man = () => { kept = false; const was = E.P.man; man(); if (!was && kept) E.toast(_`Plus de ${LOT} machines : le mode manuel garde une icône par étape.`); };
}
