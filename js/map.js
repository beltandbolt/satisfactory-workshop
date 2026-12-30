// Carte interactive : filons, puits, geysers, objets à ramasser, mesure de trajet.
{
const { inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, seg, stepper, toast, land } = App;
const X0 = -3247, Y0 = -3750, WW = 7500; // mètres, coin haut gauche et côté de la carte
const KEY = n => n[5] >= 0 && n[0] !== 'NitrogenGas' ? n[0] + '*' : n[0];
const KINDS = ['OreIron', 'OreCopper', 'Stone', 'Coal', 'OreGold', 'RawQuartz', 'Sulfur', 'OreBauxite', 'OreUranium', 'SAM', 'LiquidOil', 'LiquidOil*', 'Water*', 'NitrogenGas', 'Geyser'];
const kname = k => k.endsWith('*') ? _`${name(k.slice(0, -1))} (puits)` : name(k);
const FIND = { slugMk1: ['Crystal'], slugMk2: ['Crystal_mk2'], slugMk3: ['Crystal_mk3'], somersloop: ['', '#b3262e', 'S', 'Boucle Somer'], mercerSphere: ['', '#7d3fb0', 'M', 'Sphère Mercer'], hardDrive: ['', '#2f6f8f', 'D', 'Disque dur'] };
const fname = f => FIND[f][0] ? name(FIND[f][0]) : tr(FIND[f][3]);
const PC = ['#c9402f', '#e09a2b', '#2f9150'], pname = p => [_`Impur`, _`Normal`, _`Pur`][p];
const M = S.map, V = { x: 0, y: 0, k: 0 }; let cur = -1, route = null, legend = null, cv, cx, dpr = 1, bg = new Image(), own = null, raf = 0, ready = false;
const rate = i => { const [r, p, , , , w] = NODES[i], c = M.clock / 100; return r === 'Geyser' ? [100, 200, 400][p] : w >= 0 ? [30, 60, 120][p] * c : r === 'LiquidOil' ? [60, 120, 240][p] * c : 30 * 2 ** S.set.mk * [.5, 1, 2][p] * c; };
const q1 = (i, q) => i === 'Geyser' ? mw(q) : nf(q) + unit(i);
const group = i => NODES[i][5] < 0 ? [i] : NODES.map((n, k) => k).filter(k => NODES[k][5] === NODES[i][5] && NODES[k][0] === NODES[i][0]);
const shown = n => !M.hide.includes(KEY(n)) && M.pur[n[1]];

const page = $('#map');
page.innerHTML = '<canvas id="mc" tabindex="0"></canvas><aside id="leg"></aside><button id="legb" data-act="m-leg"></button><div id="mcard" hidden></div><div id="mtop" hidden></div><div id="mzoom"><button data-act="m-in">+</button><button data-act="m-out">−</button></div>';
cv = $('#mc'); cx = cv.getContext('2d');
bg.onload = paint; bg.src = 'map.webp';

// Pastilles dessinées une fois puis recopiées.
const spr = {};
function sprite(id, ring, pips) {
  const k = id + ring + pips; if (spr[k]) return spr[k];
  const c = document.createElement('canvas'), g = c.getContext('2d'), z = 96; c.width = c.height = z; c.ok = false;
  const f = FIND[id], base = () => { g.clearRect(0, 0, z, z); g.beginPath(); g.arc(48, 48, 41, 0, 7); g.fillStyle = f && f[1] || '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = ring; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.stroke(); };
  const dots = () => { for (let i = 0; i < pips; i++) { g.beginPath(); g.arc(48 + (i - (pips - 1) / 2) * 17, 84, 8, 0, 7); g.fillStyle = ring; g.fill(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.stroke(); } };
  base(); if (f && f[1]) { g.fillStyle = '#fff'; g.font = '800 48px "Saira Semi Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f[2], 48, 51); }
  else { const i = f ? f[0] : id, im = new Image(); im.onload = () => { base(); g.drawImage(im, 20, 16, 56, 56); dots(); paint(); }; im.src = PICS[i] || 'data:image/svg+xml,' + encodeURIComponent(i === 'Geyser' ? GEY : `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${itemSvg(i)}</svg>`); }
  dots(); return spr[k] = c;
}
const GEY = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" fill="none" stroke="#26282c" stroke-width="2.500" stroke-linejoin="round"><path d="M8 56l12-16h24l12 16z" fill="#b08a63"/><path d="M26 42c-4-10 2-14 0-24 6 4 6 8 6 8s2-10 8-14c-2 10 4 18-2 30z" fill="#9fd9f2"/></svg>';
const icn = k => { const i = k.replace('*', ''); return i === 'Geyser' ? `<img class="ic" alt="" src="data:image/svg+xml,${encodeURIComponent(GEY)}">` : FIND[i]?.[1] ? `<i class="ltr" style="background:${FIND[i][1]}">${FIND[i][2]}</i>` : icon(FIND[i]?.[0] || i); };

const sx = x => (x - X0) * V.k + V.x, sy = y => (y - Y0) * V.k + V.y, wx = x => (x - V.x) / V.k + X0, wy = y => (y - V.y) / V.k + Y0;
function home() { const w = cv.clientWidth, h = cv.clientHeight, l = land() && legend ? $('#leg').offsetWidth : 0; V.k = Math.max(Math.min((w - l) / 7500, h / 6800), .02); V.x = l + (w - l - WW * V.k) / 2; V.y = (h - 6800 * V.k) / 2 - 280 * V.k; }
function size() { dpr = Math.min(2, devicePixelRatio || 1); const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = w * dpr; cv.height = h * dpr; } }
function paint() { if (!raf && S.view === 'map') raf = requestAnimationFrame(() => { raf = 0; render(); }); }
const rad = () => Math.max(6.5, Math.min(20, 4 + V.k * 70));
function render() {
  if (!cv.width) return; const w = cv.width / dpr, h = cv.height / dpr, r = rad(); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = '#46809e'; cx.fillRect(0, 0, w, h);
  const im = own || bg; const pad = own ? 0 : 500; // le relief dessiné déborde un peu des limites officielles
  if (im.complete && im.naturalWidth) { cx.imageSmoothingQuality = 'high'; cx.drawImage(im, sx(X0 - pad), sy(Y0 - pad), (WW + 2 * pad) * V.k, (WW + 2 * pad) * V.k); }
  const put = (x, y, s, a) => { const X = sx(x), Y = sy(y); if (X < -r || Y < -r || X > w + r || Y > h + r) return; cx.globalAlpha = a; cx.drawImage(s, X - r, Y - r, r * 2, r * 2); cx.globalAlpha = 1; };
  for (const f of M.finds) for (const [x, y] of FINDS[f] || []) put(x, y, sprite(f, FIND[f][1] || '#fff', 0), 1);
  const sel = new Set(M.sel), used = new Set(M.used);
  NODES.forEach((n, i) => { if (shown(n) && !sel.has(i)) put(n[2], n[3], sprite(n[0], PC[n[1]], n[1] + 1), used.has(i) ? .35 : 1); });
  const ring = (n, c, l) => { cx.beginPath(); cx.arc(sx(n[2]), sy(n[3]), r + 3, 0, 7); cx.lineWidth = l; cx.strokeStyle = c; cx.stroke(); };
  for (const i of M.sel) { const n = NODES[i]; if (!n) continue; put(n[2], n[3], sprite(n[0], PC[n[1]], n[1] + 1), 1); ring(n, '#fff', 6); ring(n, '#1b6ec2', 4); }
  if (cur >= 0) for (const i of group(cur)) { ring(NODES[i], '#fff', 5); ring(NODES[i], '#26282c', 2); }
  if (route?.a) { const p = route.b || route.a, a = [sx(route.a[0]), sy(route.a[1])], b = [sx(p[0]), sy(p[1])]; cx.lineCap = 'round'; for (const [c, l] of [['#26282c', 8], ['#f59331', 4]]) { cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.lineWidth = l; cx.strokeStyle = c; cx.stroke(); } for (const q of [a, b]) { cx.beginPath(); cx.arc(...q, 8, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = '#26282c'; cx.stroke(); } }
}

// ---- Légende ----
const CNT = {}; NODES.forEach(n => (CNT[KEY(n)] ||= [0, 0, 0])[n[1]]++);
function drawLegend() {
  const on = k => !M.hide.includes(k), y = $('#leg').scrollTop, some = M.hide.length < KINDS.length;
  $('#leg').innerHTML = `<header><h2>${_`Légende`}</h2><button class="x" data-act="m-leg" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
  <p class="nt">${_`Touche une ressource pour l’afficher ou la cacher.`}</p>
  <div class="bts"><button class="bt" data-act="m-all" data-on="1">${_`Tout afficher`}</button><button class="bt" data-act="m-all" data-on="0" ${some ? '' : 'disabled'}>${_`Tout cacher`}</button></div>
  <h3>${_`Ressources`}</h3>${KINDS.map(k => `<div class="lg${on(k) ? ' on' : ''}"><button data-act="m-tog" data-v="${k}" aria-pressed="${on(k)}"><i class="cb"></i><span class="pic">${icn(k)}</span><span>${esc(kname(k))}<small>${CNT[k].reduce((a, b) => a + b)}</small></span></button><button class="solo" data-act="m-solo" data-v="${k}">${_`Seule`}</button></div>`).join('')}
  <h3>${_`Pureté`} ${inf('pur')}</h3>${[2, 1, 0].map(p => `<div class="lg${M.pur[p] ? ' on' : ''}"><button data-act="m-pur" data-v="${p}" aria-pressed="${!!M.pur[p]}"><i class="cb"></i><span class="dt" style="--c:${PC[p]}">${'<i></i>'.repeat(p + 1)}</span><span>${pname(p)}</span></button></div>`).join('')}
  <h3>${_`À ramasser`}</h3>${Object.keys(FIND).map(f => `<div class="lg${M.finds.includes(f) ? ' on' : ''}"><button data-act="m-find" data-v="${f}" aria-pressed="${M.finds.includes(f)}"><i class="cb"></i><span class="pic">${icn(f)}</span><span>${esc(fname(f))}<small>${FINDS[f].length}</small></span></button></div>`).join('')}
  <h3>${_`Fond de carte`}</h3><p class="nt">${_`Relief redessiné d’après l’altitude des ressources. Tu peux mettre ta propre image carrée de la carte du jeu.`}</p><label class="bt pk2">${_`Utiliser mon image`}<input type="file" id="mapbg" accept="image/*" hidden></label>${own ? `<button class="bt" data-act="m-nobg" style="width:100%;margin-top:8px">${_`Revenir au relief dessiné`}</button>` : ''}`;
  $('#leg').scrollTop = y; $('#leg').hidden = !legend; $('#legb').hidden = !!legend; $('#legb').textContent = _`Légende et filtres`; page.classList.toggle('lgo', !!legend);
}
// ---- Fiche ----
function sums() { const o = {}; for (const i of M.sel) if (NODES[i]) o[NODES[i][0]] = (o[NODES[i][0]] || 0) + rate(i); return o; }
function drawCard() {
  const c = $('#mcard'), t = $('#mtop'), o = sums(), any = M.sel.length;
  t.hidden = !(route || any && cur < 0);
  if (route) t.innerHTML = !route.a ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche le point de départ.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : !route.b ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche maintenant l’arrivée.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : `<b>${_`${nf(route.d)} m à vol d’oiseau`}</b><p>${_`Dénivelé non compté.`}</p><button class="cta" data-act="m-haul">${_`Calculer le transport`}</button><button class="bt" data-act="m-measure">${_`Recommencer`}</button><button class="bt" data-act="m-stop">${_`Fermer`}</button>`;
  else if (any) t.innerHTML = `<b>${_`Ma sélection (${any})`}</b><div class="mini">${Object.entries(o).map(([i, q]) => `<span>${icn(i)}<span><b>${q1(i, q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>${Object.keys(o).some(i => i !== 'Geyser') ? `<button class="cta" data-act="m-calc">${_`Bâtir une usine avec ça`}</button>` : ''}<button class="bt" data-act="m-clear">${_`Vider`}</button>`;
  c.hidden = cur < 0 || !!route; if (cur < 0) return;
  const n = NODES[cur], g = group(cur), r = n[0], tot = g.reduce((s, i) => s + rate(i), 0), inS = g.every(i => M.sel.includes(i)), inU = g.every(i => M.used.includes(i)), well = n[5] >= 0, ore = !well && !fluid2(r), cap = r === 'Geyser' ? 1e9 : ore ? BELTS[S.set.belt] : PIPES[S.set.pipe];
  c.innerHTML = `<div class="hd"><span class="pic">${icn(r)}</span><div><h2>${esc(kname(KEY(n)))}</h2><p>${well ? _`${g.length} sorties sur un pressuriseur` : pname(n[1])} · ${_`altitude ${nf(n[4])} m`}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="n"><b>${q1(r, tot)}</b>${r === 'Geyser' ? ' ' + _`en moyenne` : ''}</p>${tot > cap + .01 && !well ? `<p class="wr">${ore ? _`Ton convoyeur Mk.${S.set.belt + 1} est limité à ${cap}/min.` : _`Ton tuyau Mk.${S.set.pipe + 1} est limité à ${cap} m³/min.`}</p>` : ''}
  ${r === 'Geyser' ? '' : `<div class="ctl">${ore ? `<div class="fld">${_`Foreuse`} ${inf('mk')}${seg('s-mk', [1, 2, 3].map(v => [v, 'Mk.' + v]), S.set.mk)}</div>` : ''}<label class="fld">${_`Cadence (%)`} ${inf('clock')}${stepper('x-clk', plain(M.clock), _`Cadence`)}</label></div>`}
  <div class="bts"><button class="bt${inS ? ' on' : ''}" data-act="m-sel">${inS ? _`Dans ma sélection` : _`Ajouter à ma sélection`}</button><button class="bt${inU ? ' on' : ''}" data-act="m-used">${inU ? _`Déjà exploité` : _`Marquer exploité`}</button>${r === 'Geyser' ? '' : `<button class="bt" data-act="m-one">${_`Bâtir une usine ici`}</button><button class="bt" data-act="m-from">${_`Mesurer un trajet d’ici`}</button>`}</div>`;
}
const fluid2 = r => r === 'Geyser' || fluid(r);
App.show.map = () => {
  if (legend === null) legend = land() && innerWidth > 900; if (cur >= NODES.length) cur = -1;
  for (const k in spr) if (!spr[k].lang) spr[k].lang = 1; drawLegend(); drawCard(); size();
  if (!ready && cv.clientWidth) { ready = true; home(); } paint();
};
addEventListener('resize', () => { if (S.view === 'map') { size(); home(); paint(); } });
const re = () => { local(); App.show.map(); };

// ---- Gestes ----
const pts = new Map(); let from = null, moved = false;
const zoom = (k, x, y) => { const z = Math.min(1.2, Math.max(.03, V.k * k)), f = z / V.k; V.x = x - (x - V.x) * f; V.y = y - (y - V.y) * f; V.k = z; paint(); };
cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => { if (e.button > 0) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) { from = at(e); moved = false; } else moved = true; });
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const [x, y] = at(e), o = pts.size === 2 && [...pts.entries()].find(([i]) => i !== e.pointerId)[1];
  if (!moved && Math.hypot(x - from[0], y - from[1]) < 7) return; moved = true;
  if (o) { V.x += (x - p[0]) / 2; V.y += (y - p[1]) / 2; zoom(Math.hypot(x - o[0], y - o[1]) / (Math.hypot(p[0] - o[0], p[1] - o[1]) || 1), (x + o[0]) / 2, (y + o[1]) / 2); } else { V.x += x - p[0]; V.y += y - p[1]; paint(); }
  pts.set(e.pointerId, [x, y]);
});
const up = e => { if (!pts.delete(e.pointerId) || moved || pts.size || e.type !== 'pointerup') return; tap(...at(e)); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...at(e)); }, { passive: false });
function tap(x, y) {
  let best = -1, d = Math.max(22, rad() + 6); NODES.forEach((n, i) => { if (!shown(n)) return; const q = Math.hypot(sx(n[2]) - x, sy(n[3]) - y); if (q < d) { d = q; best = i; } });
  if (route && !route.b) { const p = best >= 0 ? [NODES[best][2], NODES[best][3], best] : [wx(x), wy(y), -1]; if (!route.a) route.a = p; else { route.b = p; route.d = Math.max(1, Math.round(Math.hypot(p[0] - route.a[0], p[1] - route.a[1]))); } }
  else { if (best < 0) for (const f of M.finds) for (const q of FINDS[f]) if (Math.hypot(sx(q[0]) - x, sy(q[1]) - y) < 16) { toast(`${fname(f)} · ${_`altitude ${nf(q[2])} m`}`); return; } cur = best === cur ? -1 : best; }
  if (!land() && cur >= 0) legend = false; drawLegend(); drawCard(); paint();
}
const flip = (a, l, on) => { for (const i of l) { const k = a.indexOf(i); if (on && k < 0) a.push(i); if (!on && k >= 0) a.splice(k, 1); } };
const toCalc = o => { const e = Object.entries(o).filter(([i]) => i !== 'Geyser'), c = S.calc, uses = Object.values(RATE).some(r => !r.alt && c.want in r.netOut); App.setCalc({ mode: 'max', have: e.map(([i, q]) => [i, Math.round(q * 100) / 100]), only: false, gen: '', want: e.length === 1 && !(uses && ok(c.want, e[0])) ? pickFor(e[0][0]) : c.want }); };
const ok = (w, [i, q]) => { const s = solve({ goals: { [w]: 1 }, max: true, have: { [i]: q } }); return s.ok && s.t > 0; };
const pickFor = i => ({ OreIron: 'IronPlate', OreCopper: 'Wire', Stone: 'Cement', Coal: 'SteelIngot', OreGold: 'HighSpeedWire', RawQuartz: 'QuartzCrystal', Sulfur: 'Gunpowder', OreBauxite: 'AluminumPlate', OreUranium: 'NuclearFuelRod', SAM: 'SAMIngot', LiquidOil: 'Plastic', NitrogenGas: 'CoolingSystem', Water: 'SulfuricAcid' })[i];
Object.assign(A, {
  'm-leg': () => { legend = !legend; if (legend && !land()) cur = -1; drawLegend(); drawCard(); paint(); }, 'm-in': () => zoom(1.5, cv.clientWidth / 2, cv.clientHeight / 2), 'm-out': () => zoom(1 / 1.5, cv.clientWidth / 2, cv.clientHeight / 2),
  'm-tog': d => { flip(M.hide, [d.v], !M.hide.includes(d.v)); re(); }, 'm-solo': d => { M.hide = KINDS.filter(k => k !== d.v); re(); }, 'm-all': d => { M.hide = +d.on ? [] : [...KINDS]; re(); }, 'm-pur': d => { M.pur[d.v] = M.pur[d.v] ? 0 : 1; re(); }, 'm-find': d => { flip(M.finds, [d.v], !M.finds.includes(d.v)); re(); },
  'm-close': () => { cur = -1; drawCard(); paint(); }, 'm-sel': () => { const g = group(cur); flip(M.sel, g, !g.every(i => M.sel.includes(i))); cur = -1; re(); }, 'm-used': () => { const g = group(cur); flip(M.used, g, !g.every(i => M.used.includes(i))); re(); }, 'm-clear': () => { M.sel = []; re(); },
  'm-measure': () => { route = {}; cur = -1; if (!land()) legend = false; drawLegend(); drawCard(); paint(); }, 'm-stop': () => { route = null; drawCard(); paint(); }, 'm-from': () => { const n = NODES[cur]; route = { a: [n[2], n[3], cur] }; cur = -1; if (!land()) legend = false; drawLegend(); drawCard(); paint(); },
  'm-haul': () => { S.tr.m = route.d; S.tr.by = 'dist'; const i = [route.a[2], route.b[2]].find(k => k >= 0); if (i !== undefined && NODES[i][0] !== 'Geyser') { S.tr.item = NODES[i][0]; S.tr.rate = Math.round(group(i).reduce((s, k) => s + rate(k), 0)); } route = null; App.go('transport'); },
  'm-calc': () => toCalc(sums()), 'm-one': () => toCalc({ [NODES[cur][0]]: group(cur).reduce((s, i) => s + rate(i), 0) }),
  'm-nobg': async () => { own = null; delete PICS['map:bg']; await App.idbPut('', 'map:bg'); drawLegend(); paint(); },
});
const setOwn = u => { if (!u) return; const im = new Image(); im.onload = () => { own = im; drawLegend(); paint(); }; im.src = u; };
document.addEventListener('change', async e => { if (e.target.id !== 'mapbg' || !e.target.files[0]) return; try { const u = await App.slim(e.target.files[0], 3072, 'image/jpeg'); setOwn(u); await App.idbPut(u, 'map:bg'); } catch { toast(_`Cette image n’a pas pu être lue.`); } });
App.mapBg = setOwn;
}
