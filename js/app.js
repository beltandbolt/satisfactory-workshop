// Terrain, inspecteur, calculateur. Expose `App` aux autres vues (pages.js, map.js).
const App = {};
{
const $ = s => document.querySelector(s), CELL = 48, SZ = CELL * W;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = q => { const a = Math.abs(q), d = a >= 100 ? 0 : a >= 10 ? 1 : 2; return (+q).toLocaleString(LANGS[LANG].loc, { maximumFractionDigits: Math.abs(q - Math.round(q)) < .005 ? 0 : d }); };
const mw = q => Math.abs(q) >= 1e4 ? nf(q / 1000) + ' GW' : nf(q) + ' MW';
const num = v => { const n = parseFloat(String(v).replace(/[\s\u00a0]/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- État et sauvegarde ----
const KEY = 'atelier-usine-v1';
const DEF = { plans: [], cur: null, gone: {}, view: 'build', set: { lang: myLang(), snd: 1, belt: 4, pipe: 1, mk: 2, alts: [], lock: true, fold: false, tips: true, x: true, eq: false, hello: false, theme: 'light' },
  calc: { mode: 'max', have: [['OreIron', 120]], want: 'IronPlateReinforced', rate: 10, alts: 'std', burn: false, only: false, gen: '' },
  prog: { phase: 0, limit: false, off: [], ms: MILES.filter(m => m[3] === 't').map(m => m[0]), hours: {}, margin: 25 }, tpl: { tab: 'p0', size: 1 }, tr: { item: 'IronPlate', rate: 1200, by: 'time', rt: 10, m: 2000 }, map: { hide: [], pur: [1, 1, 1], finds: [], sel: [], used: [], clock: 100 }, me: { done: false, seen: false, goal: '', start: '', base: null, own: {}, qty: {}, inf: {}, toured: false } };
let S = structuredClone(DEF); S.game = 'a'; S.games = [{ id: 'a', name: '' }];
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.plans) S = { ...S, ...o, set: { ...DEF.set, ...o.set }, calc: { ...DEF.calc, ...o.calc }, prog: { ...DEF.prog, ...o.prog }, tpl: { ...DEF.tpl, ...o.tpl }, tr: { ...DEF.tr, ...o.tr }, map: { ...DEF.map, ...o.map }, me: { ...DEF.me, ...o.me } }; } catch {}
LANG = LANGS[S.set.lang] ? S.set.lang : 'fr'; REALPICS = S.set.pics !== 'draw';
let P, C, sel = null, fresh = new Set(), undo = [], redo = [], cloud = null, tSave;
const name = i => i === 'Power' ? tr('Électricité') : i === 'Geyser' ? tr('Geyser') : local2(ITEMS[i][0], META[i][0]);
const mname = m => local2(MACH[m][1], MACH[m][0]);
const unit = i => i === 'Power' ? ' MW' : i === 'Geyser' ? ' MW' : fluid(i) ? ' m³/min' : '/min';
const rname = r => RATE[r].gen ? name(Object.keys(RATE[r].in)[0]) : LANG === 'en' || RATE[r].alt ? RATE[r].name : name(Object.keys(RATE[r].out)[0]);
const mine = () => new Set(S.set.alts);
let lkKey = '', lkVal = {};
// ---- Parties : chacune a ses usines, sa phase, ses déblocages, sa carte et sa base ----
const PART = ['plans', 'cur', 'prog', 'tpl', 'tr', 'calc', 'map', 'me'], GEAR = ['belt', 'pipe', 'mk', 'alts'], gkey = id => KEY + '-' + id;
const gname = (id = S.game) => { const k = S.games.findIndex(g => g.id === id); return S.games[k]?.name || _`Partie ${k + 1}`; };
const pack = () => ({ ...Object.fromEntries(PART.map(k => [k, S[k]])), gear: Object.fromEntries(GEAR.map(k => [k, S.set[k]])) });
const stash = id => { try { return JSON.parse(localStorage.getItem(gkey(id))); } catch { return null; } };
function game(id) {
  if (id === S.game) return true; const was = JSON.stringify(pack()); try { localStorage.setItem(gkey(S.game), was); } catch { toast(_`Plus assez de place sur cet appareil pour changer de partie.`); return false; }
  const o = stash(id) || {}, D = structuredClone(DEF); S.game = id;
  for (const k of PART) { const v = Array.isArray(D[k]) || !D[k] || typeof D[k] !== 'object' ? o[k] ?? D[k] : { ...D[k], ...o[k] }; if (k === 'me' || k === 'map') { for (const j in S[k]) delete S[k][j]; Object.assign(S[k], v); } else S[k] = v; } // d'autres fichiers gardent S.me et S.map sous la main
  for (const k of GEAR) S.set[k] = o.gear?.[k] ?? D.set[k];
  if (!S.plans.length) { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.demo = true; p.t = 0; S.plans.push(p); }
  local(); try { localStorage.removeItem(gkey(id)); } catch {} shut(); App.reset?.(); dock(); openPlan(S.plans.find(p => p.id === S.cur) || S.plans[0]); go('build'); labels(); return true;
}
let gsure = '';
function games() {
  open(_`Mes parties`, `<p style="margin-bottom:12px">${_`Chaque partie garde ses propres usines, sa phase, ses déblocages, sa carte et sa base. Rien ne se mélange.`}</p>${S.games.map(g => { const on = g.id === S.game, o = on ? S : stash(g.id) || {}; return `<div class="gm${on ? ' on' : ''}"><div><input class="txt" data-gn="${g.id}" value="${esc(gname(g.id))}" maxlength="40" aria-label="${_`Nom de la partie`}"><small>${_`Phase ${(o.prog?.phase || 0) + 1}`} · ${_`${(o.plans || []).filter(p => p.saved && p.nodes.length).length} usines enregistrées`}</small></div>${on ? `<b class="now">${_`Ouverte`}</b>` : `<button class="cta" data-act="g-go" data-v="${g.id}">${_`Jouer`}</button><button class="bt del" data-act="g-del" data-v="${g.id}">${gsure === g.id ? _`Toucher encore pour supprimer pour de bon` : _`Supprimer`}</button>`}</div>`; }).join('')}`, `<button class="cta" data-act="g-new">${_`Commencer une nouvelle partie`}</button>`, 'games');
  sheet.querySelectorAll('[data-gn]').forEach(i => i.oninput = () => { S.games.find(g => g.id === i.dataset.gn).name = i.value.trim(); local(); labels(); });
}
const myMs = () => Object.assign(new Set(S.prog.ms), { off: new Set(S.prog.off) }), msKey = () => S.prog.ms.join() + '|' + (S.prog.off || []).join();
const lk = () => { if (!S.prog.limit) return {}; const k = msKey(); if (k !== lkKey) { lkKey = k; lkVal = locks(myMs()); } return { locked: lkVal.locked, noRaw: lkVal.noRaw }; };
const mineQ = () => ({ ...lk(), alts: S.set.alts.length ? mine() : null }); // tout ce que le joueur a coché
const closed = i => { const l = lk(); return !!l.locked && (i in RAW ? l.noRaw.has(i) : !NATURE.includes(i) && !Object.values(RATE).some(r => i in r.netOut && !oreSwap(r) && (r.alt ? S.set.alts.includes(r.id) : !l.locked.has(r.id)))); };
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
function save() { P.t = Date.now(); local(); if (cloud) { clearTimeout(tSave); tSave = setTimeout(() => cloud(P), 1200); } }
const mkPlan = n => ({ id: uid(), gm: S.game, saved: false, ph: S.prog.phase, name: n, nodes: [], links: [], t: Date.now() });
const NEW = () => tr('Nouvelle usine');
function openPlan(p) { P = p; if (!p.eq && !p.rt && p.links.length) tidy(p); // plans d'avant les manifolds
  S.cur = p.id; sel = null; undo = []; redo = []; local(); render(); fit(); }
const snap = () => JSON.stringify([P.nodes, P.links, P.name, !!P.h, !!P.x, !!P.eq, P.rt || []]);
const restore = s => { [P.nodes, P.links, P.name, P.h, P.x, P.eq, P.rt] = JSON.parse(s); };
// Après chaque geste, les groupes éclatés sont redéployés : une machine de plus = un dessin de plus.
const MAXX = 300;
function spread(p) {
  if (p.x && machines(p, S.set.mk) > MAXX) { fold(p); p.x = false; p.nodes.forEach(n => delete n.ps); toast(_`Plus de ${MAXX} machines : je garde le plan épuré pour rester lisible.`); return; }
  const had = new Set(p.nodes.map(n => n.id)), r = unfold(p, S.set.mk); if (!r) return; if (r === 'tidy') tidy(p); p.nodes.forEach(n => had.has(n.id) || fresh.add(n.id));
}
// Un réglage touche tout le groupe : on replie, on applique, act() redéploie.
const whole_ = fn => act(() => { if (P.nodes.some(n => n.g)) { const to = fold(P); sel = to[sel] || sel; C = compute(P, S.set); } return fn(); });
const shape = p => p.nodes.map(n => n.id).join() + '|' + p.links.map(l => l.a + l.b + l.i).join();
function act(fn, free) {
  const s = snap(), ok = !free && P.nodes.length > 1 && neat(P), k = shape(P), x0 = Math.min(...P.nodes.map(n => n.x)), y0 = Math.min(...P.nodes.map(n => n.y)), r = fn(); spread(P);
  // une usine bien rangée le reste
  if (ok && !P.eq && shape(P) !== k && !neat(P)) tidy(P, P.nodes, x0, y0);
  if (sel && !P.nodes.some(n => n.id === sel)) sel = P.nodes.some(n => n.id === sel + '_0') ? sel + '_0' : null; if (snap() !== s) { undo.push(s); if (undo.length > 80) undo.shift(); redo = []; save(); } render(); return r; }

// ---- Vue ----
const V = { x: 0, y: 0, s: 1 }, field = $('#field'), world = $('#world');
function view() {
  world.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
  const g = CELL * 2 * V.s; field.style.backgroundSize = `${g}px ${g}px`; field.style.backgroundPosition = `${V.x}px ${V.y}px`;
  world.classList.toggle('far', V.s < (world.classList.contains('far') ? .54 : .48));
}
const toWorld = (x, y) => [(x - V.x) / V.s, (y - V.y) / V.s];
function zoom(k, x, y) { const s = Math.min(1.6, Math.max(.07, V.s * k)), f = s / V.s; V.x = x - (x - V.x) * f; V.y = y - (y - V.y) * f; V.s = s; view(); }
const land = () => innerWidth > innerHeight;
const box4 = e => { const r = $(e).getBoundingClientRect(); return r.width && r.height ? r : null; };
// partie du terrain qui n'est couverte par aucun panneau
function area() {
  const nav = box4('#nav'), dock = box4('#dock'), insp = box4('#insp'), hud = $('#hud').getBoundingClientRect(), cta = box4('#go');
  if (land()) return { l: Math.max(nav.right, dock ? dock.right : 0), r: insp ? insp.left : innerWidth, t: Math.max(hud.bottom, 50), b: innerHeight - 8 };
  return { l: 0, r: innerWidth, t: Math.max(hud.bottom, 90) + 4, b: Math.min(insp ? insp.top : 1e9, dock ? dock.top : 1e9, cta && !insp ? cta.top : 1e9, nav.top) };
}
function fit() {
  if (S.view !== 'build') return; const A = area(), w = A.r - A.l - (land() ? 0 : 62), h = A.b - A.t;
  if (!P.nodes.length) { V.s = Math.min(.8, w / 480); V.x = A.l + w / 2 - SZ / 2 * V.s; V.y = A.t + h / 2 - SZ / 2 * V.s; return view(); }
  const rt = !P.eq && P.nodes.length < 400 ? (P.rt || []).flatMap(r => r.seg) : [], xs = P.nodes.map(n => n.x * CELL).concat(rt.map(s => s[2] * CELL - SZ / 2)), ys = P.nodes.map(n => n.y * CELL).concat(rt.map(s => s[3] * CELL - SZ / 2)), mx = P.h ? 40 : 24, x0 = Math.min(...xs) - mx, x1 = Math.max(...xs) + SZ + mx, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + SZ + (P.h ? 24 : 76);
  V.s = Math.max(.07, Math.min(1, (w - 16) / (x1 - x0), h / (y1 - y0)));
  const room = w;
  V.x = A.l + (room - (x1 - x0) * V.s) / 2 - x0 * V.s; V.y = A.t + (h - (y1 - y0) * V.s) / 2 - y0 * V.s; view();
}
function reveal(n) { // garde le bâtiment choisi visible et lisible
  if (V.s < .5) zoom(.62 / V.s, (n.x * CELL + SZ / 2) * V.s + V.x, (n.y * CELL + SZ / 2) * V.s + V.y);
  const s = V.s, A = area(), x = n.x * CELL * s + V.x, y = n.y * CELL * s + V.y, m = 66 * s, hi = A.t + m, lo = Math.max(hi, A.b - SZ * s - m), R = A.r - SZ * s - (land() ? 20 : 66);
  if (y > lo) V.y -= y - lo; else if (y < hi) V.y += hi - y;
  if (x < A.l + 20) V.x += A.l + 20 - x; else if (x > R) V.x -= x - R;
  view();
}

// ---- Rendu ----
const sprite = n => n.k === 'r' ? RATE[n.r].m : n.k === 'out' ? 'StorageContainerMk1' : n.k === 'sink' ? 'ResourceSink' : (C.st[n.id]?.ext || extractor(n, S.set.mk))?.m || 'Truck';
const color = i => i === 'Water' ? '#5fb4ea' : META[i][3];
const lanes = (i, q) => Math.max(1, Math.ceil(q / (fluid(i) ? PIPES[S.set.pipe] : BELTS[S.set.belt]) - 1e-3));
function curve(a, b, da, db) { // le long de l'axe principal (u) et en travers (w)
  const H = P.h, X = H ? 'x' : 'y', Y = H ? 'y' : 'x';
  const u1 = a[X] * CELL + SZ - 4, w1 = a[Y] * CELL + SZ / 2 + da, u2 = b[X] * CELL + 4, w2 = b[Y] * CELL + SZ / 2 + db, up = u2 < u1 + 30, k = up ? 150 : Math.max(46, (u2 - u1) * .45), sx = up && Math.abs(w1 - w2) < 60 ? 260 : 0;
  const r = [[w1, u1], [w1 + sx, u1 + k], [w2 + sx, u2 - k], [w2, u2]], q = r.flatMap(([w, u]) => H ? [u, w] : [w, u]);
  return { d: `M${q[0]} ${q[1]}C${q.slice(2).join(' ')}`, at: t => [0, 1].map(o => { const u = 1 - t; return u ** 3 * q[o] + 3 * u * u * t * q[2 + o] + 3 * u * t * t * q[4 + o] + t ** 3 * q[6 + o]; }) };
}
// Une couleur bien distincte par produit dans l'usine : la sienne si elle est vive, sinon une couleur libre de la palette.
const PAL = ['#4d9fe0', '#f0c53c', '#d95f8f', '#5fbf6a', '#9a6fe0', '#e8743b', '#3fbfb0', '#c9d24a', '#b98a5a', '#e59ad0']; let hue = {};
const vivid = h => { const n = parseInt(h.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255]; return Math.max(...c) - Math.min(...c) > 95; };
function hues() { hue = {}; const used = [], near = h => used.some(u => [16, 8, 0].reduce((s, b) => s + Math.abs((parseInt(h.slice(1), 16) >> b & 255) - (parseInt(u.slice(1), 16) >> b & 255)), 0) < 90), L = [...new Set(P.links.map(l => l.i))]; for (const i of L) if (vivid(color(i)) && !near(color(i))) used.push(hue[i] = color(i)); let k = 0; for (const i of L) if (!hue[i]) { let t = 0; while (t++ < PAL.length && near(PAL[k % PAL.length])) k++; used.push(hue[i] = PAL[k++ % PAL.length]); } }
// Un trajet de manifold : une seule ligne par produit, à angle droit, qui longe les machines.
function drawNet(r, k) {
  const c = v => v * CELL, ls = P.links.filter(l => covers(r, l)); if (!ls.length) return ['', '', ls]; const q = ls.reduce((s, l) => s + C.flow[l.id], 0), ln = lanes(r.i, q), live = new Set(ls.flatMap(l => [l.a, l.b]));
  let d = r.seg.map(s => `M${c(s[0])} ${c(s[1])}L${c(s[2])} ${c(s[3])}`).join('');
  for (const [id, x, y, x2, y2] of r.drop) { const n = C.N[id], a = r.at[id]; if (!n || !live.has(id)) continue; const out = ls.some(l => l.a === id); if (n.x === a[0] && n.y === a[1]) { if (x !== x2 || y !== y2) d += `M${c(x)} ${c(y)}L${c(x2)} ${c(y2)}`; } else { const [px, py] = out ? [x2, y2] : [x, y], mx = c(n.x) + SZ / 2, my = c(n.y) + SZ / 2; d += out ? `M${mx} ${my}H${c(px)}V${c(py)}` : `M${c(px)} ${c(py)}V${my}H${mx}`; } }
  const f = hue[r.i], dots = r.dot.map(([x, y]) => `<rect x="${c(x) - 6}" y="${c(y) - 6}" width="12" height="12" rx="3" fill="${tint(f, .45)}" stroke="${INK}" stroke-width="2.500"/>`).join('');
  return [`<path d="${d}" stroke="${INK}" stroke-width="13"/><path d="${d}" stroke="${f}" stroke-width="8"/><path class="flow" d="${d}" stroke="${tint(f, .6)}" stroke-width="3.500"/>${dots}`, r.chip ? `<button class="chip${q < .005 ? ' dry' : ln > 1 ? ' over' : ''}" data-link="${ls[0].id}" style="left:${c(r.chip[0])}px;top:${c(r.chip[1])}px" aria-label="${esc(name(r.i))} ${nf(q)}">${icon(r.i)}${nf(q)}${ln > 1 ? ` · ${_`${ln} lignes`}` : ''}</button>` : '', ls];
}
function drawLinks() {
  if (!P.eq) {
    hues();    let svg = '', chips = ''; const seen = new Set(); (P.rt || []).forEach((r, k) => { const [s, h, ls] = drawNet(r, k); svg += s; chips += h; ls.forEach(l => seen.add(l.id)); });
    P.links.forEach((l, k) => { if (seen.has(l.id)) return; const a = C.N[l.a], b = C.N[l.b], q = C.flow[l.id], H = P.h, ln = lanes(l.i, q), p = H ? [a.x * CELL + SZ, a.y * CELL + SZ / 2, b.x * CELL, b.y * CELL + SZ / 2] : [a.y * CELL + SZ, a.x * CELL + SZ / 2, b.y * CELL, b.x * CELL + SZ / 2], m = (p[0] + p[2]) / 2, far = Math.max(p[1], p[3]) + SZ * .75;
      const pts = p[2] > p[0] + 20 ? [[p[0], p[1]], [m, p[1]], [m, p[3]], [p[2], p[3]]] : [[p[0], p[1]], [p[0] + 30, p[1]], [p[0] + 30, far], [p[2] - 30, far], [p[2] - 30, p[3]], [p[2], p[3]]], xy = pts.map(v => H ? v : [v[1], v[0]]), d = 'M' + xy.map(v => v.join(' ')).join('L'), f = hue[l.i], z = pts.length > 4 ? [(xy[2][0] + xy[3][0]) / 2, (xy[2][1] + xy[3][1]) / 2] : [(xy[1][0] + xy[2][0]) / 2, (xy[1][1] + xy[2][1]) / 2];
      svg += `<path d="${d}" stroke="${INK}" stroke-width="13"/><path d="${d}" stroke="${f}" stroke-width="8"/><path class="flow" d="${d}" stroke="${tint(f, .6)}" stroke-width="3.500"/>`;
      chips += `<button class="chip${q < .005 ? ' dry' : ln > 1 ? ' over' : ''}" data-link="${l.id}" style="left:${z[0]}px;top:${z[1]}px" aria-label="${esc(name(l.i))} ${nf(q)}">${icon(l.i)}${nf(q)}${ln > 1 ? ` · ${_`${ln} lignes`}` : ''}</button>`; });
    $('#belts').innerHTML = svg + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips; world.classList.toggle('still', P.nodes.length > 40); world.classList.toggle('h', !!P.h); return;
  }
  const off = {}, spread = (key, other) => { const g = {}; P.links.forEach(l => (g[l[key]] ||= []).push(l)); for (const k in g) g[k].sort((p, q) => P.h ? C.N[p[other]].y - C.N[q[other]].y : C.N[p[other]].x - C.N[q[other]].x).forEach((l, i, a) => (off[l.id] ||= {})[key] = (i - (a.length - 1) / 2) * Math.min(26, 104 / a.length)); };
  spread('a', 'b'); spread('b', 'a');
  let svg = '', chips = ''; const n = {};
  for (const l of P.links) {
    const q = C.flow[l.id], c = curve(C.N[l.a], C.N[l.b], off[l.id].a, off[l.id].b), fl = fluid(l.i), k = n[l.b] = (n[l.b] || 0) + 1, [x, y] = c.at([.5, .36, .64][k % 3]), ln = lanes(l.i, q);
    svg += `<path d="${c.d}" stroke="${INK}" stroke-width="${fl ? 15 : 17}"/><path d="${c.d}" stroke="${fl ? color(l.i) : '#8a9099'}" stroke-width="${fl ? 10 : 12}"/><path class="flow" d="${c.d}" stroke="${fl ? '#ffffffb0' : tint(color(l.i), .15)}" stroke-width="${fl ? 4 : 9}"/>`;
    chips += `<button class="chip${q < .005 ? ' dry' : ln > 1 ? ' over' : ''}" data-link="${l.id}" style="left:${x}px;top:${y}px" aria-label="${esc(name(l.i))} ${nf(q)}">${icon(l.i)}${nf(q)}${ln > 1 ? ` · ${_`${ln} lignes`}` : ''}</button>`;
  }
  $('#belts').innerHTML = svg + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips;
  world.classList.toggle('still', P.links.length > 45); world.classList.toggle('h', !!P.h);
}
function nodeHtml(n) {
  const s = C.st[n.id], main = mainOut(n), gen = n.k === 'r' && RATE[n.r].gen, miss = Object.keys(s.miss), it = gen ? Object.keys(RATE[n.r].in)[0] : main;
  const rate = gen ? mw(-s.mw) : n.k === 'r' ? nf(s.make[main] || 0) + unit(main) : n.k === 'src' ? nf(n.rate) + unit(n.item) : n.k === 'sink' ? nf(s.points) + _` pts/min` : nf(s.got[n.item] || 0) + unit(n.item);
  const lab = gen ? mname(RATE[n.r].m) : n.k === 'sink' ? mname('ResourceSink') : n.k === 'out' ? _`Livraison` : name(main);
  const ct = n.k === 'r' ? n.n : n.k === 'src' && s.ext ? Math.ceil(s.ext.n - 1e-3) : 0;
  const bub = (i, c) => `<button class="bub ${c}" data-bub="${c === 'miss' ? 'in' : 'out'}" data-n="${n.id}" data-i="${i}" aria-label="${c === 'miss' ? _`Il manque` : _`Disponible :`} ${esc(name(i))}">${icon(i)}<b>${c === 'miss' ? '−' + nf(s.miss[i]) : '+' + nf(s.left[i])}</b></button>`;
  const left = Object.keys(s.left);
  return `<div class="node ${n.k}${sel === n.id ? ' sel' : ''}${miss.length ? ' bad' : ''}${n.done ? ' done' : ''}${fresh.has(n.id) ? ' pop' : ''}" data-node="${n.id}" role="button" tabindex="0" aria-label="${esc(lab)} ${rate}" style="left:${n.x * CELL}px;top:${n.y * CELL}px${fresh.has(n.id) ? `;animation-delay:${Math.min(1400, Math.round((P.h ? n.x * 3 + n.y : n.y * 3 + n.x) * grow))}ms` : ''}"><div class="sp">${mach(sprite(n))}</div><div class="it">${icon(it)}</div>${ct ? `<div class="ct">×${ct}</div>` : ''}<div class="lb"><span>${esc(lab)}</span><b>${rate.replace(/( ?m³)?\/min$/, '<u>$&</u>')}</b></div>${miss.length ? `<div class="bubs up">${miss.map(i => bub(i, 'miss')).join('')}</div>` : ''}${left.length ? `<div class="bubs dn">${left.map(i => bub(i, s.block.includes(i) ? 'block' : '')).join('')}</div>` : ''}</div>`;
}
let grow = 0;
function render() {
  const born = fresh.size; if (born) { const u = P.nodes.map(n => P.h ? n.x * 3 + n.y : n.y * 3 + n.x), lo = Math.min(...u); grow = born > 3 && lo >= 0 ? 1100 / Math.max(1, Math.max(...u)) : 0; }
  C = compute(P, S.set); if (sel && !C.N[sel]) sel = null;
  $('#nodes').innerHTML = P.nodes.map(nodeHtml).join(''); drawLinks(); fresh.clear(); if (born > 3) { world.classList.remove('grow'); void world.offsetWidth; world.classList.add('grow'); }
  $('#pname').textContent = P.name; $('#gn').textContent = S.games.length > 1 ? gname() : ''; world.classList.toggle('xx', P.nodes.some(n => n.g)); auto();
  const net = C.tot.gen - C.tot.use, e = C.issues.length;
  $('#stats').innerHTML = P.nodes.length ? `<button data-act="report">${icon('Power')}${C.tot.gen ? (net >= 0 ? _`${mw(net)} en trop` : _`${mw(-net)} manquants`) : _`${mw(C.tot.use)} requis`}</button>${e ? `<button class="warn" data-act="issues">${_`${e} à régler`}</button>` : `<button class="fine" data-act="issues">${_`Équilibrée`}</button>`}` : '';
  const tip = !S.set.tips || !P.nodes.length ? '' : C.issues.some(i => i.t === 'miss') ? _`Bulle rouge : il manque une pièce. Touche-la pour choisir comment la produire.` : e ? _`Bulle jaune : un sous-produit est coincé. Touche-la pour lui trouver un usage.` : !sel ? _`Touche un bâtiment pour le régler. Garde le doigt dessus pour le déplacer.` : '';
  $('#hint').hidden = !tip; $('#hint').innerHTML = tip && `<span>${tip}</span><button data-act="notips">${_`Masquer`}</button>`;
  $('[data-act=undo]').disabled = !undo.length; $('[data-act=redo]').disabled = !redo.length;
  document.body.classList.toggle('sel', !!sel); inspect();
}
// Carte d'accueil : montre d'emblée que l'usine peut se bâtir seule. Disparaît dès qu'on s'en sert ou qu'on la ferme.
// État d'une usine : projet, en cours ou terminée. Cocher les machines une à une compte aussi.
const ST = () => ({ plan: [_`À bâtir`, _`Pour plus tard : pas encore commencée dans le jeu`], wip: [_`En cours`, _`Tu la construis en ce moment, seule ou avec d’autres`], done: [_`Terminée`, _`Construite dans le jeu. Elle disparaît des propositions`] });
const stOf = p => { const N = p.nodes.filter(n => n.k !== 'out'), d = N.filter(n => n.done).length; return p.st === 'done' || N.length && d === N.length ? 'done' : p.st === 'wip' || d ? 'wip' : 'plan'; };
const setSt = (p, v) => { const was = stOf(p); if (v === 'done' || was === 'done' || v === 'plan') p.nodes.forEach(n => { n.done = v === 'done'; if (n.ps) n.ps.forEach(q => q[2] = n.done); }); p.st = v; };
const stPick = (act, cur, x = '') => `<div class="stp">${Object.entries(ST()).map(([v, [l, d]]) => `<button data-act="${act}" data-v="${v}" ${x} class="${v}${v === cur ? ' on' : ''}" aria-pressed="${v === cur}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
const ICO = { save: '<svg viewBox="0 0 24 24"><path d="M5 3h11l4 4v14H4V3zM8 3v6h7V3M8 21v-7h8v7"/></svg>', ok: '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.500"/></svg>' };
function auto() {
  const kb = $('#keep'); kb.hidden = !P.nodes.length; kb.className = P.saved ? 'ok ' + stOf(P) : ''; kb.innerHTML = P.saved ? `${ICO.ok}<span><b>${ST()[stOf(P)][0]}</b><small>${_`Changer l’état`}</small></span>` : `${ICO.save}<span><b>${_`Enregistrer`}</b><small>${_`dans Ma base`}</small></span>`;
  const e = $('#auto'), empty = !P.nodes.length; e.hidden = !empty; if (e.hidden) return; e.classList.add('mid');
  e.innerHTML = App.propose();
}
function select(id) { sel = id; render(); if (id) reveal(C.N[id]); }

// ---- Inspecteur ----
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const stepper = (id, v, w = '') => `<span class="st"><button data-step="${id}" data-d="-1" aria-label="${_`Moins`}">−</button><input id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${w}"><button data-step="${id}" data-d="1" aria-label="${_`Plus`}">+</button></span>`;
const plain = q => { const s = String(Math.round(q * 1000) / 1000); return LANG === 'en' || LANG === 'zh' ? s : s.replace('.', ','); };
const seg = (act, o, cur) => `<div class="seg">${o.map(([v, l]) => `<button data-act="${act}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const opts = (act, o, cur) => `<div class="op">${o.map(([v, l, d]) => `<button data-act="${act}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
const inf = k => `<button class="inf" data-act="info" data-k="${k}" aria-label="${_`Explication`}">i</button>`;
const INFO = {
  grid: () => _`Ce que tes centrales produisent, moins ce que toutes tes usines consomment. En rouge : il manque du courant.`,
  todo: () => _`Les pièces qu’il faut livrer ou payer pendant cette phase. Une usine que tu planifies ici coche sa pièce toute seule.`,
  net: () => _`Ce que tes usines livrent, moins ce que tes autres usines vont chercher ailleurs. En rouge : il en manque.`,
  near: () => _`Filons les plus proches de ta base que tu n’as pas marqués exploités, à vol d’oiseau. Les distances au sol sont plus longues.`,
  relief: () => _`Relief reconstruit à partir de l’altitude exacte de plus de 2 000 ressources et objets. Entre deux points, la forme est une estimation. Les frontières des biomes suivent la grille du wiki, elles sont donc approximatives.`,
  mobs: () => _`D’après le wiki officiel. Je n’ai pas trouvé de source fiable pour l’emplacement exact de chaque apparition, donc rien n’est inventé sur la carte.`,
  clock: () => _`Vitesse de la machine. Au-dessus de 100 %, il faut des éclats énergétiques, et le courant grimpe plus vite que la production.`,
  pur: () => _`Marquée sur le nœud dans le jeu. Un nœud pur donne deux fois plus qu’un normal, un impur deux fois moins.`,
  alts: () => _`Standard : les recettes de base. Mes alternatives : ajoute celles que tu as trouvées dans les disques durs. Toutes : pour voir le maximum possible.`,
  wire: () => _`Manifold : la ligne passe devant toutes les machines et chacune se sert. Les ratios restent justes, mais il faut quelques minutes pour que tout se remplisse. Équilibré : le débit est divisé d’avance avec des séparateurs et des groupeurs, donc tout démarre en même temps.`,
  draw: () => _`Tu peux changer d’avis à tout moment avec le bouton Affichage, ou en gardant le doigt sur un bâtiment.`,
  gear: () => _`Sert à dire combien de convoyeurs, de tuyaux ou de foreuses il te faut. Choisis le meilleur que tu as débloqué.`,
  hours: () => _`Le temps de jeu que tu te donnes pour finir la phase. Moins d’heures = une usine plus grosse.`,
  margin: () => _`Une production en plus, prête pour la phase suivante, pour ne pas devoir reconstruire. 25 % suffit pour bien démarrer.`,
  mam: () => _`Le M.A.M. est la machine de recherche. Coche ce que tu y as étudié : caterium, quartz, soufre…`,
  altr: () => _`Des recettes de rechange, souvent plus efficaces, débloquées en analysant les disques durs des épaves.`,
  size: () => _`Juste la phase : le minimum. Prévoir la suite : une réserve pour la phase suivante. Grande : deux fois « Prévoir la suite », donc deux fois plus vite.`,
  world: () => _`Total de la carte avec des foreuses Mk.${S.set.mk}, à 100 %, sans surcadençage ni accélérateur. Tu changes le modèle de foreuse dans Réglages.`,
  rt: () => _`Du départ jusqu’au retour au même quai, chargement et déchargement compris.`,
  carry: () => _`Combien d’objets ou de m³ doivent arriver chaque minute à destination.`,
  mk: () => _`Mk.1, Mk.2 et Mk.3 extraient de plus en plus vite. Le débit affiché en tient compte.`,
};
const drawOpt = () => `<h3>${_`Comment dessiner l’usine`} ${inf('draw')}</h3>` + opts('drawx', [[1, _`Plan éclaté`, _`Chaque machine est dessinée et branchée, comme dans le jeu`], [0, _`Plan épuré`, _`Une seule icône par étape, avec le nombre (×4)`]], +S.set.x) + `<h3>${_`Branchements`} ${inf('wire')}</h3>` + opts('wirex', [[0, _`Manifold`, _`Une ligne droite longe chaque rangée de machines. Propre et compact`], [1, _`Équilibré`, _`Chaque machine reçoit sa part exacte par ses propres lignes. Plus chargé`]], +S.set.eq);
const altTag = r => (r.alt ? `<span class="tag">${_`alternative`}</span>` : '') + (lk().locked?.has(r.id) ? `<span class="tag no">${_`pas débloquée`}</span>` : '');
const low = i => esc(LANG === 'de' ? name(i) : name(i).toLowerCase());
function inspect() {
  const el = $('#insp'), n = sel && C.N[sel]; el.hidden = !n; if (!n) return;
  const s = C.st[n.id], r = n.k === 'r' && RATE[n.r], main = mainOut(n), grp = n.g ? P.nodes.filter(m => m.g === n.g) : [n], many = grp.length > 1, sum = f => grp.reduce((t, m) => t + f(m), 0), num = count(n, S.set.mk);
  const io = (o, got, bad, dir) => Object.keys(o).map(i => `<button class="${i in bad ? 'ko' : ''}" data-act="${dir}" data-n="${n.id}" data-i="${i}">${icon(i)}<span><b>${o[i] === Infinity ? nf(got[i] || 0) : i in bad && dir === 'in' ? `${nf(got[i] || 0)} / ${nf(o[i])}` : nf(o[i])}${unit(i)}</b>${esc(name(i))}</span></button>`).join('');
  const lock = `<button class="sw${S.set.lock ? ' on' : ''}" data-act="lock" aria-pressed="${S.set.lock}"><span>${_`Garder les ratios`}<small>${S.set.lock ? _`Toute la chaîne suit quand tu changes un chiffre` : _`Seul ce bâtiment change`}</small></span></button>`;
  const boom = many ? `<button class="bt wide" data-act="burst1">${_`Regrouper les ${grp.length} machines en une icône`}</button>` : num > 1 ? `<button class="bt wide" data-act="burst1">${_`Éclater en ${num} machines séparées`}</button>` : '';
  const feed = Object.keys(s.miss).length ? `<button class="cta" data-act="feed">${_`Construire tout ce qu’il lui faut`}</button>` : '';
  const head = (p, k, t, d) => `<div class="hd"><button class="pic" data-act="pic" data-i="${k}" aria-label="${_`Changer l’image`}">${p}</button><div><h2>${t}</h2><p>${d}</p></div><button class="x" data-act="desel" aria-label="${_`Fermer`}">${X}</button></div>`;
  let h, more = '';
  if (r) {
    const alts = recipesFor(main).length;
    h = head(mach(r.m), 'm:' + r.m, esc(mname(r.m)), `${esc(rname(n.r))}${altTag(r)}<br>${r.gen ? _`Produit ${mw(-s.mw)}` : _`Consomme ${mw(s.mw)}`}`) + `
    ${many ? `<p class="nt">${_`Une des ${grp.length} machines du groupe. Les réglages changent tout le groupe.`}</p>` : ''}<div class="ctl"><label>${_`Bâtiments`}${stepper('f-n', sum(m => m.n), _`Nombre de bâtiments`)}</label><label>${r.gen ? _`Puissance (MW)` : _`Production` + unit(main)}${stepper('f-q', plain(sum(m => r.gen ? -C.st[m.id].mw : C.st[m.id].make[main] || 0)), _`Production`)}</label></div>
    <label class="fld" style="margin-top:8px">${_`Cadence`} ${nf(n.c)} % ${inf('clock')}${n.c > 100.05 ? ` · ${_`${Math.ceil((n.c - 100) / 50 - 1e-3)} éclat(s) par machine`}` : ''}<input id="f-c" type="range" min="1" max="250" step="1" value="${Math.round(n.c)}"></label>
    <div class="io"><div><h3>${_`Entrées`}</h3>${io(s.need, s.got, s.miss, 'in') || `<p>${_`Aucune`}</p>`}</div><div><h3>${_`Sorties`}</h3>${io(s.make, s.used, {}, 'out') || `<p>${mw(-s.mw)}</p>`}</div></div>
    ${Object.keys(r.loop).map(i => `<p class="nt">${_`Renvoie ${nf(r.loop[i] * amount(n))}${unit(i)} de ${low(i)} en boucle vers son entrée (déjà déduit).`}</p>`).join('')}`;
    if (alts > 1 && !r.gen) more = `<button class="bt" data-act="swap">${_`Autre recette (${alts - 1})`}</button>`;
  } else {
    const e = s.ext, t = { src: e ? mname(e.m) : _`Livraison externe`, out: _`Livraison`, sink: mname('ResourceSink') }[n.k];
    h = head(icon(n.item), n.item, esc(name(n.item)), `${esc(t)}${e ? ` · ${mw(s.mw)}` : ''}${n.k === 'sink' ? ` · ${_`${nf(s.points)} points/min`}` : ''}`);
    if (n.k !== 'sink') h += `<div class="ctl"><label>${n.k === 'src' ? _`Débit` : _`Objectif`}${unit(n.item)}${stepper('f-q', n.rate ? plain(sum(m => m.rate)) : '', _`Débit`)}</label><label>${n.k === 'src' ? _`Disponible` : _`Reçu`}<span class="st ro">${nf(n.k === 'src' ? s.left[n.item] || 0 : s.got[n.item] || 0)}</span></label></div>`;
    if (e && n.item !== 'Water') h += `<div class="fld" style="margin-top:10px">${_`Pureté du nœud`} ${inf('pur')}${seg('pur', [['imp', _`Impur`], ['norm', _`Normal`], ['pur', _`Pur`]], n.pur || 'norm')}</div>`;
    if (e) h += `<p class="nt">${_`${Math.ceil(e.n - 1e-3)} × ${esc(mname(e.m))} à ${nf(e.n / Math.ceil(e.n - 1e-3) * 100)} %, soit ${nf(e.per)}${unit(n.item)} chacun au maximum.`}</p>`;
    if (n.k !== 'sink' && n.item !== 'Water') more = `<button class="bt" data-act="haul" data-i="${n.item}" data-q="${n.k === 'src' ? n.rate : n.rate || s.got[n.item] || 0}">${_`Calculer le transport`}</button>`;
  }
  if (el.dataset.n !== n.id) el.scrollTop = 0; el.dataset.n = n.id;
  el.innerHTML = h.replace('<div class="ctl">', feed + '<div class="ctl">') + (n.k === 'sink' ? '' : lock) + boom + `<a class="wk" target="_blank" rel="noopener" href="${WIKI.url(ITEMS[r ? main : n.item]?.[0] || MACH[r.m][0])}">${_`Voir sur le wiki`} ↗</a>` + `<div class="bts">${more}<button class="bt${n.done ? ' on' : ''}" data-act="done">${n.done ? _`Construit` : _`Marquer construit`}</button><button class="bt" data-act="dup">${_`Dupliquer`}</button><button class="bt del" data-act="del">${_`Démolir`}</button></div>`;
}
function setField(id, v) {
  if (!C.N[sel] || !(v > 0)) return render();
  whole_(() => {
    const n = C.N[sel];
    const was = n.k === 'r' ? amount(n) : n.rate;
    if (id === 'f-n') { n.n = Math.max(1, Math.round(v)); }
    if (id === 'f-c') n.c = Math.min(250, Math.max(1, v));
    if (id === 'f-q') { if (n.k !== 'r') n.rate = v; else { const r = RATE[n.r]; setAmount(n, v / (r.gen ? r.out.Power : r.netOut[mainOut(n)])); } }
    const now = n.k === 'r' ? amount(n) : n.rate;
    if (S.set.lock && was > 0 && Math.abs(now / was - 1) > 1e-9) scaleChain(P, n.id, now / was);
    autolink(P, new Set([n.id]));
  });
}

// ---- Panneaux ----
const sheet = $('#sheet'); let onPick = null, back = null;
function open(title, body, foot = '', id = title) { $('#toast').classList.remove('on'); const same = !sheet.hidden && sheet.dataset.t === id, y = same ? sheet.querySelector('.bd').scrollTop : 0; sheet.dataset.t = id; sheet.innerHTML = `<header>${back ? `<button class="bt bk" data-act="close">${_`Retour`}</button>` : ''}<h2>${esc(title)}</h2><button class="x" data-act="shut" aria-label="${_`Fermer`}">${X}</button></header><div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}`; sheet.hidden = $('#veil').hidden = false; sheet.classList.toggle('kill', same); sheet.querySelector('.bd').scrollTop = y; }
function close() { if (back) { const b = back; back = null; return b(); } sheet.hidden = $('#veil').hidden = true; $('#info').hidden = true; sheet.dataset.t = ''; }
const shut = () => { back = null; close(); };
let tT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); };
const ing = o => `<span class="ing">${Object.entries(o).filter(([i]) => i !== 'Power').map(([i, q]) => `<span>${icon(i)}${nf(q)}</span>`).join('')}</span>`;
const li = (pic, t, sub, right, data) => `<button class="li" ${data}><span class="pic">${pic}</span><div><b>${t}</b>${sub}</div>${right ? `<em>${right}</em>` : ''}</button>`;
const score = (r, i) => (r.alt ? 10 : 0) + (Object.keys(r.out)[0] === i ? 0 : 5) + (r.id.startsWith('Unpack') ? 6 : 0) + (oreSwap(r) ? 8 : 0) + (lk().locked?.has(r.id) ? 20 : 0) - (r.name === ITEMS[i]?.[0] ? 1 : 0);
const recipesFor = i => Object.values(RATE).filter(r => !r.gen && i in r.netOut).sort((a, b) => score(a, i) - score(b, i));
const recRow = (r, a, data) => li(mach(r.m), esc(rname(r.id)) + altTag(r), `<small>${esc(mname(r.m))}</small>` + ing(scaled(r.netIn, a)), '×' + Math.ceil(a - 1e-3), data);

