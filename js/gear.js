// Équipement propre à une usine. p.gear = { belt, pipe, mk } : convoyeur, tuyau et foreuse avec lesquels elle est bâtie ; absent : elle suit l'équipement du joueur.
// La première partie est du calcul pur, sans DOM : tout ce qui se calcule sur une usine se fait avec son équipement à elle.
const GK = ['belt', 'pipe', 'mk'], kitOf = s => ({ belt: +s.belt, pipe: +s.pipe, mk: +s.mk }), sameKit = (a, b) => GK.every(k => a[k] === b[k]);
// Fait f avec l'équipement de cette usine. Une usine enregistrée a un id ; un plan de travail prend celui en cours.
const inGear = (p, f) => { const was = KIT; KIT = p?.gear || (p?.id ? null : was); try { return f(); } finally { KIT = was; } };
const geared = (f, fit = a => a) => (p, ...a) => inGear(p, () => f(p, ...(KIT ? fit(a) : a))), gMk = ([, ...a]) => [KIT.mk, ...a], gSet = ([s, ...a]) => [{ ...(s || {}), ...KIT }, ...a];
compute = geared(compute, gSet); toManual = geared(toManual, gSet); unfold = geared(unfold, gMk); expand = geared(expand, gMk); machines = geared(machines, gMk); drawn = geared(drawn, gMk); toAuto = geared(toAuto, ([x]) => [x, KIT.mk]);
autolink = geared(autolink); fitLines = geared(fitLines); tidy = geared(tidy); build = geared(build); complete = geared(complete); balance = geared(balance); lanesKey = geared(lanesKey);
// Mode manuel : autant de lignes en parallèle que le débit l'exige, jamais plus qu'avant. Un convoyeur au modèle choisi à la main n'est pas touché.
function relane(p) { const c = compute(p, { mk: 2 }); inGear(p, () => { for (const l of p.links) if (l.par > 1 && l.mk === undefined) { const k = linesFor(l.i && l.i !== '*' ? l.i : l.fluid ? 'Water' : 'OreIron', c.flow[l.id]); if (k < l.par) k > 1 ? l.par = k : delete l.par; } }); }
/* Ce que l'usine demande avec cet équipement, sans y toucher : lignes, broyeurs et conteneurs, extracteurs, machines, courant, livraisons. set : équipement du joueur, pour une usine qui le suit. */
function kitUse(p, gear, set) {
  const q = structuredClone({ ...lite(p), rt: [] }); if (q.nodes.some(n => n.g)) fold(q); q.nodes.forEach(n => { delete n.ps; }); q.gear = kitOf(gear || p.gear || set); q.x = false; if (q.man) relane(q); else fitLines(q);
  const c = compute(q, q.gear), o = { lines: 0, ends: 0, miners: 0, n: 0, mw: c.tot.use, make: c.tot.make, points: c.tot.points }; inGear(q, () => {
    for (const l of q.links) o.lines += q.man ? l.par || 1 : linesFor(l.i, c.flow[l.id]); for (const n of q.nodes) { const k = count(n, q.gear.mk); if (n.k === 'r') o.n += k; else if (isEnd(n)) o.ends += k; else if (c.st[n.id]?.ext) o.miners += n.item === 'NitrogenGas' ? bats(c.st[n.id].ext.n) : k; } }); return o;
}
// Ce qui change entre deux équipements : [[clé, avant, après]…]. Vide : rien de visible, inutile d'en parler.
function kitGain(p, a, b, set) {
  const x = kitUse(p, a, set), y = kitUse(p, b, set), L = ['lines', 'ends', 'miners', 'n'].filter(k => x[k] !== y[k]).map(k => [k, x[k], y[k]]); if (Math.abs(y.mw - x.mw) > .5 + x.mw * .002) L.push(['mw', x.mw, y.mw]);
  for (const i in y.make) if (Math.abs(y.make[i] - (x.make[i] || 0)) > .01 + y.make[i] * .002) L.push(['make:' + i, x.make[i] || 0, y.make[i]]); if (Math.abs(y.points - x.points) > 1 + y.points * .002) L.push(['points', x.points, y.points]); return L;
}

