// Carte 3D interactive : relief, biomes, filons, puits, geysers, objets à ramasser, mesure de trajet.
{
const { inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, seg, stepper, toast, land } = App;
const KEY = n => n[5] >= 0 && n[0] !== 'NitrogenGas' ? n[0] + '*' : n[0];
const KINDS = ['OreIron', 'OreCopper', 'Stone', 'Coal', 'OreGold', 'RawQuartz', 'Sulfur', 'OreBauxite', 'OreUranium', 'SAM', 'LiquidOil', 'LiquidOil*', 'Water*', 'NitrogenGas', 'Geyser'];
const kname = k => k.endsWith('*') ? _`${name(k.slice(0, -1))} (puits)` : name(k);
const FIND = { slugMk1: ['Crystal'], slugMk2: ['Crystal_mk2'], slugMk3: ['Crystal_mk3'], somersloop: ['', '#b3262e', 'S', 'Boucle Somer'], mercerSphere: ['', '#7d3fb0', 'M', 'Sphère Mercer'], hardDrive: ['', '#2f6f8f', 'D', 'Carcasse de vaisseau'] };
const pid = k => FIND[k] && !PICS[k] && FIND[k][0] || k.replace('*', ''); // image à montrer : la limace, sauf image importée
const W = App.wild, fname = f => W.has(f) ? W.label(f) : FIND[f][0] ? name(FIND[f][0]) : tr(FIND[f][3]);
const PC = ['#c9402f', '#e09a2b', '#2f9150'], pname = p => [_`Impur`, _`Normal`, _`Pur`][p];
const M = S.map; let V = null, cur = -1, fsel = null, zone = -1, route = null, legend = null, cv, gc, cx, dpr = 1, own = null, raf = 0, ready = false, due = null, hits = [], hov = -1, mpos = null;
const rate = (i, mk = S.set.mk, clk = M.clock) => { const [r, p, , , , w] = NODES[i], c = clk / 100; return r === 'Geyser' ? [100, 200, 400][p] : w >= 0 ? [30, 60, 120][p] * c : r === 'LiquidOil' ? [60, 120, 240][p] * c : 30 * 2 ** mk * [.5, 1, 2][p] * c; };
// ce qui sort vraiment d'un filon : pas plus que le convoyeur ou le tuyau choisi. Un puits a plusieurs sorties, donc plusieurs tuyaux.
const capOf = i => NODES[i][5] >= 0 || NODES[i][0] === 'Geyser' ? 1e9 : fluid(NODES[i][0]) ? PIPES[S.set.pipe] : BELTS[S.set.belt], out = i => Math.min(rate(i), capOf(i)), outs = L => L.reduce((s, i) => s + out(i), 0);
const q1 = (i, q) => i === 'Geyser' ? mw(q) : nf(q) + unit(i);
const group = i => NODES[i][5] < 0 ? [i] : NODES.map((n, k) => k).filter(k => NODES[k][5] === NODES[i][5] && NODES[k][0] === NODES[i][0]);
const zoneOf = (x, y) => { const z = V.Z.biome(x, y); return z < 0 ? V.R.biome(x, y) : z; }; // un point au bord de l'eau garde le biome voisin
// Mode « marquer mes filons », ouvert depuis Ma base : rien que les filons, en gros ; un toucher coche ou décoche. Un puits n'y est qu'une seule icône.
let mark = false, marked = '', markK = '', legWas = null; const heads = new Set(NODES.map((n, i) => n[5] < 0 ? i : group(i)[0])), markN = () => [...heads].filter(i => M.used.includes(i)).length;
// Un filon exploité garde sa propre foreuse, sa cadence et qui s'en sert. M.take[tête] = { mk, c, p: usine enregistrée qui l'emploie, q: débit déjà pris, saisi à la main, z: biome }.
// Relié à une usine, tout se calcule seul (miners.js). Sans usine ni débit, l'app n'en déduit rien.
const headOf = i => group(i)[0], capN = (h, e) => Math.min(group(h).reduce((s, i) => s + rate(i, e.mk, e.c), 0), capOf(h)), nodeName = (h, e = M.take?.[h]) => `${kname(KEY(NODES[h]))}${NODES[h][5] < 0 ? ', ' + pname(NODES[h][1]).toLowerCase() : ''}${e?.z >= 0 ? ' · ' + bname(BIOMES[e.z]) : ''}`;
App.nodes = () => Object.keys(M.take || {}).filter(h => NODES[h] && NODES[h][0] !== 'Geyser' && NODES[h][0] !== 'Water' && M.used.includes(+h)).map(h => { const e = M.take[h]; return { h: +h, id: 'node_' + h, item: NODES[h][0], cap: capN(+h, e), q: e.q, p: e.p || '', name: nodeName(+h, e) }; }); App.nodeName = h => nodeName(+h);
const entry = i => { const h = headOf(i), r = NODES[h][0]; M.take ||= {}; return M.take[h] ||= { mk: S.set.mk, c: 100, p: r === 'Geyser' || r === 'Water' ? '' : App.digs.guess(r), z: V ? zoneOf(NODES[h][2], NODES[h][3]) : -1 }; };
const setUse = (i, on) => { const L = group(i); flip(M.used, L, on); if (on) entry(i); else if (M.take) delete M.take[L[0]]; App.digs.check(); };
const unmark = () => { if (!mark) return; mark = false; marked = markK = ''; if (legWas !== null) legend = legWas; legWas = null; page.classList.remove('mkm'); };
const shown = n => !M.hide.includes(KEY(n)) && M.pur[n[1]];

const page = $('#map');
page.innerHTML = '<canvas id="m3"></canvas><canvas id="mc" tabindex="0"></canvas><aside id="leg"></aside><button id="legb" data-act="m-leg"></button><div id="mcard" hidden></div><div id="mspoil" hidden></div><div id="mtop" hidden></div><div id="mzoom"><button data-act="m-north" id="mnorth"><svg viewBox="0 0 40 40"><path d="M20 4l7 16H13z" fill="#e2503f"/><path d="M20 36l7-16H13z" fill="#e8eaec"/></svg></button><button data-act="m-tilt" id="mtilt"></button><button data-act="m-under" id="munder"></button><button data-act="m-home" id="mhome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 12l9-8 9 8M6 10v10h12V10"/></svg></button><button data-act="m-all" id="mall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button><button data-act="m-in" id="min">+</button><button data-act="m-out" id="mout">−</button></div><div id="mflt" hidden></div>';
cv = $('#mc'); cx = cv.getContext('2d');
gc = $('#m3');

// Pastilles dessinées une fois puis recopiées.
const spr = {};
// Repère de la base : une épingle pleine, avec une usine sur fond sombre. La pointe (34, 81) touche l'endroit exact.
let pinI = null; const basePin = () => { if (!pinI) { pinI = new Image(); pinI.onload = () => paint(); pinI.src = 'data:image/svg+xml,' + encodeURIComponent(PIN); } return pinI; };
const PIN = `<svg xmlns="http://www.w3.org/2000/svg" width="272" height="336" viewBox="0 0 68 84"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset=".55" stop-color="#fa9549"/><stop offset="1" stop-color="#d96c12"/></linearGradient></defs>
<path d="M34 81C28 70 5 55 5 33a29 29 0 0 1 58 0C63 55 40 70 34 81z" fill="#fff" stroke="#23252b" stroke-width="3" stroke-linejoin="round"/><path d="M34 74.500C28 65 9 52 9 33a25 25 0 0 1 50 0C59 52 40 65 34 74.500z" fill="url(#g)"/><circle cx="34" cy="33" r="19.500" fill="#2b2e3b"/>
<path d="M22.500 43V30.500l7.500 4.500v-4.500l7.500 4.500V22h5.500v21z" fill="#fff" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/><path d="M26.300 37.600h3.200v3h-3.200zM32.200 37.600h3.200v3h-3.200zM38.100 37.600h3.200v3h-3.200z" fill="#fa9549"/></svg>`;
const baseH = () => Math.max(44, Math.min(92, rad() * 4)); // le repère suit la taille des icônes, sans jamais disparaître
// Fond toujours blanc : la seule couleur est celle de l'anneau, la pureté.
const RAWS = new Set(['OreIron', 'OreCopper', 'OreGold', 'Stone', 'Coal', 'RawQuartz', 'Sulfur', 'OreBauxite', 'OreUranium', 'SAM', 'LiquidOil', 'Water', 'NitrogenGas', 'Geyser', 'Crystal', 'Crystal_mk2', 'Crystal_mk3']);
function sprite(id, ring, pips, big = 1) { // big : deux fois plus fin, pour les grandes icônes
  const k = id + ring + pips + (big > 1 ? '@2' : ''); if (spr[k]) return spr[k];
  const c = document.createElement('canvas'), g = c.getContext('2d'), z = 96; c.width = c.height = z * big; g.scale(big, big); c.ok = false;
  const f = FIND[id], i = pid(id), base = () => { g.clearRect(0, 0, z, z); g.beginPath(); g.arc(48, 48, 41, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = ring; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.stroke(); };
  const dots = () => { for (let i = 0; i < pips; i++) { g.beginPath(); g.arc(48 + (i - (pips - 1) / 2) * 17, 84, 8, 0, 7); g.fillStyle = ring; g.fill(); g.lineWidth = 3; g.strokeStyle = '#26282c'; g.stroke(); } };
  const own_ = picOf(i); base(); if (f && f[1] && !own_) { g.fillStyle = f[1]; g.font = '800 48px "Saira Semi Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f[2], 48, 51); }
  else { const im = new Image(); im.onload = () => { base(); own_ ? g.drawImage(im, 13, 10, 70, 70) : g.drawImage(im, 20, 16, 56, 56); dots(); paint(); }; im.src = own_ || 'data:image/svg+xml,' + encodeURIComponent(i === 'Geyser' ? GEY : `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${itemSvg(i)}</svg>`); }
  dots(); return spr[k] = c;
}
const GEY = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${GEYSER}</svg>`;
const gotF = (f, i) => !!M.got?.[f]?.includes(i), gotN = f => M.got?.[f]?.length || 0;
// Ce qu'une carcasse exige pour s'ouvrir, et ce qui la garde
const crashNeed = i => { const [n, it] = CRASH[i]; return !n ? _`Aucune condition : elle s’ouvre directement` : it ? `${nf(n)} × ${esc(name(it))}` : _`${nf(n)} MW de courant`; };
const crashRisk = i => [...CRASH[i][2]].map(k => ({ g: _`gaz toxique`, r: _`radiation`, m: _`créatures hostiles` })[k]).join(', ');
const findCard = ([f, i]) => { if (W.has(f)) { const q = FINDS[f][i], z = zoneOf(q[0], q[1]), b = S.me.base; return W.card(f, i, { zone: z < 0 ? '' : bname(BIOMES[z]), ok: gotF(f, i), far: b ? _`À ${nf(Math.round(Math.hypot(q[0] - b[0], q[1] - b[1]) / 10) * 10)} m de votre base, à vol d’oiseau.` : '' }); }
  const q = FINDS[f][i], k = V.R.kind(f, i), hd = f === 'hardDrive', [n, it] = hd ? CRASH[i] : [], ok = gotF(f, i), z = zoneOf(q[0], q[1]), b = S.me.base;
  return `<div class="hd"><span class="pic">${icn(f)}</span><div><h2>${esc(fname(f))}</h2><p>${z >= 0 ? esc(bname(BIOMES[z])) + ' · ' : ''}${_`altitude ${nf(q[2])} m`}${k < 0 ? ' · ' + _`probablement sous terre` : k > 0 ? ' · ' + _`en hauteur` : ''}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  ${hd ? `<div class="need"><small>${_`Pour l’ouvrir`}</small><div><span class="pic">${n ? icon(it || 'Power') : icn(f)}</span><b>${crashNeed(i)}</b></div>${CRASH[i][2] ? `<p class="wr">${_`Dangers signalés : ${crashRisk(i)}.`}</p>` : ''}</div><p class="nt">${_`Contient un disque dur. Analysé au M.A.M., il donne accès à une recette alternative.`}</p>` : ''}
  ${b ? `<p class="nt">${_`À ${nf(Math.round(Math.hypot(q[0] - b[0], q[1] - b[1]) / 10) * 10)} m de votre base, à vol d’oiseau.`}</p>` : ''}
  <div class="bts"><button class="bt${ok ? ' on' : ''}" data-act="m-got">${ok ? _`Déjà récupéré` : _`Marquer récupéré`}</button><button class="bt" data-act="m-gof">${_`Voir de près`}</button>${hd ? `<button class="bt" data-act="alts">${_`Mes recettes alternatives`}</button>` : ''}</div>`;
};
const icn = k => { if (W.has(k)) return W.pic(k); const i = pid(k); if (hasGame() && RAWS.has(i) && !PICS[i]) return `<i class="tn">${icon(i)}</i>`; return i === 'Geyser' && !picOf(i) ? `<img class="ic" alt="" src="data:image/svg+xml,${encodeURIComponent(GEY)}">` : FIND[i]?.[1] && !picOf(i) ? `<i class="ltr" style="background:${FIND[i][1]}">${FIND[i][2]}</i>` : icon(i); };
App.redrawMap = () => { for (const k in spr) delete spr[k]; syncBg(); };

// ---- Fond : carte officielle, carte dessinée ou image personnelle. Choix gardé sur l'appareil (S.set.mbg).
let bgS = '', bgT = 0, bgKo = 0, big = 0, small = null;
const bgMode = () => { if (artFixed()) return 'off'; const m = S.set.mbg || (own ? 'own' : 'off'); return m === 'own' && own ? m : m !== 'draw' && hasGame() ? 'off' : 'draw'; };
const getMap = async n => { const r = await fetch(n); if (!r.ok) throw Error(n); return createImageBitmap(await r.blob()); };
const preBg = () => { if (bgMode() === 'off' && !small && !V?.off && Date.now() - bgKo > 1e4) { small = getMap('img/map-2k.webp'); small.catch(() => { small = null; bgKo = Date.now(); }); } return small; };
async function syncBg() {
  if (!V) return; const m = bgMode(); if (m === bgS) return; if (m !== 'off') { small = null; big = 0; bgS = m; V.drape(m === 'own' ? own : null); return paint(); }
  if (bgS) { V.drape(null); bgS = ''; big = 0; } const p = preBg(); if (!p) return; // en attendant, ou sans réseau : la carte dessinée
  try { const im = await p; if (small !== p || bgMode() !== 'off') return; small = null; bgS = 'off'; V.official(im); im.close(); bgT = performance.now(); if (page.classList.contains('wait') || !V.gl) V.mix = 1; if (zone >= 0) drawCard(); } catch (e) { console.warn(e); small = null; bgS = ''; bgKo = Date.now(); } drawLegend(); paint();
}
// L'image fine (4096) attend qu'on s'approche assez pour la voir, et que la carte soit au repos.
function finer() {
  if (big || !V.off || !V.gl || V.mix < 1 || V.max < 4096 || (navigator.deviceMemory || 8) < 3 || sc() * Math.min(dpr, 1.75) < .3) return; big = 1;
  getMap('img/map.webp').then(im => { const go = () => { if (big !== 1 || !V.off) return im.close(); if (goal || pts.size) return setTimeout(go, 120); try { V.official(im); big = 2; } catch (e) { console.warn(e); big = 3; bgS = ''; V.drape(null); } im.close(); paint(); }; go(); }).catch(() => { setTimeout(() => { big = 0; }, 2e4); });
}

const cam = () => V.cam, sc = () => V.scale(cam().d), P2 = (x, y, z) => V.project(x, y, z);
// Partie de la carte que ni la légende, ni la fiche, ni les boutons ne couvrent : [gauche, haut, droite, bas] en pixels.
const roomy = () => land() && innerWidth > 900, touch = matchMedia('(pointer:coarse)').matches;
function area(wide) {
  const w = cv.clientWidth, h = cv.clientHeight, z = App.z(), c = $('#mcard'), l = $('#leg'), t = $('#mtop'), top = t.hidden ? 0 : (t.offsetTop + t.offsetHeight) * z, side = !c.hidden || legend;
  const col = mark && t.offsetWidth * z < w * .4; const a = land() ? [legend ? l.offsetWidth * z : col ? (t.offsetLeft + t.offsetWidth) * z : 0, col || wide && !mark ? 0 : top, (c.hidden ? w : c.offsetLeft * z) - 62 * z, h] : [0, Math.max(top, $('#glob').getBoundingClientRect().bottom - cv.getBoundingClientRect().top), w, h - (legend ? l.offsetHeight * z : c.hidden ? 0 : h - c.offsetTop * z) - (side ? ($('#mzoom').offsetHeight + 8) * z : wide ? 60 : 0)];
  return a[3] - a[1] < 90 || a[2] - a[0] < 90 ? [0, 0, w, h] : a;
}
const mid = (a = area()) => [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2];
// Essaie une position de caméra sans la garder.
const probe = (to, f) => { const c = cam(), o = { ...c, focus: c.focus }; Object.assign(c, to); V.limit(); const r = f(c); Object.assign(c, o); V.limit(); return r; };
// Position de caméra qui place ce point du monde au milieu de la partie libre.
const lookAt = (x, y, to = {}, m = mid()) => probe({ ...to, x, y }, c => { const q = V.plane(...m); return { ...to, x: q ? c.x + x - q[0] : x, y: q ? c.y + y - q[1] : y }; });
// Amène dans la partie libre ce que la fiche ouverte décrit, si elle le cache.
function keepIn() {
  const p = cur >= 0 ? NODES[cur].slice(2, 5) : fsel ? FINDS[fsel[0]][fsel[1]] : zone >= 0 ? [...V.Z.mid[zone], V.R.height(...V.Z.mid[zone])] : null, s = p && P2(...p), a = area(); if (!s) return;
  const e = zone >= 0 ? 60 : 26, m = mid(a), q = V.plane(s[0], s[1], p[2] * cam().ex), g = V.plane(...m, p[2] * cam().ex); if (s[0] > a[0] + e && s[0] < a[2] - e && s[1] > a[1] + e && s[1] < a[3] - e || !q || !g) return;
  glide({ x: cam().x + q[0] - g[0], y: cam().y + q[1] - g[1] }, 380);
}
let full = false; // on regarde toute la carte
const whole = () => {
  const box = [EDGE[0] - 40, EDGE[1] - 40, EDGE[2] + 40, EDGE[3] + 40]; // le carré de la carte, bord compris
  const a = area(true), w = a[2] - a[0] - 16, h = a[3] - a[1] - 16, k = V.scale(1), F = Math.PI / 180, m = mid(a);
  return three() && cam().tilt < 1.45 ? lookAt(520, 60, { yaw: 0, tilt: (land() ? 58 : 66) * F, d: Math.max(k * 7700 / w, k * 6000 / h) }, m) : lookAt((box[0] + box[2]) / 2, (box[1] + box[3]) / 2, { yaw: 0, tilt: Math.PI / 2, d: Math.max(k * (box[2] - box[0]) / w, k * (box[3] - box[1]) / h) }, m);
};
function home() { cancelAnimationFrame(fly); goal = null; const c = cam(); if (!three()) c.z = 0; c.focus = undefined; Object.assign(c, whole()); V.limit(); full = true; }
function size() { dpr = Math.min(2, devicePixelRatio || 1); const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = w * dpr; cv.height = h * dpr; } V.size(w, h, Math.min(dpr, 1.75)); }
function paint() { if (!raf && V && S.view === 'map') raf = requestAnimationFrame(() => { raf = 0; const more = V.follow(); V.limit(); if (V.off && V.mix < 1) V.mix = Math.min(1, (performance.now() - bgT) / 450); render(); finer(); const z = mpos && !pts.size ? hovAt(...mpos) : hov; if (more || z !== hov || V.off && V.mix < 1) { hov = z; paint(); } }); }
const three = () => V.gl && !!M.three, setMode = () => { const c = cam(); c.lock = V.gl && !M.three; c.ex = c.lock ? 0 : M.ex || 2; if (!c.lock && c.tilt > 1.45) c.tilt = 58 * Math.PI / 180; };
// Taille des icônes : entre « toujours pareille » et « collée à la carte ». Quand la carte grossit 4 fois, l'icône double ; en dézoomant sous la vue d'ensemble, elle suit la carte.
// La glissière règle le tout, 100 au milieu. Tout près du sol (moins de 400 m à l'écran), l'icône rapetisse un peu pour montrer l'endroit exact.
const rad = () => { const s = V.scale(cam().d), k = Math.max(.6, s * 7580 / Math.min(cv.clientWidth, cv.clientHeight)), g = k < 1 ? k : k ** (touch ? .42 : .5); return Math.min((touch ? 9 : 7) * g, touch ? 21 : 23) * Math.max(55, Math.min(145, M.ico2 ?? 100)) / 100 * (1 - .3 * Math.max(0, Math.min(1, (s - 3) / 5))); }, radM = () => { const s = V.scale(cam().d) * 7580 / Math.min(cv.clientWidth, cv.clientHeight); return Math.min(30, 13 * Math.max(1, s) ** .5); };
const bname = b => local2(b.en, b.fr);
// Bord carré du monde : l'océan s'arrête là, comme sur la carte du jeu. Au-delà, un fond sombre et uni.
const EDGE = [-3247, -3750, 4253, 3750];
function frame(w, h) {
  const [a, b, c, d] = EDGE, z = TER.SEA, n = 40, L = []; for (const [x0, y0, x1, y1] of [[a, b, c, b], [c, b, c, d], [c, d, a, d], [a, d, a, b]]) for (let k = 0; k < n; k++) { const p = V.project(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, z); L.push(p); }
  const all = L.every(Boolean), trace = () => { cx.beginPath(); let on = false; for (const p of all ? [...L, L[0]] : [...L, L[0]]) { if (!p) { on = false; continue; } on ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); on = true; } };
  if (all && !V.gl) { cx.beginPath(); cx.rect(-2, -2, w + 4, h + 4); L.forEach((p, k) => k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); cx.fillStyle = '#1c1d20'; cx.fill('evenodd'); }
  trace(); cx.lineJoin = 'round'; cx.strokeStyle = '#0009'; cx.lineWidth = 6; cx.stroke(); cx.strokeStyle = '#e9edf4'; cx.lineWidth = 2.5; cx.stroke();
}
function render() {
  if (!cv.width) return; const w = cv.width / dpr, h = cv.height / dpr, c = cam(), sel = new Set(M.sel), used = new Set(M.used), mine = new Set(cur >= 0 ? group(cur) : []), L = [];
  V.draw({ sel: zone, hov, borders: !mark && M.zones !== false, dark: document.documentElement.dataset.theme === 'dark' }); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h); frame(w, h);
  const R0 = mark ? radM() : rad(), add = (t, i, x, y, z, u) => { let a = 1; const p = P2(x, y, z); if (!p || p[0] < -20 || p[1] < -20 || p[0] > w + 20 || p[1] > h + 20) return; if (c.tilt < 0 && z * c.ex > V.R.height(x, y) * c.ex + 30) a *= .4; L.push({ t, i, x, y, z, u, a, p, k: V.R.kind(t, i), r: t !== 'n' && W.has(t) ? R0 * W.size(t) : R0 }); };
  const isF = (f, i) => fsel && fsel[0] === f && fsel[1] === i; for (const f of mark ? [] : new Set(fsel ? [...M.finds, fsel[0]] : M.finds)) (FINDS[f] || []).forEach(([x, y, z], i) => { const u = gotF(f, i); if (isF(f, i) || M.finds.includes(f) && !(u && M.free)) add(f, i, x, y, z, u); });
  NODES.forEach((n, i) => { const u = used.has(i); if (mark ? heads.has(i) : shown(n) && !(u && M.free) || !mark && (sel.has(i) || mine.has(i))) add('n', i, n[2], n[3], n[4], u); });
  // chaque filon garde son icône à tous les zooms, même si elles se frôlent
  const last = o => isF(o.t, o.i) || mark && markK && KEY(NODES[o.i]) === markK ? 2 : o.t === 'd:?' ? 0 : 1; L.sort((a, b) => (last(a) > 1) - (last(b) > 1) || b.p[2] - a.p[2] || last(a) - last(b)); hits = []; // l’objet ouvert par-dessus, les gisements au contenu inconnu dessous
  for (const o of L) {
    const g = V.R.height(o.x, o.y), hid = !mark && !c.under && (o.k < 0 || V.hidden(o.x, o.y, Math.max(o.z, o.k < 0 ? g : o.z))), top = o.t === 'n' && (sel.has(o.i) || cur === o.i); let [X, Y] = o.p; const free = !o.u;
    if (!mark && o.k < 0 && !c.under) { const q = P2(o.x, o.y, g); if (q) { [X, Y] = q; } if (V.hidden(o.x, o.y, g) && !top) o.a *= .3; } // sous terre : posé en pointillé à la surface
    else if (hid && !top) o.a *= .22;
    if (!mark && Math.abs(o.z - g) > 6 && (o.k > 0 || c.under && o.k < 0) && V.scale(c.d) > .3) { const q = P2(o.x, o.y, g); if (q) { cx.globalAlpha = o.a; cx.setLineDash(o.k < 0 ? [4, 4] : []); cx.beginPath(); cx.moveTo(q[0], q[1]); cx.lineTo(X, Y); cx.lineWidth = 2; cx.strokeStyle = '#26282c'; cx.stroke(); cx.setLineDash([]); } }
    const seen = o.a > .15; if (!free && !mark) o.a *= .5; cx.globalAlpha = o.a; const dim = mark && markK && KEY(NODES[o.i]) !== markK; if (dim) { cx.globalAlpha = .16; o.r *= .62; } else if (mark && markK) o.r *= 1.25; const hd = o.r * dpr > 50 ? 2 : 1; cx.drawImage(o.t === 'n' ? sprite(NODES[o.i][0], PC[NODES[o.i][1]], o.r >= 13 ? NODES[o.i][1] + 1 : 0, hd) : W.has(o.t) ? W.sprite(o.t, spr, paint, hd) : sprite(o.t, '#fff', 0, hd), X - o.r, Y - o.r, o.r * 2, o.r * 2);
    if (o.k < 0 && !mark) { cx.beginPath(); cx.arc(X, Y, o.r + 2, 0, 7); cx.setLineDash([3, 3]); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke(); cx.setLineDash([]); }
    if (!free && seen && !dim) { const q = Math.max(6, o.r * .5), x = X + o.r * .68, y = Y + o.r * .62; cx.globalAlpha = Math.min(1, o.a * 2); cx.beginPath(); cx.arc(x, y, q, 0, 7); cx.fillStyle = '#1f8a45'; cx.fill(); cx.lineWidth = q * .2; cx.strokeStyle = '#fff'; cx.stroke(); cx.beginPath(); cx.moveTo(x - q * .45, y + q * .03); cx.lineTo(x - q * .1, y + q * .38); cx.lineTo(x + q * .48, y - q * .33); cx.lineWidth = q * .32; cx.lineCap = cx.lineJoin = 'round'; cx.stroke(); cx.lineCap = 'butt'; } // déjà pris : coche verte
    if (seen && !dim) hits.push([o, X, Y]); o.X = X; o.Y = Y;
  }
  cx.globalAlpha = 1; const ring = (i, col, l) => { const o = L.find(o => o.t === 'n' && o.i === i); if (!o) return; cx.beginPath(); cx.arc(o.X, o.Y, o.r + 4, 0, 7); cx.lineWidth = l; cx.strokeStyle = col; cx.stroke(); };
  if (!mark) for (const i of M.sel) { ring(i, '#fff', 6); ring(i, '#1b6ec2', 4); } if (cur >= 0) for (const i of group(cur)) { ring(i, '#fff', 6); ring(i, '#f59331', 4); }
  if (fsel) { const o = L.find(o => o.t === fsel[0] && o.i === fsel[1]); if (o?.X) { cx.beginPath(); cx.arc(o.X, o.Y, o.r + 4, 0, 7); cx.lineWidth = 6; cx.strokeStyle = '#fff'; cx.stroke(); cx.lineWidth = 4; cx.strokeStyle = '#f59331'; cx.stroke(); } }
  if (!mark && M.zones !== false && c.d > 900) { cx.textAlign = 'center'; cx.textBaseline = 'middle'; const z = Math.max(12, Math.min(19, sc() * 230)), put = [], [al, , ar] = area(true), pin = S.me.base && P2(...S.me.base, V.R.height(...S.me.base)); cx.font = `700 ${z}px "Saira Semi Condensed",sans-serif`; cx.lineJoin = 'round'; BIOMES.forEach((b, i) => { const [x, y] = V.Z.mid[i], hi = i === zone || i === hov, p = P2(x, y, V.R.height(x, y)); if (!p) return; const tw = cx.measureText(bname(b)).width / 2 + 4; if (p[0] > al && p[0] < ar + 60) p[0] = Math.max(al + tw, Math.min(w - tw, p[0])); if (pin && Math.abs(p[0] - pin[0]) < tw + baseH() * .42 && p[1] > pin[1] - baseH() - z * .6 && p[1] < pin[1] + z * .7) p[1] = p[1] > pin[1] - baseH() * .65 ? pin[1] + z * .85 : pin[1] - baseH() - z * .6; /* le repère de la base ne cache pas le nom */ if (!hi && put.some(q => Math.abs(q[0] - p[0]) < q[2] + tw && Math.abs(q[1] - p[1]) < z * 1.1)) return; put.push([p[0], p[1], tw]); cx.globalAlpha = hi ? 1 : 1 - (V.off ? .08 : .28) * Math.max(0, Math.min(1, (c.d - 2600) / 2600)); cx.lineWidth = 4; cx.strokeStyle = '#26282cdd'; cx.fillStyle = i === zone ? '#ffd9a8' : '#fff'; cx.strokeText(bname(b), p[0], p[1]); cx.fillText(bname(b), p[0], p[1]); hits.push([{ zone: i, r: tw }, p[0], p[1], z * .7]); }); cx.globalAlpha = 1; }
  if (S.me.base) { const [x, y] = S.me.base, p = P2(x, y, V.R.height(x, y)); if (p) { const h = baseH(), k = h / 84; cx.fillStyle = '#0005'; cx.beginPath(); cx.ellipse(p[0], p[1], 11 * k, 4.5 * k, 0, 0, 7); cx.fill(); if (basePin().complete) cx.drawImage(basePin(), p[0] - 34 * k, p[1] - 81 * k, 68 * k, h); } }
  if (route?.a) { const e = route.b || route.a, N = 40, pt = []; for (let k = 0; k <= N; k++) { const x = route.a[0] + (e[0] - route.a[0]) * k / N, y = route.a[1] + (e[1] - route.a[1]) * k / N, p = P2(x, y, V.R.height(x, y) + 3); if (p) pt.push(p); } cx.lineCap = cx.lineJoin = 'round'; for (const [col, l] of [['#26282c', 8], ['#f59331', 4]]) { cx.beginPath(); pt.forEach((p, k) => cx[k ? 'lineTo' : 'moveTo'](p[0], p[1])); cx.lineWidth = l; cx.strokeStyle = col; cx.stroke(); } for (const p of [pt[0], pt[pt.length - 1]]) if (p) { cx.beginPath(); cx.arc(p[0], p[1], 8, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = '#26282c'; cx.stroke(); } }
  $('#mnorth svg').style.transform = `rotate(${c.yaw}rad)`; $('#mnorth').hidden = touch && Math.abs(Math.sin(c.yaw / 2)) < .005; const flat = c.tilt > 1.45; $('#mtilt').textContent = flat ? '3D' : '2D'; $('#mtilt').hidden = $('#munder').hidden = !three(); $('#mhome').hidden = !S.me.base; $('#munder').classList.toggle('on', c.under); if ($('#munder').dataset.l !== LANG + c.under) { $('#munder').dataset.l = LANG + c.under; $('#munder').innerHTML = c.under ? _`Surface` : _`Sous terre`; for (const [k, t] of [['mhome', _`Aller à ma base`], ['mnorth', _`Remettre le nord en haut`], ['mall', _`Voir toute la carte`], ['min', _`Rapprocher`], ['mout', _`Éloigner`]]) { const b = $('#' + k); b.title = t; b.setAttribute('aria-label', t); } $('#mc').setAttribute('aria-label', _`Carte`); }
}

// ---- Légende ----
const CNT = {}; NODES.forEach(n => (CNT[KEY(n)] ||= [0, 0, 0])[n[1]]++);
const GRP = { ore: KINDS.slice(0, 10), fluid: KINDS.slice(10) }, same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
// Vues toutes prêtes : [id, nom, ressources montrées, objets montrés]
const PRE = () => [['all', _`Toutes les ressources`, KINDS, []], ['start', _`Débuter`, ['OreIron', 'OreCopper', 'Stone', 'Coal'], []], ['oil', _`Pétrole`, ['LiquidOil', 'LiquidOil*', 'Water*'], []], ['pow', _`Énergie`, ['Coal', 'LiquidOil', 'LiquidOil*', 'OreUranium', 'Geyser'], []], ['late', _`Fin du jeu`, ['OreBauxite', 'OreUranium', 'SAM', 'NitrogenGas'], []], ['crash', _`Carcasses de vaisseaux`, [], ['hardDrive']], ['explo', _`Exploration`, [], Object.keys(FIND)], ['dep', _`Petits gisements`, [], W.DEP], ['mob', _`Créatures`, [], W.MOB], ['none', _`Rien`, [], []]];
const three_ = () => V && three();
function drawLegend() {
  const on = k => !M.hide.includes(k), y = $('#leg').scrollTop;
  // Groupes repliables avec compteur, et vues toutes prêtes.
  const open = M.open ||= { ore: 1, fluid: 1, find: 0 }, row = (k, act, o, lab, n, solo) => `<div class="lg${o ? ' on' : ''}"><button data-act="${act}" data-v="${k}" aria-pressed="${o}"><i class="cb"></i><span class="pic">${icn(k)}</span><span>${esc(lab)}<small>${n}</small></span></button>${solo ? `<button class="solo" data-act="${solo === 1 ? 'm-solo' : solo}" data-v="${k}">${_`Seule`}</button>` : ''}</div>`;
  const grp = (id, t, L, isOn, f) => { const n = L.filter(isOn).length; return `<section class="lgg"><header><button data-act="m-fold" data-v="${id}" aria-expanded="${!!open[id]}"><i class="ar">${open[id] ? '−' : '+'}</i><b>${t}</b><small>${n}/${L.length}</small></button><button class="solo" data-act="m-grp" data-v="${id}" data-on="${n < L.length ? 1 : 0}">${n < L.length ? _`Tout` : _`Aucun`}</button></header>${open[id] ? L.map(f).join('') : ''}</section>`; }, res = k => row(k, 'm-tog', on(k), kname(k), CNT[k].reduce((a, b) => a + b), 1), fon = f => M.finds.includes(f), wrow = f => row(f, 'm-find', fon(f), fname(f), gotN(f) ? `${gotN(f)}/${W.n(f)}` : nf(W.n(f)), 'w-solo');
  $('#leg').innerHTML = `<header><h2>${_`Légende`}</h2><button class="x" data-act="m-leg" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
  <div class="prs">${PRE().map(([id, t, k, f]) => `<button data-act="m-pre" data-v="${id}" class="${same(KINDS.filter(on), k) && same(M.finds, f) ? 'on' : ''}">${t}</button>`).join('')}</div>
  ${grp('ore', _`Minerais`, GRP.ore, on, res)}${grp('fluid', _`Fluides et énergie`, GRP.fluid, on, res)}${grp('find', _`À ramasser`, Object.keys(FIND), fon, f => row(f, 'm-find', fon(f), fname(f), gotN(f) ? `${gotN(f)}/${FINDS[f].length}` : FINDS[f].length))}${grp('dep', _`Petits gisements`, W.DEP, fon, wrow)}${grp('mob', _`Créatures`, W.MOB, fon, f => (f === W.MOB[0] ? `<h4>${_`Hostiles`}</h4>` : f === W.MOB.find(x => !W.foe(x)) ? `<h4>${_`Paisibles`}</h4>` : '') + wrow(f))}${grp('haz', _`Dangers fixes`, W.HAZ, fon, wrow)}
  <h3>${_`Taille des icônes`}</h3><label class="rng"><i></i><input id="m-ico" type="range" min="55" max="145" step="5" value="${M.ico2 ?? 100}" aria-label="${_`Taille des icônes`}"><i class="g"></i></label>
  <h3>${_`Pureté`} ${inf('pur')}</h3>${[2, 1, 0].map(p => `<div class="lg${M.pur[p] ? ' on' : ''}"><button data-act="m-pur" data-v="${p}" aria-pressed="${!!M.pur[p]}"><i class="cb"></i><span class="dt" style="--c:${PC[p]}">${'<i></i>'.repeat(p + 1)}</span><span>${pname(p)}</span></button></div>`).join('')}
  <button class="sw${M.free ? ' on' : ''}" data-act="m-free" aria-pressed="${!!M.free}"><span>${_`Masquer ce qui est déjà pris`}<small>${_`Filons exploités et objets récupérés`}</small></span></button>
  <h3>${_`Ma base`}</h3><button class="bt wide" style="margin:0" data-act="m-place">${S.me.base ? _`Changer l’emplacement de ma base` : _`Placer ma base`}</button>
  <h3>${_`Relief et biomes`} ${inf('relief')}</h3><div class="lg${M.zones !== false ? ' on' : ''}"><button data-act="m-zones" aria-pressed="${M.zones !== false}"><i class="cb"></i><span>${_`Noms et frontières des biomes`}</span></button></div>${V?.gl ? `<button class="sw${M.three ? ' on' : ''}" data-act="m-three" aria-pressed="${!!M.three}"><span>${_`Relief en 3D`}<small>${_`Pour incliner la carte et regarder sous terre. Les montagnes sont estimées.`}</small></span></button>` : ''}${three_() ? `<div class="fld">${_`Hauteur du relief`}${seg('m-ex', [[1, _`Réelle`], [2, '×2'], [3, '×3']], cam().ex)}</div>` : ''}
  ${artFixed() ? '' : `<h3>${_`Fond de carte`}</h3>${[...(hasGame() ? [['off', _`Carte officielle`, _`Image du jeu, © Coffee Stain Studios`]] : []), ['draw', _`Carte dessinée`, _`Relief estimé, une couleur par biome`], ...(own ? [['own', _`Mon image`, _`Gardée sur cet appareil`]] : [])].map(([v, t, d]) => `<div class="lg rb${bgMode() === v ? ' on' : ''}"><button data-act="m-bg" data-v="${v}" aria-pressed="${bgMode() === v}"><i class="cb"></i><span>${t}<small>${d}</small></span></button></div>`).join('')}`}${bgKo && bgMode() === 'off' && V && !V.off && !small ? `<p class="nt">${_`L’image officielle n’a pas pu être chargée. La carte dessinée la remplace.`}</p>` : ''}
  ${artFixed() ? '' : `<label class="bt pk2">${own ? _`Changer mon image` : _`Utiliser mon image`}<input type="file" id="mapbg" accept="image/*" hidden></label>${own ? `<button class="bt" data-act="m-nobg" style="width:100%;margin-top:8px">${_`Supprimer mon image`}</button>` : `<p class="nt">${_`Une image carrée de la carte du jeu, posée sur le relief.`}</p>`}`}
  <button class="bt wide" data-act="m-hide" style="margin-top:18px">${_`Masquer la carte`}</button>`;
  $('#leg').scrollTop = y; $('#leg').hidden = mark || !legend; $('#legb').hidden = mark || !!legend; $('#legb').textContent = _`Légende et filtres`; page.classList.toggle('lgo', !mark && !!legend); drawFlt(); sheetH();
}
// Ce que les filtres cachent, rappelé sur la carte.
function drawFlt() {
  const on = KINDS.filter(k => !M.hide.includes(k)), pu = [2, 1, 0].filter(p => !M.pur[p]).map(pname), set = PRE().some(p => same(on, p[2])), T = [], f = $('#mflt');
  if (pu.length) T.push(_`Pureté masquée : ${pu.join(', ')}`); if (!set) T.push(on.length < 3 ? _`Ressources affichées : ${on.map(kname).join(', ')}` : _`Ressources masquées : ${KINDS.length - on.length}`); if (M.free) T.push(_`Déjà pris : masqué`);
  f.hidden = !T.length; f.innerHTML = T.length ? `<span>${T.map(esc).join(' · ')}</span><button data-act="m-clr">${_`Tout afficher`}</button>` : '';
}
// Hauteur du panneau du bas (écran debout) : les boutons de la carte se posent au-dessus.
const sheetH = () => page.style.setProperty('--bs', (legend ? $('#leg').offsetHeight : $('#mcard').hidden ? 0 : $('#mcard').offsetHeight + 8) + 'px'); { const o = new ResizeObserver(sheetH); o.observe($('#leg')); o.observe($('#mcard')); }
// ---- Fiche ----
const LV = () => [_`Très faible`, _`Faible`, _`Moyen`, _`Élevé`, _`Très élevé`];
function zoneCard(i) {
  const b = BIOMES[i], c = {}, wi = W.zone(i, zoneOf, V.off ? 'off' : 'draw'); NODES.forEach(n => { if (zoneOf(n[2], n[3]) === i) (c[KEY(n)] ||= [0, 0, 0])[n[1]]++; }); let top = -1e9, low = 1e9; for (let k = 0; k < V.Z.B.length; k += 3) if (V.Z.B[k] === i) { top = Math.max(top, V.R.H[k]); low = Math.min(low, V.R.H[k]); }
  const bar = (l, v, bad) => `<div class="lvl"><span>${l}</span><i>${[0, 1, 2, 3, 4].map(k => `<u class="${k <= v ? bad && v > 2 ? 'bad' : 'on' : ''}"></u>`).join('')}</i><b>${LV()[v]}</b></div>`, got = Object.keys(FIND).map(f => [f, FINDS[f].filter(p => zoneOf(p[0], p[1]) === i).length]).filter(e => e[1]);
  return `<div class="hd"><span class="pic" style="background:${b.c};border-radius:50%"></span><div><h2>${esc(bname(b))}</h2><p>${_`Biome`} · ${_`de ${nf(Math.round(low))} à ${nf(Math.round(top))} m d’altitude`}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="zd">${tr(b.d)}</p>${bar(_`Danger`, b.foe, true)}${bar(_`Terrain difficile`, b.hard)}${bar(_`Plantes à brûler`, b.bio)}
  ${wi[0]}
  <h3>${_`Ressources`}</h3><div class="mini">${Object.entries(c).sort((p, q) => q[1][0] + q[1][1] + q[1][2] - p[1][0] - p[1][1] - p[1][2]).map(([k, v]) => `<button data-act="m-solo" data-v="${k}">${icn(k)}<span><b>${v[0] + v[1] + v[2]}</b> ${esc(kname(k))}${v[2] ? `<small>${v[2] > 1 ? _`dont ${v[2]} purs` : _`dont 1 pur`}</small>` : ''}</span></button>`).join('')}</div>
  <h3>${_`À ramasser`}</h3><div class="mini">${got.map(([f, n]) => `<button data-act="m-find" data-v="${f}">${icn(f)}<span><b>${n}</b> ${esc(fname(f))}</span></button>`).join('')}</div>${wi[1]}${wi[2]}`;
}
function sums() { const o = {}; for (const i of M.sel) if (NODES[i]) o[NODES[i][0]] = (o[NODES[i][0]] || 0) + out(i); return o; }
function drawCard() {
  const c = $('#mcard'), t = $('#mtop'), o = sums(), any = M.sel.length;
  if (mark) { t.hidden = false; c.hidden = true; page.classList.remove('crd'); t.innerHTML = `<b>${_`Marquer mes filons`}</b><p>${marked || _`Touchez chaque filon que vous exploitez dans le jeu. Choisissez une ressource pour la mettre en évidence.`}</p><div class="mkl" role="group">${KINDS.map(k => { const H = [...heads].filter(i => KEY(NODES[i]) === k), n = H.filter(i => M.used.includes(i)).length; return `<button data-act="m-mk" data-v="${k}" class="${markK === k ? 'on' : ''}" aria-pressed="${markK === k}"><span class="pic">${icn(k)}</span><span>${esc(kname(k))}<small>${n}/${H.length}</small></span></button>`; }).join('')}</div><span class="mkn">${_`${markN()} marqués sur ${heads.size}`}</span><button class="cta" data-act="m-done">${_`Terminé`}</button>`; return sheetH(); }
  t.hidden = !(placing || route || any && cur < 0 && (roomy() || !legend && !fsel && zone < 0)); // petit écran : la sélection cède la place à la fiche et à la légende
  if (placing) t.innerHTML = `<b>${_`Où est ta base ?`}</b><p>${_`Touche l’endroit sur la carte. Zoome pour être plus précis.`}</p><button class="bt" data-act="m-noplace">${_`Fermer`}</button>`;
  else if (route) t.innerHTML = !route.a ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche le point de départ.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : !route.b ? `<b>${_`Mesurer un trajet`}</b><p>${_`Touche maintenant l’arrivée.`}</p><button class="bt" data-act="m-stop">${_`Arrêter`}</button>` : `<b>${_`${nf(route.d)} m à vol d’oiseau`}</b><p>${_`Dénivelé : ${nf(route.up || 0)} m`}</p><button class="cta" data-act="m-haul">${_`Calculer le transport`}</button><button class="bt" data-act="m-measure">${_`Recommencer`}</button><button class="bt" data-act="m-stop">${_`Fermer`}</button>`;
  else if (any) t.innerHTML = `<b>${_`Ma sélection (${any})`}</b><div class="mini">${Object.entries(o).map(([i, q]) => `<span>${icn(i)}<span><b>${q1(i, q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>${Object.keys(o).some(i => i !== 'Geyser') ? `<button class="cta" data-act="m-calc">${_`Bâtir une usine avec ça`}</button>` : ''}<button class="bt" data-act="m-clear">${_`Vider`}</button>`;
  c.hidden = cur < 0 && zone < 0 && !fsel || !!route; page.classList.toggle('crd', !c.hidden); if (cur < 0) { if (fsel) c.innerHTML = findCard(fsel); else if (zone >= 0) c.innerHTML = zoneCard(zone); return sheetH(); }
  const n = NODES[cur], g = group(cur), r = n[0], tot = g.reduce((s, i) => s + rate(i), 0), inS = g.every(i => M.sel.includes(i)), inU = g.every(i => M.used.includes(i)), well = n[5] >= 0, ore = !well && !fluid2(r), cap = capOf(cur);
  const own_ = inU && !['Geyser', 'Water'].includes(r) && entry(cur), top = own_ ? g.reduce((s, i) => s + rate(i, own_.mk, own_.c), 0) : tot;
  c.innerHTML = `<div class="hd"><span class="pic">${icn(r)}</span><div><h2>${esc(kname(KEY(n)))}</h2><p>${well ? _`${g.length} sorties sur un pressuriseur` : pname(n[1])} · ${_`altitude ${nf(n[4])} m`}${V.R.kind('n', cur) < 0 ? ' · ' + _`probablement sous terre` : ''}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="n"><b>${q1(r, top)}</b>${r === 'Geyser' ? ' ' + _`en moyenne` : ''}</p>${top > cap + .01 ? `<p class="wr">${ore ? _`Ton convoyeur Mk.${S.set.belt + 1} est limité à ${cap}/min.` : _`Ton tuyau Mk.${S.set.pipe + 1} est limité à ${cap} m³/min.`}</p>` : ''}
  ${r === 'Geyser' ? '' : own_ ? useBox(headOf(cur), own_, r, ore) : `<div class="ctl">${ore ? `<div class="fld">${_`Foreuse`} ${inf('mk')}${seg('s-mk', [1, 2, 3].map(v => [v, 'Mk.' + v]), S.set.mk, v => 'b:MinerMk' + v)}</div>` : ''}<label for="x-clk" class="fld">${_`Cadence (%)`} ${inf('clock')}${stepper('x-clk', plain(M.clock), _`Cadence`)}</label></div>`}
  <div class="bts"><button class="bt" data-act="m-go">${_`Voir de près`}</button><button class="bt${inS ? ' on' : ''}" data-act="m-sel">${inS ? _`Dans ma sélection` : _`Ajouter à ma sélection`}</button><button class="bt${inU ? ' on' : ''}" data-act="m-used">${inU ? _`Déjà exploité` : _`Marquer exploité`}</button>${r === 'Geyser' ? '' : `<button class="bt${App.lkc('i:' + r)}" data-act="m-one"${App.lka('i:' + r)}>${_`Bâtir une usine ici`}</button><button class="bt" data-act="m-from">${_`Mesurer un trajet d’ici`}</button>`}</div>`; sheetH();
}
// Fiche d'un filon exploité : sa foreuse, sa cadence, et qui en prend combien
function useBox(h, e, r, ore) {
  const U = App.digs.hosts(r), p = U.find(x => x.p.id === e.p), cap_ = capN(h, e), u = unit(r), F = App.digs.pool(), out_ = App.digs.takers('node_' + h), sel = `<label class="fld" style="margin-top:10px">${_`Qui s’en sert ?`}<select class="txt" id="m-np"><option value="">${_`Je l’indique moi-même`}</option>${U.map(x => `<option value="${x.p.id}"${x.p.id === e.p ? ' selected' : ''}>${esc(x.p.name)}</option>`).join('')}</select></label>`;
  const free = p ? Math.max(0, F[p.p.id]?.[r] || 0) : Math.max(0, F['node_' + h]?.[r] || 0), keep = `<b>${nf(free)}${u}</b>`;
  return `<div class="ctl">${ore ? `<div class="fld">${_`Foreuse`} ${inf('mk')}${seg('m-nk', [1, 2, 3].map(v => [v, 'Mk.' + v]), e.mk)}</div>` : ''}<label for="x-nc" class="fld">${_`Cadence (%)`} ${inf('clock')}${stepper('x-nc', plain(e.c), _`Cadence`)}</label></div>${sel}${p ? `<div class="mnb"><p>${_`Suivi automatique : « ${esc(p.p.name)} » en prend ${nf(p.used)}${u}.`} ${free > .05 ? _`Il reste ${keep}, que je proposerai à vos prochaines usines.` : _`Il ne reste rien.`}</p></div>`
    : `<label for="x-nq" class="fld" style="margin-top:10px">${_`Débit déjà pris`}${u}${stepper('x-nq', e.q === undefined ? '' : plain(e.q), _`Débit déjà pris`)}</label><div class="row qk"><button data-act="m-nq" data-v="0">${_`Rien`}</button><button data-act="m-nq" data-v="all">${_`Tout`}</button></div><p class="nt">${e.q === undefined ? _`Indiquez ce que vous en prenez déjà : je proposerai le reste à vos prochaines usines.` : free > .05 ? _`Il reste ${keep}, que je proposerai à vos prochaines usines.` : _`Il ne reste rien.`}</p>`}${out_.length ? `<p class="nt">${_`Alimente aussi : ${out_.map(([q, v]) => `« ${esc(q.name)} » (${nf(v)}${u})`).join(', ')}.`}</p>` : ''}`;
}
App.nodeField = (id, v) => { if (cur < 0) return; const e = entry(cur); if (id === 'x-nc') { if (v >= 1) e.c = Math.min(250, v); } else e.q = v >= 0 ? Math.min(capN(headOf(cur), e), v) : undefined; App.digs.check(); re(); };
document.addEventListener('change', e => { if (e.target.id !== 'm-np' || cur < 0) return; const x = entry(cur); x.p = e.target.value; delete x.q; App.digs.check(); re(); });
const fluid2 = r => r === 'Geyser' || fluid(r);
// La carte dévoile tout : on demande d'abord. S.me.map : 1 montrée, 0 cachée, absent = pas encore décidé.
App.spoil = () => _`La carte révèle toutes les ressources, les biomes et les objets cachés. Pour un nouveau pionnier, la découverte fait partie du contrat : sa consultation est déconseillée.`;
const cover = () => {
  const c = $('#mspoil'), hid = S.me.map === 0; c.hidden = S.me.map === 1; page.classList.toggle('spoil', !c.hidden); if (c.hidden) return false;
  c.innerHTML = `<div><svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.500 6.300A9.600 9.600 0 0 1 12 6c5 0 8.500 4 9.500 6a14 14 0 0 1-3 3.700M6.500 7.700A13.500 13.500 0 0 0 2.500 12c1 2 4.500 6 9.500 6a9.500 9.500 0 0 0 4-.900M9.900 9.900a3 3 0 0 0 4.200 4.200"/></svg><h1>${hid ? _`Carte masquée` : _`Avertissement`}</h1><p>${hid ? _`Elle reste masquée pour préserver la découverte. Cette décision se modifie ici ou dans les Réglages.` : App.spoil()}</p><div class="bts">${hid ? '' : `<button class="bt" data-act="m-hide">${_`Garder la surprise`}</button>`}<button class="${hid ? 'bt' : 'cta'}" data-act="m-show">${_`Montrer la carte`}</button></div></div>`; return true;
};
App.show.map = () => {
  if (cover()) return; preBg();
  if (legend === null) { if (mark) legWas = roomy(); else legend = roomy(); } if (mark) legend = false; if (cur >= NODES.length) cur = -1;
  if (!V) { page.classList.add('wait'); return void setTimeout(() => { if (V) return; V = View3D(gc); V.redraw = paint; V.lost = () => { bgS = ''; big = 0; syncBg(); }; setMode(); Promise.race([syncBg(), new Promise(f => setTimeout(f, 700))]).then(() => { page.classList.remove('wait'); App.show.map(); }); }, 30); } if (page.classList.contains('wait')) return; syncBg();
  drawLegend(); drawCard(); size(); if (!ready && cv.clientWidth) { ready = true; home(); if (due) settle(); } paint();
};
// Tablette tournée : debout, la légende couvrirait la carte, elle se replie puis revient ; la vue d'ensemble reste d'ensemble.
let wide = roomy(), put = false;
addEventListener('resize', () => { if (S.view !== 'map' || !V || page.classList.contains('wait') || S.me.map !== 1) return; const w = roomy(); if (w !== wide) { wide = w; if (!w && legend) { put = true; legend = false; drawLegend(); } else if (w && put && !legend) { legend = true; drawLegend(); } if (w) put = false; } size(); if (cur >= 0 || zone >= 0 || fsel) keepIn(); else if (full && !pts.size) Object.assign(cam(), whole()); paint(); });
const re = () => { local(); App.show.map(); };

// ---- Gestes ----
const pts = new Map(); let from = null, moved = false, two = null, grab = null, orbit = false;
// garde sous le doigt le point du sol qu'on a saisi
const pin = (g, x, y) => { V.limit(); const q = V.plane(x, y); if (!q || !g) return; const dx = g[0] - q[0], dy = g[1] - q[1], n = Math.hypot(dx, dy), m = cam().d * .6; const k = n > m ? m / n : 1; cam().x += dx * k; cam().y += dy * k; cam().focus = undefined; V.limit(); };
const zoom = (k, x, y) => { full = false; const g = V.plane(x, y); cam().d /= k; V.limit(); pin(g, x, y); paint(); };
let fly = 0, goal = null; const halt = () => { cancelAnimationFrame(fly); goal = null; }; function glide(to, ms = 420) { cancelAnimationFrame(fly); goal = to; full = false; const c = cam(), a = {}, t0 = performance.now(); for (const k in to) a[k] = c[k]; if ('yaw' in to) to.yaw = a.yaw + Math.atan2(Math.sin(to.yaw - a.yaw), Math.cos(to.yaw - a.yaw)); const st = t => { const q = Math.min(1, (t - t0) / ms), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; for (const k in to) c[k] = a[k] + (to[k] - a[k]) * e; V.limit(); paint(); if (q < 1) fly = requestAnimationFrame(st); else goal = null; }; fly = requestAnimationFrame(st); }
cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const pair = () => { const [a, b] = [...pts.values()]; return { a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
cv.addEventListener('pointerdown', e => { if (!V) return; halt(); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) { from = at(e); moved = false; orbit = e.button === 2 || e.ctrlKey || e.shiftKey; grab = V.plane(...from); } else { moved = true; if (pts.size === 2) two = { ...pair(), s: pair(), mode: '' }; } });
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const [x, y] = at(e); if (!moved && Math.hypot(x - from[0], y - from[1]) < 7) return; moved = true; full = false; pts.set(e.pointerId, [x, y]); const c = cam();
  if (pts.size === 1) { if (orbit) { c.yaw -= (x - p[0]) * .006; if (V.gl) c.tilt += (y - p[1]) * .005; V.limit(); } else pin(grab, x, y); return paint(); }
  if (pts.size !== 2 || !two) return; const q = pair(), s = two.s, da = Math.atan2(Math.sin(q.w - s.w), Math.cos(q.w - s.w));
  if (!two.mode) { const u = q.a[1] - s.a[1], v = q.b[1] - s.b[1]; if (three() && Math.min(Math.abs(u), Math.abs(v)) > 9 && u * v > 0 && Math.abs(q.d - s.d) < 18 && Math.abs(da) < .24) two.mode = 'tilt'; else if (Math.abs(q.d - s.d) > 14 || Math.hypot(q.x - s.x, q.y - s.y) > 26) two.mode = 'free'; else return; }
  if (two.mode === 'tilt') { c.tilt += (q.y - two.y) * .007; V.limit(); }
  else { /* deux doigts : zoomer et déplacer, jamais tourner */ const g = V.plane(two.x, two.y); c.d *= two.d / q.d; pin(g, q.x, q.y); }
  Object.assign(two, q); paint();
});
const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { two = null; if (pts.size === 1) grab = V.plane(...[...pts.values()][0]); return; } if (moved || e.type !== 'pointerup' || orbit) return; tap(...at(e)); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (V) halt(), zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...at(e)); }, { passive: false });
cv.addEventListener('keydown', e => { if (!V) return; const c = cam(), s = c.d * .08, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key], a = Math.cos(c.yaw), b = Math.sin(c.yaw); if (m) { c.x += m[0] * a + m[1] * b; c.y += -m[0] * b + m[1] * a; c.focus = undefined; } else if (e.key === 'q' || e.key === 'e') c.yaw += e.key === 'q' ? .12 : -.12; else if ((e.key === 'r' || e.key === 'f') && V.gl) c.tilt += e.key === 'r' ? .08 : -.08; else if (e.key === '+' || e.key === '=') c.d /= 1.2; else if (e.key === '-') c.d *= 1.2; else return; e.preventDefault(); halt(); V.limit(); paint(); });
// Boutons + et − : des appuis rapides s'additionnent, car on part de l'arrivée prévue et non de la position du moment.
const zoomBy = k => { const g = { ...goal }, d = Math.max(90, Math.min(26000, (g.d ?? cam().d) * k)), m = mid(), q = probe(g, () => V.plane(...m)), z = cam().z; glide(q && three() && cam().tilt < 1.45 ? { ...g, d } : q ? { ...g, ...lookAt(q[0], q[1], { ...g, d }, m) } : { ...g, d }, 260); };
// Base du joueur, et filons libres les plus proches pour couvrir un besoin.
// Toute la carte à 100 %, avec la foreuse Mk.3 : la seule limite du calculateur. Pas l'eau : les lacs ne s'épuisent pas.
let wmax = null; App.worldMax = () => { if (wmax) return wmax; const mk = S.set.mk; S.set.mk = 3; wmax = Object.fromEntries(Object.entries(App.world()).filter(([i]) => i !== 'Water').map(([i, e]) => [i, e.max])); S.set.mk = mk; return wmax; };
App.world = () => { const o = {}, c = M.clock; M.clock = 100; NODES.forEach((n, i) => { if (n[0] === 'Geyser') return; const e = o[n[0]] ||= { max: 0, n: 0, used: 0, un: 0 }; e.max += rate(i); e.n++; if (M.used.includes(i)) { e.un++; e.used += rate(i); } }); M.clock = c; return o; };
App.nearest = item => { const b = S.me.base; if (!b || S.me.map !== 1) return null; let r = null; NODES.forEach((n, i) => { if (n[0] !== item || M.used.includes(i)) return; const d = Math.hypot(n[2] - b[0], n[3] - b[1]); if (!r || d < r.d) r = { i, d, p: n[1] }; }); return r; };
page.addEventListener('input', e => { if (e.target.id === 'm-ico') { M.ico2 = +e.target.value; local(); paint(); } });
let placing = null; App.placeBase = cb => { unmark(); placing = cb || (() => {}); cur = zone = -1; fsel = route = null; if (!roomy()) legend = false; App.go('map'); };
App.near = (item, q) => { const b = S.me.base, used = new Set(M.used), seen = new Set(), L = []; if (!b || S.me.map !== 1) return null; NODES.forEach((n, i) => { if (n[0] !== item || used.has(i) || seen.has(i)) return; const g = group(i); g.forEach(k => seen.add(k)); L.push([Math.hypot(n[2] - b[0], n[3] - b[1]), outs(g)]); }); L.sort((a, b) => a[0] - b[0]); let got = 0, k = 0; while (k < L.length && got < q - .01) got += L[k++][1]; return k ? { d: Math.round(L[k - 1][0]), k, ok: got >= q - .01 } : null; };
// Ce qu'un appui à cet endroit toucherait ; la souris montre à l'avance le biome visé.
const hit = (x, y) => { let best = null, d = 1e9; for (const [o, X, Y, hh] of hits) { const q = o.zone !== undefined ? (Math.abs(X - x) < o.r && Math.abs(Y - y) < hh + 4 ? 18 : 1e9) : Math.hypot(X - x, Y - y); if (q < d && q < Math.max(22, (o.r || 0) + 6)) { d = q; best = o; } } return best; };
App.hov = () => hov; App.mapReady = () => !!V && bgS === 'off' && !page.classList.contains('wait');
const hovAt = (x, y) => { if (placing || route || mark) return -1; const g = V.pick(x, y), b = hit(x, y); if (b?.zone >= 0) return b.zone; return g ? V.Z.biome(g[0], g[1]) : -1; };
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !V || pts.size) return; mpos = at(e); const z = hovAt(...mpos); cv.style.cursor = z >= 0 || hit(...mpos) ? 'pointer' : ''; if (z !== hov) { hov = z; paint(); } });
cv.addEventListener('pointerleave', () => { mpos = null; if (hov >= 0) { hov = -1; if (V) paint(); } });
function tap(x, y) { const f0 = fsel; fsel = null; try { tap_(x, y, f0); } finally { if (f0 && !fsel) { drawCard(); paint(); } } }
function tap_(x, y, f0) { fsel = f0;
  if (placing) { const g = V.pick(x, y); if (!g || V.Z.biome(g[0], g[1]) < 0) return; S.me.base = g.map(Math.round); S.me.start = 'map'; const f = placing; placing = null; re(); toast(_`Ta base est placée. Tu peux la changer dans la légende.`); return void setTimeout(f, 700); }
  const best = hit(x, y); if (mark) { if (best?.t !== 'n') return; const L = group(best.i), n = NODES[best.i], on = !L.every(i => M.used.includes(i)); setUse(best.i, on); marked = `${esc(kname(KEY(n)))}${n[5] < 0 ? ', ' + pname(n[1]).toLowerCase() : ''} : ${on ? _`marqué` : _`enlevé`}`; navigator.vibrate?.(10); local(); const x = $('.mkl')?.scrollLeft; drawCard(); if (x) $('.mkl').scrollLeft = x; return paint(); }
  const g = V.pick(x, y);
  if (route && !route.b) { const n = best?.t === 'n' ? NODES[best.i] : null, p = n ? [n[2], n[3], best.i] : g && [g[0], g[1], -1]; if (!p) return; if (!route.a) route.a = p; else { route.b = p; route.d = Math.max(1, Math.round(Math.hypot(p[0] - route.a[0], p[1] - route.a[1]))); route.up = Math.round(V.R.height(p[0], p[1]) - V.R.height(route.a[0], route.a[1])); } }
  else if (best?.t && best.t !== 'n') { cur = zone = -1; fsel = [best.t, best.i]; if (!roomy()) legend = false; drawLegend(); drawCard(); keepIn(); return paint(); }
  else if (best?.t) { fsel = null; cur = best.i; zone = -1; }
  else { const z = best ? best.zone : g ? V.Z.biome(g[0], g[1]) : -1; if (z < 0 || z === zone) return; fsel = null; cur = -1; zone = z; } // dans le vide ou sur le même biome : la fiche ouverte reste, seul son X la ferme
  if (!roomy() && (cur >= 0 || zone >= 0)) legend = false; drawLegend(); drawCard(); keepIn(); paint();
}
const flip = (a, l, on) => { for (const i of l) { const k = a.indexOf(i); if (on && k < 0) a.push(i); if (!on && k >= 0) a.splice(k, 1); } };
const toCalc = o => { const e = Object.entries(o).filter(([i]) => i !== 'Geyser'), c = S.calc, uses = Object.values(RATE).some(r => !r.alt && c.want in r.netOut); App.setCalc({ mode: 'max', have: e.map(([i, q]) => [i, Math.round(q * 100) / 100]), only: false, gen: '', want: e.length === 1 && !(uses && ok(c.want, e[0])) ? pickFor(e[0][0]) : c.want }); };
const ok = (w, [i, q]) => { const s = solve({ goals: { [w]: 1 }, max: true, have: { [i]: q } }); return s.ok && s.t > 0; };
const pickFor = i => ({ OreIron: 'IronPlate', OreCopper: 'Wire', Stone: 'Cement', Coal: 'SteelIngot', OreGold: 'HighSpeedWire', RawQuartz: 'QuartzCrystal', Sulfur: 'Gunpowder', OreBauxite: 'AluminumPlate', OreUranium: 'NuclearFuelRod', SAM: 'SAMIngot', LiquidOil: 'Plastic', NitrogenGas: 'CoolingSystem', Water: 'SulfuricAcid' })[i];
{ const v = A.view; A.view = d => { unmark(); return v(d); }; } // l'icône Carte de la barre rouvre toujours la carte complète
Object.assign(A, {
  'm-mark': () => { mark = true; marked = markK = ''; legWas = legend; legend = false; cur = zone = -1; fsel = route = placing = null; page.classList.add('mkm'); App.shut(); App.go('map'); if (V && ready) { cam().under = false; glide(whole(), 1); full = true; } }, 'm-mk': d => { markK = markK === d.v ? '' : d.v; const e = $('.mkl'), x = e?.scrollLeft; drawCard(); if ($('.mkl')) $('.mkl').scrollLeft = x; paint(); }, 'm-done': () => { unmark(); App.go('base'); },
  'm-leg': () => { legend = !legend; if (legend && !roomy()) { cur = zone = -1; fsel = null; } drawLegend(); drawCard(); if (full && $('#mcard').hidden) { glide(whole(), 300); full = true; } paint(); }, 'm-in': () => zoomBy(1 / 1.7), 'm-out': () => zoomBy(1.7), 'm-all': () => { cam().focus = undefined; glide(whole(), 700); full = true; },
  'm-free': () => { M.free = !M.free; re(); }, 'm-clr': () => { M.pur = [1, 1, 1]; if (!PRE().some(p => same(KINDS.filter(k => !M.hide.includes(k)), p[2]))) M.hide = []; M.free = false; re(); },
  'm-show': () => { S.me.map = 1; local(); App.show.map(); }, 'm-hide': () => { S.me.map = 0; local(); if (placing) A['m-noplace'](); else App.show.map(); },
  'm-three': () => { M.three = !M.three; setMode(); local(); home(); App.show.map(); }, 'm-home': () => { const [x, y] = S.me.base; cam().focus = undefined; glide(lookAt(x, y, { d: Math.min(cam().d, 2600) }), 700); },
  'm-see': d => { unmark(); const n = NODES[+d.i]; App.go('map'); const f = () => { if (S.view !== 'map') return; if (!V || !ready || S.me.map !== 1) return setTimeout(f, 60); cur = +d.i; zone = -1; fsel = route = placing = null; M.hide = M.hide.filter(k => k !== KEY(n)); M.pur[n[1]] = 1; if (!roomy()) legend = false; re(); cam().focus = n[4]; const g = group(+d.i), c = k => g.reduce((s, i) => s + NODES[i][k], 0) / g.length; glide(lookAt(c(2), c(3), { d: g.length > 1 ? Math.max(260, Math.min(1300, V.scale(1) / 1.74)) : 1300 }), 700); }; f(); }, // un puits : assez près pour séparer ses sorties
  'm-north': () => glide({ yaw: 0 }), 'm-tilt': () => glide({ tilt: cam().tilt > 1.45 ? .75 : Math.PI / 2 }), 'm-under': () => { const c = cam(); c.under = !c.under; if (!c.under) { c.focus = undefined; if (c.tilt < .3) c.tilt = .6; } else { if (cur >= 0) c.focus = NODES[cur][4]; toast(_`Le sol devient transparent. Incline avec deux doigts pour passer dessous.`); } V.limit(); paint(); },
  'm-go': () => { const n = NODES[cur]; if (V.R.kind('n', cur) < 0 && three()) cam().under = true; cam().focus = n[4]; glide(lookAt(n[2], n[3], { d: 420, ...(three() ? { tilt: .62 } : {}) }), 800); },
  'm-ex': d => { M.ex = +d.v; cam().ex = M.ex; cam().z = V.R.height(cam().x, cam().y) * M.ex; re(); }, 'm-zones': () => { M.zones = M.zones === false; if (!M.zones) zone = -1; re(); },
  'm-tog': d => { flip(M.hide, [d.v], !M.hide.includes(d.v)); re(); }, 'm-solo': d => { unmark(); M.hide = KINDS.filter(k => k !== d.v); re(); }, 'm-pre': d => { const [, , k, f] = PRE().find(p => p[0] === d.v); M.hide = KINDS.filter(x => !k.includes(x)); M.finds = [...f]; if (f.length) { const g = d.v === 'dep' || d.v === 'mob' ? d.v : 'find'; for (const x of ['ore', 'fluid', 'find', 'dep', 'mob', 'haz']) M.open[x] = +(x === g); } else if (k.length) M.open.ore = M.open.fluid = 1; re(); }, 'm-fold': d => { M.open[d.v] = M.open[d.v] ? 0 : 1; re(); }, 'm-grp': d => { const own = { find: Object.keys(FIND), dep: W.DEP, mob: W.MOB, haz: W.HAZ }[d.v]; if (own) flip(M.finds, own, !!+d.on); else M.hide = +d.on ? M.hide.filter(k => !GRP[d.v].includes(k)) : [...new Set([...M.hide, ...GRP[d.v]])]; re(); }, 'm-pur': d => { M.pur[d.v] = M.pur[d.v] ? 0 : 1; re(); }, 'm-find': d => { flip(M.finds, [d.v], !M.finds.includes(d.v)); re(); },
  'w-solo': d => { unmark(); M.hide = [...KINDS]; M.finds = [d.v]; re(); }, 'w-see': d => { const on = !M.finds.includes(d.v); flip(M.finds, [d.v], on); if (on) M.open[{ d: 'dep', c: 'mob', h: 'haz' }[d.v[0]]] = 1; const y = $('#mcard').scrollTop; re(); $('#mcard').scrollTop = y; }, 'w-fold': d => { W.fold(d.v); const y = $('#mcard').scrollTop; re(); $('#mcard').scrollTop = y; },
  'm-got': () => { const [f, i] = fsel; M.got ||= {}; flip(M.got[f] ||= [], [i], !gotF(f, i)); re(); }, 'm-gof': () => { const q = FINDS[fsel[0]][fsel[1]]; cam().focus = q[2]; glide(lookAt(q[0], q[1], { d: 420 }), 800); },
  'm-crash': () => { unmark(); M.finds = ['hardDrive']; M.hide = [...KINDS]; (M.open ||= {}).find = 1; local(); placing = route = fsel = null; cur = zone = -1; App.shut(); App.go('map'); },
  'm-close': () => { fsel = null; cur = zone = -1; drawCard(); paint(); }, 'm-sel': () => { const g = group(cur); flip(M.sel, g, !g.every(i => M.sel.includes(i))); cur = -1; re(); }, 'm-used': () => { setUse(cur, !group(cur).every(i => M.used.includes(i))); re(); }, 'm-nk': d => { entry(cur).mk = +d.v; App.digs.check(); re(); }, 'm-nq': d => { const e = entry(cur); e.q = d.v === 'all' ? Math.round(capN(headOf(cur), e) * 100) / 100 : 0; App.digs.check(); re(); }, 'm-clear': () => { M.sel = []; re(); },
  'm-measure': () => { route = {}; cur = zone = -1; if (!roomy()) legend = false; drawLegend(); drawCard(); paint(); }, 'm-place': () => App.placeBase(), 'm-noplace': () => { const f = placing; placing = null; drawCard(); if (!S.me.done) f(); }, 'm-stop': () => { route = null; drawCard(); paint(); }, 'm-from': () => { const n = NODES[cur]; route = { a: [n[2], n[3], cur] }; cur = zone = -1; if (!roomy()) legend = false; drawLegend(); drawCard(); paint(); },
  'm-haul': () => { S.tr.m = route.d; S.tr.by = 'dist'; const i = [route.a[2], route.b[2]].find(k => k >= 0); if (i !== undefined && NODES[i][0] !== 'Geyser') { S.tr.item = NODES[i][0]; S.tr.rate = Math.round(outs(group(i))); } route = null; App.go('transport'); },
  'm-calc': () => toCalc(sums()), 'm-one': () => toCalc({ [NODES[cur][0]]: outs(group(cur)) }),
  'm-bg': d => { S.set.mbg = d.v; re(); },
  'm-nobg': async () => { own = null; if (S.set.mbg === 'own') delete S.set.mbg; delete PICS['map:bg']; re(); await App.idbPut('', 'map:bg'); },
});
const setOwn = u => { if (!u) return; const im = new Image(); im.onload = () => { own = im; bgS = bgS === 'own' ? '?' : bgS; syncBg(); drawLegend(); paint(); }; im.src = u; };
document.addEventListener('change', async e => { if (e.target.id !== 'mapbg' || !e.target.files[0]) return; try { const u = await App.slim(e.target.files[0], 3072, 'image/jpeg'); S.set.mbg = 'own'; local(); setOwn(u); await App.idbPut(u, 'map:bg'); } catch { toast(_`Cette image n’a pas pu être lue.`); } });
App.mapBg = setOwn;
document.fonts?.addEventListener('loadingdone', () => paint()); // les noms étaient dessinés avec la police de secours
// Autre partie : rien de la précédente ne reste ouvert, et la vue repart de zéro.
// Où en est la carte, pour s'y remettre après un rechargement
App.mapAt = s => { if (s === undefined) { if (!V || !ready) return due; const c = cam(), o = {}; for (const k of ['x', 'y', 'z', 'yaw', 'tilt', 'd', 'under']) o[k] = c[k]; return { c: o, cur, fsel, zone, legend }; } due = s; if (V && ready) settle(); };
// Les boutons de la carte n'agissent qu'une fois la carte dessinée
for (const k of ['m-three', 'm-home', 'm-north', 'm-tilt', 'm-under', 'm-go', 'm-ex', 'm-fit', 'm-in', 'm-out']) { const f = A[k]; if (f) A[k] = (...a) => V && f(...a); }
function settle() { const s = due; due = null; if (!s) return; Object.assign(cam(), s.c, touch ? { yaw: 0 } : {}); cur = s.cur < NODES.length ? s.cur : -1; fsel = s.fsel; zone = s.zone; legend = s.legend; drawCard(); re(); }
App.resetMap = () => { cur = zone = -1; fsel = route = placing = legend = null; ready = false; hits = []; halt(); if (V) { cam().under = false; cam().focus = undefined; setMode(); } drawCardOff(); };
const drawCardOff = () => { for (const k of ['#mcard', '#mtop', '#mflt']) $(k).hidden = true; page.classList.remove('crd'); };
}