function pick(title, list, cb) {
  onPick = cb;
  open(title, `<div class="srch"><input id="q-item" type="search" placeholder="${_`Chercher en français ou en anglais`}" autocomplete="off"></div><div class="grid" id="g-item"></div>`);
  const draw = () => { $('#g-item').innerHTML = found(list, $('#q-item').value).map(i => tile('i', i)).join('') || `<p style="grid-column:1/-1">${_`Aucune pièce de ce nom. Essaie un mot plus court.`}</p>`; };
  $('#q-item').oninput = draw; draw();
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').trim();
const found = (list, q) => { q = norm(q); return list.filter(i => !q || norm(i === 'Power' ? 'electricite power energie energy mw' : META[i][0] + ' ' + ITEMS[i][0] + ' ' + name(i)).includes(q)); };
const tile = (t, id) => t === 'r' ? `<button class="tile" data-t="r" data-id="${id}"><i>${mach(RATE[id].m)}<u>${icon(Object.keys(RATE[id].in)[0])}</u></i><span>${esc(name(Object.keys(RATE[id].in)[0]))}</span></button>` : `<button class="tile${id !== 'Power' && closed(id) ? ' shut' : ''}" data-t="i" data-id="${id}"><i>${icon(id)}</i><span>${esc(name(id))}</span></button>`;
const craft = Object.keys(META).filter(i => Object.values(RATE).some(r => !r.gen && !oreSwap(r) && i in r.netOut) && !(i in RAW) && i !== 'AlienProtein');
const inputs = Object.keys(META).filter(i => i !== 'PortableMiner');

// ---- Calculateur ----
function request() {
  const c = S.calc, have = Object.fromEntries(c.have.filter(h => h[1] > 0));
  return { goals: { [c.want]: c.mode === 'max' ? 1 : c.rate }, max: c.mode === 'max', have, only: c.only, alts: c.alts === 'all' ? 'all' : c.alts === 'mine' ? mine() : null, burn: c.burn, ...(c.gen && c.want === 'Power' ? { gens: new Set([c.gen]) } : {}), ...lk() };
}
let sol = null; // { s: solution, goals, name }
const row = (o, d) => Object.entries(o).filter(([, q]) => q > .004).map(([i, q]) => `<span title="${esc(name(i))}">${icon(i)}${nf(q)}</span>`).join('') || d;
function sizing(s, goals) { const p = { nodes: [], links: [] }; build(p, s, goals); const t = compute(p, S.set).tot, ms = {}; let n = 0; p.nodes.forEach(x => { if (x.k === 'r') { ms[RATE[x.r].m] = (ms[RATE[x.r].m] || 0) + x.n; n += x.n; } }); return { t, ms, n }; }
function facts(s, goals) {
  const { t, ms } = sizing(s, goals), wet = Object.keys(s.surplus).filter(fluid), hot = Object.keys(s.surplus).filter(i => !fluid(i) && !ITEMS[i][2]);
  return `<div class="ms">${Object.entries(ms).map(([m, k]) => `<span>${mach(m)}<i>×${k}<small>${esc(mname(m))}</small></i></span>`).join('')}</div><dl><dt>${_`Il faut`}</dt><dd>${row(s.raw, _`rien`)}</dd><dt>${_`Courant`}</dt><dd>${_`${mw(t.use)} consommés`}${t.gen ? `, ${_`${mw(t.gen)} produits`}` : ''}</dd>${Object.keys(s.surplus).length ? `<dt>${_`Restes`}</dt><dd>${row(s.surplus)}</dd>` : ''}</dl>${wet.length ? `<p class="nt">${_`Attention : ${wet.map(low).join(', ')} n’a pas de débouché et finira par bloquer l’usine.`}</p>` : ''}${hot.length ? `<p class="nt">${_`Le broyeur refuse : ${hot.map(low).join(', ')}. Prévois du stockage.`}</p>` : ''}${near(s)}`;
}
// Où prendre les ressources, et quel transport devient utile, si la base est placée.
function near(s) {
  if (!S.me.base || !App.near) return ''; const L = Object.entries(s.raw).filter(([i]) => i !== 'Water').map(([i, q]) => [i, q, App.near(i, q)]).filter(e => e[2]); if (!L.length) return '';
  const how = (i, q, d) => d < 500 ? (fluid(i) ? _`tuyau` : _`convoyeur`) : d < 1500 ? (fluid(i) ? _`tuyau avec pompes ou train` : _`long convoyeur ou camion`) : _`train conseillé`;
  return `<div class="nr"><p>${_`Le plus proche de ta base`} ${inf('near')}</p>${L.map(([i, q, n]) => `<button data-act="n-go" data-i="${i}" data-q="${q}" data-m="${n.d}"><span class="pic">${icon(i)}</span><span><b>${n.d < 1000 ? nf(n.d) + ' m' : nf(n.d / 1000, 1) + ' km'}</b> ${n.k > 1 ? _`${n.k} filons` : _`1 filon`} · ${how(i, q, n.d)}</span></button>`).join('')}</div>`;
}
function result() {
  const c = S.calc, q = request(), say = m => `<div class="res"><p>${m}</p></div>`; sol = null;
  if (c.mode === 'max' && !Object.keys(q.have).length) return say(_`Ajoute au moins une ressource pour savoir jusqu’où tu peux aller.`);
  const s = solve(q);
  if (!s.ok) {
    if (s.why === 'unbounded') return say(_`Rien ne limite la production : ce produit n’utilise pas ce que tu as mis. Ajoute une ressource dont il a besoin, ou choisis « Je veux un débit ».`);
    if (S.prog.limit) { const f = solve({ ...q, locked: null, noRaw: null }); if (f.ok) return `<div class="res"><p>${_`Ta progression ne permet pas encore de fabriquer ça.`}</p><button class="tip" data-act="unlimit">${_`Voir quand même, sans tenir compte de ma progression`}</button></div>`; }
    return say(c.only ? _`Impossible avec ces ressources seulement. Désactive « Rien d’autre que ces ressources » ou ajoute ce qui manque.` : _`Aucune recette autorisée n’y arrive. Essaie avec toutes les alternatives.`);
  }
  const got = c.mode === 'max' ? s.t : s.t * c.rate; sol = { s, goals: q.goals, name: () => `${name(c.want)} ${nf(got)}${unit(c.want)}` };
  let tip = '';
  if (c.alts !== 'all') { const b = solve({ ...q, alts: 'all' }); if (b.ok && c.mode === 'max' && b.t > s.t * 1.02 && Object.keys(b.raw).every(i => i === 'Water' || i in s.raw)) tip = `<button class="tip" data-act="c-alts" data-v="all">${_`Avec toutes les recettes alternatives : ${`<b>${nf(b.t)}${unit(c.want)}</b>`}, soit +${nf((b.t / s.t - 1) * 100)} %. Toucher pour essayer.`}</button>`; }
  return `<div class="res"><div class="big">${icon(c.want)}<span>${nf(got)}<small>${unit(c.want)}</small></span></div>${s.t < .999 && c.mode !== 'max' ? `<p class="nt">${_`Tes ressources ne permettent que ${nf(s.t * 100)} % du débit voulu.`}</p>` : ''}${facts(s, q.goals)}${tip}</div>`;
}
const foot = () => `<button class="bt" data-act="c-here" ${sol ? '' : 'disabled'}>${_`Ajouter à l’usine ouverte`}</button><button class="cta" data-act="c-new" ${sol ? '' : 'disabled'}>${_`Bâtir l’usine`}</button>`;
let last = null; // dernier aperçu ouvert, pour le redessiner
function calc() {
  last = null;
  const c = S.calc, sw = (k, on, t, d) => `<button class="sw${on ? ' on' : ''}" data-act="${k}"><span>${t}<small>${d}</small></span></button>`, res = result();
  const lab = v => _`Débit voulu (${unit(c.want).trim().replace(/^\//, LANG === 'en' ? 'per ' : LANG === 'fr' ? 'par ' : '/')})`;
  open(_`Calculer une usine`, `<div class="two"><div class="a">${opts('c-mode', [['max', _`J’ai des ressources`, _`Dis ce que tes filons donnent : l’app trouve le maximum que tu peux en tirer`], ['rate', _`Je veux un débit`, _`Dis combien tu en veux par minute : l’app trouve ce qu’il faut extraire`]], c.mode)}<button class="bt wide" data-act="pw">${icon('Power')}${_`Je veux une centrale électrique`}</button>
  <h3>${_`Ce que tu veux produire`}</h3><button class="want" data-act="c-want"><span class="pic">${icon(c.want)}</span><span><b>${esc(name(c.want))}</b>${_`Toucher pour changer`}</span></button>
  ${c.mode === 'rate' ? `<label class="fld" style="margin-top:10px">${lab()}${stepper('h-rate', plain(c.rate), lab())}</label>` : ''}
  <h3>${c.mode === 'max' ? _`Ce que tu as` : _`Ce que tu as (facultatif)`}</h3>${c.have.map(([i, q], k) => `<div class="have"><button class="pk" data-act="c-item" data-k="${k}" aria-label="${_`Changer`}">${icon(i)}</button><b>${esc(name(i))}<br><small>${fluid(i) ? _`m³ par min` : _`par min`}</small></b>${stepper('h-' + k, plain(q), name(i))}<button class="rm" data-act="c-rm" data-k="${k}" aria-label="${_`Retirer`}">×</button></div>`).join('')}
  ${c.have.length ? `<div class="row qk">${[60, 120, 240, 300, 480, 600, 780, 1200].map(v => `<button data-act="c-qk" data-v="${v}">${v}</button>`).join('')}</div>` : ''}
  <button class="bt" data-act="c-add" style="margin-top:10px;width:100%">${_`Ajouter une ressource`}</button></div>
  <div class="r"><div id="calc-res">${res}</div>${drawOpt()}</div>
  <div class="o"><h3>${_`Recettes permises`} ${inf('alts')}</h3>${seg('c-alts', [['std', _`Standard`], ['mine', _`Mes alternatives (${S.set.alts.length})`], ['all', _`Toutes`]], c.alts)}
  ${sw('limit', S.prog.limit, _`Seulement ce que j’ai débloqué`, _`Suit ce que tu as coché dans l’onglet Progression`)}
  ${sw('c-burn', c.burn, _`Brûler les restes de carburant`, _`Les sous-produits pétroliers alimentent des génératrices au lieu du broyeur`)}
  ${sw('c-only', c.only, _`Rien d’autre que ces ressources`, _`Sinon les minerais manquants sont ajoutés. L’eau reste permise.`)}</div></div>`, foot(), 'calc');
  sheet.classList.add('wide');
}
// Aperçu d'une demande à plusieurs produits (usines de phase, dépôt de construction)
function preview(o) {
  let { title, text = '', goals, s, q } = o; last = o;
  s ||= solve({ goals, ...lk(), ...q }); sol = s.ok ? { s, goals, name: () => title } : null;
  open(title, `${text ? `<p style="margin-bottom:12px">${text}</p>` : ''}${s.ok ? `<div class="res">${facts(s, goals)}</div>${drawOpt()}<h3>${_`Produit par minute`}</h3><div class="mini">${Object.entries(goals).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<span>${icon(i)}<span><b>${nf(v)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : `<div class="res"><p>${_`Impossible avec ta progression actuelle.`}</p></div>`}`, foot());
}
function place(asNew) {
  if (!sol) return; const { s, goals } = sol, T = { nodes: [], links: [] };
  build(T, s, goals);
  if (asNew && P.nodes.length) { const p = mkPlan(''); S.plans.unshift(p); P = p; S.cur = p.id; undo = []; redo = []; }
  if (!P.nodes.length) { P.name = sol.name().slice(0, 60); P.h = land(); P.x = S.set.x; P.eq = S.set.eq; }
  S.set.hello = true; T.x = P.x; T.h = P.h; T.eq = P.eq; spread(T); fresh.clear();
  T.h = P.h; sel = null; T.nodes.forEach(n => fresh.add(n.id)); shut(); go('build');
  act(() => { const ox = P.nodes.length ? Math.max(...P.nodes.map(n => n.x)) + 6 : 0, oy = P.nodes.length ? Math.min(...P.nodes.map(n => n.y)) : 0; tidy(T, T.nodes, ox, oy); if (T.x !== P.x && !P.nodes.length) P.x = T.x; P.nodes.push(...T.nodes); P.links.push(...T.links); P.rt = [...(P.rt || []), ...(T.rt || [])]; });
  fit(); if ($('#toast').className !== 'on') toast(_`${machines(P, S.set.mk)} machines placées et reliées. Touche-en une pour l’ajuster.`);
}

// Bulles : il manque / il reste
function feedSheet(id, i) {
  const s = C.st[id], q = s.miss[i] || s.need[i]; if (!(q < Infinity)) return;
  const from = P.nodes.filter(n => n.id !== id && C.st[n.id].left[i]), d = a => `data-act="mk" data-v="${a}" data-n="${id}" data-i="${i}"`, ex = i in RAW && extractor({ item: i, rate: q }, S.set.mk);
  open(`${name(i)} · ${nf(q)}${unit(i)}`, `<p>${s.miss[i] ? _`Il en manque. Comment veux-tu l’obtenir ?` : _`Cette entrée est déjà alimentée. Tu peux ajouter une autre source.`}</p>
  ${recipesFor(i).length && !(i in RAW) ? `<button class="cta" ${d('all')} style="margin:10px 0 8px">${_`Construire toute la chaîne`}</button>` : ''}
  ${from.map(n => li(mach(sprite(n)), _`Relier à ce qui est déjà là`, `<small>${_`${nf(C.st[n.id].left[i])}${unit(i)} disponibles`}</small>`, '', `data-act="join" data-a="${n.id}" data-b="${id}" data-i="${i}"`)).join('')}
  ${ex ? li(mach(ex.m), _`Extraire sur place`, `<small>${esc(mname(ex.m))}</small>`, '', d('src')) : ''}
  ${recipesFor(i).map(r => recRow(r, q / r.netOut[i], d(r.id))).join('')}
  ${i in RAW ? '' : li(mach('Truck'), _`Livraison externe`, `<small>${_`Arrive d’une autre usine`}</small>`, '', d('src'))}`);
}
function useSheet(id, i) {
  const s = C.st[id], q = s.left[i] || s.make[i], d = a => `data-act="use" data-v="${a}" data-n="${id}" data-i="${i}"`;
  const to = P.nodes.filter(n => n.id !== id && C.st[n.id].miss[i]), cons = Object.values(RATE).filter(r => i in r.netIn).sort((a, b) => a.alt - b.alt || b.gen - a.gen);
  open(`${name(i)} · ${nf(q)}${unit(i)}`, `<p>${_`Que veux-tu en faire ?`}</p>${to.map(n => li(mach(sprite(n)), _`Relier à : ${low(mainOut(n))}`, `<small>${_`il lui en manque ${nf(C.st[n.id].miss[i])}`}</small>`, '', `data-act="join" data-a="${id}" data-b="${n.id}" data-i="${i}"`)).join('')}
  ${li(mach('StorageContainerMk1'), _`Livrer`, `<small>${_`Produit fini : conteneur, train ou dépôt`}</small>`, '', d('out'))}
  ${!fluid(i) && ITEMS[i][2] ? li(mach('ResourceSink'), esc(mname('ResourceSink')), `<small>${_`${nf(q * ITEMS[i][2])} points/min`}</small>`, '', d('sink')) : ''}
  ${cons.length ? `<h3>${_`Transformer en`}</h3>` : ''}${cons.map(r => { const a = q / r.netIn[i], o = Object.keys(r.out)[0]; return li(r.gen ? mach(r.m) : icon(o), (r.gen ? esc(mname(r.m)) : esc(rname(r.id))) + altTag(r), `<small>${r.gen ? mw(r.out.Power * a) : `${esc(mname(r.m))}, ${nf((r.netOut[o] || 0) * a)}${unit(o)}`}</small>`, '×' + Math.ceil(a - 1e-3), d(r.id)); }).join('')}`);
}
// Appui long sur un bâtiment : les actions courantes, écrites en toutes lettres.
function nodeMenu(id) {
  const n = C.N[id], k = n.g ? P.nodes.filter(m => m.g === n.g).length : count(n, S.set.mk), r = (a, p, t, d) => `<button class="li" data-act="nm" data-v="${a}" data-n="${id}"><span class="pic">${p}</span><div><b>${t}</b><small>${d}</small></div></button>`, G = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#33363c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  open(n.k === 'r' ? `${mname(RATE[n.r].m)} · ${rname(n.r)}` : name(n.item), (n.g && k > 1 ? r('burst1', G('M7 7h10v10H7zM3 3l3 3M21 3l-3 3M3 21l3-3M21 21l-3-3'), _`Regrouper`, _`Remplace les ${k} machines par une seule icône ×${k}`) : k > 1 ? r('burst1', G('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'), _`Éclater`, _`Dessine les ${k} machines une par une, avec leurs branchements`) : '') + r('sel', G('M4 7h9M19 7h1M4 17h2M12 17h8M16 4v6M9 14v6'), _`Régler`, _`Nombre, cadence, recette, entrées et sorties`) + r('done', G('M5 12.500l5 5L19 7'), n.done ? _`Pas encore construit` : _`Marquer construit`, _`Garde le fil de ce que tu as bâti dans le jeu`) + r('dup', G('M8 8h12v12H8zM4 16V4h12'), _`Dupliquer`, _`Pose une copie juste à côté`) + r('del', G('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'), _`Démolir`, _`L’enlève du plan. Tu peux annuler.`));
}
function addNear(id, n, d) { const b = C.N[id], [x, y] = P.h ? nearestFree(P, b.x + d * 1.2, b.y) : nearestFree(P, b.x, b.y + d); n.x = x; n.y = y; P.nodes.push(n); fresh.add(n.id); return n; }
function finish(only) { // complète puis range
  const r = act(() => { if (P.nodes.some(n => n.g)) only = fold(P)[only] || only; const s = snap(), r = complete(P, mine(), only, lk()); if (!r.ok) { restore(s); return r; } if (r.add.length) { r.add.forEach(n => fresh.add(n.id)); tidy(P); } return r; });
  toast(!r.ok ? _`Impossible avec tes recettes débloquées. Touche une bulle rouge pour choisir une alternative.` : r.add.length ? _`${r.add.length} blocs ajoutés, ratios ajustés` : _`Tout est relié`); fit();
}

// Liste de construction
function report() {
  const ms = {}, cost = {}, R = P.nodes.filter(n => n.k !== 'out' || n.rate), count = n => n.k === 'r' ? [RATE[n.r].m, n.n] : n.k === 'sink' ? ['ResourceSink', 1] : n.k === 'out' ? ['StorageContainerMk1', 1] : C.st[n.id].ext ? [C.st[n.id].ext.m, Math.ceil(C.st[n.id].ext.n - 1e-3)] : null;
  let all = 0, ok = 0;
  for (const n of R) { const c = count(n); if (!c) continue; (ms[c[0]] ||= [0, 0])[0] += c[1]; all += c[1]; if (n.done) { ok += c[1]; ms[c[0]][1] += c[1]; } else for (const [i, q] of Object.entries(COSTS[c[0]] || {})) cost[i] = (cost[i] || 0) + q * c[1]; }
  if (P.nodes.some(n => C.st[n.id].ext?.base && !n.done)) for (const [i, q] of Object.entries(COSTS.FrackingSmasher)) cost[i] = (cost[i] || 0) + q;
  const T = C.tot, d = T.gen - T.use, mini = o => `<div class="mini">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>`;
  open(_`Liste de construction`, !R.length ? `<p>${_`Rien à construire pour l’instant. Pose un bâtiment ou pars d’un modèle.`}</p>` : `<div class="bar"><i style="width:${all ? ok / all * 100 : 0}%"></i></div><p style="margin:6px 0 0">${_`${ok} bâtiments construits sur ${all}. Coche-les depuis leur fiche au fil du jeu.`}</p>
  <h3>${_`Électricité`}</h3><p>${_`${mw(T.use)} consommés`}${T.gen ? `, ${_`${mw(T.gen)} produits`} : <b>${d >= 0 ? _`${mw(d)} en trop` : _`${mw(-d)} manquants`}</b>` : ''}</p>
  <h3>${_`Bâtiments`}</h3><div class="mini">${Object.entries(ms).sort((a, b) => b[1][0] - a[1][0]).map(([m, [k, d]]) => `<span>${mach(m)}<span><b>×${k}</b> ${esc(mname(m))}${d ? `<small>${_`${d} déjà construits`}</small>` : ''}</span></span>`).join('')}</div>
  ${Object.keys(cost).length ? `<h3>${_`Matériaux à apporter`}</h3><p>${_`Pour les bâtiments restants, sans convoyeurs ni tuyaux.`}</p>${mini(cost)}` : ''}
  ${Object.keys(T.raw).length ? `<h3>${_`Arrivées par minute`}</h3>${mini(T.raw)}` : ''}${Object.keys(T.make).length ? `<h3>${_`Livré par minute`}</h3>${mini(T.make)}` : ''}`);
}
function issues() {
  open(C.issues.length ? _`À régler` : _`Usine équilibrée`, (C.issues.length ? `<button class="cta" data-act="fixall" style="margin-bottom:8px">${_`Compléter toute l’usine`}</button>` : `<p style="margin-bottom:12px">${_`Chaque machine reçoit tout ce qu’il lui faut.`}</p>`) + C.issues.map(e => li(icon(e.i), e.t === 'miss' ? _`Il manque ${nf(e.q)}${unit(e.i)}` : _`${nf(e.q)}${unit(e.i)} sans débouché`, `<small>${esc(name(e.i))} · ${e.t === 'miss' ? _`pour : ${low(mainOut(C.N[e.id]))}` : _`sous-produit de : ${low(mainOut(C.N[e.id]))}`}</small>`, '', `data-act="goto" data-n="${e.id}"`)).join('') + `<button class="bt" data-act="balance" style="margin-top:14px;width:100%">${_`Ajuster l’amont au plus juste`}</button><p style="margin-top:6px">${_`Garde tes produits finis et redimensionne tout ce qui les alimente.`}</p>`);
}
// Mes usines
let sure = null;
function plans() {
  open(_`Mes usines`, `<button class="li go" data-act="games"><div><b>${esc(gname())}</b><small>${_`Changer de partie ou en commencer une autre`}</small></div></button><label class="fld">${_`Nom de cette usine`}<input class="txt" id="p-name" value="${esc(P.name)}" maxlength="60" autocomplete="off"></label><h3>${_`Toutes tes usines`}</h3>${S.plans.map(p => { const i = p.nodes.find(n => n.k === 'out') || p.nodes[0]; return `<div class="li"><button class="pic" data-act="p-open" data-v="${p.id}" aria-label="${_`Ouvrir`}">${i ? icon(i.k === 'r' && RATE[i.r].gen ? 'Power' : mainOut(i)) : mach('ConstructorMk1')}</button><button data-act="p-open" data-v="${p.id}" style="flex:1;text-align:left"><b>${esc(p.name)}</b><small>${p.id === P.id ? _`Ouverte` + ' · ' : ''}${_`${p.nodes.length} blocs`}</small></button><button class="bt del" style="flex:none" data-act="p-del" data-v="${p.id}">${sure === p.id ? _`Confirmer` : _`Supprimer`}</button></div>`; }).join('')}
  <div class="bts"><button class="bt" data-act="p-dup">${_`Dupliquer celle-ci`}</button><button class="bt" data-act="p-share">${_`Code de partage`}</button></div>`, `<button class="bt" data-act="p-new">${_`Nouvelle usine vide`}</button><button class="cta" data-act="p-all">${_`Voir toutes mes usines ensemble`}</button>`);
}
const enc = p => btoa(unescape(encodeURIComponent(JSON.stringify({ n: p.name, d: p.nodes, l: p.links, h: !!p.h, x: !!p.x, eq: !!p.eq })))), dec = s => JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const clean = o => { // un code vient d'ailleurs : on ne garde que ce qu'on connaît
  const f = v => Math.max(-9999, Math.min(1e7, +v || 0)), sid = v => String(v).replace(/[^\w-]/g, '').slice(0, 20), p = mkPlan(String(o.n || _`Usine reçue`).slice(0, 60)); p.h = !!o.h; p.x = !!o.x; p.eq = !!o.eq;
  p.nodes = o.d.filter(n => n.k === 'r' ? Object.hasOwn(RATE, n.r) : ['src', 'out', 'sink'].includes(n.k) && Object.hasOwn(ITEMS, n.item)).map(n => ({ id: sid(n.id), k: n.k, x: Math.round(f(n.x)), y: Math.round(f(n.y)), done: !!n.done, ...(n.g ? { g: sid(n.g) } : {}), ...(n.x1 ? { x1: true } : {}), ...(n.x0 ? { x0: true } : {}), ...(n.k === 'r' ? { r: n.r, n: Math.max(1, Math.round(f(n.n))), c: Math.max(1e-4, Math.min(250, f(n.c))) } : { item: n.item, rate: Math.max(0, f(n.rate)), pur: n.pur in PURITY ? n.pur : 'norm' }) }));
  p.links = o.l.filter(l => Object.hasOwn(ITEMS, l.i)).map(l => ({ id: sid(l.id), a: sid(l.a), b: sid(l.b), i: l.i, ...(l.q > 0 ? { q: f(l.q) } : {}) })); return p; };
let ks = 'plan'; const keepSheet = () => { back = null; open(_`Enregistrer dans Ma base`, `<label class="fld">${_`Nom de cette usine`}<input class="txt" id="k-name" value="${esc(P.name)}" maxlength="60" autocomplete="off"></label><h3>${_`Phase du jeu`}</h3>${seg('k-ph', PHASES.map((_x, k) => [k, _`Phase ${k + 1}`]), P.ph ?? S.prog.phase)}<h3>${_`Où en est cette usine dans le jeu ?`}</h3>${stPick('k-st', ks)}`, `<button class="cta" data-act="k-ok">${_`Enregistrer`}</button>`, 'keep'); if (P.ph == null) P.ph = S.prog.phase; };
const share = () => { back = plans; open(_`Code de partage`, `<p style="margin-bottom:8px">${_`Copie ce code pour sauvegarder ou envoyer cette usine.`}</p><textarea class="txt" id="p-code" readonly>${enc(P)}</textarea><button class="bt" data-act="p-copy" style="width:100%;margin-top:8px">${_`Copier le code`}</button><h3>${_`Recevoir une usine`}</h3><textarea class="txt" id="p-in" placeholder="${_`Colle un code ici`}"></textarea><button class="cta" data-act="p-import" style="margin-top:8px">${_`Ouvrir cette usine`}</button>`); };

// Tout tient sur un seul écran : aucun réglage caché dans un autre.
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function theme() { const d = S.set.theme === 'dark' || S.set.theme === 'auto' && sysDark.matches; document.documentElement.dataset.theme = d ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#17191c' : '#25272b'; $('#themeb').setAttribute('aria-label', d ? _`Passer en mode clair` : _`Passer en mode sombre`); }
sysDark.addEventListener?.('change', () => theme());
let wkMsg = '';
function wikiBox() {
  const s = WIKI.st, D = Object.keys(s.new || {}), day = t => new Date(t).toLocaleDateString(LANGS[LANG].loc);
  return `<p>${wkMsg || (D.length ? _`Le wiki a changé ${D.length} recette(s) : ${D.slice(0, 6).map(r => esc(rname(r))).join(', ')}${D.length > 6 ? '…' : ''}` : s.at ? _`Identiques au wiki, vérifiées le ${day(s.at)}.` : _`L’app compare ses recettes à celles du wiki quand tu as Internet.`)}</p><div class="bts" style="margin:0">${D.length ? `<button class="bt on" data-act="wk-use">${_`Utiliser les nouvelles recettes`}</button>` : ''}<button class="bt" data-act="wk-go">${_`Vérifier maintenant`}</button></div>`;
}
const wikiGo = async loud => {
  try { const D = await WIKI.check(); wkMsg = ''; if (D.length && !loud) toast(_`Le wiki a changé ${D.length} recette(s). Va dans Réglages pour les utiliser.`); }
  catch { if (loud) wkMsg = _`Le wiki est inaccessible. Dans le lien Claude, les sites externes sont bloqués : cette vérification marche dans l’app installée.`; }
  if ($('#wk')) $('#wk').innerHTML = wikiBox();
};
setTimeout(() => navigator.onLine && wikiGo(false), 4000);
function settings() {
  const s = S.set, np = Object.keys(PICS).length;
  open(_`Réglages`, `<h3>${_`Langue`}</h3><div class="lgs">${Object.entries(LANGS).map(([k, l]) => `<button class="bt${k === LANG ? ' on' : ''}" data-act="s-lang" data-v="${k}">${l.label}</button>`).join('')}</div>
  <h3>${_`Apparence`}</h3>${seg('s-theme', [['light', _`Clair`], ['dark', _`Sombre`], ['auto', _`Automatique`]], s.theme)}
${matchMedia('(hover:hover)').matches ? `<h3>${_`Son au survol de la souris`}</h3>${seg('s-snd', [[0, _`Aucun son`], [1, _`Très léger`], [2, _`Léger`]], +s.snd)}` : ''}
  <h3>${_`Partie`}</h3><button class="li go" data-act="games"><div><b>${esc(gname())}</b><small>${_`Changer de partie ou en commencer une autre`}</small></div></button>
  <h3>${_`Carte`}</h3><button class="sw${S.me.map === 0 ? ' on' : ''}" data-act="s-map" aria-pressed="${S.me.map === 0}"><span>${_`Masquer la carte`}<small>${_`Pour découvrir le monde par vous-même, sans révélations`}</small></span></button>
  <h3>${_`Mon équipement`}</h3>${gear()}
  <h3>${_`Aide`}</h3><div class="bts" style="margin:0 0 8px"><button class="bt" data-act="h-visit">${_`Tutoriel`}</button><button class="bt" data-act="h-again">${_`Refaire les questions de départ`}</button></div><button class="sw${s.tips ? ' on' : ''}" data-act="s-tips"><span>${_`Afficher les conseils`}<small>${_`Une ligne en haut du terrain te dit quoi faire ensuite`}</small></span></button>
  <h3>${_`Recettes`}</h3><div id="wk">${wikiBox()}</div>
  <h3>${_`Images`}</h3>${typeof GAMEPICS === 'undefined' ? '' : opts('s-pics', [['game', _`Images du jeu`, _`Les vraies icônes de Satisfactory`], ['draw', _`Dessins`, _`Des icônes simplifiées, faites pour cet outil`]], REALPICS ? 'game' : 'draw')}<p>${_`Choisis des images sur ton appareil. Chacune est reconnue par son nom de fichier, en français ou en anglais (Iron_Plate.png, Refinery.png). Elles restent sur cet appareil.`}</p><label class="bt pk2">${np ? _`Importer des images (${np} en place)` : _`Importer des images`}<input type="file" id="pics" accept="image/*" multiple hidden></label>${np ? `<button class="bt del" data-act="pics-rm" style="width:100%;margin-top:8px">${_`Revenir aux dessins`}</button>` : ''}
  <p style="margin-top:22px;font-size:14px">${typeof GAMEPICS === 'undefined' ? '' : _`Images des pièces et des bâtiments : © Coffee Stain Studios, tirées du wiki.` + ' '}${_`Recettes vérifiées avec satisfactory.wiki.gg (contenu CC BY-NC-SA). Projet de fan, sans lien avec Coffee Stain Studios. Satisfactory et ses marques leur appartiennent. Positions des ressources : satisfactory_node_heatmap et satisfactory-logistics (licence MIT).`}</p>`, '', 'settings');
}
const gear = () => `<div class="gear"><div class="fld">${_`Meilleur convoyeur`} ${inf('gear')}${seg('s-belt', BELTS.map((b, i) => [i, `Mk.${i + 1}<br><small>${b}</small>`]), S.set.belt)}</div><div class="fld">${_`Meilleur tuyau`}${seg('s-pipe', PIPES.map((b, i) => [i, `Mk.${i + 1}<br><small>${b} m³</small>`]), S.set.pipe)}</div><div class="fld">${_`Foreuse`}${seg('s-mk', [1, 2, 3].map(v => [v, `Mk.${v}<br><small>${30 * 2 ** v}</small>`]), S.set.mk)}</div></div>`;

// ---- Images personnelles ----
const idb = () => new Promise((ok, ko) => { const r = indexedDB.open('atelier-images', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = ko; });
const tx = async f => { const d = await idb(), t = d.transaction('p', 'readwrite'), r = f(t.objectStore('p')); return new Promise((ok, ko) => { t.oncomplete = () => ok(r); t.onerror = ko; }); };
const slim = (f, max = 160, type = 'image/png') => new Promise((ok, ko) => { const u = URL.createObjectURL(f), m = new Image(); m.onload = () => { const k = Math.min(max === 160 ? 9 : 1, max / Math.max(m.width, m.height, 1)), c = document.createElement('canvas'); c.width = Math.max(1, m.width * k); c.height = Math.max(1, m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL(type, .85)); }; m.onerror = ko; m.src = u; });
const key = s => norm(s).replace(/\.\w+$/, '').replace(/^(desc|icondesc|ui|t)[-_ ]|[-_ ]?(c)?[-_ ]?(64|128|256|512|1024)(px)?$|[-_ ]c$/g, '').replace(/[^a-z0-9]/g, '');
const names = () => { const m = {}; for (const i in META) for (const a of [META[i][0], ITEMS[i][0], i]) m[key(a)] = i; for (const i in MACH) for (const a of [...MACH[i], i]) m[key(a)] ||= 'm:' + i; return m; };
let one = null;
async function addPics(files) {
  const m = names(); let ok = 0; const no = [];
  for (const f of files) { const id = one || m[key(f.name)] || m[key(f.name).replace(/s$/, '')] || m[key(f.name) + 's']; if (!id) { no.push(f.name); continue; } try { const u = await slim(f); PICS[id] = u; ok++; await tx(s => s.put(u, id)); } catch { if (!PICS[id]) no.push(f.name); } }
  one = null; refresh(); toast(ok ? _`Images en place : ${ok}` + (no.length ? '. ' + _`Non reconnues : ${no.slice(0, 2).join(', ')}` : '') : _`Aucun nom reconnu : ${no.slice(0, 3).join(', ')}`);
}
const refresh = () => { labels(); dock(); render(); App.show?.[S.view]?.(); if (sheet.dataset.t === 'settings') settings(); if (!$('#hello').hidden) App.hello(); };
function labels() {
  LANG = LANGS[S.set.lang] ? S.set.lang : 'fr'; document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]:not(.tile)').forEach(e => { if (e !== sheet) e.textContent = tr(e.dataset.t); }); document.querySelectorAll('[data-ta]').forEach(e => e.setAttribute('aria-label', tr(e.dataset.ta)));
  App.sndIcon?.(); $('#langb select').innerHTML = langOpts(); $('#langb b').textContent = LANG.toUpperCase(); $('#langb span').textContent = LANGS[LANG].label; $('#langb select').setAttribute('aria-label', _`Changer de langue`); $('#q-dock').placeholder = _`Chercher`;
}
function go(v) { if (v !== S.view) $('#toast').classList.remove('on'); S.view = v; document.body.dataset.view = v; document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-current', b.dataset.v === v); }); $('#catm').hidden = true; local(); if (v === 'build') { render(); fit(); } else App.show?.[v]?.(); }

// ---- Barre de pièces ----
let cat = 'brut', dq = '';
const cats = () => [['brut', tr(CATS.brut)], ['energie', _`Énergie`], ...Object.entries(CATS).slice(1).map(([k, l]) => [k, tr(l)])];
function dock() {
  const L = cats(); $('#cats').innerHTML = $('#catm').innerHTML = L.map(([k, l]) => `<button data-act="cat" data-v="${k}" class="${k === cat && !dq ? 'on' : ''}">${l}</button>`).join('');
  $('#catm').insertAdjacentHTML('afterbegin', `<button data-act="find">${_`Chercher une pièce`}</button>`);
  $('#catn').textContent = L.find(c => c[0] === cat)[1]; document.body.classList.toggle('folded', S.set.fold); $('#fold span').textContent = S.set.fold ? _`Afficher les pièces` : _`Masquer`;
  const list = dq ? found(inputs, dq) : inputs.filter(i => META[i][1] === cat);
  $('#tray').innerHTML = cat === 'energie' && !dq ? Object.values(RATE).filter(r => r.gen).map(r => tile('r', r.id)).join('') : list.map(i => tile('i', i)).join('') || `<p>${_`Aucune pièce de ce nom.`}</p>`;
}
$('#q-dock').oninput = e => { dq = e.target.value.trim(); dock(); };
function drop(t, id, x, y) {
  let n; const r = t === 'i' && !(id in RAW) && !NATURE.includes(id) && recipesFor(id)[0];
  if (t === 'r') n = newRecipe(id, 1, x, y); else if (r) n = newRecipe(r.id, 1, x, y); else n = { id: uid(), k: 'src', item: id, rate: fluid(id) ? 120 : 60, x, y };
  [n.x, n.y] = nearestFree(P, x, y); fresh.add(n.id); sel = n.id;
  act(() => { P.nodes.push(n); autolink(P, new Set([n.id])); }, P.nodes.length > 1 && !P.nodes.every(m => !P.links.length)); reveal(n);
}

// ---- Gestes ----
const pts = new Map(); let G = null, hold; const calm = () => { if (!world.classList.contains('mov')) { world.classList.add('mov'); world.classList.remove('grow'); world.querySelectorAll('.pop').forEach(e => e.classList.remove('pop')); } clearTimeout(calm.t); calm.t = setTimeout(() => { if (!G) world.classList.remove('mov'); else calm(); }, 250); };
const cellOf = (x, y) => { const [a, b] = toWorld(x, y); return [Math.round(a / CELL - W / 2), Math.round(b / CELL - W / 2)]; };
const mark = (x, y) => { const c = $('#cell'); c.hidden = false; c.style.left = x * CELL + 'px'; c.style.top = y * CELL + 'px'; };
const buzz = () => { try { navigator.vibrate?.(12); } catch {} };
function lift(id, x, y) { G = { t: 'node', id, el: document.querySelector(`[data-node="${id}"]`), n: C.N[id], x, y }; G.el.classList.add('lift'); $('#trash').hidden = false; document.body.classList.add('lifting'); buzz(); }
const inTrash = (x, y) => { const r = $('#trash').getBoundingClientRect(); return y > r.top && x > r.left && x < r.right; };
// Le navigateur ne doit rien interpréter lui-même (appui long, élan), sinon il avale parfois le toucher suivant.
field.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
field.addEventListener('pointerdown', e => {
  if (e.button > 0) return; if (document.activeElement?.matches('input')) document.activeElement.blur(); field.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { clearTimeout(hold); if (G?.t !== 'node') { G = { t: 'pinch' }; calm(); } return; }
  const b = e.target.closest('.bub'), n = e.target.closest('.node'), c = e.target.closest('.chip');
  G = { t: 'wait', b, n, c, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
  if (n && !b) hold = setTimeout(() => { if (G?.t === 'wait') lift(n.dataset.node, G.x, G.y); }, 260);
});
field.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p || !G) return; const x = e.clientX, y = e.clientY;
  if (G.t === 'pinch') { const o = [...pts.entries()].find(([i]) => i !== e.pointerId)?.[1]; if (o) { const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(x - o[0], y - o[1]); V.x += (x - p[0]) / 2; V.y += (y - p[1]) / 2; zoom(d1 / (d0 || 1), (x + o[0]) / 2, (y + o[1]) / 2); } }
  if (G.t === 'wait' && Math.hypot(x - G.x, y - G.y) > 7) {
    clearTimeout(hold);
    if (G.b) { G.t = 'wire'; $('#wire').dataset.on = 1; }
    else if (G.n && (G.mouse || G.n.dataset.node === sel)) lift(G.n.dataset.node, G.x, G.y);
    else { G.t = 'pan'; calm(); }
  }
  if (G.t === 'pan') { V.x += x - p[0]; V.y += y - p[1]; view(); }
  if (G.t === 'node') {
    const dx = (x - G.x) / V.s, dy = (y - G.y) / V.s; G.el.style.left = G.n.x * CELL + dx + 'px'; G.el.style.top = G.n.y * CELL + dy + 'px';
    G.to = [Math.round(G.n.x + dx / CELL), Math.round(G.n.y + dy / CELL)]; mark(...G.to); $('#trash').classList.toggle('hot', inTrash(x, y));
  }
  if (G.t === 'wire') { const n = C.N[G.b.dataset.n], [a, b] = toWorld(x, y), e0 = G.b.dataset.bub === 'in' ? 0 : SZ; $('#wire').setAttribute('d', `M${n.x * CELL + (P.h ? e0 : SZ / 2)} ${n.y * CELL + (P.h ? SZ / 2 : e0)}L${a} ${b}`); }
  pts.set(e.pointerId, [x, y]);
});
const endPtr = e => {
  if (!pts.delete(e.pointerId)) return; clearTimeout(hold); const g = G; if (pts.size) { if (g?.t === 'pinch') G = { t: 'pan' }; return; } G = null; if (!g) return;
  const dead = g.t === 'node' && inTrash(e.clientX, e.clientY); document.body.classList.remove('lifting');
  $('#cell').hidden = true; $('#trash').hidden = true; $('#trash').classList.remove('hot');
  const off = e.type === 'pointercancel';
  if (g.t === 'node') {
    if (!off && g.to && dead) return void (sel = null, act(() => { P.nodes = P.nodes.filter(n => n !== g.n); }), toast(_`Démoli. Touche Annuler pour le ravoir.`));
    if (g.to && !off) act(() => { if (g.to[0] !== g.n.x || g.to[1] !== g.n.y) { P.nodes.splice(P.nodes.indexOf(g.n), 1); [g.n.x, g.n.y] = nearestFree(P, ...g.to); P.nodes.push(g.n); } }, true); else { render(); if (!off) nodeMenu(g.id); } return;
  }
  if (g.t === 'wire') {
    $('#wire').setAttribute('d', ''); const o = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.closest?.('.node'))?.closest('.node')?.dataset.node, { n, i, bub } = g.b.dataset;
    if (o && o !== n && !off) join(bub === 'out' ? n : o, bub === 'out' ? o : n, i); else if (!off) bub === 'in' ? feedSheet(n, i) : useSheet(n, i); return;
  }
  if (g.t === 'wait' && !off) {
    if (g.b) return g.b.dataset.bub === 'in' ? feedSheet(g.b.dataset.n, g.b.dataset.i) : useSheet(g.b.dataset.n, g.b.dataset.i);
    if (g.c) return linkSheet(g.c.dataset.link);
    select(g.n ? g.n.dataset.node === sel ? null : g.n.dataset.node : null);
  }
};
field.addEventListener('pointerup', endPtr); field.addEventListener('pointercancel', endPtr);
field.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY); else { V.x -= e.deltaY; view(); } }, { passive: false });
field.addEventListener('contextmenu', e => e.preventDefault());
field.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const b = e.target.closest('.bub'), n = e.target.closest('.node'), c = e.target.closest('.chip'); e.preventDefault(); if (b) b.dataset.bub === 'in' ? feedSheet(b.dataset.n, b.dataset.i) : useSheet(b.dataset.n, b.dataset.i); else if (n) select(n.dataset.node); else if (c) linkSheet(c.dataset.link); });
function join(a, b, i) {
  const A = C.st[a], B = C.st[b]; if (!(i in A.make) || !(i in B.need)) return toast(i in A.make ? _`Ce bâtiment n’utilise pas : ${name(i).toLowerCase()}` : _`Ce bâtiment ne produit pas : ${name(i).toLowerCase()}`);
  act(() => { if (!P.links.some(l => l.a === a && l.b === b && l.i === i)) P.links.push({ id: uid(), a, b, i }); });
}
function linkSheet(id) {
  const l = P.links.find(l => l.id === id); if (!l) return; const net = !P.eq && P.rt?.find(r => covers(r, l)), q = net ? P.links.filter(o => covers(net, o)).reduce((s, o) => s + C.flow[o.id], 0) : C.flow[id], f = fluid(l.i), tab = f ? PIPES : BELTS, k = tab.findIndex(c => c >= q - 1e-3);
  const what = f ? _`Tuyau` : _`Convoyeur`, own = S.set[f ? 'pipe' : 'belt'], ln = lanes(l.i, q);
  open(`${name(l.i)} · ${nf(q)}${unit(l.i)}`, `<p>${k < 0 ? _`${what} : aucun ne suffit seul. Prévois ${Math.ceil(q / tab.at(-1) - 1e-3)} lignes en Mk.${tab.length}.` : _`${what} Mk.${k + 1} suffit (${tab[k]}${unit(l.i)} max).`}${ln > 1 && k > own ? ' ' + _`Avec ton Mk.${own + 1}, il en faut ${ln} en parallèle.` : ''}</p><div class="bts"><button class="bt" data-act="haul" data-i="${l.i}" data-q="${q}">${_`Calculer le transport`}</button><button class="bt del" data-act="unlink" data-v="${id}">${_`Couper ce lien`}</button></div>`);
}
// Glisser une pièce depuis la barre
let D = null, dropped = false; const onField = e => !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#field,#hud,#go,#trash,#auto');
$('#tray').addEventListener('pointerdown', e => { const t = e.target.closest('.tile'); if (t && !(e.button > 0)) { D = { t, x: e.clientX, y: e.clientY, id: e.pointerId, on: 0 }; } });
addEventListener('pointermove', e => {
  if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x, dy = e.clientY - D.y;
  if (!D.on && (land() ? dx > 9 && dx > Math.abs(dy) * .8 : dy < -9 && -dy > Math.abs(dx) * .8)) { D.on = 1; if (sel) select(null); const g = $('#ghost'); g.innerHTML = D.t.querySelector('i').firstElementChild.outerHTML; g.hidden = false; buzz(); }
  if (D.on) { const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; if (onField(e)) mark(...cellOf(e.clientX, e.clientY - 34)); else $('#cell').hidden = true; }
});
const endDrag = e => {
  if (!D || e.pointerId !== D.id) return; const d = D; D = null; $('#ghost').hidden = $('#cell').hidden = true;
  if (d.on) { dropped = true; setTimeout(() => dropped = false, 40); d.t.dataset.skip = 1; setTimeout(() => delete d.t.dataset.skip, 60); if (e.type === 'pointerup' && onField(e)) drop(d.t.dataset.t, d.t.dataset.id, ...cellOf(e.clientX, e.clientY - 34)); }
};
for (const t of ['touchmove', 'touchend']) $('#tray').addEventListener(t, e => { if ((D?.on || dropped) && e.cancelable) e.preventDefault(); }, { passive: false }); // sinon le toucher suivant est parfois avalé
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// ---- Actions ----
const setCalc = o => { Object.assign(S.calc, o); local(); calc(); };
const inCalc = (t, l, cb) => { back = calc; pick(t, l, i => { back = null; cb(i); }); };
const A = {
  burst: () => {
    const xx = P.x || P.nodes.some(n => n.g); if (!P.nodes.length) return; if (!xx && machines(P, S.set.mk) > MAXX) return toast(_`Plus de ${MAXX} machines : éclate plutôt un bâtiment à la fois, en gardant le doigt dessus.`);
    act(() => { if (xx) { fold(P); P.x = false; P.nodes.forEach(n => { delete n.x1; delete n.x0; delete n.ps; }); tidy(P); } else { P.x = true; P.nodes.forEach(n => delete n.x0); } }); S.set.x = !xx; local(); fit(); toast(xx ? _`Une icône par étape, avec le nombre de machines` : _`Chaque machine est maintenant dessinée et branchée`);
  },
  'n-go': d => { Object.assign(S.tr, { item: d.i, rate: Math.round(+d.q), by: 'dist', m: Math.round(+d.m) }); shut(); go('transport'); },
  games: () => { gsure = ''; games(); }, 'g-go': d => { if (game(d.v)) toast(_`Partie ouverte : ${gname()}`); },
  'g-new': () => { const id = uid(); S.games.push({ id, name: '' }); if (!game(id)) { S.games.pop(); return; } App.hello(); },
  'g-del': d => { if (gsure !== d.v) { gsure = d.v; return games(); } gsure = ''; for (const p of stash(d.v)?.plans || []) { S.gone[p.id] = Date.now(); if (cloud) cloud({ id: p.id, gone: true, t: Date.now() }); } localStorage.removeItem(gkey(d.v)); S.games = S.games.filter(g => g.id !== d.v); local(); games(); },
  'p-all': () => { shut(); go('base'); A['f-everything'](); },
  keep: () => { back = null; if (P.saved) return open(P.name, `<h3 style="margin-top:0">${_`Où en est cette usine dans le jeu ?`}</h3>${stPick('k-set', stOf(P))}`, `<button class="bt" data-act="shut">${_`Fermer`}</button><button class="cta" data-act="k-see" data-v="${P.id}">${_`Voir dans Ma base`}</button>`, 'keepst'); ks = stOf(P); P.ph = S.prog.phase; keepSheet(); },
  'k-set': d => { setSt(P, d.v); save(); render(); A.keep(); toast(`${P.name} : ${ST()[d.v][0].toLowerCase()}`); },
  'k-ph': d => { P.ph = +d.v; P.name = $('#k-name').value; keepSheet(); }, 'k-st': d => { ks = d.v; P.name = $('#k-name').value; keepSheet(); },
  'k-ok': () => { P.name = $('#k-name').value.trim() || P.name; P.saved = true; setSt(P, ks); save(); render(); open(_`Usine enregistrée`, `<div class="nx"><span class="pic">${ICO.ok}</span><div><b>${esc(P.name)}</b><span>${_`Tu la retrouves dans l’onglet Ma base, avec toutes les autres.`}</span></div></div><div class="mb">${App.thumb(P)}</div>`, `<button class="bt" data-act="shut">${_`Continuer ici`}</button><button class="cta" data-act="k-see" data-v="${P.id}">${_`Voir dans Ma base`}</button>`); },
  look: () => open(_`Affichage du plan`, `<h3>${_`Machines`} ${inf('draw')}</h3>` + opts('look1', [[1, _`Plan éclaté`, _`Chaque machine est dessinée et branchée, comme dans le jeu`], [0, _`Plan épuré`, _`Une seule icône par étape, avec le nombre (×4)`]], +(!!P.x || P.nodes.some(n => n.g))) + `<h3>${_`Branchements`} ${inf('wire')}</h3>` + opts('look2', [[0, _`Manifold`, _`Une ligne droite longe chaque rangée de machines. Propre et compact`], [1, _`Équilibré`, _`Chaque machine reçoit sa part exacte par ses propres lignes. Plus chargé`]], +!!P.eq), '', 'look'),
  look1: d => { if ((P.x || P.nodes.some(n => n.g)) !== (d.v === '1')) A.burst(); A.look(); }, look2: d => { S.set.eq = d.v === '1'; if (!!P.eq !== S.set.eq) { act(() => { P.eq = S.set.eq; if (P.nodes.length) tidy(P); }); fit(); } A.look(); },
  burst1: () => { act(() => { const n = P.nodes.find(n => n.id === sel); if (n.g) { const g = n.g; fold(P, g); const m = P.nodes.find(n => n.id === g); delete m.x1; delete m.ps; m.x0 = true; sel = g; tidy(P); } else { n.x1 = true; delete n.x0; } }); fit(); },
  nm: d => { shut(); if (d.v === 'sel') return select(d.n); sel = d.n; A[d.v](d); if (d.v === 'burst1' || d.v === 'done') select(null); },
  wirex: d => { S.set.eq = d.v === '1'; local(); last ? preview(last) : calc(); }, drawx: d => { S.set.x = d.v === '1'; local(); last ? preview(last) : calc(); }, hello: () => { S.set.hello = true; local(); auto(); },
  quick: d => { Object.assign(S.calc, { mode: 'rate', want: d.i, rate: +d.q, have: d.have || (d.i === 'Power' ? [['Coal', 1e4]] : []), alts: S.set.alts.length ? 'mine' : 'std', only: d.i === 'Power', gen: '', burn: false }); local(); result(); if (!sol) return calc(); place(true); },
  info: (d, b) => { const t = $('#info'); if (!t.hidden && t.dataset.k === d.k) return void (t.hidden = true); t.dataset.k = d.k; t.textContent = INFO[d.k](); t.hidden = false; const r = b.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; t.style.top = (r.bottom + h + 14 < innerHeight ? r.bottom + 8 : r.top - h - 8) + 'px'; },
  theme: () => { S.set.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; local(); theme(); if (S.view === 'map') App.show.map(); },
  close, shut, calc, report, issues, plans, settings, view: d => go(d.v), desel: () => select(null), fit, find: () => { $('#catm').hidden = true; pick(_`Poser une pièce`, inputs, i => { shut(); drop('i', i, ...middle()); }); },
  catmenu: () => { $('#catm').hidden = !$('#catm').hidden; }, fold: () => { S.set.fold = !S.set.fold; local(); dock(); fit(); }, notips: () => { S.set.tips = false; local(); render(); toast(_`Conseils masqués. Tu peux les remettre dans Réglages.`); }, 's-tips': () => { S.set.tips = !S.set.tips; local(); render(); settings(); },
   limit: () => { S.prog.limit = !S.prog.limit; local(); dock(); sheet.dataset.t === 'calc' ? calc() : App.show[S.view]?.(); }, unlimit: () => { S.prog.limit = false; local(); dock(); calc(); },
  haul: d => { shut(); Object.assign(S.tr, { item: d.i, rate: Math.max(1, Math.round(d.q)) }); go('transport'); },
  undo: () => { if (undo.length) { redo.push(snap()); restore(undo.pop()); save(); render(); } }, redo: () => { if (redo.length) { undo.push(snap()); restore(redo.pop()); save(); render(); } },
  tidy: () => { if (P.nodes.length) { act(() => { P.h = land(); autolink(P); tidy(P); }); fit(); } }, cat: d => { cat = d.v; dq = $('#q-dock').value = ''; $('#catm').hidden = true; dock(); $('#tray').scrollTo(0, 0); },
  's-map': () => { S.me.map = S.me.map === 0 ? 1 : 0; local(); if (S.view === 'map') App.show.map(); settings(); },
  's-pics': d => { S.set.pics = d.v; REALPICS = d.v !== 'draw'; local(); App.redrawMap?.(); refresh(); },
  's-snd': d => { S.set.snd = +d.v; local(); App.tick?.(); settings(); },
  'wk-go': () => { wkMsg = _`Vérification…`; $('#wk').innerHTML = wikiBox(); wikiGo(true); }, 'wk-use': () => { WIKI.apply(); local(); location.reload(); },
  lock: () => { S.set.lock = !S.set.lock; local(); render(); },
  done: () => act(() => { C.N[sel].done = !C.N[sel].done; }), pur: d => whole_(() => { C.N[sel].pur = d.v; }), del: () => { const id = sel; sel = null; act(() => { P.nodes = P.nodes.filter(n => n.id !== id); }); },
  dup: () => act(() => { const n = { ...C.N[sel], id: uid(), done: false }; delete n.g; delete n.x1;[n.x, n.y] = nearestFree(P, n.x + 4, n.y); P.nodes.push(n); fresh.add(n.id); sel = n.id; }), feed: () => { const id = sel; sel = null; finish(id); },
  in: d => feedSheet(d.n, d.i), out: d => useSheet(d.n, d.i), unlink: d => { close(); act(() => { const l = P.links.find(l => l.id === d.v), t = !P.eq && P.rt?.find(r => covers(r, l)), g = id => C.N[id].g || id, a = g(l.a); P.links = P.links.filter(o => o !== l && !(t && o.i === l.i && g(o.a) === a)); }); }, join: d => { close(); join(d.a, d.b, d.i); },
  mk: d => { close(); sel = null; if (d.v === 'all') return finish(d.n); const q = C.st[d.n].miss[d.i] || C.st[d.n].need[d.i]; act(() => { const n = addNear(d.n, d.v === 'src' ? { id: uid(), k: 'src', item: d.i, rate: q } : newRecipe(d.v, q / RATE[d.v].netOut[d.i], 0, 0), -5); P.links.push({ id: uid(), a: n.id, b: d.n, i: d.i }); autolink(P, new Set([n.id])); }); },
  use: d => { close(); sel = null; const q = C.st[d.n].left[d.i] || C.st[d.n].make[d.i]; act(() => { const n = addNear(d.n, d.v === 'out' || d.v === 'sink' ? { id: uid(), k: d.v, item: d.i, rate: 0 } : newRecipe(d.v, q / RATE[d.v].netIn[d.i], 0, 0), 5); P.links.push({ id: uid(), a: d.n, b: n.id, i: d.i }); autolink(P, new Set([n.id])); }); },
  swap: () => { const n = C.N[sel], i = mainOut(n), q = C.st[n.id].make[i]; open(_`Autre recette`, `<p>${_`Pour garder ${nf(q)}${unit(i)} de ${low(i)}.`}</p>` + recipesFor(i).filter(r => r.id !== n.r).map(r => recRow(r, q / r.netOut[i], `data-act="swapto" data-v="${r.id}"`)).join('')); },
  swapto: d => { close(); whole_(() => { const n = C.N[sel], i = mainOut(n), q = C.st[n.id].make[i]; n.r = d.v; n.c = 100; setAmount(n, q / RATE[d.v].netOut[i]); autolink(P, new Set([n.id])); }); },
  goto: d => { close(); select(d.n); }, fixall: () => { close(); sel = null; finish(); }, balance: () => { close(); const s = snap(), ok = whole_(() => { const r = balance(P); if (!r) restore(s); return r; }); toast(ok ? _`Amont ajusté au plus juste` : _`Rien à ajuster, ou il manque une recette. Complète d’abord l’usine.`); },
  'c-mode': d => setCalc({ mode: d.v }), 'c-alts': d => setCalc({ alts: d.v }), 'c-burn': () => setCalc({ burn: !S.calc.burn }), 'c-only': () => setCalc({ only: !S.calc.only }),
  'c-rm': d => setCalc({ have: S.calc.have.filter((_, k) => k != d.k) }), 'c-qk': d => { const h = S.calc.have; h[Math.min(lastH, h.length - 1)][1] = +d.v; setCalc({}); },
  'c-item': d => inCalc(_`Quelle ressource ?`, inputs, i => { S.calc.have[d.k][0] = i; setCalc({}); }), 'c-add': () => inCalc(_`Quelle ressource ?`, inputs, i => { const h = S.calc.have; if (!h.some(x => x[0] === i)) h.push([i, fluid(i) ? 240 : 120]); lastH = h.findIndex(x => x[0] === i); setCalc({}); }),
  'c-want': () => inCalc(_`Quel produit ?`, ['Power', ...craft], i => setCalc({ want: i, gen: '', rate: i === 'Power' ? 1000 : S.calc.want === 'Power' ? 60 : S.calc.rate })), 'c-new': () => place(true), 'c-here': () => place(false),
  'p-open': d => { close(); openPlan(S.plans.find(p => p.id === d.v)); }, 'p-new': () => { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.eq = S.set.eq; S.plans.unshift(p); shut(); go('build'); openPlan(p); }, 'p-dup': () => { const p = { ...structuredClone(P), id: uid(), name: P.name + ' ' + _`(copie)`, t: Date.now() }; S.plans.unshift(p); openPlan(p); save(); plans(); },
  'p-kill': id => { S.gone[id] = Date.now(); S.plans = S.plans.filter(p => p.id !== id); if (cloud) cloud({ id, gone: true, t: Date.now() }); if (!S.plans.length) S.plans.push(mkPlan(NEW())); if (P.id === id) openPlan(S.plans[0]); local(); }, 'p-del': d => { if (sure !== d.v) { sure = d.v; return plans(); } sure = null; A['p-kill'](d.v); plans(); },
  'p-share': share, 'p-copy': async () => { try { await navigator.clipboard.writeText($('#p-code').value); toast(_`Code copié`); } catch { $('#p-code').select(); toast(_`Code sélectionné : copie-le à la main`); } },
  'p-import': () => { try { const p = clean(dec($('#p-in').value)); compute(p); S.plans.unshift(p); back = null; close(); openPlan(p); save(); } catch { toast(_`Ce code est incomplet ou abîmé. Recopie-le en entier.`); } },
...Object.fromEntries(['belt', 'pipe', 'mk'].map(k => ['s-' + k, d => { S.set[k] = +d.v; local(); render(); sheet.dataset.t === 'settings' ? settings() : App.show[S.view]?.(); }])), 's-theme': d => { S.set.theme = d.v; local(); theme(); settings(); if (S.view === 'map') App.show.map(); }, 's-lang': d => { S.set.lang = d.v; local(); refresh(); },
  pic: d => { one = d.i; const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => f.files.length && addPics(f.files); f.oncancel = () => one = null; f.click(); }, 'pics-rm': async () => { for (const k in PICS) delete PICS[k]; try { await tx(s => s.clear()); } catch {} refresh(); },
};
const middle = () => { const A = area(); return cellOf((A.l + A.r) / 2, (A.t + A.b) / 2); };
let lastH = 0;
document.addEventListener('click', e => {
  const st = e.target.closest('[data-step]'); if (st) return step(st);
  const t = e.target.closest('.tile'); if (t) { if (t.dataset.skip) return; return t.closest('#tray') ? drop(t.dataset.t, t.dataset.id, ...middle()) : onPick?.(t.dataset.id); }
  if (e.target.id === 'veil') return shut(); if (!e.target.closest('.inf')) $('#info').hidden = true; if (!e.target.closest('#catm,#catb')) $('#catm').hidden = true;
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) { if (b.dataset.act !== 'p-del') sure = null; A[b.dataset.act](b.dataset, b); }
});
const nice = q => q >= 200 ? 30 : q >= 60 ? 10 : q >= 20 ? 5 : 1; // pas du bouton +/−
function step(b) { const i = $('#' + b.dataset.step), v = num(i.value) || 0, s = i.id === 'f-n' ? 1 : nice(v + (b.dataset.d < 0 ? -1e-6 : 0)), n = b.dataset.d > 0 ? Math.floor(v / s + 1 + 1e-6) * s : Math.ceil(v / s - 1 - 1e-6) * s; if (n <= 0) return; i.value = plain(n); field_(i); }
function field_(i) {
  const v = num(i.value);
  if (/^f-/.test(i.id)) setField(i.id, v);
  if (/^h-/.test(i.id) && v > 0) { if (i.id === 'h-rate') S.calc.rate = v; else { lastH = +i.id.slice(2); S.calc.have[lastH][1] = v; } local(); $('#calc-res').innerHTML = result(); document.querySelectorAll('.ft button').forEach(b => b.disabled = !sol); }
  if (App.field?.(i, v)) return;
  if (i.id === 'p-name') { P.name = i.value.trim() || _`Sans nom`; save(); $('#pname').textContent = P.name; }
}
document.addEventListener('change', e => { if ('lang' in e.target.dataset) return A['s-lang']({ v: e.target.value }); if (e.target.id === 'pics') return addPics(e.target.files); if (/^(f-|p-name|x-|pw-|iq-|ib-)/.test(e.target.id)) field_(e.target); });
document.addEventListener('input', e => { if (/^h-|^p-name/.test(e.target.id)) field_(e.target); });
document.addEventListener('focusin', e => { if (e.target.matches('.st input')) { e.target.select(); if (/^h-\d/.test(e.target.id)) lastH = +e.target.id.slice(2); } });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); return; }
  if (e.key === 'Escape') sheet.hidden ? select(null) : close(); if ((e.key === 'Delete' || e.key === 'Backspace') && sel && sheet.hidden) A.del();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); }
});
let wasW = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - wasW) > 40) { wasW = innerWidth; if (S.view === 'build') fit(); else App.show?.[S.view]?.(); } });

// Touche Retour d'Android : ferme ce qui est ouvert, sinon revient à l'usine. false = rien à fermer.
App.back = () => {
  if (!$('#tour').hidden) { A['tour-x'](); return true; } if (!$('#info').hidden) { $('#info').hidden = true; return true; }
  if (!$('#hello').hidden) { A['h-skip'](); return true; } if (!sheet.hidden) { close(); return true; }
  if (S.view === 'build' && sel) { select(null); return true; } if (S.view !== 'build') { go('build'); return true; } return false;
};
Object.assign(App, { mineQ, myMs, msKey, setCalc: o => setCalc(o), pickNode: id => select(id), sheetName: () => sheet.hidden ? '' : sheet.dataset.t, gname, ST, stOf, setSt, stPick, openPlan: p => openPlan(p), calcSet: o => Object.assign(S.calc, o), unsel: () => select(null), keep: (...l) => { l.filter(Boolean).forEach(p => { p.t = Date.now(); if (cloud) cloud(p); }); local(); }, opts, inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, render, fit, go, open, close, shut, toast, seg, stepper, li, tile, found, craft, mine, lk, calc, sizing, preview, gear, recipesFor, dock, land, norm, slim, idbPut: (u, id) => tx(s => s.put(u, id)), pickItem: pick });
// ---- Démarrage (appelé par start.js une fois toutes les vues chargées) ----
App.start = () => {
theme(); S.plans.forEach(p => { p.gm ||= S.game; if (p.saved === undefined) p.saved = !p.demo && p.nodes.length > 0; }); // usines d'avant le bouton Enregistrer
$('#defs').innerHTML = symbols(); labels(); dock();
if (!S.plans.length) { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.demo = true; p.t = 0; S.plans.push(p); }
const v0 = S.view; S.view = document.body.dataset.view = 'build';
openPlan(S.plans.find(p => p.id === S.cur) || S.plans[0]);
go(App.show[v0] && v0 !== 'transport' ? v0 : 'build'); App.hello();
document.fonts?.ready.then(() => fit());
idb().then(d => { const r = d.transaction('p').objectStore('p').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { if (c.key === 'map:bg') App.mapBg?.(c.value); else if (c.value) PICS[c.key] = c.value; c.continue(); } else if (Object.keys(PICS).length) refresh(); }; }).catch(() => {});
// Copie dans le nuage quand la page est servie par claude.ai : chaque usine est un document privé.
(async () => {
  const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'), id = await user?.id?.(); if (!db || !id) return;
  const root = 'data/users/' + id, busy = {};
  const put = async p => { if (busy[p.id]) { busy[p.id] = p; return; } busy[p.id] = true; try { await db.doc(`${root}/${p.id}`).set(p.gone ? { gone: true, t: p.t } : { t: p.t, gm: p.gm || 'a', gn: S.games.find(g => g.id === (p.gm || 'a'))?.name || '', json: JSON.stringify(p) }); } catch {} const n = busy[p.id]; delete busy[p.id]; if (n !== true) put(n); };
  try {
    const seen = {}, r = await db.collection(root).get(); let ch = false;
    for (const d of r.docs) { const v = d.data(), gm = v.gm || 'a'; seen[d.id] = v.t; if (gm !== S.game && !v.gone) { if (S.gone[d.id] >= v.t) continue; if (!S.games.some(g => g.id === gm)) { S.games.push({ id: gm, name: v.gn || '' }); ch = true; } const o = stash(gm) || { me: { done: true } }, L = o.plans ||= [], j = L.findIndex(p => p.id === d.id); if (j < 0 || L[j].t < v.t) { try { const q = JSON.parse(v.json); j < 0 ? L.push(q) : L[j] = q; localStorage.setItem(gkey(gm), JSON.stringify(o)); } catch {} } continue; } const i = S.plans.findIndex(p => p.id === d.id); if (v.gone) { if (i >= 0 && S.plans[i].t <= v.t && S.plans.length > 1) { S.plans.splice(i, 1); ch = true; } continue; } if (S.gone[d.id] >= v.t) continue; if (i < 0 || S.plans[i].t < v.t) { let o; try { o = JSON.parse(v.json); } catch { continue; } if (i < 0) S.plans.push(o); else S.plans[i] = o; ch = true; } }
    cloud = put;
    for (const p of [...S.plans, ...S.games.filter(g => g.id !== S.game).flatMap(g => stash(g.id)?.plans || [])]) if (p.t && !(seen[p.id] >= p.t)) put(p); for (const g in S.gone) if (seen[g] && seen[g] < S.gone[g]) put({ id: g, gone: true, t: S.gone[g] });
    if (ch) { const real = S.plans.filter(p => p.t); if (real.length && P.demo && !P.t) { S.plans = real; openPlan(real.sort((a, b) => b.t - a.t)[0]); } else { const p = S.plans.find(p => p.id === P.id); if (p && p !== P || !p) openPlan(p || S.plans[0]); } labels(); local(); }
  } catch {}
})().catch(() => {});
if ('serviceWorker' in navigator && window.top === window && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
};
}