// ---- Nouvel équipement : les usines terminées gardent le leur, les autres suivent ; un seul bandeau par déblocage ----
if (typeof App !== 'undefined') {
const { S, $, A, esc, nf, name, mw, toast, open, shut, seg } = App, me = S.me, E = App.ed;
const WHAT = { belt: v => `${_`Convoyeur`} Mk.${v + 1}`, pipe: v => `${_`Tuyau`} Mk.${v + 1}`, mk: v => `${_`Foreuse`} Mk.${v}` }, now = () => kitOf(S.set), low1 = t => LANG === 'de' ? t : t[0].toLowerCase() + t.slice(1), kits = (g, K = GK) => K.map(k => low1(WHAT[k](g[k]))).join(', ');
const memo = new Map(), gain = (p, a, b) => { const k = p.id + p.t + p.nodes.length + App.stOf(p) + kits(a) + '>' + kits(b); if (!memo.has(k)) { if (memo.size > 300) memo.clear(); memo.set(k, p.nodes.length ? kitGain(p, a, b, S.set) : []); } return memo.get(k); };
// Usines enregistrées dont l'équipement d'origine n'est plus celui du joueur, et que cela change
const kept = () => S.plans.filter(p => p.saved && p.gear && p.nodes.length && gain(p, p.gear, now()).length), older = () => kept().filter(p => GK.some(k => p.gear[k] < S.set[k]));
let tm = 0, touched = new Set(), follow = new Map(), back_ = [];
// Appelé dès que l'équipement change. was : celui d'avant dans la même partie ; null : une autre partie vient de s'ouvrir.
App.newKit = was => {
  if (!was) { clearTimeout(tm); follow.clear(); hide(); } const g = now(); for (const p of S.plans) {
    if (p.gear) { if (sameKit(p.gear, g)) { delete p.gear; touched.add(p); } continue; } if (!was || !p.nodes.length) continue;
    if (App.stOf(p) === 'done') { p.gear = { ...was }; touched.add(p); } else if (p.saved && me.done && !follow.has(p.id) && gain(p, was, g).length) follow.set(p.id, { gear: was, json: JSON.stringify(lite(p)) });
  }
  if (was) { clearTimeout(tm); tm = setTimeout(tell, 1300); } // plusieurs jalons cochés à la suite : un seul message
};
const busy = () => !$('#sheet').hidden || !$('#tour').hidden;
function tell() {
  if (!me.done || !$('#hello').hidden) { follow.clear(); return; } if (busy()) { tm = setTimeout(tell, 1500); return; }
  const g = now(), top = me.ga || {}, L = older(), up = GK.filter(k => g[k] > (top[k] ?? -1) && L.some(p => p.gear[k] < g[k])), F = [...follow].filter(([id]) => S.plans.some(p => p.id === id && !p.gear)); follow = new Map();
  if (touched.size) { App.keep(...[...touched].filter(p => S.plans.includes(p) && p.t)); touched.clear(); } else App.local(); if (F.length) back_ = F;
  const n = up.length && L.length; if (n) { me.ga = { ...top, ...Object.fromEntries(up.map(k => [k, g[k]])) }; App.local(); bar(up, g, n, F.length); } // une même nouveauté ne s'annonce qu'une fois
  else if (F.length) toast(F.length > 1 ? _`${F.length} usines en projet suivent votre équipement.` : _`Une usine en projet suit votre équipement.`, ['gr-undo', _`Annuler`]);
}
const hide = () => $('#gearbar')?.remove();
function bar(K, g, n, f) {
  hide(); $('#toast').classList.remove('on'); const e = document.createElement('div'); e.id = 'gearbar'; e.setAttribute('role', 'status');
  e.innerHTML = `<div><b>${_`Nouveau : ${kits(g, K)}`}</b><p>${n > 1 ? _`${n} usines terminées gardent leur équipement d’origine.` : _`Une usine terminée garde son équipement d’origine.`}${f ? ' ' + (f > 1 ? _`${f} usines en projet suivent votre équipement.` : _`Une usine en projet suit votre équipement.`) : ''}</p></div><span>${f ? `<button data-act="gr-undo">${_`Annuler pour les projets`}</button>` : ''}<button class="on" data-act="gr-open">${_`Voir les changements`}</button><button class="x" data-act="gr-x" aria-label="${_`Fermer`}">×</button></span>`; document.body.append(e);
}
// ---- Moderniser, ou revenir en arrière ----
const LAB = { lines: () => _`Lignes`, ends: () => _`Broyeurs et conteneurs`, miners: () => _`Extracteurs`, n: () => _`Machines`, mw: () => _`Courant`, points: () => _`Points/min` }, show = ([k, a, b]) => `<span>${k in LAB ? LAB[k]() : esc(name(k.slice(5)))} <b>${k === 'mw' ? mw(a) : nf(a)} → ${k === 'mw' ? mw(b) : nf(b)}</b></span>`, chg = L => `<div class="gch">${L.map(show).join('')}</div>`;
const sum = L => { const o = new Map(); for (const [k, a, b] of L) { const e = o.get(k) || [k, 0, 0]; e[1] += a; e[2] += b; o.set(k, e); } return [...o.values()].filter(e => Math.abs(e[1] - e[2]) > 1e-6); };
const redraw = () => { E.touch(); if (S.view === 'build') { App.wake(); App.render(); E.fit(); } else { App.rest(); App.show[S.view]?.(); } };
// Remet une usine dans l'état d'un texte gardé, sans en changer l'identité : l'usine ouverte le reste.
const put = (p, json) => { for (const k in p) delete p[k]; Object.assign(p, JSON.parse(json)); if (p.id === S.cur) { E.sel = null; E.undo = []; E.touch(); } };
function renew(L) { // p.gear retiré : l'usine suit de nouveau le joueur
  const B = L.map(p => ({ id: p.id, json: JSON.stringify(lite(p)) })); for (const p of L) { if (p.id === S.cur) App.rest(); delete p.gear; if (p.man) relane(p); App.retune(p); if (p.id === S.cur) { E.sel = null; E.undo = []; } }
  back_ = B.map(b => [b.id, b]); App.keep(...L); redraw(); hide();
}
Object.assign(A, {
  'gr-x': hide, 'gr-open': () => { hide(); pick_ = new Set(); sheet(); }, 'gr-sel': d => { d.v === '1' ? pick_.add(d.p) : pick_.delete(d.p); sheet(); },
  'gr-all': () => { const L = kept().filter(p => !pick_.size || pick_.has(p.id)); shut(); if (L.length) { renew(L); toast(L.length > 1 ? _`${L.length} usines modernisées.` : _`« ${L[0].name} » est modernisée.`, ['gr-undo', _`Annuler`]); } },
  'gr-up': d => { const p = S.plans.find(p => p.id === d.v), id = App.sheetName(); if (!p?.gear) return; renew([p]); if (id === 'fmenu') A['f-menu']({ v: p.id }); else if (id) shut(); toast(_`« ${p.name} » est modernisée.`, ['gr-undo', _`Annuler`]); },
  'gr-undo': () => { const L = []; for (const [id, b] of back_) { const p = S.plans.find(p => p.id === id); if (!p) continue; put(p, b.json); if (b.gear) p.gear = { ...b.gear }; L.push(p); } back_ = []; hide(); $('#toast').classList.remove('on'); if (!L.length) return; if (App.sheetName() === 'fmenu') shut(); App.keep(...L); redraw(); toast(L.length > 1 ? _`${L.length} usines gardent leur équipement d’origine.` : _`« ${L[0].name} » garde son équipement d’origine.`); },
});
let pick_ = new Set();
function sheet() {
  const L = kept(), g = now(), row = p => { const on = pick_.has(p.id), K = GK.filter(k => p.gear[k] !== g[k]); return `<div class="grw"><div class="pic">${App.thumb(p)}</div><div><b>${esc(p.name)}</b><small>${_`Équipement d’origine : ${kits(p.gear, K)}`}</small>${chg(gain(p, p.gear, g))}</div>${seg('gr-sel', [[0, _`Garder`], [1, _`Moderniser`]], +on).replaceAll('data-act="gr-sel"', `data-act="gr-sel" data-p="${p.id}"`)}</div>`; };
  if (!L.length) return open(_`Équipement des usines`, `<p>${_`Toutes vos usines emploient votre équipement actuel.`}</p>`, '', 'gear');
  const T = L.filter(p => !pick_.size || pick_.has(p.id));
  open(_`Équipement des usines`, `<p>${_`Votre équipement : ${kits(g)}. Une usine gardée telle quelle reste dessinée et calculée avec son équipement d’origine : ses totaux et son courant sont ceux qu’elle a vraiment.`}</p><div class="gsm"><b>${pick_.size ? _`Moderniser ces ${T.length} usines changerait :` : _`Tout moderniser changerait :`}</b>${chg(sum(T.flatMap(p => gain(p, p.gear, g))))}</div>${L.map(row).join('')}`, `<button class="bt" data-act="shut">${_`Garder tel quel`}</button><button class="cta" data-act="gr-all">${pick_.size ? _`Moderniser (${T.length})` : _`Tout moderniser`}</button>`, 'gear');
}
// Étiquette d'une usine qui garde son équipement d'origine. full : avec le bouton et ce qui changerait.
App.gearTag = (p, full) => { if (!p.gear || !p.nodes.length) return ''; const g = now(), L = gain(p, p.gear, g), K = GK.filter(k => p.gear[k] !== g[k]); if (!L.length) return ''; const t = _`Équipement d’origine : ${kits(p.gear, K)}`; return full ? `<div class="gtg"><b>${t}</b>${chg(L)}<button class="bt" data-act="gr-up" data-v="${p.id}">${GK.some(k => p.gear[k] < g[k]) ? _`Moderniser` : _`Suivre votre équipement`}</button></div>` : `<span class="gtc">${t}</span>`; };
App.gearNote = () => { const n = kept().length; return n ? `<button class="bt wide" data-act="gr-open">${n > 1 ? _`${n} usines gardent leur équipement d’origine` : _`Une usine garde son équipement d’origine`}</button>` : ''; };
}
