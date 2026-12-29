// Interface tactile.
{
const $ = s => document.querySelector(s), CELL = 48, SZ = CELL * W;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = q => { const a = Math.abs(q), d = a >= 100 ? 0 : a >= 10 ? 1 : 2; return (+q).toLocaleString('fr-CA', { maximumFractionDigits: Math.abs(q - Math.round(q)) < .005 ? 0 : d }); };
const mw = q => Math.abs(q) >= 1e4 ? nf(q / 1000) + ' GW' : nf(q) + ' MW';
const num = v => { const n = parseFloat(String(v).replace(/[\s\u00a0]/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- État et sauvegarde ----
const KEY = 'atelier-usine-v1';
const DEF = { plans: [], cur: null, gone: {}, set: { lang: 'fr', belt: 4, pipe: 1, mk: 2, alts: [], lock: true }, calc: { mode: 'max', have: [['LiquidOil', 240]], want: 'Plastic', rate: 60, alts: 'std', burn: false, only: false } };
let S = structuredClone(DEF);
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.plans) S = { ...S, ...o, set: { ...DEF.set, ...o.set }, calc: { ...DEF.calc, ...o.calc } }; } catch {}
let P, C, sel = null, fresh = new Set(), undo = [], redo = [], cloud = null, tSave;
const name = i => i === 'Power' ? 'Électricité' : S.set.lang === 'en' ? ITEMS[i][0] : META[i][0];
const mname = m => MACH[m][S.set.lang === 'en' ? 1 : 0];
const unit = i => i === 'Power' ? ' MW' : fluid(i) ? ' m³/min' : '/min';
const rname = r => RATE[r].gen ? name(Object.keys(RATE[r].in)[0]) : S.set.lang === 'en' || RATE[r].alt ? RATE[r].name : name(Object.keys(RATE[r].out)[0]);
const mine = () => new Set(S.set.alts);
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
function save() { P.t = Date.now(); local(); if (cloud) { clearTimeout(tSave); tSave = setTimeout(() => cloud(P), 1200); } }
const mkPlan = n => ({ id: uid(), name: n, nodes: [], links: [], t: Date.now() });
function openPlan(p) { P = p; S.cur = p.id; sel = null; undo = []; redo = []; local(); render(); fit(); }
const snap = () => JSON.stringify([P.nodes, P.links, P.name]);
const restore = s => { [P.nodes, P.links, P.name] = JSON.parse(s); };
function act(fn) { const s = snap(), r = fn(); if (snap() !== s) { undo.push(s); if (undo.length > 80) undo.shift(); redo = []; save(); } render(); return r; }

// ---- Vue ----
const V = { x: 0, y: 0, s: 1 }, field = $('#field'), world = $('#world');
function view() {
  world.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
  const g = CELL * 2 * V.s; field.style.backgroundSize = `${g}px ${g}px`; field.style.backgroundPosition = `${V.x}px ${V.y}px`;
  world.classList.toggle('far', V.s < .5);
}
const toWorld = (x, y) => [(x - V.x) / V.s, (y - V.y) / V.s];
function zoom(k, x, y) { const s = Math.min(1.6, Math.max(.16, V.s * k)), f = s / V.s; V.x = x - (x - V.x) * f; V.y = y - (y - V.y) * f; V.s = s; view(); }
const bottom = () => innerHeight - ($('#insp').hidden ? $('#dock') : $('#insp')).getBoundingClientRect().top;
function fit() {
  const w = innerWidth, top = 128, h = innerHeight - top - bottom();
  if (!P.nodes.length) { V.s = Math.min(.8, w / 480); V.x = w / 2 - SZ / 2 * V.s; V.y = top + h / 2 - SZ / 2 * V.s; return view(); }
  const xs = P.nodes.map(n => n.x * CELL), ys = P.nodes.map(n => n.y * CELL), x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + SZ + 24, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + SZ + 76;
  V.s = Math.max(.2, Math.min(1, (w - 20) / (x1 - x0), h / (y1 - y0)));
  // sur un petit écran, l'arbre peut passer sous la colonne d'outils : on centre dans la largeur utile s'il y tient
  const room = (x1 - x0) * V.s < w - 76 ? w - 56 : w;
  V.x = (room - (x1 - x0) * V.s) / 2 - x0 * V.s; V.y = top + (h - (y1 - y0) * V.s) / 2 - y0 * V.s; view();
}
function reveal(n) { // garde le bâtiment choisi au-dessus du panneau, et lisible
  if (V.s < .5) zoom(.62 / V.s, (n.x * CELL + SZ / 2) * V.s + V.x, (n.y * CELL + SZ / 2) * V.s + V.y);
  const s = V.s, x = n.x * CELL * s + V.x, y = n.y * CELL * s + V.y, lo = innerHeight - bottom() - SZ * s - 50, hi = 128 + 72 * s;
  if (y > lo) V.y -= y - lo; else if (y < hi) V.y += hi - y;
  if (x < 24) V.x += 24 - x; else if (x + SZ * s > innerWidth - 66) V.x -= x + SZ * s - innerWidth + 66;
  view();
}

// ---- Rendu ----
const sprite = n => n.k === 'r' ? RATE[n.r].m : n.k === 'out' ? 'StorageContainerMk1' : n.k === 'sink' ? 'ResourceSink' : (C.st[n.id]?.ext || extractor(n, S.set.mk))?.m || 'Truck';
const color = i => i === 'Water' ? '#5fb4ea' : META[i][3];
const lanes = (i, q) => Math.max(1, Math.ceil(q / (fluid(i) ? PIPES[S.set.pipe] : BELTS[S.set.belt]) - 1e-3));
function curve(a, b, da, db) {
  const x1 = a.x * CELL + SZ / 2 + da, y1 = a.y * CELL + SZ - 4, x2 = b.x * CELL + SZ / 2 + db, y2 = b.y * CELL + 4, up = y2 < y1 + 30, k = up ? 150 : Math.max(46, (y2 - y1) * .45), sx = up && Math.abs(x1 - x2) < 60 ? 260 : 0;
  const q = [x1, y1, x1 + sx, y1 + k, x2 + sx, y2 - k, x2, y2];
  return { d: `M${q[0]} ${q[1]}C${q.slice(2).join(' ')}`, at: t => [0, 1].map(o => { const u = 1 - t; return u ** 3 * q[o] + 3 * u * u * t * q[2 + o] + 3 * u * t * t * q[4 + o] + t ** 3 * q[6 + o]; }) };
}
function drawLinks() {
  const off = {}, spread = (key, other) => { const g = {}; P.links.forEach(l => (g[l[key]] ||= []).push(l)); for (const k in g) g[k].sort((p, q) => C.N[p[other]].x - C.N[q[other]].x).forEach((l, i, a) => (off[l.id] ||= {})[key] = (i - (a.length - 1) / 2) * Math.min(26, 104 / a.length)); };
  spread('a', 'b'); spread('b', 'a');
  let svg = '', chips = ''; const n = {};
  for (const l of P.links) {
    const q = C.flow[l.id], c = curve(C.N[l.a], C.N[l.b], off[l.id].a, off[l.id].b), fl = fluid(l.i), k = n[l.b] = (n[l.b] || 0) + 1, [x, y] = c.at([.5, .36, .64][k % 3]), ln = lanes(l.i, q);
    svg += `<path d="${c.d}" stroke="${INK}" stroke-width="${fl ? 15 : 17}"/><path d="${c.d}" stroke="${fl ? color(l.i) : '#8a9099'}" stroke-width="${fl ? 10 : 12}"/><path class="flow" d="${c.d}" stroke="${fl ? '#ffffffb0' : tint(color(l.i), .15)}" stroke-width="${fl ? 4 : 9}"/>`;
    chips += `<button class="chip${q < .005 ? ' dry' : ln > 1 ? ' over' : ''}" data-link="${l.id}" style="left:${x}px;top:${y}px" aria-label="${esc(name(l.i))} ${nf(q)}">${icon(l.i)}${nf(q)}${ln > 1 ? ` · ${ln} lignes` : ''}</button>`;
  }
  $('#belts').innerHTML = svg + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips;
  world.classList.toggle('still', P.links.length > 45);
}
function nodeHtml(n) {
  const s = C.st[n.id], main = mainOut(n), gen = n.k === 'r' && RATE[n.r].gen, miss = Object.keys(s.miss), it = gen ? Object.keys(RATE[n.r].in)[0] : main;
  const rate = gen ? mw(-s.mw) : n.k === 'r' ? nf(s.make[main] || 0) + unit(main) : n.k === 'src' ? nf(n.rate) + unit(n.item) : n.k === 'sink' ? nf(s.points) + ' pts/min' : nf(s.got[n.item] || 0) + unit(n.item);
  const lab = gen ? mname(RATE[n.r].m) : n.k === 'sink' ? mname('ResourceSink') : n.k === 'out' ? 'Livraison' : name(main);
  const ct = n.k === 'r' ? n.n : n.k === 'src' && s.ext ? Math.ceil(s.ext.n - 1e-3) : 0;
  const bub = (i, c) => `<button class="bub ${c}" data-bub="${c === 'miss' ? 'in' : 'out'}" data-n="${n.id}" data-i="${i}" aria-label="${c === 'miss' ? 'Il manque' : 'Disponible :'} ${esc(name(i))}">${icon(i)}</button>`;
  const left = Object.keys(s.left);
  return `<div class="node ${n.k}${sel === n.id ? ' sel' : ''}${miss.length ? ' bad' : ''}${n.done ? ' done' : ''}${fresh.has(n.id) ? ' pop' : ''}" data-node="${n.id}" role="button" tabindex="0" aria-label="${esc(lab)} ${rate}" style="left:${n.x * CELL}px;top:${n.y * CELL}px"><div class="sp">${mach(sprite(n))}</div><div class="it">${icon(it)}</div>${ct ? `<div class="ct">×${ct}</div>` : ''}<div class="lb"><span>${esc(lab)}</span><b>${rate.replace(/( ?m³)?\/min$/, '<u>$&</u>')}</b></div>${miss.length ? `<div class="bubs up">${miss.map(i => bub(i, 'miss')).join('')}</div>` : ''}${left.length ? `<div class="bubs dn">${left.map(i => bub(i, s.block.includes(i) ? 'block' : '')).join('')}</div>` : ''}</div>`;
}
function render() {
  C = compute(P, S.set); if (sel && !C.N[sel]) sel = null;
  $('#nodes').innerHTML = P.nodes.map(nodeHtml).join(''); drawLinks(); fresh.clear();
  $('#pname').textContent = P.name; $('#empty').hidden = !!P.nodes.length;
  const net = C.tot.gen - C.tot.use, e = C.issues.length;
  $('#stats').innerHTML = P.nodes.length ? `<button data-act="report">${icon('Power')}${net >= 0 && C.tot.gen ? '+' : ''}${mw(C.tot.gen ? net : C.tot.use)}</button>${e ? `<button class="warn" data-act="issues">${e} à régler</button>` : '<button class="fine" data-act="issues">Équilibrée</button>'}` : '';
  $('[data-act=undo]').disabled = !undo.length; $('[data-act=redo]').disabled = !redo.length;
  inspect();
}
function select(id) { sel = id; render(); if (id) reveal(C.N[id]); }

// ---- Inspecteur ----
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const stepper = (id, v, w = '') => `<span class="st"><button data-step="${id}" data-d="-1" aria-label="Moins">−</button><input id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${w}"><button data-step="${id}" data-d="1" aria-label="Plus">+</button></span>`;
const plain = q => String(Math.round(q * 1000) / 1000).replace('.', ',');
function inspect() {
  const el = $('#insp'), n = sel && C.N[sel]; el.hidden = !n; $('#dock').hidden = !!n; if (!n) return;
  const s = C.st[n.id], r = n.k === 'r' && RATE[n.r], main = mainOut(n);
  const io = (o, got, bad, dir) => Object.keys(o).map(i => `<button class="${i in bad ? 'ko' : ''}" data-act="${dir}" data-n="${n.id}" data-i="${i}">${icon(i)}<span><b>${o[i] === Infinity ? nf(got[i] || 0) : i in bad && dir === 'in' ? `${nf(got[i] || 0)} / ${nf(o[i])}` : nf(o[i])}${unit(i)}</b>${esc(name(i))}</span></button>`).join('');
  const lock = `<button class="bt${S.set.lock ? ' on' : ''}" data-act="lock" aria-pressed="${S.set.lock}">${S.set.lock ? 'Ratios verrouillés' : 'Ratios libres'}</button>`;
  let h;
  if (r) {
    const alts = recipesFor(main).length;
    h = `<div class="hd"><button class="pic" data-act="pic" data-i="m:${r.m}" aria-label="Changer l'image">${mach(r.m)}</button><div><h2>${esc(mname(r.m))}</h2><p>${esc(rname(n.r))}${r.alt ? '<span class="tag">alternative</span>' : ''}<br>${r.gen ? 'produit ' + mw(-s.mw) : 'consomme ' + mw(s.mw)}</p></div><button class="x" data-act="desel" aria-label="Fermer">${X}</button></div>
    <div class="ctl"><label>Bâtiments${stepper('f-n', n.n, 'Nombre de bâtiments')}</label><label>${r.gen ? 'Puissance (MW)' : 'Production' + unit(main)}${stepper('f-q', plain(r.gen ? -s.mw : s.make[main] || 0), 'Production')}</label></div>
    <label class="fld" style="margin-top:8px">Cadence ${nf(n.c)} %${n.c > 100.05 ? ` · ${Math.ceil((n.c - 100) / 50 - 1e-3)} éclat${n.c > 150.05 ? 's' : ''} par machine` : ''}<input id="f-c" type="range" min="1" max="250" step="1" value="${Math.round(n.c)}"></label>
    <div class="io"><div><h3>Entrées</h3>${io(s.need, s.got, s.miss, 'in') || '<p>Aucune</p>'}</div><div><h3>Sorties</h3>${io(s.make, s.used, {}, 'out') || `<p>${mw(-s.mw)}</p>`}</div></div>
    ${Object.keys(r.loop).map(i => `<p style="margin-top:8px;color:var(--mu);font-size:15px">Renvoie ${nf(r.loop[i] * amount(n))} ${unit(i).trim()} de ${esc(name(i).toLowerCase())} en boucle vers son entrée (déjà déduit).</p>`).join('')}
    <div class="bts">${Object.keys(s.miss).length ? '<button class="cta" data-act="feed">Construire tout ce qu’il lui faut</button>' : ''}${lock}${alts > 1 && !r.gen ? `<button class="bt" data-act="swap">Autre recette (${alts - 1})</button>` : ''}`;
  } else {
    const e = s.ext, t = { src: e ? mname(e.m) : 'Livraison externe', out: 'Livraison', sink: mname('ResourceSink') }[n.k];
    h = `<div class="hd"><button class="pic" data-act="pic" data-i="${n.item}" aria-label="Changer l'image">${icon(n.item)}</button><div><h2>${esc(name(n.item))}</h2><p>${esc(t)}${e ? ` · ${mw(s.mw)}` : ''}${n.k === 'sink' ? ` · ${nf(s.points)} points/min` : ''}</p></div><button class="x" data-act="desel" aria-label="Fermer">${X}</button></div>`;
    if (n.k !== 'sink') h += `<div class="ctl"><label>${n.k === 'src' ? 'Débit' : 'Objectif'}${unit(n.item)}${stepper('f-q', n.rate ? plain(n.rate) : '', 'Débit')}</label><label>${n.k === 'src' ? 'Disponible' : 'Reçu'}<span class="st" style="align-items:center;justify-content:center;font-weight:800;font-size:20px;color:var(--ink)">${nf(n.k === 'src' ? s.left[n.item] || 0 : s.got[n.item] || 0)}</span></label></div>`;
    if (e && n.item !== 'Water') h += `<div class="fld" style="margin-top:10px">Pureté du nœud<div class="seg" style="margin-top:3px;color:var(--ink)">${[['imp', 'Impur'], ['norm', 'Normal'], ['pur', 'Pur']].map(([k, l]) => `<button data-act="pur" data-v="${k}" class="${(n.pur || 'norm') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    if (e) h += `<p style="margin-top:8px">${Math.ceil(e.n - 1e-3)} × ${esc(mname(e.m))} à ${nf(e.n / Math.ceil(e.n - 1e-3) * 100)} %, soit ${nf(e.per)}${unit(n.item)} chacun au maximum.</p>`;
    h += `<div class="bts">${n.k === 'out' && Object.keys(s.miss).length ? '<button class="cta" data-act="feed">Construire tout ce qu’il lui faut</button>' : ''}${n.k === 'sink' ? '' : lock}`;
  }
  el.innerHTML = h + `<button class="bt${n.done ? ' on' : ''}" data-act="done">${n.done ? 'Construit' : 'Marquer construit'}</button><button class="bt" data-act="dup">Dupliquer</button><button class="bt del" data-act="del">Démolir</button></div>`;
}
function setField(id, v) {
  const n = C.N[sel]; if (!n || !(v > 0)) return render();
  act(() => {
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
function open(title, body, foot = '') { $('#toast').classList.remove('on'); const same = !sheet.hidden && sheet.dataset.t === title, y = same ? sheet.querySelector('.bd').scrollTop : 0; sheet.dataset.t = title; sheet.innerHTML = `<header><h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="Fermer">${X}</button></header><div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}`; sheet.hidden = $('#veil').hidden = false; sheet.classList.toggle('kill', same); sheet.querySelector('.bd').scrollTop = y; }
function close() { if (back) { const b = back; back = null; return b(); } sheet.hidden = $('#veil').hidden = true; sheet.dataset.t = ''; }
let tT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 2800); };
const ing = o => `<span class="ing">${Object.entries(o).filter(([i]) => i !== 'Power').map(([i, q]) => `<span>${icon(i)}${nf(q)}</span>`).join('')}</span>`;
const li = (pic, t, sub, right, data) => `<button class="li" ${data}><span class="pic">${pic}</span><div><b>${t}</b>${sub}</div>${right ? `<em>${right}</em>` : ''}</button>`;
const score = (r, i) => (r.alt ? 10 : 0) + (Object.keys(r.out)[0] === i ? 0 : 5) + (r.id.startsWith('Unpack') ? 6 : 0) + (oreSwap(r) ? 8 : 0) - (r.name === ITEMS[i]?.[0] ? 1 : 0);
const recipesFor = i => Object.values(RATE).filter(r => !r.gen && i in r.netOut).sort((a, b) => score(a, i) - score(b, i));
const recRow = (r, a, data) => li(mach(r.m), esc(rname(r.id)) + (r.alt ? '<span class="tag">alternative</span>' : ''), `<small>${esc(mname(r.m))}</small>` + ing(scaled(r.netIn, a)), '×' + Math.ceil(a - 1e-3), data);

function pick(title, list, cb, extra = '') {
  onPick = cb;
  open(title, `<div class="srch"><input id="q-item" type="search" placeholder="Chercher en français ou en anglais" autocomplete="off"></div>${extra}<div class="grid" id="g-item"></div>`);
  const draw = () => { const q = norm($('#q-item').value); $('#g-item').innerHTML = list.filter(i => !q || norm(i === 'Power' ? 'electricite power energie mw' : META[i][0] + ' ' + ITEMS[i][0]).includes(q)).map(i => tile('i', i)).join('') || '<p style="grid-column:1/-1">Aucune pièce de ce nom. Essaie un mot plus court.</p>'; };
  $('#q-item').oninput = draw; draw();
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').trim();
const tile = (t, id) => t === 'r' ? `<button class="tile" data-t="r" data-id="${id}"><i>${mach(RATE[id].m)}<u>${icon(Object.keys(RATE[id].in)[0])}</u></i><span>${esc(name(Object.keys(RATE[id].in)[0]))}</span></button>` : `<button class="tile" data-t="i" data-id="${id}"><i>${icon(id)}</i><span>${esc(name(id))}</span></button>`;
const craft = Object.keys(META).filter(i => Object.values(RATE).some(r => !r.gen && !oreSwap(r) && i in r.netOut) && !(i in RAW) && i !== 'AlienProtein');
const inputs = Object.keys(META).filter(i => i !== 'PortableMiner');

// Calculateur
function request() {
  const c = S.calc, have = Object.fromEntries(c.have.filter(h => h[1] > 0));
  return { goals: { [c.want]: c.mode === 'max' ? 1 : c.rate }, max: c.mode === 'max', have, only: c.only, alts: c.alts === 'all' ? 'all' : c.alts === 'mine' ? mine() : null, burn: c.burn };
}
let sol = null;
function result() {
  const c = S.calc, q = request(); sol = null;
  if (c.mode === 'max' && !Object.keys(q.have).length) return '<div class="res"><p>Ajoute au moins une ressource pour savoir jusqu’où tu peux aller.</p></div>';
  const s = solve(q);
  if (!s.ok) return `<div class="res"><p>${s.why === 'unbounded' ? `Rien ne limite la production : ${esc(name(c.want).toLowerCase())} n'a pas besoin de ce que tu as mis. Ajoute une ressource qu'il utilise, ou passe à « Je veux un débit ».` : c.only ? 'Impossible avec ces ressources seulement. Désactive « Rien d’autre que ces ressources » ou ajoute ce qui manque.' : 'Aucune recette autorisée n’y arrive. Essaie avec toutes les alternatives.'}</p></div>`;
  sol = s; const got = c.mode === 'max' ? s.t : s.t * c.rate, p = { nodes: [], links: [] }; build(p, s, q.goals); const t = compute(p, S.set).tot;
  const ms = {}; p.nodes.forEach(n => { if (n.k === 'r') ms[RATE[n.r].m] = (ms[RATE[n.r].m] || 0) + n.n; });
  let tip = '';
  if (c.alts !== 'all') { const b = solve({ ...q, alts: 'all' }); if (b.ok && c.mode === 'max' && b.t > s.t * 1.02) tip = `<button class="tip" data-act="c-alts" data-v="all">Avec toutes les recettes alternatives : <b>${nf(b.t)}${unit(c.want)}</b>, soit +${nf((b.t / s.t - 1) * 100)} %. Toucher pour essayer.</button>`; }
  const row = (o, d) => Object.entries(o).map(([i, q]) => `<span>${icon(i)}${nf(q)}</span>`).join('') || d;
  const wet = Object.keys(s.surplus).filter(fluid), hot = Object.keys(s.surplus).filter(i => !fluid(i) && !ITEMS[i][2]);
  return `<div class="res"><div class="big">${icon(c.want)}<span>${nf(got)}<small>${unit(c.want)}</small></span></div>${s.t < .999 && c.mode !== 'max' ? `<p style="margin-top:8px">Tes ressources ne permettent que ${nf(s.t * 100)} % du débit voulu.</p>` : ''}<div class="ms">${Object.entries(ms).map(([m, k]) => `<span title="${esc(mname(m))}">${mach(m)}×${k}</span>`).join('')}</div><dl><dt>Il faut</dt><dd>${row(s.raw, 'rien')}</dd><dt>Courant</dt><dd>${mw(t.use)} consommés${t.gen ? `, ${mw(t.gen)} produits` : ''}</dd>${Object.keys(s.surplus).length ? `<dt>Restes</dt><dd>${row(s.surplus)}</dd>` : ''}</dl>${wet.length ? `<p style="margin-top:8px">Attention, ${wet.map(i => esc(name(i).toLowerCase())).join(' et ')} : ce fluide n’a pas de débouché et finira par bloquer l’usine.</p>` : ''}${hot.length ? `<p style="margin-top:8px">Le broyeur refuse ${hot.map(i => esc(name(i).toLowerCase())).join(' et ')} : prévois du stockage.</p>` : ''}${tip}</div>`;
}
function calc() {
  const c = S.calc, seg = (k, o) => `<div class="seg">${o.map(([v, l]) => `<button data-act="c-${k}" data-v="${v}" class="${String(c[k]) === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const nx = $('#calc-res');
  open('Calculer une usine', `${seg('mode', [['max', 'J’ai des ressources'], ['rate', 'Je veux un débit']])}
  <h3>${c.mode === 'max' ? 'Ce que tu as' : 'Ce que tu as (facultatif)'}</h3>${c.have.map(([i, q], k) => `<div class="have"><button class="pk" data-act="c-item" data-k="${k}" aria-label="Changer">${icon(i)}</button><b>${esc(name(i))}<br><small style="color:var(--mu);font-weight:500">${fluid(i) ? 'm³ par min' : 'par min'}</small></b>${stepper('h-' + k, plain(q), name(i))}<button class="rm" data-act="c-rm" data-k="${k}" aria-label="Retirer">×</button></div>`).join('')}
  ${c.have.length ? `<div class="row qk">${[60, 120, 240, 300, 480, 600, 780, 1200].map(v => `<button data-act="c-qk" data-v="${v}">${v}</button>`).join('')}</div>` : ''}
  <button class="bt" data-act="c-add" style="margin-top:10px;width:100%">Ajouter une ressource</button>
  <h3>Ce que tu veux</h3><button class="want" data-act="c-want"><span class="pic">${icon(c.want)}</span><span><b>${esc(name(c.want))}</b>Toucher pour changer</span></button>
  ${c.mode === 'rate' ? `<label class="fld" style="margin-top:10px">Débit voulu (${unit(c.want).trim().replace(/^\//, 'par ')})${stepper('h-rate', plain(c.rate), 'Débit voulu')}</label>` : ''}
  <div id="calc-res">${result()}</div>
  <h3>Recettes permises</h3>${seg('alts', [['std', 'Standard'], ['mine', `Mes alternatives (${S.set.alts.length})`], ['all', 'Toutes']])}
  ${c.alts === 'mine' ? '<button class="bt" data-act="alts" style="margin-top:8px;width:100%">Choisir mes alternatives débloquées</button>' : ''}
  <div style="margin-top:10px"><button class="sw${c.burn ? ' on' : ''}" data-act="c-burn"><span>Brûler les restes de carburant<small>Les sous-produits pétroliers alimentent des génératrices au lieu du broyeur.</small></span></button>
  <button class="sw${c.only ? ' on' : ''}" data-act="c-only"><span>Rien d’autre que ces ressources<small>Sinon les minerais manquants sont ajoutés. L’eau reste permise.</small></span></button></div>`,
  `<button class="bt" data-act="c-here" ${sol ? '' : 'disabled'}>Ajouter ici</button><button class="cta" data-act="c-new" ${sol ? '' : 'disabled'}>Bâtir l’usine</button>`);
}
function place(asNew) {
  if (!sol) return; const c = S.calc, q = request(), s = sol, T = { nodes: [], links: [] };
  build(T, s, q.goals);
  if (asNew && P.nodes.length) { const p = mkPlan(''); S.plans.unshift(p); P = p; S.cur = p.id; undo = []; redo = []; }
  if (!P.nodes.length) P.name = `${name(c.want)} ${nf(c.mode === 'max' ? s.t : s.t * c.rate)}${unit(c.want)}`;
  sel = null; T.nodes.forEach(n => fresh.add(n.id));
  act(() => { const ox = P.nodes.length ? Math.max(...P.nodes.map(n => n.x)) + 6 : 0, oy = P.nodes.length ? Math.min(...P.nodes.map(n => n.y)) : 0; tidy(T, T.nodes, ox, oy); P.nodes.push(...T.nodes); P.links.push(...T.links); });
  back = null; close(); fit();
}

// Modèles : de simples demandes au calculateur, donc toujours justes et ajustables.
const TPL = [
  ['Pétrole', [['Plastique', 'Tout ton pétrole en plastique', { have: [['LiquidOil', 240]], want: 'Plastic' }], ['Caoutchouc', 'Tout ton pétrole en caoutchouc', { have: [['LiquidOil', 240]], want: 'Rubber' }], ['Plastique + courant', 'Les restes alimentent des génératrices', { have: [['LiquidOil', 240]], want: 'Plastic', burn: true }], ['Plastique extrême', 'Recyclage en boucle, recettes alternatives', { have: [['LiquidOil', 240]], want: 'Plastic', alts: 'all' }], ['Turbocarburant', 'Pétrole, charbon et soufre', { have: [['LiquidOil', 300]], want: 'LiquidTurboFuel' }]]],
  ['Électricité', [['Charbon', 'Un filon normal en Mk.2', { have: [['Coal', 120]], want: 'Power', only: true }], ['Carburant', 'Deux puits de pétrole normaux', { have: [['LiquidOil', 240]], want: 'Power', only: true }], ['Nucléaire', 'Une centrale et tout son uranium', { mode: 'rate', want: 'Power', rate: 2500, have: [['OreUranium', 300]] }]]],
  ['Premiers paliers', [['Plaques renforcées', '10 par minute', { mode: 'rate', want: 'IronPlateReinforced', rate: 10 }], ['Rotors', '10 par minute', { mode: 'rate', want: 'Rotor', rate: 10 }], ['Cadres modulaires', '10 par minute', { mode: 'rate', want: 'ModularFrame', rate: 10 }], ['Béton', 'Un filon de calcaire', { have: [['Stone', 120]], want: 'Cement', only: true }], ['Câbles', '60 par minute', { mode: 'rate', want: 'Cable', rate: 60 }], ['Placage intelligent', 'Ascenseur, phase 1', { mode: 'rate', want: 'SpaceElevatorPart_1', rate: 5 }]]],
  ['Acier et machines', [['Poutres d’acier', '60 par minute', { mode: 'rate', want: 'SteelPlate', rate: 60 }], ['Moteurs', '10 par minute', { mode: 'rate', want: 'Motor', rate: 10 }], ['Poutres renforcées', '12 par minute', { mode: 'rate', want: 'SteelPlateReinforced', rate: 12 }], ['Cadres lourds', '4 par minute', { mode: 'rate', want: 'ModularFrameHeavy', rate: 4 }]]],
  ['Haute technologie', [['Circuits imprimés', '30 par minute', { mode: 'rate', want: 'CircuitBoard', rate: 30 }], ['Ordinateurs', '5 par minute', { mode: 'rate', want: 'Computer', rate: 5 }], ['Tôles d’aluminium', 'Tout un filon de bauxite', { have: [['OreBauxite', 240]], want: 'AluminumPlate' }], ['Batteries', '20 par minute', { mode: 'rate', want: 'Battery', rate: 20 }], ['Superordinateurs', '2 par minute', { mode: 'rate', want: 'ComputerSuper', rate: 2 }], ['Turbo moteurs', '2 par minute', { mode: 'rate', want: 'MotorLightweight', rate: 2 }]]],
];
const templates = () => open('Modèles', `<p style="margin-bottom:14px">Touche un modèle, ajuste les chiffres, et l'usine se bâtit.</p>` + TPL.map(([t, l], a) => `<h3>${t}</h3><div class="tp">${l.map(([n, d, c], b) => `<button data-act="tpl" data-a="${a}" data-b="${b}"><span class="pic">${icon(c.want)}</span><b>${n}</b><small>${c.have && c.mode !== 'rate' ? `${esc(name(c.have[0][0]))}, ${c.have[0][1]}${unit(c.have[0][0])}. ` : ''}${d}</small></button>`).join('')}</div>`).join(''));

// Bulles : il manque / il reste
function feedSheet(id, i) {
  const s = C.st[id], q = s.miss[i] || s.need[i]; if (!(q < Infinity)) return;
  const from = P.nodes.filter(n => n.id !== id && C.st[n.id].left[i]), d = a => `data-act="mk" data-v="${a}" data-n="${id}" data-i="${i}"`;
  open(`${name(i)} : ${nf(q)}${unit(i)}`, `${s.miss[i] ? '' : '<p>Cette entrée est déjà alimentée. Tu peux ajouter une autre source.</p>'}
  ${recipesFor(i).length && !(i in RAW) ? `<button class="cta" ${d('all')} style="margin-bottom:8px">Construire toute la chaîne</button>` : ''}
  ${from.map(n => li(mach(sprite(n)), 'Relier à ce qui est déjà là', `<small>${nf(C.st[n.id].left[i])}${unit(i)} disponibles</small>`, '', `data-act="join" data-a="${n.id}" data-b="${id}" data-i="${i}"`)).join('')}
  ${i in RAW ? li(mach(extractor({ item: i, rate: q }, S.set.mk).m), 'Extraire sur place', `<small>${esc(mname(extractor({ item: i, rate: q }, S.set.mk).m))}</small>`, '', d('src')) : ''}
  ${recipesFor(i).map(r => recRow(r, q / r.netOut[i], d(r.id))).join('')}
  ${i in RAW ? '' : li(mach('Truck'), 'Livraison externe', '<small>Arrive d’une autre usine</small>', '', d('src'))}`);
}
function useSheet(id, i) {
  const s = C.st[id], q = s.left[i] || s.make[i], d = a => `data-act="use" data-v="${a}" data-n="${id}" data-i="${i}"`;
  const to = P.nodes.filter(n => n.id !== id && C.st[n.id].miss[i]), cons = Object.values(RATE).filter(r => i in r.netIn).sort((a, b) => a.alt - b.alt || b.gen - a.gen);
  open(`${name(i)} : ${nf(q)}${unit(i)}`, `${to.map(n => li(mach(sprite(n)), 'Relier à ' + esc(name(mainOut(n)).toLowerCase()), `<small>il lui en manque ${nf(C.st[n.id].miss[i])}</small>`, '', `data-act="join" data-a="${id}" data-b="${n.id}" data-i="${i}"`)).join('')}
  ${li(mach('StorageContainerMk1'), 'Livrer', '<small>Produit fini : conteneur, train ou dépôt</small>', '', d('out'))}
  ${!fluid(i) && ITEMS[i][2] ? li(mach('ResourceSink'), mname('ResourceSink'), `<small>${nf(q * ITEMS[i][2])} points/min</small>`, '', d('sink')) : ''}
  ${cons.length ? '<h3>Transformer en</h3>' : ''}${cons.map(r => { const a = q / r.netIn[i]; return li(r.gen ? mach(r.m) : icon(Object.keys(r.out)[0]), (r.gen ? esc(mname(r.m)) : esc(rname(r.id))) + (r.alt ? '<span class="tag">alternative</span>' : ''), `<small>${r.gen ? mw(r.out.Power * a) : `${esc(mname(r.m))}, donne ${nf((r.netOut[Object.keys(r.out)[0]] || 0) * a)}${unit(Object.keys(r.out)[0])}`}</small>`, '×' + Math.ceil(a - 1e-3), d(r.id)); }).join('')}`);
}
function addNear(id, n, dy) { const b = C.N[id], [x, y] = nearestFree(P, b.x, b.y + dy); n.x = x; n.y = y; P.nodes.push(n); fresh.add(n.id); return n; }
function finish(only) { // complète puis range
  const r = act(() => { const s = snap(), r = complete(P, mine(), only); if (!r.ok) { restore(s); return r; } if (r.add.length) { r.add.forEach(n => fresh.add(n.id)); tidy(P); } return r; });
  toast(!r.ok ? 'Impossible avec tes recettes débloquées. Touche une bulle rouge pour choisir une alternative.' : r.add.length ? `${r.add.length} blocs ajoutés, ratios ajustés` : 'Tout est relié'); fit();
}

// Chantier
function report() {
  const ms = {}, cost = {}, R = P.nodes.filter(n => n.k !== 'out' || n.rate), count = n => n.k === 'r' ? [RATE[n.r].m, n.n] : n.k === 'sink' ? ['ResourceSink', 1] : n.k === 'out' ? ['StorageContainerMk1', 1] : C.st[n.id].ext ? [C.st[n.id].ext.m, Math.ceil(C.st[n.id].ext.n - 1e-3)] : null;
  let all = 0, ok = 0;
  for (const n of R) { const c = count(n); if (!c) continue; (ms[c[0]] ||= [0, 0])[0] += c[1]; all += c[1]; if (n.done) { ok += c[1]; ms[c[0]][1] += c[1]; } else for (const [i, q] of Object.entries(COSTS[c[0]] || {})) cost[i] = (cost[i] || 0) + q * c[1]; }
  if (P.nodes.some(n => C.st[n.id].ext?.base && !n.done)) for (const [i, q] of Object.entries(COSTS.FrackingSmasher)) cost[i] = (cost[i] || 0) + q;
  const T = C.tot, list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, q]) => `<div class="li"><span class="pic">${icon(i)}</span><div><b>${esc(name(i))}</b></div><em>${nf(q)}</em></div>`).join('');
  open('Chantier', !R.length ? '<p>Rien à construire pour l’instant. Pose un bâtiment ou pars d’un modèle.</p>' : `<div class="bar"><i style="width:${all ? ok / all * 100 : 0}%"></i></div><p style="margin:6px 0 0">${ok} bâtiments construits sur ${all}. Coche-les depuis leur fiche au fil du jeu.</p>
  <h3>Électricité</h3><p>${mw(T.use)} consommés${T.gen ? `, ${mw(T.gen)} produits : ${T.gen >= T.use ? 'il reste' : 'il manque'} <b>${mw(Math.abs(T.gen - T.use))}</b>` : ''}</p>
  <h3>Bâtiments</h3>${Object.entries(ms).sort((a, b) => b[1][0] - a[1][0]).map(([m, [k, d]]) => `<div class="li"><span class="pic">${mach(m)}</span><div><b>${esc(mname(m))}</b>${d ? `<small>${d} déjà construits</small>` : ''}</div><em>×${k}</em></div>`).join('')}
  ${Object.keys(T.raw).length ? `<h3>Arrivées par minute</h3>${list(T.raw)}` : ''}${Object.keys(T.make).length ? `<h3>Livré par minute</h3>${list(T.make)}` : ''}
  ${Object.keys(cost).length ? `<h3>Matériaux à apporter</h3><p>Pour les bâtiments restants, sans convoyeurs ni tuyaux.</p>${list(cost)}` : ''}`);
}
function issues() {
  open(C.issues.length ? 'À régler' : 'Usine équilibrée', (C.issues.length ? `<button class="cta" data-act="fixall" style="margin-bottom:8px">Compléter toute l’usine</button>` : '<p style="margin-bottom:12px">Chaque machine reçoit tout ce qu’il lui faut.</p>') + C.issues.map(e => li(icon(e.i), e.t === 'miss' ? `Il manque ${nf(e.q)}${unit(e.i)}` : `${nf(e.q)}${unit(e.i)} sans débouché`, `<small>${esc(name(e.i))}, ${e.t === 'miss' ? 'pour' : 'sous-produit de'} ${esc(name(mainOut(C.N[e.id]) === 'Power' ? 'Power' : mainOut(C.N[e.id])).toLowerCase())}</small>`, '', `data-act="goto" data-n="${e.id}"`)).join('') + `<button class="bt" data-act="balance" style="margin-top:14px;width:100%">Ajuster l’amont au plus juste</button><p style="margin-top:6px">Garde tes produits finis et redimensionne tout ce qui les alimente.</p>`);
}
// Mes usines
let sure = null;
function plans() {
  open('Mes usines', `<label class="fld">Nom de cette usine<input class="txt" id="p-name" value="${esc(P.name)}" maxlength="60" autocomplete="off"></label><h3>Toutes tes usines</h3>${S.plans.map(p => { const i = p.nodes.find(n => n.k === 'out') || p.nodes[0]; return `<div class="li"><button class="pic" data-act="p-open" data-v="${p.id}" aria-label="Ouvrir">${i ? icon(i.k === 'r' && RATE[i.r].gen ? 'Power' : mainOut(i)) : mach('ConstructorMk1')}</button><button data-act="p-open" data-v="${p.id}" style="flex:1;text-align:left"><b>${esc(p.name)}</b><small>${p.id === P.id ? 'Ouverte, ' : ''}${p.nodes.length} blocs</small></button><button class="bt del" style="flex:none" data-act="p-del" data-v="${p.id}">${sure === p.id ? 'Confirmer' : 'Supprimer'}</button></div>`; }).join('')}
  <div class="bts"><button class="bt" data-act="p-dup">Dupliquer celle-ci</button><button class="bt" data-act="p-share">Code de partage</button></div>`, '<button class="cta" data-act="p-new">Nouvelle usine</button>');
}
const enc = p => btoa(unescape(encodeURIComponent(JSON.stringify({ n: p.name, d: p.nodes, l: p.links })))), dec = s => JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const clean = o => { // un code vient d'ailleurs : on ne garde que ce qu'on connaît
  const f = v => Math.max(-9999, Math.min(1e7, +v || 0)), sid = v => String(v).replace(/[^\w-]/g, '').slice(0, 20), p = mkPlan(String(o.n || 'Usine reçue').slice(0, 60));
  p.nodes = o.d.filter(n => n.k === 'r' ? Object.hasOwn(RATE, n.r) : ['src', 'out', 'sink'].includes(n.k) && Object.hasOwn(ITEMS, n.item)).map(n => ({ id: sid(n.id), k: n.k, x: Math.round(f(n.x)), y: Math.round(f(n.y)), done: !!n.done, ...(n.k === 'r' ? { r: n.r, n: Math.max(1, Math.round(f(n.n))), c: Math.max(1e-4, Math.min(250, f(n.c))) } : { item: n.item, rate: Math.max(0, f(n.rate)), pur: n.pur in PURITY ? n.pur : 'norm' }) }));
  p.links = o.l.filter(l => Object.hasOwn(ITEMS, l.i)).map(l => ({ id: sid(l.id), a: sid(l.a), b: sid(l.b), i: l.i })); return p; };
const share = () => { back = plans; open('Code de partage', `<p style="margin-bottom:8px">Copie ce code pour sauvegarder ou envoyer cette usine.</p><textarea class="txt" id="p-code" readonly>${enc(P)}</textarea><button class="bt" data-act="p-copy" style="width:100%;margin-top:8px">Copier le code</button><h3>Recevoir une usine</h3><textarea class="txt" id="p-in" placeholder="Colle un code ici"></textarea><button class="cta" data-act="p-import" style="margin-top:8px">Ouvrir cette usine</button>`); };

function alts() {
  const A = Object.values(RATE).filter(r => r.alt).sort((a, b) => name(Object.keys(a.out)[0]).localeCompare(name(Object.keys(b.out)[0])));
  open('Mes alternatives', `<div class="srch"><input id="q-alt" type="search" placeholder="Chercher une recette" autocomplete="off"></div><div class="bts" style="margin:0 0 6px"><button class="bt" data-act="a-all">Tout cocher</button><button class="bt" data-act="a-none">Tout décocher</button></div><div id="g-alt">${A.map(r => { const i = Object.keys(r.out)[0]; return `<button class="sw${S.set.alts.includes(r.id) ? ' on' : ''}" data-act="a-tog" data-v="${r.id}" data-q="${esc(norm(r.name + ' ' + META[i][0] + ' ' + ITEMS[i][0]))}"><span class="pic">${icon(i)}</span><span>${esc(r.name)}<small>${esc(name(i))}</small></span></button>`; }).join('')}</div>`);
  $('#q-alt').oninput = e => { const q = norm(e.target.value); document.querySelectorAll('#g-alt .sw').forEach(b => b.hidden = !b.dataset.q.includes(q)); };
}
function settings() {
  const s = S.set, seg = (k, o) => `<div class="seg">${o.map((l, v) => `<button data-act="s-${k}" data-v="${v}" class="${s[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`, np = Object.keys(PICS).length;
  open('Réglages', `<h3>Meilleur convoyeur débloqué</h3>${seg('belt', BELTS.map((b, i) => `Mk.${i + 1}<br><small>${b}</small>`))}<h3>Meilleur tuyau débloqué</h3>${seg('pipe', PIPES.map((b, i) => `Mk.${i + 1} · ${b} m³`))}<h3>Foreuse</h3><div class="seg">${[1, 2, 3].map(v => `<button data-act="s-mk" data-v="${v}" class="${s.mk === v ? 'on' : ''}">Mk.${v}</button>`).join('')}</div>
  <h3>Noms des pièces</h3><div class="seg">${[['fr', 'Français'], ['en', 'English']].map(([v, l]) => `<button data-act="s-lang" data-v="${v}" class="${s.lang === v ? 'on' : ''}">${l}</button>`).join('')}</div>
  <h3>Recettes alternatives</h3><button class="bt" data-act="alts" style="width:100%">Cocher celles que j’ai débloquées (${s.alts.length})</button>
  <h3>Vraies images du jeu</h3><p>Choisis des images sur ton téléphone. Chacune est reconnue par son nom de fichier, en français ou en anglais (Iron_Plate.png, Refinery.png). Elles restent sur cet appareil.</p><label class="bt" style="display:block;text-align:center;margin-top:8px;padding-top:12px">Importer des images${np ? ` (${np} en place)` : ''}<input type="file" id="pics" accept="image/*" multiple hidden></label>${np ? '<button class="bt del" data-act="pics-rm" style="width:100%;margin-top:8px">Revenir aux dessins</button>' : ''}
  <p style="margin-top:22px;font-size:14px">Recettes de la version 1.0 du jeu. Projet de fan, sans lien avec Coffee Stain Studios. Satisfactory et ses marques leur appartiennent.</p>`);
}

// ---- Images personnelles ----
const idb = () => new Promise((ok, ko) => { const r = indexedDB.open('atelier-images', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = ko; });
const tx = async f => { const d = await idb(), t = d.transaction('p', 'readwrite'), r = f(t.objectStore('p')); return new Promise((ok, ko) => { t.oncomplete = () => ok(r); t.onerror = ko; }); };
const slim = f => new Promise((ok, ko) => { const u = URL.createObjectURL(f), m = new Image(); m.onload = () => { const k = 160 / Math.max(m.width, m.height, 1), c = document.createElement('canvas'); c.width = Math.max(1, m.width * k); c.height = Math.max(1, m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/png')); }; m.onerror = ko; m.src = u; });
const key = s => norm(s).replace(/\.\w+$/, '').replace(/^(desc|icondesc|ui|t)[-_ ]|[-_ ]?(c)?[-_ ]?(64|128|256|512|1024)(px)?$|[-_ ]c$/g, '').replace(/[^a-z0-9]/g, '');
const names = () => { const m = {}; for (const i in META) for (const a of [META[i][0], ITEMS[i][0], i]) m[key(a)] = i; for (const i in MACH) for (const a of [...MACH[i], i]) m[key(a)] ||= 'm:' + i; return m; };
let one = null;
async function addPics(files) {
  const m = names(); let ok = 0; const no = [];
  for (const f of files) { const id = one || m[key(f.name)] || m[key(f.name).replace(/s$/, '')] || m[key(f.name) + 's']; if (!id) { no.push(f.name); continue; } try { const u = await slim(f); PICS[id] = u; ok++; await tx(s => s.put(u, id)); } catch { if (!PICS[id]) no.push(f.name); } }
  one = null; refresh(); toast(ok ? `${ok} image${ok > 1 ? 's' : ''} en place${no.length ? `, ${no.length} non reconnue${no.length > 1 ? 's' : ''} : ${no.slice(0, 2).join(', ')}` : ''}` : `Aucun nom reconnu : ${no.slice(0, 3).join(', ')}`);
}
const refresh = () => { dock(); render(); if (sheet.dataset.t === 'Réglages') settings(); };

// ---- Barre de pièces ----
let cat = 'brut';
function dock() {
  $('#cats').innerHTML = `<button data-act="find">Chercher</button>` + [['brut', 'Brut'], ['energie', 'Énergie'], ...Object.entries(CATS).slice(1)].map(([k, l]) => `<button data-act="cat" data-v="${k}" class="${k === cat ? 'on' : ''}">${l}</button>`).join('');
  $('#tray').innerHTML = cat === 'energie' ? Object.values(RATE).filter(r => r.gen).map(r => tile('r', r.id)).join('') : inputs.filter(i => META[i][1] === cat).map(i => tile('i', i)).join('');
}
function drop(t, id, x, y) {
  let n; const r = t === 'i' && !(id in RAW) && recipesFor(id)[0];
  if (t === 'r') n = newRecipe(id, 1, x, y); else if (r) n = newRecipe(r.id, 1, x, y); else n = { id: uid(), k: 'src', item: id, rate: fluid(id) ? 120 : 60, x, y };
  [n.x, n.y] = nearestFree(P, x, y); fresh.add(n.id); sel = n.id;
  act(() => { P.nodes.push(n); autolink(P, new Set([n.id])); }); reveal(n);
}

// ---- Gestes ----
const pts = new Map(); let G = null, hold;
const cellOf = (x, y) => { const [a, b] = toWorld(x, y); return [Math.round(a / CELL - W / 2), Math.round(b / CELL - W / 2)]; };
const mark = (x, y) => { const c = $('#cell'); c.hidden = false; c.style.left = x * CELL + 'px'; c.style.top = y * CELL + 'px'; };
const buzz = () => { try { navigator.vibrate?.(12); } catch {} };
function lift(id, x, y) { G = { t: 'node', id, el: document.querySelector(`[data-node="${id}"]`), n: C.N[id], x, y }; G.el.classList.add('lift'); $('#trash').hidden = false; $('#insp').hidden = true; $('#dock').hidden = false; buzz(); }
const inTrash = y => y > $('#trash').getBoundingClientRect().top;
// Le navigateur ne doit rien interpréter lui-même (appui long, élan), sinon il avale parfois le toucher suivant.
field.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
field.addEventListener('pointerdown', e => {
  if (e.button > 0) return; if (document.activeElement?.matches('input')) document.activeElement.blur(); field.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { clearTimeout(hold); if (G?.t !== 'node') G = { t: 'pinch' }; return; }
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
    else G.t = 'pan';
  }
  if (G.t === 'pan') { V.x += x - p[0]; V.y += y - p[1]; view(); }
  if (G.t === 'node') {
    const dx = (x - G.x) / V.s, dy = (y - G.y) / V.s; G.el.style.left = G.n.x * CELL + dx + 'px'; G.el.style.top = G.n.y * CELL + dy + 'px';
    G.to = [Math.round(G.n.x + dx / CELL), Math.round(G.n.y + dy / CELL)]; mark(...G.to); $('#trash').classList.toggle('hot', inTrash(y));
  }
  if (G.t === 'wire') { const n = C.N[G.b.dataset.n], [a, b] = toWorld(x, y), up = G.b.dataset.bub === 'in'; $('#wire').setAttribute('d', `M${n.x * CELL + SZ / 2} ${n.y * CELL + (up ? 0 : SZ)}L${a} ${b}`); }
  pts.set(e.pointerId, [x, y]);
});
const endPtr = e => {
  if (!pts.delete(e.pointerId)) return; clearTimeout(hold); const g = G; if (pts.size) { if (g?.t === 'pinch') G = { t: 'pan' }; return; } G = null; if (!g) return;
  $('#cell').hidden = true; $('#trash').hidden = true; $('#trash').classList.remove('hot');
  const off = e.type === 'pointercancel';
  if (g.t === 'node') {
    if (!off && g.to && e.clientY > innerHeight - 120) return void (sel = null, act(() => { P.nodes = P.nodes.filter(n => n !== g.n); }), toast('Démoli. Annuler pour le ravoir.'));
    if (g.to && !off) act(() => { if (g.to[0] !== g.n.x || g.to[1] !== g.n.y) { P.nodes.splice(P.nodes.indexOf(g.n), 1); [g.n.x, g.n.y] = nearestFree(P, ...g.to); P.nodes.push(g.n); } }); else select(g.id); return;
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
  const A = C.st[a], B = C.st[b]; if (!(i in A.make) || !(i in B.need)) return toast(`Ce bâtiment ${i in A.make ? 'n’utilise pas' : 'ne produit pas'} : ${name(i).toLowerCase()}`);
  act(() => { if (!P.links.some(l => l.a === a && l.b === b && l.i === i)) P.links.push({ id: uid(), a, b, i }); });
}
function linkSheet(id) {
  const l = P.links.find(l => l.id === id); if (!l) return; const q = C.flow[id], f = fluid(l.i), tab = f ? PIPES : BELTS, k = tab.findIndex(c => c >= q - 1e-3);
  open(`${name(l.i)} : ${nf(q)}${unit(l.i)}`, `<p>${k < 0 ? `Dépasse le meilleur ${f ? 'tuyau' : 'convoyeur'} : prévois ${Math.ceil(q / tab.at(-1) - 1e-3)} lignes en Mk.${tab.length}.` : `Un ${f ? 'tuyau' : 'convoyeur'} Mk.${k + 1} suffit (${tab[k]}${unit(l.i)} max).`}${lanes(l.i, q) > 1 && k > S.set[f ? 'pipe' : 'belt'] ? ` Avec ton Mk.${S.set[f ? 'pipe' : 'belt'] + 1}, il en faut ${lanes(l.i, q)} en parallèle.` : ''}</p><button class="bt del" data-act="unlink" data-v="${id}" style="width:100%;margin-top:14px">Couper ce lien</button>`);
}
// Glisser une pièce depuis la barre
let D = null;
$('#tray').addEventListener('pointerdown', e => { const t = e.target.closest('.tile'); if (t && !(e.button > 0)) { D = { t, x: e.clientX, y: e.clientY, id: e.pointerId, on: 0 }; } });
addEventListener('pointermove', e => {
  if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x, dy = e.clientY - D.y;
  if (!D.on && dy < -9 && -dy > Math.abs(dx) * .8) { D.on = 1; sel = null; const g = $('#ghost'); g.innerHTML = D.t.querySelector('i').firstElementChild.outerHTML; g.hidden = false; buzz(); }
  if (D.on) { const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; if (e.clientY < $('#dock').getBoundingClientRect().top) mark(...cellOf(e.clientX, e.clientY - 34)); else $('#cell').hidden = true; }
});
const endDrag = e => {
  if (!D || e.pointerId !== D.id) return; const d = D; D = null; $('#ghost').hidden = $('#cell').hidden = true;
  if (d.on) { d.t.dataset.skip = 1; setTimeout(() => delete d.t.dataset.skip, 60); if (e.type === 'pointerup' && e.clientY < $('#dock').getBoundingClientRect().top) drop(d.t.dataset.t, d.t.dataset.id, ...cellOf(e.clientX, e.clientY - 34)); }
};
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// ---- Actions ----
const setCalc = o => { Object.assign(S.calc, o); local(); calc(); };
const inCalc = (t, l, cb) => { back = calc; pick(t, l, i => { back = null; cb(i); }); };
const A = {
  close, calc, templates, report, issues, plans, settings, desel: () => select(null), fit, find: () => pick('Poser une pièce', inputs, i => { close(); drop('i', i, ...cellOf(innerWidth / 2, innerHeight * .4)); }),
  undo: () => { if (undo.length) { redo.push(snap()); restore(undo.pop()); save(); render(); } }, redo: () => { if (redo.length) { undo.push(snap()); restore(redo.pop()); save(); render(); } },
  tidy: () => { if (P.nodes.length) { act(() => { autolink(P); tidy(P); }); fit(); } }, cat: d => { cat = d.v; dock(); $('#tray').scrollLeft = 0; $('#cats .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
  lock: () => { S.set.lock = !S.set.lock; local(); render(); toast(S.set.lock ? 'Changer un bâtiment ajuste toute la chaîne' : 'Chaque bâtiment se règle seul'); },
  done: () => act(() => { C.N[sel].done = !C.N[sel].done; }), pur: d => act(() => { C.N[sel].pur = d.v; }), del: () => { const id = sel; sel = null; act(() => { P.nodes = P.nodes.filter(n => n.id !== id); }); },
  dup: () => act(() => { const n = { ...C.N[sel], id: uid(), done: false };[n.x, n.y] = nearestFree(P, n.x + 4, n.y); P.nodes.push(n); fresh.add(n.id); sel = n.id; }), feed: () => { const id = sel; sel = null; finish(id); },
  in: d => feedSheet(d.n, d.i), out: d => useSheet(d.n, d.i), unlink: d => { close(); act(() => { P.links = P.links.filter(l => l.id !== d.v); }); }, join: d => { close(); join(d.a, d.b, d.i); },
  mk: d => { close(); sel = null; if (d.v === 'all') return finish(d.n); const q = C.st[d.n].miss[d.i] || C.st[d.n].need[d.i]; act(() => { const n = addNear(d.n, d.v === 'src' ? { id: uid(), k: 'src', item: d.i, rate: q } : newRecipe(d.v, q / RATE[d.v].netOut[d.i], 0, 0), -5); P.links.push({ id: uid(), a: n.id, b: d.n, i: d.i }); autolink(P, new Set([n.id])); }); },
  use: d => { close(); sel = null; const q = C.st[d.n].left[d.i] || C.st[d.n].make[d.i]; act(() => { const n = addNear(d.n, d.v === 'out' || d.v === 'sink' ? { id: uid(), k: d.v, item: d.i, rate: 0 } : newRecipe(d.v, q / RATE[d.v].netIn[d.i], 0, 0), 5); P.links.push({ id: uid(), a: d.n, b: n.id, i: d.i }); autolink(P, new Set([n.id])); }); },
  swap: () => { const n = C.N[sel], i = mainOut(n), q = C.st[n.id].make[i]; open('Autre recette', `<p>Pour garder ${nf(q)}${unit(i)} de ${esc(name(i).toLowerCase())}.</p>` + recipesFor(i).filter(r => r.id !== n.r).map(r => recRow(r, q / r.netOut[i], `data-act="swapto" data-v="${r.id}"`)).join('')); },
  swapto: d => { close(); act(() => { const n = C.N[sel], i = mainOut(n), q = C.st[n.id].make[i]; n.r = d.v; n.c = 100; setAmount(n, q / RATE[d.v].netOut[i]); autolink(P, new Set([n.id])); }); },
  goto: d => { close(); select(d.n); }, fixall: () => { close(); sel = null; finish(); }, balance: () => { close(); const s = snap(), ok = act(() => { const r = balance(P); if (!r) restore(s); return r; }); toast(ok ? 'Amont ajusté au plus juste' : 'Rien à ajuster, ou il manque une recette. Complète d’abord l’usine.'); },
  tpl: d => { const [, , c] = TPL[d.a][1][d.b]; back = templates; setCalc({ mode: 'max', have: [], alts: 'std', burn: false, only: false, ...structuredClone(c) }); back = null; $('#sheet .bd').scrollTop = 0; },
  'c-mode': d => setCalc({ mode: d.v }), 'c-alts': d => setCalc({ alts: d.v }), 'c-burn': () => setCalc({ burn: !S.calc.burn }), 'c-only': () => setCalc({ only: !S.calc.only }),
  'c-rm': d => setCalc({ have: S.calc.have.filter((_, k) => k != d.k) }), 'c-qk': d => { const h = S.calc.have; h[Math.min(lastH, h.length - 1)][1] = +d.v; setCalc({}); },
  'c-item': d => inCalc('Quelle ressource ?', inputs, i => { S.calc.have[d.k][0] = i; setCalc({}); }), 'c-add': () => inCalc('Quelle ressource ?', inputs, i => { const h = S.calc.have; if (!h.some(x => x[0] === i)) h.push([i, fluid(i) ? 240 : 120]); lastH = h.findIndex(x => x[0] === i); setCalc({}); }),
  'c-want': () => inCalc('Quel produit ?', ['Power', ...craft], i => setCalc({ want: i, rate: i === 'Power' ? 1000 : S.calc.want === 'Power' ? 60 : S.calc.rate })), 'c-new': () => place(true), 'c-here': () => place(false),
  'p-open': d => { close(); openPlan(S.plans.find(p => p.id === d.v)); }, 'p-new': () => { const p = mkPlan('Nouvelle usine'); S.plans.unshift(p); close(); openPlan(p); }, 'p-dup': () => { const p = { ...structuredClone(P), id: uid(), name: P.name + ' (copie)', t: Date.now() }; S.plans.unshift(p); openPlan(p); save(); plans(); },
  'p-del': d => { if (sure !== d.v) { sure = d.v; return plans(); } sure = null; S.gone[d.v] = Date.now(); S.plans = S.plans.filter(p => p.id !== d.v); if (cloud) cloud({ id: d.v, gone: true, t: Date.now() }); if (!S.plans.length) S.plans.push(mkPlan('Nouvelle usine')); if (P.id === d.v) openPlan(S.plans[0]); local(); plans(); },
  'p-share': share, 'p-copy': async () => { try { await navigator.clipboard.writeText($('#p-code').value); toast('Code copié'); } catch { $('#p-code').select(); toast('Code sélectionné : copie-le à la main'); } },
  'p-import': () => { try { const p = clean(dec($('#p-in').value)); compute(p); S.plans.unshift(p); back = null; close(); openPlan(p); save(); } catch { toast('Ce code est incomplet ou abîmé. Recopie-le en entier.'); } },
  's-belt': d => { S.set.belt = +d.v; local(); render(); settings(); }, 's-pipe': d => { S.set.pipe = +d.v; local(); render(); settings(); }, 's-mk': d => { S.set.mk = +d.v; local(); render(); settings(); }, 's-lang': d => { S.set.lang = d.v; local(); refresh(); },
  alts: () => { back = sheet.dataset.t === 'Réglages' ? settings : calc; alts(); }, 'a-tog': (d, b) => { const a = S.set.alts, k = a.indexOf(d.v); k < 0 ? a.push(d.v) : a.splice(k, 1); b.classList.toggle('on'); local(); }, 'a-all': () => { S.set.alts = Object.values(RATE).filter(r => r.alt).map(r => r.id); local(); alts(); }, 'a-none': () => { S.set.alts = []; local(); alts(); },
  pic: d => { one = d.i; const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => f.files.length && addPics(f.files); f.oncancel = () => one = null; f.click(); }, 'pics-rm': async () => { for (const k in PICS) delete PICS[k]; try { await tx(s => s.clear()); } catch {} refresh(); },
};
let lastH = 0;
document.addEventListener('click', e => {
  const st = e.target.closest('[data-step]'); if (st) return step(st);
  const t = e.target.closest('.tile'); if (t) { if (t.dataset.skip) return; return t.closest('#tray') ? drop(t.dataset.t, t.dataset.id, ...cellOf(innerWidth / 2 - 20, innerHeight * .42)) : onPick?.(t.dataset.id); }
  if (e.target.id === 'veil') { back = null; return close(); }
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) { if (b.dataset.act !== 'p-del') sure = null; A[b.dataset.act](b.dataset, b); }
});
const nice = q => q >= 200 ? 30 : q >= 60 ? 10 : q >= 20 ? 5 : 1; // pas du bouton +/−
function step(b) { const i = $('#' + b.dataset.step), v = num(i.value) || 0, s = i.id === 'f-n' ? 1 : nice(v + (b.dataset.d < 0 ? -1e-6 : 0)), n = b.dataset.d > 0 ? Math.floor(v / s + 1 + 1e-6) * s : Math.ceil(v / s - 1 - 1e-6) * s; if (n <= 0) return; i.value = plain(n); field_(i); }
function field_(i) {
  const v = num(i.value);
  if (/^f-/.test(i.id)) setField(i.id, v);
  if (/^h-/.test(i.id) && v > 0) { if (i.id === 'h-rate') S.calc.rate = v; else { lastH = +i.id.slice(2); S.calc.have[lastH][1] = v; } local(); $('#calc-res').innerHTML = result(); document.querySelectorAll('.ft button').forEach(b => b.disabled = !sol); }
  if (i.id === 'p-name') { P.name = i.value.trim() || 'Sans nom'; save(); $('#pname').textContent = P.name; }
}
document.addEventListener('change', e => { if (e.target.id === 'pics') return addPics(e.target.files); if (/^(f-|p-name)/.test(e.target.id)) field_(e.target); });
document.addEventListener('input', e => { if (/^h-|^p-name/.test(e.target.id)) field_(e.target); });
document.addEventListener('focusin', e => { if (e.target.matches('.st input')) { e.target.select(); if (/^h-\d/.test(e.target.id)) lastH = +e.target.id.slice(2); } });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); return; }
  if (e.key === 'Escape') sheet.hidden ? select(null) : close(); if ((e.key === 'Delete' || e.key === 'Backspace') && sel && sheet.hidden) A.del();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); }
});
let wasW = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - wasW) > 40) { wasW = innerWidth; fit(); } });

// ---- Démarrage ----
$('#defs').innerHTML = symbols(); dock();
if (!S.plans.length) { const p = mkPlan('Plastique 160/min'), g = { Plastic: 1 }, s = solve({ goals: g, max: true, have: { LiquidOil: 240 } }); build(p, s, g); tidy(p); p.demo = true; p.t = 0; S.plans.push(p); }
openPlan(S.plans.find(p => p.id === S.cur) || S.plans[0]);
document.fonts?.ready.then(() => fit());
idb().then(d => { const r = d.transaction('p').objectStore('p').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { PICS[c.key] = c.value; c.continue(); } else if (Object.keys(PICS).length) refresh(); }; }).catch(() => {});
// Copie dans le nuage quand la page est servie par claude.ai : chaque usine est un document privé.
(async () => {
  const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'), id = await user?.id?.(); if (!db || !id) return;
  const root = 'data/users/' + id, busy = {};
  const put = async p => { if (busy[p.id]) { busy[p.id] = p; return; } busy[p.id] = true; try { await db.doc(`${root}/${p.id}`).set(p.gone ? { gone: true, t: p.t } : { t: p.t, json: JSON.stringify(p) }); } catch {} const n = busy[p.id]; delete busy[p.id]; if (n !== true) put(n); };
  try {
    const seen = {}, r = await db.collection(root).get(); let ch = false;
    for (const d of r.docs) { const v = d.data(), i = S.plans.findIndex(p => p.id === d.id); seen[d.id] = v.t; if (v.gone) { if (i >= 0 && S.plans[i].t <= v.t && S.plans.length > 1) { S.plans.splice(i, 1); ch = true; } continue; } if (S.gone[d.id] >= v.t) continue; if (i < 0 || S.plans[i].t < v.t) { let o; try { o = JSON.parse(v.json); } catch { continue; } if (i < 0) S.plans.push(o); else S.plans[i] = o; ch = true; } }
    cloud = put;
    for (const p of S.plans) if (p.t && !(seen[p.id] >= p.t)) put(p); for (const g in S.gone) if (seen[g] && seen[g] < S.gone[g]) put({ id: g, gone: true, t: S.gone[g] });
    if (ch) { const real = S.plans.filter(p => p.t); if (real.length && P.demo && !P.t) { S.plans = real; openPlan(real.sort((a, b) => b.t - a.t)[0]); } else { const p = S.plans.find(p => p.id === P.id); if (p && p !== P || !p) openPlan(p || S.plans[0]); } local(); }
  } catch {}
})().catch(() => {});
if ('serviceWorker' in navigator && window.top === window && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
