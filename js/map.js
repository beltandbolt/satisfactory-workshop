// Carte 3D interactive : relief, biomes, filons, puits, geysers, objets à ramasser, mesure de trajet.
{
const { inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, seg, stepper, toast, land } = App;
const KEY = n => n[5] >= 0 && n[0] !== 'NitrogenGas' ? n[0] + '*' : n[0];
const KINDS = ['OreIron', 'OreCopper', 'Stone', 'Coal', 'OreGold', 'RawQuartz', 'Sulfur', 'OreBauxite', 'OreUranium', 'SAM', 'LiquidOil', 'LiquidOil*', 'Water*', 'NitrogenGas', 'Geyser'];
const kname = k => k.endsWith('*') ? _`${name(k.slice(0, -1))} (puits)` : name(k);
const FIND = { slugMk1: ['Crystal'], slugMk2: ['Crystal_mk2'], slugMk3: ['Crystal_mk3'], somersloop: ['', '#b3262e', 'S', 'Boucle Somer'], mercerSphere: ['', '#7d3fb0', 'M', 'Sphère Mercer'], hardDrive: ['', '#2f6f8f', 'D', 'Disque dur'] };
const fname = f => FIND[f][0] ? name(FIND[f][0]) : tr(FIND[f][3]);
const PC = ['#c9402f', '#e09a2b', '#2f9150'], pname = p => [_`Impur`, _`Normal`, _`Pur`][p];
const M = S.map; let V = null, cur = -1, zone = -1, route = null, legend = null, cv, gc, cx, dpr = 1, own = null, raf = 0, ready = false, hits = [];
const rate = i => { const [r, p, , , , w] = NODES[i], c = M.clock / 100; return r === 'Geyser' ? [100, 200, 400][p] : w >= 0 ? [30, 60, 120][p] * c : r === 'LiquidOil' ? [60, 120, 240][p] * c : 30 * 2 ** S.set.mk * [.5, 1, 2][p] * c; };
const q1 = (i, q) => i === 'Geyser' ? mw(q) : nf(q) + unit(i);
const group = i => NODES[i][5] < 0 ? [i] : NODES.map((n, k) => k).filter(k => NODES[k][5] === NODES[i][5] && NODES[k][0] === NODES[i][0]);
const shown = n => !M.hide.includes(KEY(n)) && M.pur[n[1]];

const page = $('#map');
page.innerHTML = '<canvas id="m3"></canvas><canvas id="mc" tabindex="0"></canvas><aside id="leg"></aside><button id="legb" data-act="m-leg"></button><div id="mcard" hidden></div><div id="mspoil" hidden></div><div id="mtop" hidden></div><div id="mzoom"><button data-act="m-north" id="mnorth"><svg viewBox="0 0 40 40"><path d="M20 4l7 16H13z" fill="#e2503f"/><path d="M20 36l7-16H13z" fill="#e8eaec"/></svg></button><button data-act="m-tilt" id="mtilt"></button><button data-act="m-under" id="munder"></button><button data-act="m-home" id="mhome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 12l9-8 9 8M6 10v10h12V10"/></svg></button><button data-act="m-in">+</button><button data-act="m-out">−</button></div>';
cv = $('#mc'); cx = cv.getContext('2d');
gc = $('#m3');

// Pastilles dessinées une fois puis recopiées.
const spr = {};
// Fond coloré : les vrais minerais se ressemblent beaucoup en petit.
const TONE = { OreIron: '#f3a593', OreCopper: '#ffc078', OreGold: '#ffe45e', Stone: '#efe6cc', Coal: '#aeb4bd', RawQuartz: '#fbd3ea', Sulfur: '#f4f08a', OreBauxite: '#e3a07c', OreUranium: '#a9e8a0', SAM: '#d3b0f2', LiquidOil: '#c3b2d6', Water: '#a5dcf7', NitrogenGas: '#d6ecf2' }, tone = i => hasGame() && !PICS[i] ? TONE[i] || '#fff' : '#fff';
function sprite(id, ring, pips) {
  const k = id + ring + pips; if (spr[k]) return spr[k];
  const c = document.createElement('canvas'), g = c.getContext('2d'), z = 96; c.width = c.height = z; c.ok = false;
  const f = FIND[id], base = () => { g.clearRect(0, 0, z, z); g.beginPath(); g.arc(48, 48, 41, 0, 7); g.fillStyle = f && f[1] || tone(id); g.fill(); g.lineWidth = 9; g.strokeStyle = ring; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.stroke(); };
  const dots = () => { for (let i = 0; i < pips; i++) { g.beginPath(); g.arc(48 + (i - (pips - 1) / 2) * 17, 84, 8, 0, 7); g.fillStyle = ring; g.fill(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.stroke(); } };
  const i = f && !picOf(id) ? f[0] : id, own_ = picOf(i); base(); if (f && f[1] && !own_) { g.fillStyle = '#fff'; g.font = '800 48px "Saira Semi Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f[2], 48, 51); }
  else { const im = new Image(); im.onload = () => { base(); own_ ? g.drawImage(im, 13, 10, 70, 70) : g.drawImage(im, 20, 16, 56, 56); dots(); paint(); }; im.src = own_ || 'data:image/svg+xml,' + encodeURIComponent(i === 'Geyser' ? GEY : `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${itemSvg(i)}</svg>`); }
  dots(); return spr[k] = c;
}
const GEY = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" fill="none" stroke="#26282c" stroke-width="2.500" stroke-linejoin="round"><path d="M8 56l12-16h24l12 16z" fill="#b08a63"/><path d="M26 42c-4-10 2-14 0-24 6 4 6 8 6 8s2-10 8-14c-2 10 4 18-2 30z" fill="#9fd9f2"/></svg>';
const icn = k => { const i = k.replace('*', ''); if (hasGame() && TONE[i] && !PICS[i]) return `<i class="tn" style="background:${TONE[i]}">${icon(i)}</i>`; return i === 'Geyser' ? `<img class="ic" alt="" src="data:image/svg+xml,${encodeURIComponent(GEY)}">` : FIND[i]?.[1] && !picOf(i) ? `<i class="ltr" style="background:${FIND[i][1]}">${FIND[i][2]}</i>` : icon(FIND[i]?.[0] || i); };
App.redrawMap = () => { for (const k in spr) delete spr[k]; };

const cam = () => V.cam, sc = () => V.scale(cam().d), P2 = (x, y, z) => V.project(x, y, z);
function home() {
  const w = cv.clientWidth, h = cv.clientHeight, l = land() && legend ? $('#leg').offsetWidth : 0;
  if (!three()) { const X = NODES.map(n => n[2]), Y = NODES.map(n => n[3]), a = Math.min(...X) - 420, b = Math.max(...X) + 420, c = Math.min(...Y) - 420, d = Math.max(...Y) + 420, k = V.scale(1), D = Math.max(k * (b - a) / (w - l), k * (d - c) / (h - (land() ? 10 : 130))); Object.assign(cam(), { x: (a + b) / 2 - l / 2 * D / k, y: (c + d) / 2, z: 0, yaw: 0, tilt: Math.PI / 2, d: D, focus: undefined }); return V.limit(); }
  Object.assign(cam(), { x: 520, y: land() ? 60 : 200, yaw: 0, tilt: (land() ? 58 : 66) * Math.PI / 180, d: 1, focus: undefined }); cam().d = Math.max(V.scale(1) * 7700 / (w - l), V.scale(1) * 6300 / h * .95); V.limit(); if (l) { const g = V.plane(w / 2 - l / 2, h / 2); if (g) cam().x = g[0]; } cam().z = 0; V.limit();
}
function size() { dpr = Math.min(2, devicePixelRatio || 1); const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = w * dpr; cv.height = h * dpr; } V.size(w, h, Math.min(dpr, 1.75)); }
function paint() { if (!raf && V && S.view === 'map') raf = requestAnimationFrame(() => { raf = 0; const more = V.follow(); V.limit(); render(); if (more) paint(); }); }
const three = () => V.gl && !!M.three, setMode = () => { const c = cam(); c.lock = V.gl && !M.three; c.ex = c.lock ? 0 : M.ex || 2; if (!c.lock && c.tilt > 1.45) c.tilt = 58 * Math.PI / 180; };
const rad = d => Math.max(5, Math.min(21, 4.5 + V.scale(d) * 70) * (M.ico || 80) / 100);
const bname = b => local2(b.en, b.fr);
function render() {
  if (!cv.width) return; const w = cv.width / dpr, h = cv.height / dpr, c = cam(), sel = new Set(M.sel), used = new Set(M.used), L = [];
  V.draw({ sel: zone, borders: M.zones !== false, dark: document.documentElement.dataset.theme === 'dark' }); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  const add = (t, i, x, y, z, s, a) => { const p = P2(x, y, z); if (!p || p[0] < -20 || p[1] < -20 || p[0] > w + 20 || p[1] > h + 20) return; if (c.tilt < 0 && z * c.ex > V.R.height(x, y) * c.ex + 30) a *= .4; L.push({ t, i, x, y, z, s, a, p, k: V.R.kind(t, i), r: rad(p[2]) }); };
  for (const f of M.finds) (FINDS[f] || []).forEach(([x, y, z], i) => add(f, i, x, y, z, sprite(f, FIND[f][1] || '#fff', 0), 1));
  NODES.forEach((n, i) => { if (shown(n) || sel.has(i)) add('n', i, n[2], n[3], n[4], sprite(n[0], PC[n[1]], n[1] + 1), used.has(i) ? .4 : 1); });
  // de loin, les icônes identiques et voisines n'en font plus qu'une, avec leur nombre
  const by = {}, keep = []; for (const o of L) { if (o.t !== 'n' ? c.d < 2600 : c.d < 2200 || sel.has(o.i) || o.i === cur) { keep.push(o); continue; } const G = by[o.t === 'n' ? KEY(NODES[o.i]) : o.t] ||= [], z = o.r * 2.3, g = G.find(g => Math.abs(g.p[0] - o.p[0]) < z && Math.abs(g.p[1] - o.p[1]) < z); if (g) { g.set.push(o); if (o.t === 'n' && NODES[o.i][1] > NODES[g.i][1] && o.k >= 0) Object.assign(g, { i: o.i, s: o.s, x: o.x, y: o.y, z: o.z, k: o.k }); } else { o.set = [o]; G.push(o); keep.push(o); } }
  L.length = 0; L.push(...keep); L.sort((a, b) => b.p[2] - a.p[2]); hits = [];
  for (const o of L) {
    const g = V.R.height(o.x, o.y), hid = !c.under && (o.k < 0 || V.hidden(o.x, o.y, Math.max(o.z, o.k < 0 ? g : o.z))), top = o.t === 'n' && (sel.has(o.i) || cur === o.i); let [X, Y] = o.p;
    if (o.k < 0 && !c.under) { const q = P2(o.x, o.y, g); if (q) { [X, Y] = q; } if (V.hidden(o.x, o.y, g) && !top) o.a *= .3; } // sous terre : posé en pointillé à la surface
    else if (hid && !top) o.a *= .22;
    if (Math.abs(o.z - g) > 6 && (o.k > 0 || c.under && o.k < 0) && o.r > 9) { const q = P2(o.x, o.y, g); if (q) { cx.globalAlpha = o.a; cx.setLineDash(o.k < 0 ? [4, 4] : []); cx.beginPath(); cx.moveTo(q[0], q[1]); cx.lineTo(X, Y); cx.lineWidth = 2; cx.strokeStyle = '#26282c'; cx.stroke(); cx.setLineDash([]); } }
    cx.globalAlpha = o.a; cx.drawImage(o.s, X - o.r, Y - o.r, o.r * 2, o.r * 2);
    if (o.k < 0) { cx.beginPath(); cx.arc(X, Y, o.r + 2, 0, 7); cx.setLineDash([3, 3]); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke(); cx.setLineDash([]); }
    if (o.set?.length > 1 && o.a > .3) { const t = '' + o.set.length, z = o.r * .95, tw = z * (.62 + t.length * .42); cx.fillStyle = '#26282c'; cx.beginPath(); cx.roundRect(X + o.r * .95 - tw / 2, Y - o.r * 1.15, tw, z, z / 2); cx.fill(); cx.fillStyle = '#fff'; cx.font = `700 ${z * .82}px "Saira Semi Condensed",sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, X + o.r * .95, Y - o.r * 1.15 + z * .54); }
    if (o.a > .15) hits.push([o, X, Y]); o.X = X; o.Y = Y;
  }
  cx.globalAlpha = 1; const ring = (i, col, l) => { const o = L.find(o => o.t === 'n' && o.i === i); if (!o) return; cx.beginPath(); cx.arc(o.X, o.Y, o.r + 4, 0, 7); cx.lineWidth = l; cx.strokeStyle = col; cx.stroke(); };
  for (const i of M.sel) { ring(i, '#fff', 6); ring(i, '#1b6ec2', 4); } if (cur >= 0) for (const i of group(cur)) { ring(i, '#fff', 6); ring(i, '#f59331', 4); }
  if (M.zones !== false && c.d > 900) { cx.textAlign = 'center'; cx.textBaseline = 'middle'; const z = Math.max(12, Math.min(19, sc() * 230)), put = []; cx.font = `700 ${z}px "Saira Semi Condensed",sans-serif`; cx.lineJoin = 'round'; BIOMES.forEach((b, i) => { const [x, y] = V.R.mid[i], p = P2(x, y, V.R.height(x, y)); if (!p) return; const tw = cx.measureText(bname(b)).width / 2 + 4; if (i !== zone && put.some(q => Math.abs(q[0] - p[0]) < q[2] + tw && Math.abs(q[1] - p[1]) < z * 1.1)) return; put.push([p[0], p[1], tw]); cx.lineWidth = 4; cx.strokeStyle = '#26282cdd'; cx.fillStyle = i === zone ? '#ffd9a8' : '#fff'; cx.strokeText(bname(b), p[0], p[1]); cx.fillText(bname(b), p[0], p[1]); hits.push([{ zone: i, r: tw }, p[0], p[1], z * .7]); }); }
  if (S.me.base) { const [x, y] = S.me.base, p = P2(x, y, V.R.height(x, y)); if (p) { cx.beginPath(); cx.arc(p[0], p[1] - 20, 17, 0, 7); cx.moveTo(p[0] - 8, p[1] - 7); cx.lineTo(p[0], p[1]); cx.lineTo(p[0] + 8, p[1] - 7); cx.fillStyle = '#f59331'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#26282c'; cx.beginPath(); cx.arc(p[0], p[1] - 20, 17, 0, 7); cx.stroke(); cx.beginPath(); cx.moveTo(p[0] - 9, p[1] - 20); cx.lineTo(p[0], p[1] - 29); cx.lineTo(p[0] + 9, p[1] - 20); cx.moveTo(p[0] - 6, p[1] - 21); cx.lineTo(p[0] - 6, p[1] - 12); cx.lineTo(p[0] + 6, p[1] - 12); cx.lineTo(p[0] + 6, p[1] - 21); cx.stroke(); } }
  if (route?.a) { const e = route.b || route.a, N = 40, pt = []; for (let k = 0; k <= N; k++) { const x = route.a[0] + (e[0] - route.a[0]) * k / N, y = route.a[1] + (e[1] - route.a[1]) * k / N, p = P2(x, y, V.R.height(x, y) + 3); if (p) pt.push(p); } cx.lineCap = cx.lineJoin = 'round'; for (const [col, l] of [['#26282c', 8], ['#f59331', 4]]) { cx.beginPath(); pt.forEach((p, k) => cx[k ? 'lineTo' : 'moveTo'](p[0], p[1])); cx.lineWidth = l; cx.strokeStyle = col; cx.stroke(); } for (const p of [pt[0], pt[pt.length - 1]]) if (p) { cx.beginPath(); cx.arc(p[0], p[1], 8, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = '#26282c'; cx.stroke(); } }
  $('#mnorth svg').style.transform = `rotate(${c.yaw}rad)`; const flat = c.tilt > 1.45; $('#mtilt').textContent = flat ? '3D' : '2D'; $('#mtilt').hidden = $('#munder').hidden = !three(); $('#mhome').hidden = !S.me.base; $('#munder').classList.toggle('on', c.under); if ($('#munder').dataset.l !== LANG + c.under) { $('#munder').dataset.l = LANG + c.under; $('#munder').innerHTML = c.under ? _`Surface` : _`Sous terre`; $('#mnorth').setAttribute('aria-label', _`Remettre le nord en haut`); $('#mhome').setAttribute('aria-label', _`Aller à ma base`); }
}

// ---- Légende ----
const CNT = {}; NODES.forEach(n => (CNT[KEY(n)] ||= [0, 0, 0])[n[1]]++);
const GRP = { ore: KINDS.slice(0, 10), fluid: KINDS.slice(10) }, same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
// Vues toutes prêtes : [id, nom, ressources montrées, objets montrés]
const PRE = () => [['all', _`Toutes les ressources`, KINDS, []], ['start', _`Débuter`, ['OreIron', 'OreCopper', 'Stone', 'Coal'], []], ['oil', _`Pétrole`, ['LiquidOil', 'LiquidOil*', 'Water*'], []], ['pow', _`Énergie`, ['Coal', 'LiquidOil', 'LiquidOil*', 'OreUranium', 'Geyser'], []], ['late', _`Fin du jeu`, ['OreBauxite', 'OreUranium', 'SAM', 'NitrogenGas'], []], ['explo', _`Exploration`, [], Object.keys(FIND)], ['none', _`Rien`, [], []]];
const three_ = () => V && three();
function drawLegend() {
  const on = k => !M.hide.includes(k), y = $('#leg').scrollTop;
  // Groupes repliables avec compteur, et vues toutes prêtes.
  const open = M.open ||= { ore: 1, fluid: 1, find: 0 }, row = (k, act, o, lab, n, solo) => `<div class="lg${o ? ' on' : ''}"><button data-act="${act}" data-v="${k}" aria-pressed="${o}"><i class="cb"></i><span class="pic">${icn(k)}</span><span>${esc(lab)}<small>${n}</small></span></button>${solo ? `<button class="solo" data-act="m-solo" data-v="${k}">${_`Seule`}</button>` : ''}</div>`;
  const grp = (id, t, L, isOn, f) => { const n = L.filter(isOn).length; return `<section class="lgg"><header><button data-act="m-fold" data-v="${id}" aria-expanded="${!!open[id]}"><i class="ar">${open[id] ? '−' : '+'}</i><b>${t}</b><small>${n}/${L.length}</small></button><button class="solo" data-act="m-grp" data-v="${id}" data-on="${n < L.length ? 1 : 0}">${n < L.length ? _`Tout` : _`Aucun`}</button></header>${open[id] ? L.map(f).join('') : ''}</section>`; }, res = k => row(k, 'm-tog', on(k), kname(k), CNT[k].reduce((a, b) => a + b), 1), fon = f => M.finds.includes(f);
  $('#leg').innerHTML = `<header><h2>${_`Légende`}</h2><button class="x" data-act="m-leg" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
  <div class="prs">${PRE().map(([id, t, k, f]) => `<button data-act="m-pre" data-v="${id}" class="${same(KINDS.filter(on), k) && same(M.finds, f) ? 'on' : ''}">${t}</button>`).join('')}</div>
  ${grp('ore', _`Minerais`, GRP.ore, on, res)}${grp('fluid', _`Fluides et énergie`, GRP.fluid, on, res)}${grp('find', _`À ramasser`, Object.keys(FIND), fon, f => row(f, 'm-find', fon(f), fname(f), FINDS[f].length))}
  <h3>${_`Taille des icônes`}</h3><label class="rng"><i></i><input id="m-ico" type="range" min="40" max="140" step="5" value="${M.ico || 80}" aria-label="${_`Taille des icônes`}"><i class="g"></i></label>
  <h3>${_`Pureté`} ${inf('pur')}</h3>${[2, 1, 0].map(p => `<div class="lg${M.pur[p] ? ' on' : ''}"><button data-act="m-pur" data-v="${p}" aria-pressed="${!!M.pur[p]}"><i class="cb"></i><span class="dt" style="--c:${PC[p]}">${'<i></i>'.repeat(p + 1)}</span><span>${pname(p)}</span></button></div>`).join('')}
  <h3>${_`Ma base`}</h3><button class="bt wide" style="margin:0" data-act="m-place">${S.me.base ? _`Changer l’emplacement de ma base` : _`Placer ma base`}</button>
  <h3>${_`Relief et biomes`} ${inf('relief')}</h3><div class="lg${M.zones !== false ? ' on' : ''}"><button data-act="m-zones" aria-pressed="${M.zones !== false}"><i class="cb"></i><span>${_`Noms et frontières des biomes`}</span></button></div>${V?.gl ? `<button class="sw${M.three ? ' on' : ''}" data-act="m-three" aria-pressed="${!!M.three}"><span>${_`Relief en 3D`}<small>${_`Pour incliner la carte et regarder sous terre. Les montagnes sont estimées.`}</small></span></button>` : ''}${three_() ? `<div class="fld">${_`Hauteur du relief`}${seg('m-ex', [[1, _`Réelle`], [2, '×2'], [3, '×3']], cam().ex)}</div>` : ''}
  <h3>${_`Fond de carte`}</h3><p class="nt">${_`Tu peux poser ta propre image carrée de la carte du jeu sur le relief.`}</p><label class="bt pk2">${_`Utiliser mon image`}<input type="file" id="mapbg" accept="image/*" hidden></label>${own ? `<button class="bt" data-act="m-nobg" style="width:100%;margin-top:8px">${_`Revenir au relief dessiné`}</button>` : ''}
  <button class="bt wide" data-act="m-hide" style="margin-top:18px">${_`Masquer la carte`}</button>`;
  $('#leg').scrollTop = y; $('#leg').hidden = !legend; $('#legb').hidden = !!legend; $('#legb').textContent = _`Légende et filtres`; page.classList.toggle('lgo', !!legend);
}
// ---- Fiche ----
const LV = () => [_`Très faible`, _`Faible`, _`Moyen`, _`Élevé`, _`Très élevé`], MOB = { hog: () => _`Hogs`, sting: () => _`Dardeurs`, stingE: () => _`Dardeurs d’élite (gaz)`, spit: () => _`Cracheurs`, spitA: () => _`Cracheurs alpha` };
function zoneCard(i) {
  const b = BIOMES[i], c = {}; NODES.forEach(n => { if (V.R.biome(n[2], n[3]) === i) (c[KEY(n)] ||= [0, 0, 0])[n[1]]++; }); let top = -1e9, low = 1e9; for (let k = 0; k < V.R.B.length; k += 3) if (V.R.B[k] === i) { top = Math.max(top, V.R.H[k]); low = Math.min(low, V.R.H[k]); }
  const bar = (l, v, bad) => `<div class="lvl"><span>${l}</span><i>${[0, 1, 2, 3, 4].map(k => `<u class="${k <= v ? bad && v > 2 ? 'bad' : 'on' : ''}"></u>`).join('')}</i><b>${LV()[v]}</b></div>`, got = Object.keys(FIND).map(f => [f, FINDS[f].filter(p => V.R.biome(p[0], p[1]) === i).length]).filter(e => e[1]);
  return `<div class="hd"><span class="pic" style="background:${b.c};border-radius:50%"></span><div><h2>${esc(bname(b))}</h2><p>${_`Biome`} · ${_`de ${nf(Math.round(low))} à ${nf(Math.round(top))} m d’altitude`}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="zd">${tr(b.d)}</p>${bar(_`Danger`, b.foe, true)}${bar(_`Terrain difficile`, b.hard)}${bar(_`Plantes à brûler`, b.bio)}
  <h3>${_`Créatures signalées`} ${inf('mobs')}</h3><p class="zd">${b.mobs.length ? b.mobs.map(m => MOB[m]()).join(', ') : _`Le wiki n’en nomme pas pour ce biome. Fie-toi au niveau de danger.`}</p>
  <h3>${_`Ressources`}</h3><div class="mini">${Object.entries(c).sort((p, q) => q[1][0] + q[1][1] + q[1][2] - p[1][0] - p[1][1] - p[1][2]).map(([k, v]) => `<button data-act="m-solo" data-v="${k}">${icn(k)}<span><b>${v[0] + v[1] + v[2]}</b> ${esc(kname(k))}${v[2] ? `<small>${v[2] > 1 ? _`dont ${v[2]} purs` : _`dont 1 pur`}</small>` : ''}</span></button>`).join('')}</div>
  <h3>${_`À ramasser`}</h3><div class="mini">${got.map(([f, n]) => `<button data-act="m-find" data-v="${f}">${icn(f)}<span><b>${n}</b> ${esc(fname(f))}</span></button>`).join('')}</div>`;
}
function sums() { const o = {}; for (const i of M.sel) if (NODES[i]) o[NODES[i][0]] = (o[NODES[i][0]] || 0) + rate(i); return o; }
function drawCard() {
  const c = $('#mcard'), t = $('#mtop'), o = sums(), any = M.sel.length;
  t.hidden = !(placing || route || any && cur < 0);
  if (placing) t.innerHTML = `<b>${_`Où est ta base ?`}</b><p>${_`Touche l’endroit sur la carte. Zoome pour être plus précis.`}</p><button class="bt" data-act="m-noplace">${_`Fermer`}</button>`;
  else if (route) t.innerHTML = !route.a ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche le point de départ.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : !route.b ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche maintenant l’arrivée.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : `<b>${_`${nf(route.d)} m à vol d’oiseau`}</b><p>${_`Dénivelé : ${nf(route.up || 0)} m`}</p><button class="cta" data-act="m-haul">${_`Calculer le transport`}</button><button class="bt" data-act="m-measure">${_`Recommencer`}</button><button class="bt" data-act="m-stop">${_`Fermer`}</button>`;
  else if (any) t.innerHTML = `<b>${_`Ma sélection (${any})`}</b><div class="mini">${Object.entries(o).map(([i, q]) => `<span>${icn(i)}<span><b>${q1(i, q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>${Object.keys(o).some(i => i !== 'Geyser') ? `<button class="cta" data-act="m-calc">${_`Bâtir une usine avec ça`}</button>` : ''}<button class="bt" data-act="m-clear">${_`Vider`}</button>`;
  c.hidden = cur < 0 && zone < 0 || !!route; if (cur < 0) { if (zone >= 0) c.innerHTML = zoneCard(zone); return; }
  const n = NODES[cur], g = group(cur), r = n[0], tot = g.reduce((s, i) => s + rate(i), 0), inS = g.every(i => M.sel.includes(i)), inU = g.every(i => M.used.includes(i)), well = n[5] >= 0, ore = !well && !fluid2(r), cap = r === 'Geyser' ? 1e9 : ore ? BELTS[S.set.belt] : PIPES[S.set.pipe];
  c.innerHTML = `<div class="hd"><span class="pic">${icn(r)}</span><div><h2>${esc(kname(KEY(n)))}</h2><p>${well ? _`${g.length} sorties sur un pressuriseur` : pname(n[1])} · ${_`altitude ${nf(n[4])} m`}${V.R.kind('n', cur) < 0 ? ' · ' + _`probablement sous terre` : ''}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="n"><b>${q1(r, tot)}</b>${r === 'Geyser' ? ' ' + _`en moyenne` : ''}</p>${tot > cap + .01 && !well ? `<p class="wr">${ore ? _`Ton convoyeur Mk.${S.set.belt + 1} est limité à ${cap}/min.` : _`Ton tuyau Mk.${S.set.pipe + 1} est limité à ${cap} m³/min.`}</p>` : ''}
  ${r === 'Geyser' ? '' : `<div class="ctl">${ore ? `<div class="fld">${_`Foreuse`} ${inf('mk')}${seg('s-mk', [1, 2, 3].map(v => [v, 'Mk.' + v]), S.set.mk)}</div>` : ''}<label class="fld">${_`Cadence (%)`} ${inf('clock')}${stepper('x-clk', plain(M.clock), _`Cadence`)}</label></div>`}
  <div class="bts"><button class="bt" data-act="m-go">${_`Voir de près`}</button><button class="bt${inS ? ' on' : ''}" data-act="m-sel">${inS ? _`Dans ma sélection` : _`Ajouter à ma sélection`}</button><button class="bt${inU ? ' on' : ''}" data-act="m-used">${inU ? _`Déjà exploité` : _`Marquer exploité`}</button>${r === 'Geyser' ? '' : `<button class="bt" data-act="m-one">${_`Bâtir une usine ici`}</button><button class="bt" data-act="m-from">${_`Mesurer un trajet d’ici`}</button>`}</div>`;
}
const fluid2 = r => r === 'Geyser' || fluid(r);
// La carte dévoile tout : on demande d'abord. S.me.map : 1 montrée, 0 cachée, absent = pas encore décidé.
App.spoil = () => _`La carte révèle toutes les ressources, les biomes et les objets cachés. Pour un nouveau pionnier, la découverte fait partie du contrat : sa consultation est déconseillée.`;
const cover = () => {
  const c = $('#mspoil'), hid = S.me.map === 0; c.hidden = S.me.map === 1; page.classList.toggle('spoil', !c.hidden); if (c.hidden) return false;
  c.innerHTML = `<div><svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.500 6.300A9.600 9.600 0 0 1 12 6c5 0 8.500 4 9.500 6a14 14 0 0 1-3 3.700M6.500 7.700A13.500 13.500 0 0 0 2.500 12c1 2 4.500 6 9.500 6a9.500 9.500 0 0 0 4-.900M9.900 9.900a3 3 0 0 0 4.200 4.200"/></svg><h1>${hid ? _`Carte masquée` : _`Avertissement`}</h1><p>${hid ? _`Elle reste masquée pour préserver la découverte. Cette décision se modifie ici ou dans les Réglages.` : App.spoil()}</p><div class="bts">${hid ? '' : `<button class="bt" data-act="m-hide">${_`Garder la surprise`}</button>`}<button class="${hid ? 'bt' : 'cta'}" data-act="m-show">${_`Montrer la carte`}</button></div></div>`; return true;
};
App.show.map = () => {
  if (cover()) return;
  if (legend === null) legend = land() && innerWidth > 900; if (cur >= NODES.length) cur = -1;
  if (!V) { page.classList.add('wait'); return void setTimeout(() => { if (V) return; V = View3D(gc); V.redraw = paint; setMode(); if (own) V.drape(own); page.classList.remove('wait'); App.show.map(); }, 30); }
  drawLegend(); drawCard(); size(); if (!ready && cv.clientWidth) { ready = true; home(); } paint();
};
addEventListener('resize', () => { if (S.view === 'map' && V) { size(); paint(); } });
const re = () => { local(); App.show.map(); };

// ---- Gestes ----
const pts = new Map(); let from = null, moved = false, two = null, grab = null, orbit = false;
// garde sous le doigt le point du sol qu'on a saisi
const pin = (g, x, y) => { V.limit(); const q = V.plane(x, y); if (!q || !g) return; const dx = g[0] - q[0], dy = g[1] - q[1], n = Math.hypot(dx, dy), m = cam().d * .6; const k = n > m ? m / n : 1; cam().x += dx * k; cam().y += dy * k; cam().focus = undefined; V.limit(); };
const zoom = (k, x, y) => { const g = V.plane(x, y); cam().d /= k; V.limit(); pin(g, x, y); paint(); };
let fly = 0; function glide(to, ms = 420) { cancelAnimationFrame(fly); const c = cam(), a = {}, t0 = performance.now(); for (const k in to) a[k] = c[k]; if ('yaw' in to) to.yaw = a.yaw + Math.atan2(Math.sin(to.yaw - a.yaw), Math.cos(to.yaw - a.yaw)); const st = t => { const q = Math.min(1, (t - t0) / ms), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; for (const k in to) c[k] = a[k] + (to[k] - a[k]) * e; V.limit(); paint(); if (q < 1) fly = requestAnimationFrame(st); }; fly = requestAnimationFrame(st); }
cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const pair = () => { const [a, b] = [...pts.values()]; return { a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
cv.addEventListener('pointerdown', e => { if (!V) return; cancelAnimationFrame(fly); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) { from = at(e); moved = false; orbit = e.button === 2 || e.ctrlKey || e.shiftKey; grab = V.plane(...from); } else { moved = true; if (pts.size === 2) two = { ...pair(), s: pair(), mode: '' }; } });
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const [x, y] = at(e); if (!moved && Math.hypot(x - from[0], y - from[1]) < 7) return; moved = true; pts.set(e.pointerId, [x, y]); const c = cam();
  if (pts.size === 1) { if (orbit) { c.yaw -= (x - p[0]) * .006; if (V.gl) c.tilt += (y - p[1]) * .005; V.limit(); } else pin(grab, x, y); return paint(); }
  if (pts.size !== 2 || !two) return; const q = pair(), s = two.s, da = Math.atan2(Math.sin(q.w - s.w), Math.cos(q.w - s.w));
  if (!two.mode) { const u = q.a[1] - s.a[1], v = q.b[1] - s.b[1]; if (three() && Math.min(Math.abs(u), Math.abs(v)) > 9 && u * v > 0 && Math.abs(q.d - s.d) < 18 && Math.abs(da) < .24) two.mode = 'tilt'; else if (Math.abs(q.d - s.d) > 14 || Math.abs(da) > .25 || Math.hypot(q.x - s.x, q.y - s.y) > 26) two.mode = 'free'; else return; }
  if (two.mode === 'tilt') { c.tilt += (q.y - two.y) * .007; V.limit(); }
  else { const g = V.plane(two.x, two.y); c.d *= two.d / q.d; if (two.turn || Math.abs(da) > .14) { two.turn = true; c.yaw -= Math.atan2(Math.sin(q.w - two.w), Math.cos(q.w - two.w)); } pin(g, q.x, q.y); }
  Object.assign(two, q); paint();
});
const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { two = null; if (pts.size === 1) grab = V.plane(...[...pts.values()][0]); return; } if (moved || e.type !== 'pointerup' || orbit) return; tap(...at(e)); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (V) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...at(e)); }, { passive: false });
cv.addEventListener('keydown', e => { const c = cam(), s = c.d * .08, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key], a = Math.cos(c.yaw), b = Math.sin(c.yaw); if (m) { c.x += m[0] * a + m[1] * b; c.y += -m[0] * b + m[1] * a; c.focus = undefined; } else if (e.key === 'q' || e.key === 'e') c.yaw += e.key === 'q' ? .12 : -.12; else if ((e.key === 'r' || e.key === 'f') && V.gl) c.tilt += e.key === 'r' ? .08 : -.08; else if (e.key === '+' || e.key === '=') c.d /= 1.2; else if (e.key === '-') c.d *= 1.2; else return; e.preventDefault(); V.limit(); paint(); });
// Base du joueur, et filons libres les plus proches pour couvrir un besoin.
App.world = () => { const o = {}, c = M.clock; M.clock = 100; NODES.forEach((n, i) => { if (n[0] === 'Geyser') return; const e = o[n[0]] ||= { max: 0, n: 0, used: 0, un: 0 }; e.max += rate(i); e.n++; if (M.used.includes(i)) { e.un++; e.used += rate(i); } }); M.clock = c; return o; };
App.nearest = item => { const b = S.me.base; if (!b || S.me.map === 0) return null; let r = null; NODES.forEach((n, i) => { if (n[0] !== item || M.used.includes(i)) return; const d = Math.hypot(n[2] - b[0], n[3] - b[1]); if (!r || d < r.d) r = { i, d, p: n[1] }; }); return r; };
page.addEventListener('input', e => { if (e.target.id === 'm-ico') { M.ico = +e.target.value; local(); paint(); } });
let placing = null; App.placeBase = cb => { placing = cb || (() => {}); cur = zone = -1; route = null; if (!land()) legend = false; App.go('map'); };
App.near = (item, q) => { const b = S.me.base, used = new Set(M.used), seen = new Set(), L = []; if (!b || S.me.map === 0) return null; NODES.forEach((n, i) => { if (n[0] !== item || used.has(i) || seen.has(i)) return; const g = group(i); g.forEach(k => seen.add(k)); L.push([Math.hypot(n[2] - b[0], n[3] - b[1]), g.reduce((s, k) => s + rate(k), 0)]); }); L.sort((a, b) => a[0] - b[0]); let got = 0, k = 0; while (k < L.length && got < q - .01) got += L[k++][1]; return k ? { d: Math.round(L[k - 1][0]), k, ok: got >= q - .01 } : null; };
function tap(x, y) {
  if (placing) { const g = V.pick(x, y); if (!g || V.R.biome(g[0], g[1]) < 0) return; S.me.base = g.map(Math.round); S.me.start = 'map'; const f = placing; placing = null; re(); toast(_`Ta base est placée. Tu peux la changer dans la légende.`); return void setTimeout(f, 700); }
  let best = null, d = 1e9; for (const [o, X, Y, hh] of hits) { const q = o.zone !== undefined ? (Math.abs(X - x) < o.r && Math.abs(Y - y) < hh + 4 ? 18 : 1e9) : Math.hypot(X - x, Y - y); if (q < d && q < Math.max(22, (o.r || 0) + 6)) { d = q; best = o; } }
  const g = V.pick(x, y);
  if (route && !route.b) { const n = best?.t === 'n' ? NODES[best.i] : null, p = n ? [n[2], n[3], best.i] : g && [g[0], g[1], -1]; if (!p) return; if (!route.a) route.a = p; else { route.b = p; route.d = Math.max(1, Math.round(Math.hypot(p[0] - route.a[0], p[1] - route.a[1]))); route.up = Math.round(V.R.height(p[0], p[1]) - V.R.height(route.a[0], route.a[1])); } }
  else if (best?.set?.length > 1) { const q = best.set, xs = q.map(o => o.x), ys = q.map(o => o.y), a = Math.min(...xs), b = Math.max(...xs), e = Math.min(...ys), f = Math.max(...ys); cam().focus = undefined; glide({ x: (a + b) / 2, y: (e + f) / 2, d: Math.max(700, Math.min(cam().d * .55, Math.hypot(b - a, f - e) * 2.4 + 500)) }, 600); return; }
  else if (best?.t && best.t !== 'n') { const q = FINDS[best.t][best.i]; toast(`${fname(best.t)} · ${_`altitude ${nf(q[2])} m`}${best.k < 0 ? ' · ' + _`probablement sous terre` : best.k > 0 ? ' · ' + _`en hauteur` : ''}`); return; }
  else if (best?.t) { cur = best.i === cur ? -1 : best.i; zone = -1; }
  else { const z = best ? best.zone : g ? V.R.biome(g[0], g[1]) : -1; cur = -1; zone = z === zone ? -1 : z; }
  if (!land() && (cur >= 0 || zone >= 0)) legend = false; drawLegend(); drawCard(); paint();
}
const flip = (a, l, on) => { for (const i of l) { const k = a.indexOf(i); if (on && k < 0) a.push(i); if (!on && k >= 0) a.splice(k, 1); } };
const toCalc = o => { const e = Object.entries(o).filter(([i]) => i !== 'Geyser'), c = S.calc, uses = Object.values(RATE).some(r => !r.alt && c.want in r.netOut); App.setCalc({ mode: 'max', have: e.map(([i, q]) => [i, Math.round(q * 100) / 100]), only: false, gen: '', want: e.length === 1 && !(uses && ok(c.want, e[0])) ? pickFor(e[0][0]) : c.want }); };
const ok = (w, [i, q]) => { const s = solve({ goals: { [w]: 1 }, max: true, have: { [i]: q } }); return s.ok && s.t > 0; };
const pickFor = i => ({ OreIron: 'IronPlate', OreCopper: 'Wire', Stone: 'Cement', Coal: 'SteelIngot', OreGold: 'HighSpeedWire', RawQuartz: 'QuartzCrystal', Sulfur: 'Gunpowder', OreBauxite: 'AluminumPlate', OreUranium: 'NuclearFuelRod', SAM: 'SAMIngot', LiquidOil: 'Plastic', NitrogenGas: 'CoolingSystem', Water: 'SulfuricAcid' })[i];
Object.assign(A, {
  'm-leg': () => { legend = !legend; if (legend && !land()) cur = -1; drawLegend(); drawCard(); paint(); }, 'm-in': () => glide({ d: cam().d / 1.7 }, 260), 'm-out': () => glide({ d: cam().d * 1.7 }, 260),
  'm-show': () => { S.me.map = 1; local(); App.show.map(); }, 'm-hide': () => { S.me.map = 0; local(); if (placing) A['m-noplace'](); else App.show.map(); },
  'm-three': () => { M.three = !M.three; setMode(); local(); home(); App.show.map(); }, 'm-home': () => { const [x, y] = S.me.base; cam().focus = undefined; glide({ x, y, d: Math.min(cam().d, 2600) }, 700); },
  'm-see': d => { const n = NODES[+d.i]; App.go('map'); const f = () => { if (!V || !ready) return setTimeout(f, 60); cur = +d.i; zone = -1; M.hide = M.hide.filter(k => k !== KEY(n)); if (!land()) legend = false; re(); glide({ x: n[2], y: n[3], d: 1300 }, 700); }; f(); },
  'm-north': () => glide({ yaw: 0 }), 'm-tilt': () => glide({ tilt: cam().tilt > 1.45 ? .75 : Math.PI / 2 }), 'm-under': () => { const c = cam(); c.under = !c.under; if (!c.under) { c.focus = undefined; if (c.tilt < .3) c.tilt = .6; } else { if (cur >= 0) c.focus = NODES[cur][4]; toast(_`Le sol devient transparent. Incline avec deux doigts pour passer dessous.`); } V.limit(); paint(); },
  'm-go': () => { const n = NODES[cur]; if (V.R.kind('n', cur) < 0 && three()) cam().under = true; cam().focus = n[4]; glide({ x: n[2], y: n[3], d: 420, ...(three() ? { tilt: .62 } : {}) }, 800); },
  'm-ex': d => { M.ex = +d.v; cam().ex = M.ex; cam().z = V.R.height(cam().x, cam().y) * M.ex; re(); }, 'm-zones': () => { M.zones = M.zones === false; if (!M.zones) zone = -1; re(); },
  'm-tog': d => { flip(M.hide, [d.v], !M.hide.includes(d.v)); re(); }, 'm-solo': d => { M.hide = KINDS.filter(k => k !== d.v); re(); }, 'm-pre': d => { const [, , k, f] = PRE().find(p => p[0] === d.v); M.hide = KINDS.filter(x => !k.includes(x)); M.finds = [...f]; if (f.length) M.open.find = 1; re(); }, 'm-fold': d => { M.open[d.v] = M.open[d.v] ? 0 : 1; re(); }, 'm-grp': d => { if (d.v === 'find') M.finds = +d.on ? Object.keys(FIND) : []; else M.hide = +d.on ? M.hide.filter(k => !GRP[d.v].includes(k)) : [...new Set([...M.hide, ...GRP[d.v]])]; re(); }, 'm-pur': d => { M.pur[d.v] = M.pur[d.v] ? 0 : 1; re(); }, 'm-find': d => { flip(M.finds, [d.v], !M.finds.includes(d.v)); re(); },
  'm-close': () => { cur = zone = -1; drawCard(); paint(); }, 'm-sel': () => { const g = group(cur); flip(M.sel, g, !g.every(i => M.sel.includes(i))); cur = -1; re(); }, 'm-used': () => { const g = group(cur); flip(M.used, g, !g.every(i => M.used.includes(i))); re(); }, 'm-clear': () => { M.sel = []; re(); },
  'm-measure': () => { route = {}; cur = zone = -1; if (!land()) legend = false; drawLegend(); drawCard(); paint(); }, 'm-place': () => App.placeBase(), 'm-noplace': () => { const f = placing; placing = null; drawCard(); if (!S.me.done) f(); }, 'm-stop': () => { route = null; drawCard(); paint(); }, 'm-from': () => { const n = NODES[cur]; route = { a: [n[2], n[3], cur] }; cur = zone = -1; if (!land()) legend = false; drawLegend(); drawCard(); paint(); },
  'm-haul': () => { S.tr.m = route.d; S.tr.by = 'dist'; const i = [route.a[2], route.b[2]].find(k => k >= 0); if (i !== undefined && NODES[i][0] !== 'Geyser') { S.tr.item = NODES[i][0]; S.tr.rate = Math.round(group(i).reduce((s, k) => s + rate(k), 0)); } route = null; App.go('transport'); },
  'm-calc': () => toCalc(sums()), 'm-one': () => toCalc({ [NODES[cur][0]]: group(cur).reduce((s, i) => s + rate(i), 0) }),
  'm-nobg': async () => { own = null; V?.drape(null); delete PICS['map:bg']; await App.idbPut('', 'map:bg'); drawLegend(); paint(); },
});
const setOwn = u => { if (!u) return; const im = new Image(); im.onload = () => { own = im; V?.drape(im); drawLegend(); paint(); }; im.src = u; };
document.addEventListener('change', async e => { if (e.target.id !== 'mapbg' || !e.target.files[0]) return; try { const u = await App.slim(e.target.files[0], 3072, 'image/jpeg'); setOwn(u); await App.idbPut(u, 'map:bg'); } catch { toast(_`Cette image n’a pas pu être lue.`); } });
App.mapBg = setOwn;
}
