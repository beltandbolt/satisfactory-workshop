// Terrain, inspecteur, calculateur. Expose `App` aux autres vues (pages.js, map.js).
const App = {};
{
const $ = s => document.querySelector(s), CELL = 48, SZ = CELL * W;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const NF = {}, nf = q => { q = Math.round(q * 1e4) / 1e4; const a = Math.abs(q), d = Math.abs(q - Math.round(q)) < .005 || a >= 1000 ? 0 : a >= 10 ? 1 : 2; return (NF[LANG + d] ||= new Intl.NumberFormat(LANGS[LANG].loc, { maximumFractionDigits: d })).format(+q); }; // un format gardé par langue : le refaire à chaque nombre coûtait cher
const pcs = v => v + (/^(en|zh|pt)$/.test(LANG) ? '%' : '\u00a0%'); // l'espace avant % dépend de la langue
const mw = q => Math.abs(q) >= 1e4 ? nf(q / 1000) + ' GW' : nf(q) + ' MW';
// Virgule ou point, au choix. Les milliers écrits comme l'app les affiche (« 1,000 » en anglais, « 1.000 » en allemand) sont reconnus.
const num = v => { let s = String(v).replace(/[\s\u00a0\u202f]/g, ''); const k = /^(en|zh)$/.test(LANG) ? ',' : /^(de|es|pt)$/.test(LANG) ? '.' : ''; if (k && (k === ',' ? /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/ : /^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/).test(s)) s = s.replaceAll(k, ''); const n = parseFloat(s.replace(',', '.')); return isFinite(n) ? n : NaN; };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- État et sauvegarde ----
const KEY = 'atelier-usine-v1';
const DEF = { plans: [], cur: null, gone: {}, view: 'build', set: { lang: myLang(), snd: 1, belt: 4, pipe: 1, mk: 2, alts: [], lock: true, fold: false, tips: true, x: true, eq: false, theme: 'light', size: 'auto' },
  calc: { mode: 'rate', have: [], want: 'IronPlateReinforced', rate: 0, alts: 'std', rec: null, burn: false, only: false, gen: '', kind: 'part', ph: 0 },
  prog: { phase: 0, limit: false, cre: false, off: [], ms: MILES.filter(m => m[3] === 't').map(m => m[0]), hours: {}, margin: 25 }, tpl: { tab: 'p0', size: 1 }, tr: { item: 'IronPlate', rate: 1200, by: 'time', rt: 10, m: 2000 }, map: { hide: [], pur: [1, 1, 1], finds: [], sel: [], used: [], clock: 100 }, me: { done: false, seen: false, goal: '', start: '', base: null, own: {}, qty: {}, inf: {}, toured: false } };
let S = structuredClone(DEF); S.game = 'a'; S.games = [{ id: 'a', name: '' }];
{ const o = STORE.load(DEF); if (o) S = { ...S, ...o, set: { ...DEF.set, ...o.set }, calc: { ...DEF.calc, ...o.calc }, prog: { ...DEF.prog, ...o.prog }, tpl: { ...DEF.tpl, ...o.tpl }, tr: { ...DEF.tr, ...o.tr }, map: { ...DEF.map, ...o.map }, me: { ...DEF.me, ...o.me } }; }
LANG = LANGS[S.set.lang] ? S.set.lang : 'fr'; REALPICS = wantReal(S.set);
let P, C, sel = null, fresh = new Set(), undo = [], redo = [], cloud = null, tSave;
const name = i => i === 'Power' ? tr('Électricité') : i === 'Geyser' ? tr('Geyser') : local2(ITEMS[i][0], META[i][0]);
const mname = m => local2(MACH[m][1], MACH[m][0]);
const unit = i => i === 'Power' ? ' MW' : i === 'Geyser' ? ' MW' : fluid(i) ? ' m³/min' : '/min';
const rname = r => RATE[r].gen ? name(Object.keys(RATE[r].in)[0]) : LANG === 'en' || RATE[r].alt ? RATE[r].name : name(Object.keys(RATE[r].out)[0]);
// Recettes « alternatives » données par une recherche du M.A.M. (pas par un disque dur) : cocher la recherche suffit.
// S.prog.limit = false : tout est débloqué (créatif, but « ratios » ou accueil passé). used() = les alternatives que les calculs emploient d'office.
const mamAlts = () => (S.prog.limit ? S.prog.ms : Object.keys(MS)).flatMap(id => MS[id]?.rec || [])/* Charbon de bois et biocharbon viennent aussi avec la recherche */.filter(r => RATE[r]?.alt && !(S.prog.limit && (S.prog.off || []).includes('r:' + r)));
const used = () => new Set([...S.set.alts, ...mamAlts()]), mine = () => S.prog.limit ? used() : new Set(Object.values(RATE).filter(r => r.alt).map(r => r.id)), stdSet = () => { const m = mamAlts(); return m.length ? new Set(m) : null; };
let lkKey = '', lkVal = {};
// ---- Parties : chacune a ses usines, sa phase, ses déblocages, sa carte et sa base ----
const PART = ['plans', 'cur', 'prog', 'tpl', 'tr', 'calc', 'map', 'me'], GEAR = ['belt', 'pipe', 'mk', 'alts', 'lb', 'lp'], gkey = id => KEY + '-' + id;
const gname = (id = S.game) => { const k = S.games.findIndex(g => g.id === id); return S.games[k]?.name || _`Partie ${k + 1}`; };
const pack = () => ({ ...Object.fromEntries(PART.map(k => [k, S[k]])), plans: S.plans.map(lite), gear: Object.fromEntries(GEAR.map(k => [k, S.set[k]])) });
const stash = id => STORE.stash(id, DEF);
function game(id) {
  if (id === S.game) return true; const was = JSON.stringify(pack()); try { localStorage.setItem(gkey(S.game), was); } catch { toast(_`Plus assez de place sur cet appareil pour changer de partie.`); return false; }
  return enter(id);
}
// Ouvre une partie rangée sous sa clé, sans rien garder de celle qui était ouverte.
function enter(id) {
  const o = stash(id) || {}, D = structuredClone(DEF); S.game = id;
  for (const k of PART) { const v = Array.isArray(D[k]) || !D[k] || typeof D[k] !== 'object' ? o[k] ?? D[k] : { ...D[k], ...o[k] }; if (k === 'me' || k === 'map') { for (const j in S[k]) delete S[k][j]; Object.assign(S[k], v); } else S[k] = v; } // d'autres fichiers gardent S.me et S.map sous la main
  for (const k of GEAR) S.set[k] = o.gear?.[k] ?? D.set[k];
  if (!S.plans.length) { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.demo = true; p.t = 0; S.plans.push(p); }
  if (local()) try { localStorage.removeItem(gkey(id)); } catch {} shut(); App.reset?.(); dock(); openPlan(S.plans.find(p => p.id === S.cur) || S.plans[0]); go('build'); labels(); return true;
}
let gsure = '';
function games() {
  open(_`Mes parties`, `<p style="margin-bottom:12px">${_`Chaque partie garde ses propres usines, sa phase, ses déblocages, sa carte et sa base. Rien ne se mélange.`}</p>${S.games.map(g => { const on = g.id === S.game, o = on ? S : stash(g.id) || {}; return `<div class="gm${on ? ' on' : ''}"><div><input class="txt" data-gn="${g.id}" value="${esc(gname(g.id))}" maxlength="40" aria-label="${_`Nom de la partie`}"><small>${o.prog?.cre ? _`Créatif` : _`Phase ${(o.prog?.phase || 0) + 1}`} · ${_`${(o.plans || []).filter(p => p.saved && p.nodes.length).length} usines enregistrées`}</small></div>${on ? `<b class="now">${_`Ouverte`}</b>` : `<button class="cta" data-act="g-go" data-v="${g.id}">${_`Jouer`}</button><button class="bt del" data-act="g-del" data-v="${g.id}">${gsure === g.id ? _`Toucher encore pour supprimer pour de bon` : _`Supprimer`}</button>`}</div>`; }).join('')}`, `<button class="cta" data-act="g-new">${_`Commencer une nouvelle partie`}</button>`, 'games');
  sheet.querySelectorAll('[data-gn]').forEach(i => i.oninput = () => { S.games.find(g => g.id === i.dataset.gn).name = i.value.trim(); local(); labels(); });
}
const myMs = () => S.prog.limit ? Object.assign(new Set(S.prog.ms), { off: new Set(S.prog.off) }) : Object.assign(new Set(Object.keys(MS)), { off: new Set() }), msKey = () => S.prog.limit ? S.prog.ms.join() + '|' + (S.prog.off || []).join() : '*';
const lk = () => { if (!S.prog.limit) return {}; const k = msKey(); if (k !== lkKey) { lkKey = k; lkVal = locks(myMs()); } return { locked: lkVal.locked, noRaw: lkVal.noRaw }; };
const altsOf = v => v === 'all' ? 'all' : v === 'mine' ? used() : stdSet(); // recettes permises : la base par défaut, le reste se choisit
const mineQ = () => ({ ...lk(), alts: used().size ? used() : null }); // tout ce que le joueur a coché
let clK = '', clV = {}; const closed = i => { const l = lk(); if (!l.locked) return false; if (i === 'Geyser') return isShut('b:GeneratorGeoThermal'); const k = lkKey + '|' + S.set.alts.join(); if (k !== clK) { clK = k; clV = {}; } return clV[i] ??= i in RAW ? l.noRaw.has(i) : !NATURE.includes(i) && !Object.values(RATE).some(r => i in r.netOut && !oreSwap(r) && (r.alt ? mine().has(r.id) && !l.locked.has(r.id) : !l.locked.has(r.id))); };
// ---- Verrouillage : une seule règle pour toute l'app. Référence : 'i:pièce', 'r:recette' ou 'b:bâtiment'. ----
const shutR = id => { const l = lk(), r = RATE[id]; return !!l.locked && (l.locked.has(id) || !!r.alt && !mine().has(id) || !!r.gen && Object.keys(r.in).some(closed)); };
const isShut = ref => { const id = ref.slice(2); return ref[0] === 'i' ? closed(id) : ref[0] === 'r' ? shutR(id) : !!lk().locked && !lkVal.has(ref); };
const lkc = ref => isShut(ref) ? ' lkd' : '', lka = ref => isShut(ref) ? ` aria-disabled="true" data-lk="${ref}"` : '';
const lit = (L, ref) => S.prog.limit ? [...L.filter(x => !isShut(ref(x))), ...L.filter(x => isShut(ref(x)))] : L; // ce qui est débloqué d'abord
// Ce qui manque pour ouvrir une référence : jalons ou recherches (identifiants) et recettes de disque dur ('$recette').
function opens(ref) {
  if (!isShut(ref)) return []; const k = ref[0], id = ref.slice(2), r = RATE[id], L = lkVal, top = Math.max(...PHASES[S.prog.phase].tiers), far = m => MS[m].kind === 'r' ? top + .5 : MS[m].tier, one = k => L.has(k) ? [] : [...(OPENS[k] || [])].sort((a, b) => far(a) - far(b)).slice(0, 1); // un jalon de la phase, sinon la recherche qui donne la même chose
  if (k === 'b') return one(ref); if (k === 'r') return [...new Set([...one('b:' + r.m), ...(r.alt ? mine().has(id) ? [] : ['$' + id] : one(ref)), ...(r.gen ? Object.keys(r.in).flatMap(i => opens('i:' + i)) : [])])];
  if (id in RAW) return one('b:' + RAWBLD[id]);
  return Object.values(RATE).filter(r => id in r.netOut && !oreSwap(r)).map(r => { const o = opens('r:' + r.id); return [o, r.alt * 1e4 + (Object.keys(r.out)[0] === id ? 0 : 2000) + (r.id.startsWith('Unpack') ? 1000 : 0) + o.reduce((s, x) => s + (MS[x] ? 10 + MS[x].tier : 50), 0)]; }).sort((a, b) => a[1] - b[1])[0]?.[0] || [];
}
const openTxt = id => id[0] === '$' ? `${RATE[id.slice(1)].name} (${_`disque dur`})` : `${tr(MS[id].en)}, ${MS[id].kind === 'r' ? _`recherche du M.A.M.` : MS[id].tier ? _`palier ${MS[id].tier}` : _`démarrage du HUB`}`;
const late = id => (MS[id]?.tier ?? 99) + (MS[id]?.kind === 'r' ? 20 : 0), lockMsg = refs => { const L = [...new Set([refs].flat().flatMap(opens))].sort((a, b) => late(a) - late(b)); return _`Verrouillé.` + (L.length ? ' ' + _`S’obtient avec : ${L.slice(0, 3).map(openTxt).join(' + ')}${L.length > 3 ? '…' : ''}` : ''); };
const lacks = s => S.prog.limit && s?.ok ? [...Object.keys(s.recipes).filter(shutR).map(r => 'r:' + r), ...Object.keys(s.raw).filter(closed).map(i => 'i:' + i)] : [];
// Liste des déblocages qui manquent à un calcul, avec ce que chacun apporte.
function lackBox(refs) {
  if (!refs.length) return ''; const G = new Map(); for (const f of refs) for (const o of opens(f)) G.set(o, (G.get(o) || new Set()).add(f[0] === 'r' ? rname(f.slice(2)) : name(f.slice(2))));
  const L = [...G].sort((a, b) => late(a[0]) - late(b[0]));
  return `<div class="lkb"><b>${_`Déblocages manquants`}</b><p>${_`Les chiffres servent à planifier. La construction exige :`}</p><ul>${L.slice(0, 7).map(([o, n]) => `<li><b>${esc(openTxt(o))}</b>${o[0] === '$' ? '' : `<small>${esc([...n].slice(0, 5).join(', '))}${n.size > 5 ? '…' : ''}</small>`}</li>`).join('')}${L.length > 7 ? `<li>${_`et ${L.length - 7} de plus`}</li>` : ''}</ul><button class="bt wide" data-act="to-prog">${_`Ouvrir Progression`}</button></div>`;
}
lineGear = () => S.set; // le meilleur convoyeur et le meilleur tuyau débloqués dans la partie ouverte
// L'usine ouverte peut garder son équipement d'origine (gear.js) : tout ce qui la dessine ou la compte passe par kit() et cnt().
const kit = () => P?.gear || S.set, cnt = (n, p = P) => inGear(p, () => count(n, (p?.gear || S.set).mk)), other = () => KIT !== (P?.gear || null);
const local = () => { regear(); return STORE.write(S, DEF); };
// ---- Un bâtiment ne prend qu'un convoyeur : le nombre de broyeurs, de conteneurs et de lignes suit l'équipement du joueur ----
let gearK = ''; const gk = () => [S.game, S.set.belt, S.set.pipe, S.set.mk].join('/');
// Groupes éclatés dont le nombre de bâtiments ne correspond plus au débit. all : les foreuses aussi.
function uneven(p, c, all) {
  if (p.id && KIT !== (p.gear || null)) return inGear(p, () => uneven(p, c, all));
  const G = {}, into = {}; for (const n of p.nodes) if (n.g && (isEnd(n) || all && n.k === 'src')) (G[n.g] ||= []).push(n); for (const l of p.links) (into[l.b] ||= []).push(l);
  return Object.values(G).some(L => { const [n] = L, q = L.reduce((s, m) => s + m.rate, 0); if (n.k === 'src') { const { g, ex, bs, md, ...o } = n; return cnt({ ...o, rate: q }, p) !== L.length; } const from = new Set(L.flatMap(m => (into[m.id] || []).map(l => l.a))); return L.length !== linesFor(n.item, q || L.reduce((s, m) => s + (c.st[m.id].got[n.item] || 0), 0) + [...from].reduce((s, id) => s + (c.st[id].left[n.item] || 0), 0)); });
}
// Remet une usine automatique en accord avec l'équipement. Vrai si elle a changé ; ce qui est marqué construit le reste.
function tune(p, all) {
  if (p.man || !p.nodes.length) return false; const mk = S.set.mk, here = p === P, live = here && S.view === 'build', had = p.nodes.some(n => n.g); if (!live && !had && drawn(p, mk) > LOT) return fitLines(p);
  const c = compute(p, S.set); if (!fitLines(p, true) && !shutUp(p) && !(had && (uneven(p, c, all) || lanesKey(p) !== (p.ln || '')))) return false;
  const x0 = Math.min(...p.nodes.map(n => n.x)), y0 = Math.min(...p.nodes.map(n => n.y)), to = had ? melt(p) : {}; fitLines(p); if (here) { rev++; asleep = null; sel = to[sel] || sel; }
  if (drawn(p, mk) > LOT && shutUp(p)) { Object.assign(p, shrink(p)); if (live) expand(p, mk, false); else delete p.rt; } else { const r = unfold(p, mk); if (had || r) tidy(p, p.nodes, x0, y0); }
  if (here && sel && !p.nodes.some(n => n.id === sel)) sel = p.nodes.some(n => n.id === sel + '_0') ? sel + '_0' : null; return true;
}
function regear() { const k = gk(); if (k === gearK || !P) return false; const [g, ...a] = gearK.split('/'), all = g === S.game; gearK = k; if (g) App.newKit(all ? kitOf({ belt: a[0], pipe: a[1], mk: a[2] }) : null); return S.plans.map(p => tune(p, all)).some(Boolean); }
let rev = 0; // change à chaque retouche de l'usine : dit s'il faut recalculer et redessiner
function save() { rev++; P.t = Date.now(); const ok = local(); if (cloud) { clearTimeout(tSave); tSave = setTimeout(() => cloud(P), 1200); } return ok || !!cloud; }
// Un autre onglet a changé la sauvegarde : l'usine ouverte est remplacée si la sienne est plus récente, puis l'écran suit.
let tM; STORE.on({ state: () => ({ S, D: DEF }), cloud: () => cloud, merged: () => { const q = S.plans.find(p => p.id === P?.id); if (q && q !== P) { P = q; wake(); sel = null; undo = []; redo = []; } clearTimeout(tM); tM = setTimeout(() => { if (!S.plans.includes(P)) { if (!S.plans.length) S.plans.push(mkPlan(NEW())); openPlan(S.plans[0]); } REALPICS = wantReal(S.set); if (!sheet.hidden && sheet.querySelector('[data-n],[data-act=swapto]')) shut(); theme(); refresh(); }, 30); } }); // une fenêtre sur une machine de l'ancienne version se ferme
const mkPlan = n => ({ id: uid(), gm: S.game, saved: false, ph: S.prog.phase, name: n, nodes: [], links: [], t: Date.now() });
const NEW = () => tr('Nouvelle usine');
const pnm = n => ['Nouvelle usine', ...[EN, ES, PT, DE, RU, ZH].map(D => D['Nouvelle usine'])].includes(n) ? NEW() : n; // une usine jamais nommée suit la langue
function openPlan(p, later) { if (P && P !== p) { rest(); asleep = null; } P = p; if (!p.man && !p.eq && !p.rt && p.links.length && drawn(p, S.set.mk) <= LOT) tidy(p); // plans d'avant les manifolds
  S.cur = p.id; MAN.clear(); sel = MAN.selL = null; undo = []; redo = []; rev++; local(); if (!later) { wake(); render(); fit(); } } // later : la vue qui s'ouvre juste après dessine elle-même
// Une usine géante n'est gardée que par groupes dans l'historique et sur l'appareil (voir model.js).
let snapC = null;
const snap = () => { snapC = lot(P) ? shrink(P) : null; const { nodes, links } = snapC || P; return JSON.stringify([nodes, links, !!P.man, !!P.h, !!P.x, !!P.eq, snapC ? null : P.rt || [], P.ln || '', P.gear || 0]); };
const restore = s => {
  const [nodes, links, man, h, x, eq, rt, ln, g] = JSON.parse(s), c = { nodes, links }; rev++; g ? P.gear = g : delete P.gear;
  if (!rt && lot(P) && sig(shrink(P), P, true) === sig(c, { h, x, eq }, true)) { putBack(P, c); return true; } // vrai : seules des places ou des états ont changé
  Object.assign(P, { nodes, links, man, h, x, eq, rt: rt || [], ln }); if (!rt) expand(P, S.set.mk);
};
// Hors de l'onglet Usine, une usine géante se replie : les autres pages la lisent vite. Rien n'a changé au retour ? Les machines reviennent telles quelles.
let asleep = null; const shutUp = p => p.nodes.some(n => !n.g && (p.x && !n.x0 || n.x1) && cnt(n, p) > 1); // reste-t-il un groupe à éclater ?
function rest() { if (!lot(P)) return; const c = shrink(P); asleep = { p: P, nodes: P.nodes, links: P.links, rt: P.rt, k: sig(c, P, true) }; P.nodes = c.nodes; P.links = c.links; delete P.rt; rev++; }
function wake() {
  if (S.view !== 'build') return; const z = asleep, mk = S.set.mk; asleep = null; if (P.man || drawn(P, mk) <= LOT || !shutUp(P)) return void tune(P); rev++; if (drawn(P, mk) > MOST_) { P.x = false; P.nodes.forEach(n => { delete n.x1; delete n.ps; }); return; }
  const c = { nodes: P.nodes, links: P.links }; if (z?.p === P && z.k === sig(c, P, true)) { P.nodes = z.nodes; P.links = z.links; P.rt = z.rt; putBack(P, c); } else expand(P, mk);
}
const melt = p => { if (!lot(p)) return fold(p); const to = {}; p.nodes.forEach(n => { if (n.g) to[n.id] = n.g; }); Object.assign(p, shrink(p)); return to; }; // replie tout
const lay = p => { if (lot(p)) return Object.assign(p, shrink(p, true)); if (p.nodes.some(n => n.g) && (p.ln || lanesKey(p))) { fold(p); p.nodes.forEach(n => { if (n.ps) n.ps = n.ps.map(q => [null, null, q[2]]); }); unfold(p, S.set.mk); } tidy(p); }; // range tout ; une usine géante se range en se redéployant
// Au-delà, l'app prévient avant d'éclater : ce que l'appareil supporte sans ralentir.
const MOST_ = 4e4, /* limite absolue : un débit de 1e9 figerait la page */ heavy = () => (navigator.deviceMemory || 8) < 4 || matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 600 ? 5000 : 12000;
// Après chaque geste, les groupes éclatés sont redéployés : une machine de plus = un dessin de plus.
const MAXX = LOT, form = p => [p.nodes.length, p.links.length, !!p.h, !!p.x, !!p.eq].join();
function spread(p, was) { // was : { k, f } structure d'une usine géante avant le geste
  if (p.man) return; // à la main, une icône ×3 reste une icône
  const mk = S.set.mk, m = drawn(p, mk);
  if (m > LOT && (shutUp(p) || p.nodes.some(n => n.g))) {
    if (was && was.f === form(p) && !shutUp(p)) return;
    if (m > MOST_ || !was && m > heavy() && !spread.ok) { if (p.nodes.some(n => n.g || n.ps)) { fold(p); tidy(p); } p.x = false; p.nodes.forEach(n => { delete n.ps; delete n.x1; }); toast(_`${nf(m)} machines : une icône par étape est conservée.`, m > MOST_ ? undefined : ['burst', _`Tout éclater`]); return; }
    Object.assign(p, shrink(p)); expand(p, mk, !!was && was.k === sig(p, p)); fresh.clear(); return;
  }
  const had = new Set(p.nodes.map(n => n.id)), open = p.nodes.some(n => n.g), again = open && uneven(p, compute(p, S.set)); if (again) fold(p); // plus ou moins de broyeurs qu'avant
  const r = unfold(p, mk); if (r === 'tidy' || again || open && lanesKey(p) !== (p.ln || '')) tidy(p); if (!r) return; p.nodes.forEach(n => had.has(n.id) || fresh.add(n.id));
}
// Un réglage touche tout le groupe : on replie, on applique, act() redéploie.
const whole_ = fn => act(() => { if (P.nodes.some(n => n.g)) { const to = melt(P); sel = to[sel] || sel; C = compute(P, S.set); } return fn(); });
const shape = p => p.nodes.map(n => n.id).join() + '|' + p.links.map(l => l.a + l.b + l.i).join();
function act(fn, free, same) { // same : seules des places ou des états changent, le calcul reste bon
  if (other()) return inGear(P, () => act(fn, free, same));
  const s = snap(), was = snapC && { k: sig(snapC, P), f: form(P) }, ids = new Set(P.nodes.map(n => n.id)), ok = !free && !was && !P.man && P.nodes.length > 1 && neat(P), k = was ? '' : shape(P), x0 = Math.min(...P.nodes.map(n => n.x)), y0 = Math.min(...P.nodes.map(n => n.y)), hand = P.man; let r;
  try { r = fn(); App.digs?.check(true); if (hand && !P.man && machines(P, S.set.mk) > LOT) P.x = false; if (!P.man && !lot(P)) fitLines(P); spread(P, was); } catch (e) { restore(s); sel = null; render(); throw e; } // une action qui échoue ne laisse jamais une usine à moitié changée
  fresh.forEach(id => ids.has(id) && fresh.delete(id));
  // une usine bien rangée le reste
  if (ok && !P.man && !P.eq && !lot(P) && shape(P) !== k && !neat(P)) tidy(P, P.nodes, x0, y0);
  if (sel && !P.nodes.some(n => n.id === sel)) sel = P.nodes.some(n => n.id === sel + '_0') ? sel + '_0' : null; if (snap() !== s) { undo.push(s); if (undo.length > 80) undo.shift(); redo = []; save(); } render(same); return r; }

// ---- Vue ----
const V = { x: 0, y: 0, s: 1 }, field = $('#field'), world = $('#world');
// Sol : des calques qui glissent et s'étirent, repeints seulement quand le zoom a changé d'un tiers.
const layer = (e, size, x, y, a) => { // un motif qui se répète tous les « size » pixels, ancré au terrain, d'opacité a
  const c = e.style; c.visibility = a > .01 ? '' : 'hidden'; if (!(a > .01)) return; c.opacity = a; if (!(size / e.g > .75 && size / e.g < 1.33)) { e.g = size; c.backgroundSize = `${size}px ${size}px`; }
  const at = v => (v % size - size) % size; c.transform = `translate(${at(x)}px,${at(y)}px) scale(${size / e.g})`;
};
// Un vrai terrain, comme dans un jeu : carrés et brins d'herbe forment une seule image, toujours aux mêmes proportions. C'est le dézoom qui s'arrête, pas le sol qui change.
// Une usine énorme a des carrés trois ou neuf fois plus grands, choisis d'après sa taille et non d'après le zoom : même vue en entier, ils restent visibles.
const floor = () => layer($('#bfloor'), CELL * 2 * V.s * (V.u || 1), V.x, V.y, 1);
const turf = (L, x, y, s) => { if (s > 0) layer(L[0], 320 * s, x, y, 320 * s > 14 ? 1 : 0); };
// Le plus loin où l'on peut reculer : l'usine entière, avec un bon tour de terrain libre autour.
let farK = ''; function far() {
  farK = P.id + P.nodes.length + innerWidth;   let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const n of P.nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
  const w = (x1 - x0) * CELL + SZ * 2, h = (y1 - y0) * CELL + SZ * 2, m = P.nodes.length ? Math.min(.45, .62 * Math.min(innerWidth / w, innerHeight / h)) : .45;
  V.u = 3 ** Math.max(0, Math.ceil(Math.log(11 / (CELL * m)) / Math.log(3))); return m;
}
App.turf = turf; const lawn = field.getElementsByClassName('turf');
function view() {
  world.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
  if (farK !== P.id + P.nodes.length + innerWidth) far(); floor(); turf(lawn, V.x, V.y, V.s); world.classList.toggle('far', V.s < (world.classList.contains('far') ? .54 : .48)); BIG.view(); if (P.man) MAN.onView();
}
const toWorld = (x, y) => [(x - V.x) / V.s, (y - V.y) / V.s];
function zoom(k, x, y) { const s = Math.min(1.6, Math.max(Math.min(far(), V.s), V.s * k)), f = s / V.s; V.x = x - (x - V.x) * f; V.y = y - (y - V.y) * f; V.s = s; view(); }
const land = () => innerWidth > innerHeight;
const box4 = e => { const r = $(e).getBoundingClientRect(); return r.width && r.height ? r : null; };
// partie du terrain qui n'est couverte par aucun panneau
function area() {
  const nav = box4('#nav'), dock = slimL() ? null : box4('#dock'), insp = box4('#insp'), hud = $('#hud').getBoundingClientRect(), cta = box4('#go'), sd = box4('#side'), col = sd && sd.height > sd.width ? sd.left - 4 : 1e9; // outils en colonne à côté de la fiche
  if (land()) return { l: Math.max(nav.right, dock ? dock.right : 0), r: insp ? Math.min(insp.left, col) : innerWidth, t: Math.max(hud.bottom, slimL() ? 0 : 50), b: ((P.man || innerHeight <= 520) && cta && !insp ? cta.top : innerHeight) - (document.body.classList.contains('step') ? 72 : 8) }; // à la main, rien ne doit rester sous les boutons ni sous la barre d'étape
  return { l: 0, r: innerWidth, t: Math.max(hud.bottom, 90) + 4, b: Math.min(insp ? insp.top : 1e9, dock ? dock.top : 1e9, cta && !insp ? cta.top : 1e9, nav.top) };
}
function fit() {
  if (S.view !== 'build') return; const A = area(), w = A.r - A.l - (land() ? 0 : Math.max(62, innerWidth - (box4('#side')?.left ?? innerWidth))), h = A.b - A.t;
  if (!P.nodes.length) { V.s = Math.min(.8, w / 480); V.x = A.l + w / 2 - SZ / 2 * V.s; V.y = A.t + h / 2 - SZ / 2 * V.s; far(); return view(); }
  const rt = P.man ? P.links.flatMap(l => l.pts.map(p => [0, 0, p[0], p[1]])) : !P.eq && P.nodes.length < 400 ? (P.rt || []).flatMap(r => r.seg) : [], xs = P.nodes.map(n => n.x * CELL).concat(rt.map(s => s[2] * CELL - SZ / 2)), ys = P.nodes.map(n => n.y * CELL).concat(rt.map(s => s[3] * CELL - SZ / 2)), mx = P.man ? 40 : P.h ? 74 : 24, x0 = Math.min(...xs) - mx, x1 = Math.max(...xs) + SZ + mx, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + SZ + (P.h ? 24 : 76);
  V.s = Math.min(1, (w - 16) / (x1 - x0), h / (y1 - y0)); far();
  const room = w;
  V.x = A.l + (room - (x1 - x0) * V.s) / 2 - x0 * V.s; V.y = A.t + (h - (y1 - y0) * V.s) / 2 - y0 * V.s; view();
}
// Après Annuler : si presque tout est sorti de l'écran, on recadre.
const seen = () => { const A = area(), n = P.nodes.filter(n => { const x = (n.x * CELL + SZ / 2) * V.s + V.x, y = (n.y * CELL + SZ / 2) * V.s + V.y; return x > A.l && x < A.r && y > A.t && y < A.b; }).length; if (P.nodes.length && n < P.nodes.length * .5) fit(); };
function reveal(n) { // garde le bâtiment choisi visible et lisible
  if (V.s < .5) zoom(.62 / V.s, (n.x * CELL + SZ / 2) * V.s + V.x, (n.y * CELL + SZ / 2) * V.s + V.y);
  const s = V.s, A = area(), x = n.x * CELL * s + V.x, y = n.y * CELL * s + V.y, m = 66 * s, hi = A.t + m, lo = Math.max(hi, A.b - SZ * s - m), R = A.r - SZ * s - (land() ? 20 : 66);
  if (y > lo) V.y -= y - lo; else if (y < hi) V.y += hi - y;
  if (x < A.l + 20) V.x += A.l + 20 - x; else if (x > R) V.x -= x - R;
  view();
}

// ---- Rendu ----
const sprite = n => n.via ? stopOf(n) : isLogi(n) ? { split: 'Splitter', merge: 'Merger', tee: 'PipeJunction' }[n.k] : n.k === 'r' ? RATE[n.r].m : n.k === 'out' ? 'StorageContainerMk1' : n.k === 'sink' ? 'ResourceSink' : (C.st[n.id]?.ext || extractor(n, kit().mk))?.m || inlet(n.item);
// Une gare dit son sens sur le plan : ce qui y arrive, ou ce qui en part
const way = n => n.k === 'src' ? _`Arrivage` : _`Envoi`, WAY = { src: 'M12 3v11M7 9.500l5 5 5-5M4 20h16', out: 'M12 15V4M7 8.500l5-5 5 5M4 20h16' }, waySvg = k => `<svg viewBox="0 0 24 24"><path d="${WAY[k]}"/></svg>`;
// Nom sur la carte du bâtiment : « Quai de fret pour fluides » n'y tient pas, sa pièce dit déjà que c'est un fluide.
const stopNm = b => { const t = mname(b); return STOPS[b].fl && t.length > 18 ? mname(b === 'FluidTruckStation' ? 'TruckStation' : 'TrainDockingStation') : t; };
const byHand = n => n.k === 'src' && !n.via && NATURE.includes(n.item), HANDSVG = '<svg viewBox="0 0 24 24"><path d="M8 12.500V5.800a1.500 1.500 0 0 1 3 0V11m0-6.500a1.500 1.500 0 0 1 3 0V11m0-4.700a1.500 1.500 0 0 1 3 0V14c0 4-2.300 7-6 7-3 0-4.300-1.400-5.700-4l-2-3.800a1.500 1.500 0 0 1 2.600-1.500L8 14"/></svg>';
// Comment le joueur obtient chaque matière
const HOW = { Leaves: () => _`Cueillez les buissons et les plantes.`, Wood: () => _`Coupez des arbres à la tronçonneuse.`, Mycelia: () => _`Cueillez des champignons, surtout dans les grottes.`, HogParts: () => _`Abattez des hogs, puis ramassez leurs restes.`, SpitterParts: () => _`Abattez des cracheurs, puis ramassez leurs restes.`, StingerParts: () => _`Abattez des dardeurs, puis ramassez leurs restes.`, HatcherParts: () => _`Détruisez des éclosoirs, puis ramassez leurs restes.`, Crystal: () => _`Ramassez des limaces énergétiques. La carte les situe.`, Crystal_mk2: () => _`Ramassez des limaces énergétiques. La carte les situe.`, Crystal_mk3: () => _`Ramassez des limaces énergétiques. La carte les situe.` };
const color = i => i === 'Water' ? '#5fb4ea' : META[i][3];
const lanes = (i, q) => bats(q / (fluid(i) ? PIPES[kit().pipe] : BELTS[kit().belt]));
function curve(a, b, da, db) { // le long de l'axe principal (u) et en travers (w)
  const H = P.h, X = H ? 'x' : 'y', Y = H ? 'y' : 'x';
  const u1 = a[X] * CELL + SZ - 4, w1 = a[Y] * CELL + SZ / 2 + da, u2 = b[X] * CELL + 4, w2 = b[Y] * CELL + SZ / 2 + db, up = u2 < u1 + 30, k = up ? 150 : Math.max(46, (u2 - u1) * .45), sx = up && Math.abs(w1 - w2) < 60 ? 260 : 0;
  const r = [[w1, u1], [w1 + sx, u1 + k], [w2 + sx, u2 - k], [w2, u2]], q = r.flatMap(([w, u]) => H ? [u, w] : [w, u]);
  return { d: `M${q[0]} ${q[1]}C${q.slice(2).join(' ')}`, at: t => [0, 1].map(o => { const u = 1 - t; return u ** 3 * q[o] + 3 * u * u * t * q[2 + o] + 3 * u * t * t * q[4 + o] + t ** 3 * q[6 + o]; }) };
}
// Convoyeurs toujours gris. Tuyaux : une gaine claire et, au centre, la couleur du fluide telle que le jeu la donne (mFluidColor du fichier Docs). Le modèle (Mk.1, Mk.2…) est écrit le long de la ligne.
const BELTC = '#7d8697', CASE = '#e3e8ee', FLUIDC = { Water: '#7ab0d4', LiquidOil: '#190019', HeavyOilResidue: '#6d2d78', LiquidFuel: '#eb7d15', LiquidTurboFuel: '#d4292e', RocketFuel: '#bd251a', IonizedFuel: '#d55f1a', LiquidBiofuel: '#3b532c', AluminaSolution: '#c1c1c1', SulfuricAcid: '#ffff00', NitricAcid: '#d9d9a2', DissolvedSilica: '#e2beee', NitrogenGas: '#595959', DarkEnergy: '#fdaff9', QuantumEnergy: '#76f5e8' };
const lineC = i => i === 'vide' ? '#aeb6c0' : i && i !== '*' && fluid(i) ? FLUIDC[i] || FLUIDC.Water : BELTC;
// Tracé d'une ligne. w : largeur du contour d'un convoyeur ; go : ce qui y circule (faux : rien, 'rev' : à l'envers).
const lineSvg = (d, i, w = 13, go = true) => { const f = lineC(i), pipe = i === 'vide' || i !== '*' && fluid(i), run = (c, k, z) => go ? `<path class="flow${pipe ? ' fp' : ''}${go === 'rev' ? ' rev' : ''}" d="${d}" stroke="${c}" stroke-width="${z}"/>` : ''; return pipe ? `<path d="${d}" stroke="${INK}" stroke-width="${w + 2}"/><path d="${d}" stroke="${CASE}" stroke-width="${w - 1}"/><path d="${d}" stroke="${f}" stroke-width="${w - 4.5}"/>${run('#ffffffa6', 0, 2)}` : `<path d="${d}" stroke="${INK}" stroke-width="${w}"/><path d="${d}" stroke="${f}" stroke-width="${w - 5}"/>${run(tint(f, .6), 0, 3.5)}`; };
const mkOf = (i, q) => { const f = fluid(i), T = f ? PIPES : BELTS, own = kit()[f ? 'pipe' : 'belt'], one = q / lanes(i, q), k = T.findIndex(c => c >= one - 1e-3); return `Mk.${(k < 0 ? own : Math.min(k, own)) + 1}`; };
// Écrit le modèle à intervalles réguliers sur chaque tronçon droit, jamais au milieu : l'étiquette du débit s'y trouve.
const aside = (x, y, v, D) => { for (const [X, Y] of D) if (Math.abs(v ? y - Y : x - X) < 42 && Math.abs(v ? x - X : y - Y) < 20) return v ? [x, Y + 46] : [X + 46, y]; return [x, y]; }; // jamais sur un séparateur ou un fusionneur
const marks = (segs, txt, D = []) => segs.map(([a, b, c, d]) => { const L = Math.abs(a - c) + Math.abs(b - d); if (L < 96) return ''; const n = Math.max(1, Math.round(L / 330)), v = Math.abs(a - c) < 1; let o = ''; for (let k = 0; k < n; k++) { const t = (k + .25) / n, [x, y] = aside(a + (c - a) * t, b + (d - b) * t, v, D); o += `<text class="mkt" x="${x}" y="${y}"${v ? ` transform="rotate(-90 ${x} ${y})"` : ''}>${txt}</text>`; } return o; }).join('');
const chipOf = (l, q, [x, y]) => { const ln = lanes(l.i, q); return `<button class="chip${q < .005 ? ' dry' : ln > 1 ? ' over' : ''}" data-link="${l.id}" style="left:${x}px;top:${y}px" aria-label="${esc(name(l.i))} ${nf(q)}">${icon(l.i)}${nf(q)}${ln > 1 ? ` · ${_`${ln} lignes`}` : ''}</button>`; }; // débit, posé sur la ligne
// Là où une ligne se divise ou se rejoint : l'image du vrai bâtiment, comme en mode manuel. Un point qui fait les deux montre les deux.
const HUB = 36, hubSrc = m => esc(picOf('m:' + m) || 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${DRAW[m]()}</svg>`)), hubsAt = ([x, y, k], i) => { const X = x * CELL, Y = y * CELL; return fluid(i) ? [['PipeJunction', X, Y]] : k === 2 ? [['Merger', X - 13, Y - 9], ['Splitter', X + 13, Y + 9]] : [[k ? 'Merger' : 'Splitter', X, Y]]; };
const hubs = r => r.dot.map(d => hubsAt(d, r.i).map(([m, x, y]) => `<image href="${hubSrc(m)}" x="${x - HUB / 2}" y="${y - HUB / 2}" width="${HUB}" height="${HUB}"/>`).join('')).join('');
// Un trajet de manifold : une seule ligne par produit, à angle droit, qui longe les machines.
function drawNet(r, k) {
  const c = v => v * CELL, ls = P.links.filter(l => covers(r, l)); if (!ls.length) return ['', '', ls]; const q = ls.reduce((s, l) => s + C.flow[l.id], 0), live = new Set(ls.flatMap(l => [l.a, l.b]));
  let d = r.seg.map(s => `M${c(s[0])} ${c(s[1])}L${c(s[2])} ${c(s[3])}`).join('');
  for (const [id, x, y, x2, y2] of r.drop) { const n = C.N[id], a = r.at[id]; if (!n || !live.has(id)) continue; const out = ls.some(l => l.a === id); if (n.x === a[0] && n.y === a[1]) { if (x !== x2 || y !== y2) d += `M${c(x)} ${c(y)}L${c(x2)} ${c(y2)}`; } else { const [px, py] = out ? [x2, y2] : [x, y], mx = c(n.x) + SZ / 2, my = c(n.y) + SZ / 2; d += out ? `M${mx} ${my}H${c(px)}V${c(py)}` : `M${c(px)} ${c(py)}V${my}H${mx}`; } }
  const dots = hubs(r);
  return [`${lineSvg(d, r.i)}${dots}${marks(r.seg.map(e => e.map(c)), mkOf(r.i, q), r.dot.map(e => [c(e[0]), c(e[1])]))}`, r.chip ? chipOf(ls[0], q, r.chip.map(c)) : '', ls];
}
// Lien hors manifold : un coude, avec la place de son étiquette
function elbow(l) {
  const a = C.N[l.a], b = C.N[l.b], H = P.h, p = H ? [a.x * CELL + SZ, a.y * CELL + SZ / 2, b.x * CELL, b.y * CELL + SZ / 2] : [a.y * CELL + SZ, a.x * CELL + SZ / 2, b.y * CELL, b.x * CELL + SZ / 2], m = (p[0] + p[2]) / 2, far = Math.max(p[1], p[3]) + SZ * .75;
  const pts = p[2] > p[0] + 20 ? [[p[0], p[1]], [m, p[1]], [m, p[3]], [p[2], p[3]]] : [[p[0], p[1]], [p[0] + 30, p[1]], [p[0] + 30, far], [p[2] - 30, far], [p[2] - 30, p[3]], [p[2], p[3]]], xy = pts.map(v => H ? v : [v[1], v[0]]);
  return { xy, z: pts.length > 4 ? [(xy[2][0] + xy[3][0]) / 2, (xy[2][1] + xy[3][1]) / 2] : [(xy[1][0] + xy[2][0]) / 2, (xy[1][1] + xy[2][1]) / 2] };
}
// Mode équilibré : décalage de chaque lien au départ et à l'arrivée
function shifts() {
  const off = {}, side = (key, other) => { const g = {}; P.links.forEach(l => (g[l[key]] ||= []).push(l)); for (const k in g) g[k].sort((p, q) => P.h ? C.N[p[other]].y - C.N[q[other]].y : C.N[p[other]].x - C.N[q[other]].x).forEach((l, i, a) => (off[l.id] ||= {})[key] = (i - (a.length - 1) / 2) * Math.min(26, 104 / a.length)); };
  side('a', 'b'); side('b', 'a'); return off;
}
function drawLinks() {
  world.classList.toggle('man', !!P.man); if (P.man) { MAN.draw(); world.classList.toggle('still', P.nodes.length > 60); world.classList.toggle('h', !!P.h); return; } $('#ports').innerHTML = '';
  if (!P.eq) {
    let svg = '', chips = ''; const seen = new Set(); (P.rt || []).forEach((r, k) => { const [s, h, ls] = drawNet(r, k); svg += s; chips += h; ls.forEach(l => seen.add(l.id)); });
    P.links.forEach((l, k) => { if (seen.has(l.id)) return; const q = C.flow[l.id], { xy, z } = elbow(l), d = 'M' + xy.map(v => v.join(' ')).join('L');
      svg += lineSvg(d, l.i) + marks(xy.slice(1).map((v, k) => [...xy[k], ...v]), mkOf(l.i, q));
      chips += chipOf(l, q, z); });
    $('#belts').innerHTML = svg + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips; world.classList.toggle('still', P.nodes.length > 40); world.classList.toggle('h', !!P.h); return;
  }
  const off = shifts();
  let svg = '', chips = ''; const n = {};
  for (const l of P.links) {
    const q = C.flow[l.id], c = curve(C.N[l.a], C.N[l.b], off[l.id].a, off[l.id].b), k = n[l.b] = (n[l.b] || 0) + 1, [x, y] = c.at([.5, .36, .64][k % 3]);
    svg += lineSvg(c.d, l.i, 17) + [.2, .8].map(t => { const [x, y] = c.at(t); return `<text class="mkt" x="${x}" y="${y}">${mkOf(l.i, q)}</text>`; }).join('');
    chips += chipOf(l, q, [x, y]);
  }
  $('#belts').innerHTML = svg + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips;
  world.classList.toggle('still', P.links.length > 45); world.classList.toggle('h', !!P.h);
}
// Combien de bâtiments derrière une icône : machines, foreuses, broyeurs, conteneurs. 0 : un seul conteneur ou broyeur, rien à dire.
const built = n => n.via ? C.st[n.id]?.hop?.k || 1 : n.k === 'src' && n.item === 'NitrogenGas' ? Math.ceil((C.st[n.id]?.ext || extractor(n, kit().mk)).n - 1e-3) : cnt(n), tally = n => { if (n.sh) return 0; const k = built(n); return k > 1 || n.k === 'r' || n.k === 'src' && C.st[n.id].ext ? k : 0; };
// Ce qu'un bâtiment affiche
function face(n) {
  const s = C.st[n.id], main = mainOut(n), gen = n.k === 'r' && RATE[n.r].gen, miss = Object.keys(s.miss), it = gen ? Object.keys(RATE[n.r].in)[0] : main;
  const rate = gen ? mw(-s.mw) : n.k === 'r' ? nf(s.make[main] || 0) + unit(main) : n.k === 'src' ? nf(n.rate) + unit(n.item) : n.k === 'sink' ? nf(s.points) + _` pts/min` : nf(s.got[n.item] || 0) + unit(n.item);
  const lab = n.via ? stopNm(stopOf(n)) : gen ? mname(RATE[n.r].m) : n.k === 'sink' ? mname('ResourceSink') : n.k === 'out' ? _`Livraison` : name(main);
  const ct = tally(n);
  return { s, it, rate, lab, ct, miss, left: Object.keys(s.left) };
}
function nodeHtml(n) {
  if (isLogi(n)) return MAN.nodeHtml(n);
  const { s, it, rate, lab, ct, miss, left } = face(n);
  const bub = (i, c) => `<button class="bub ${c}" data-bub="${c === 'miss' ? 'in' : 'out'}" data-n="${n.id}" data-i="${i}" aria-label="${c === 'miss' ? _`Il manque` : _`Disponible :`} ${esc(name(i))}">${icon(i)}<b>${c === 'miss' ? '−' + nf(s.miss[i]) : '+' + nf(s.left[i])}</b></button>`;
  return `<div class="node ${n.k}${P.man && n.rot & 1 ? ' rv' : ''}${sel === n.id ? ' sel' : ''}${miss.length ? ' bad' : ''}${n.done ? ' done' : ''}${fresh.has(n.id) ? ' pop' : ''}" data-node="${n.id}" role="button" tabindex="0" aria-label="${esc(lab)} ${rate}" style="left:${n.x * CELL}px;top:${n.y * CELL}px${fresh.has(n.id) ? `;animation-delay:${Math.min(1400, Math.round((P.h ? n.x * 3 + n.y : n.y * 3 + n.x) * grow))}ms` : ''}"><div class="sp">${mach(sprite(n))}</div><div class="it">${icon(it)}</div>${n.via ? `<div class="ct hnd" title="${way(n)}">${waySvg(n.k)}${ct ? `<span>×${ct}</span>` : P.man && n.rot & 1 ? '' : `<span>${way(n)}</span>`}</div>` : byHand(n) ? `<div class="ct hnd" title="${_`Dépôt manuel`}">${HANDSVG}<span>${_`À la main`}${ct ? ' ×' + ct : ''}</span></div>` : n.sh ? `<div class="ct hnd shr">${_`Partagée`}</div>` : ct ? `<div class="ct"${ct < 2 ? " data-one" : ""}>×${ct}</div>` : ''}<div class="lb"><span>${esc(lab)}</span><b>${rate.replace(/( ?m³)?\/min$/, '<u>$&</u>')}</b></div>${miss.length && !P.man ? `<div class="bubs up">${miss.map(i => bub(i, 'miss')).join('')}</div>` : ''}${left.length && !P.man ? `<div class="bubs dn">${left.map(i => bub(i, s.block.includes(i) ? 'block' : '')).join('')}</div>` : ''}</div>`;
}
let grow = 0;
const burst_ = () => P.nodes.some(n => n.g) && !P.nodes.some(n => cnt(n) > 1); // tout est-il éclaté ?
// Bouton de la barre, toujours là : il ouvre un petit menu, pour les machines (groupées ou éclatées) et pour les convoyeurs (automatiques ou manuels).
const SPLIT = 'M9.500 9.500h5v5h-5zM8 3H3v5M3 3l5 5M16 3h5v5M21 3l-5 5M8 21H3v-5M3 21l5-5M16 21h5v-5M21 21l-5-5', GROUP = 'M8 8h8v8H8zM3 3l4 4M21 3l-4 4M3 21l4-4M21 21l-4-4', HANDM = 'M3 7h7v10h11M17 13l4 4-4 4M4 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4';
function burstB() {
  const bb = $('#burstb'), all = P.nodes.length ? burst_() : !!S.set.x, t = P.man ? _`Manuel` : all ? _`Tout regrouper` : _`Tout éclater`; bb.classList.toggle('on', all || !!P.man); bb.firstElementChild.firstElementChild.setAttribute('d', P.man ? HANDM : all ? GROUP : SPLIT); $('#burstb span').textContent = t; bb.setAttribute('aria-label', t); if (!$('#modem').hidden) modes(true);
}
function modes(on) {
  const m = $('#modem'), b = $('#burstb'); m.hidden = !on; b.setAttribute('aria-expanded', !!on); if (!on) return; $('#toast').classList.remove('on'); const all = P.nodes.length ? burst_() : !!S.set.x, some = !P.nodes.length || P.nodes.some(n => cnt(n) > 1), svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`, bt = (act, v, sel, d, t, s, off) => `<button data-act="${act}" data-v="${v}" class="${sel ? 'on' : ''}" aria-pressed="${!!sel}" ${off ? 'disabled' : ''}>${svg(d)}<span><b>${t}</b><small>${s}</small></span></button>`;
  m.innerHTML = `<h3>${_`Machines`}</h3>${P.man ? `<p>${_`En mode manuel, chaque machine est déjà dessinée.`}</p>` : bt('md-x', 1, all, SPLIT, _`Tout éclater`, _`Chaque machine dessinée et branchée`, !all && !some) + bt('md-x', 0, !all, GROUP, _`Tout regrouper`, _`Une icône par étape, avec le nombre`, !all && !some)}<h3>${_`Convoyeurs et tuyaux`}</h3>${bt('md-m', 0, !P.man, 'M5 12.500l4.500 4.500L19 7.500', _`Automatiques`, _`Je relie et je range tout`)}${bt('md-m', 1, P.man, HANDM, _`Manuels`, _`Vous posez chaque ligne vous-même`)}`;
  const r = b.getBoundingClientRect(), w = m.offsetWidth * Z, h = m.offsetHeight * Z, col = $('#side').offsetHeight > $('#side').offsetWidth; // barre en colonne (téléphone) : le menu s'ouvre à côté
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, col ? r.left - w - 8 : r.right - w)) / Z + 'px'; const nt = $('#nav').getBoundingClientRect().top, low = nt > innerHeight / 2 ? nt : innerHeight; /* debout, la barre du bas recouvrait le dernier choix */ m.style.top = Math.max(8, Math.min(low - h - 8, col ? r.top : r.bottom + 8)) / Z + 'px';
}
function render(same) {
  if (other()) return inGear(P, () => render(same));
  const giant = !P.man && P.nodes.length > LOT, key = P.id + '|' + rev + '|' + S.set.mk; if (giant) fresh.clear(); const born = fresh.size; if (born) { const u = P.nodes.map(n => P.h ? n.x * 3 + n.y : n.y * 3 + n.x), lo = Math.min(...u); grow = born > 3 && lo >= 0 ? 1100 / Math.max(1, Math.max(...u)) : 0; }
  if (!giant || !C || C.key !== key && !same) C = compute(P, S.set); C.key = key; if (sel && !C.N[sel]) sel = null; if (!P.man) MAN.clear();
  if (giant) BIG.draw(); else { BIG.off(); $('#nodes').innerHTML = P.nodes.map(nodeHtml).join(''); drawLinks(); if (!P.man && machines(P, S.set.mk) > LOT) BIG.warm(); } fresh.clear(); if (born > 3) { world.classList.remove('grow'); void world.offsetWidth; world.classList.add('grow'); }
  App.mark(); $('#pname').textContent = pnm(P.name); $('#gn').textContent = S.games.length > 1 ? gname() : ''; world.classList.toggle('xx', P.nodes.some(n => n.g)); auto();
  const net = C.tot.gen - C.tot.use, e = C.issues.length;
  $('#stats').innerHTML = P.nodes.length ? `<button data-act="report">${icon('Power')}${C.tot.gen ? (net >= 0 ? _`${mw(net)} en trop` : _`${mw(-net)} manquants`) : _`${mw(C.tot.use)} requis`}</button>${e ? `<button class="warn" data-act="issues">${_`${e} à régler`}</button>` : `<button class="fine" data-act="issues">${_`Équilibrée`}</button>`}` : '';
  const tip = !S.set.tips || !P.nodes.length ? '' : C.issues.some(i => i.t === 'miss') ? _`Bulle rouge : il manque une pièce. Touche-la pour choisir comment la produire.` : e ? _`Bulle jaune : un sous-produit est coincé. Touche-la pour lui trouver un usage.` : !sel ? (matchMedia('(hover:hover)').matches ? _`Cliquez sur un bâtiment ou un convoyeur pour le régler. Glissez un bâtiment pour le déplacer.` : _`Touche un bâtiment pour le régler. Garde le doigt dessus pour le déplacer.`) : '';
  const mt = P.man && MAN.tip(); $('#hint').hidden = P.man ? !mt : !tip; $('#hint').innerHTML = P.man ? mt : tip && `<span>${tip}</span><button data-act="notips">${_`Masquer`}</button>`; burstB();
  $('#side [data-act=steps]').classList.toggle('on', !!App.steps?.on);
  $('[data-act=undo]').disabled = !undo.length; $('[data-act=redo]').disabled = !redo.length;
  document.body.classList.toggle('sel', !!sel || !!(P.man && MAN.selL) || !!App.steps?.on); inspect(); App.steps?.veil();
}
// Carte d'accueil : montre d'emblée que l'usine peut se bâtir seule. Disparaît dès qu'on s'en sert ou qu'on la ferme.
// État d'une usine : projet, en cours ou terminée. Cocher les machines une à une compte aussi.
const ST = () => ({ plan: [_`À bâtir`, _`Pour plus tard : pas encore commencée dans le jeu`], wip: [_`En cours`, _`Tu la construis en ce moment, seule ou avec d’autres`], done: [_`Terminée`, _`Construite dans le jeu. Elle disparaît des propositions`] });
const stOf = p => { const N = p.nodes.filter(n => n.k !== 'out' && !isLogi(n)), d = N.filter(n => n.done).length; return p.st === 'done' || N.length && d === N.length ? 'done' : p.st === 'wip' || d ? 'wip' : 'plan'; };
const setSt = (p, v) => { const was = stOf(p); if (v === 'done' || was === 'done' || v === 'plan') p.nodes.forEach(n => { n.done = v === 'done'; if (n.ps) n.ps.forEach(q => q[2] = n.done); }); p.st = v; };
const stPick = (act, cur, x = '') => `<div class="stp">${Object.entries(ST()).map(([v, [l, d]]) => `<button data-act="${act}" data-v="${v}" ${x} class="${v}${v === cur ? ' on' : ''}" aria-pressed="${v === cur}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
const ICO = { save: '<svg viewBox="0 0 24 24"><path d="M5 3h11l4 4v14H4V3zM8 3v6h7V3M8 21v-7h8v7"/></svg>', ok: '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.500"/></svg>' };
function auto() {
  App.nextBar?.(P);
  const kb = $('#keep'); kb.hidden = !P.nodes.length; kb.className = P.saved ? 'ok ' + stOf(P) : ''; kb.innerHTML = P.saved ? `${ICO.ok}<span><b>${ST()[stOf(P)][0]}</b><small>${_`Changer l’état`}</small></span>` : `${ICO.save}<span><b>${_`Enregistrer`}</b><small>${S.games.length > 1 ? _`dans « ${esc(gname())} »` : _`dans Ma base`}</small></span>`;
  const e = $('#auto'), empty = !P.nodes.length; e.hidden = !empty; if (e.hidden) return; e.classList.add('mid');
  e.innerHTML = App.propose();
}
function select(id) { if (id && App.steps?.on) return App.steps.pick(id); if (id && $('#toast').classList.contains('tb')) $('#toast').classList.remove('on', 'tb'); sel = id; MAN.selL = null; render(); if (id) reveal(C.N[id]); }

// ---- Inspecteur ----
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const stepper = (id, v, w = '') => `<span class="st"><button data-step="${id}" data-d="-1" aria-label="${_`Moins`}">−</button><input id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${w}"><button data-step="${id}" data-d="1" aria-label="${_`Plus`}">+</button></span>`;
const plain = q => { const s = String(Math.round(q * 1000) / 1000); return LANG === 'en' || LANG === 'zh' ? s : s.replace('.', ','); };
const seg = (act, o, cur, ref) => `<div class="seg">${o.map(([v, l]) => { const on = String(cur) === String(v); return `<button data-act="${act}" data-v="${v}" class="${on ? 'on' : ref ? lkc(ref(v)) : ''}"${!on && ref ? lka(ref(v)) : ''}>${l}</button>`; }).join('')}</div>`; // ref : réglage verrouillé tant que le bâtiment ne l'est pas
const opts = (act, o, cur) => `<div class="op">${o.map(([v, l, d]) => `<button data-act="${act}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>`;
const inf = k => `<button class="inf" data-act="info" data-k="${k}" aria-label="${_`Explication`}">i</button>`;
const INFO = {
  grid: () => _`Ce que vos centrales produisent, moins ce que vos usines consomment. Seules les usines terminées comptent ; en gris, le résultat une fois tout construit. En rouge, avec un moins : il manque ce courant. À zéro, la production égale la consommation.`,
  todo: () => _`Les pièces qu’il faut livrer ou payer pendant cette phase. Une usine que tu planifies ici coche sa pièce toute seule.`,
  net: () => _`Ce que tes usines livrent, moins ce que tes autres usines vont chercher ailleurs. En rouge : il en manque.`,
  near: () => _`Filons les plus proches de ta base que tu n’as pas marqués exploités, à vol d’oiseau. Les distances au sol sont plus longues.`,
  relief: () => _`Relief reconstruit à partir de l’altitude exacte de plus de 2 000 ressources et objets. Entre deux points, la forme est une estimation. Les frontières des biomes suivent la grille du wiki, elles sont donc approximatives.`,
  mobs: () => _`Points d’apparition placés par le jeu, lus dans ses fichiers et vérifiés dans des sauvegardes. Le nombre compte les points, pas les animaux : un point peut en faire naître plusieurs. Les espèces sans point d’apparition, comme le Flying Manta, ne sont pas listées.`,
  dep: () => _`Tas de minerai à récolter à la main, en quantité finie. Le contenu de certains est fixé par le jeu, tout l’uranium par exemple. Les autres le tirent au sort dans chaque partie : aucune carte ne peut le connaître d’avance.`,
  clock: () => _`Vitesse de la machine. Au-dessus de 100 %, il faut des éclats énergétiques, et le courant grimpe plus vite que la production.`,
  pur: () => _`Marquée sur le nœud dans le jeu. Un nœud pur donne deux fois plus qu’un normal, un impur deux fois moins.`,
  hand: () => _`Certaines matières ne se produisent pas : feuilles, bois, mycélium, restes de créatures, limaces. Vous les ramassez, puis les déposez dans un conteneur relié à l’usine.`,
  alts: () => _`Base : les recettes d’origine, par défaut. Avec les autres réglages, je retiens la recette la plus économe pour chaque pièce. Vous pouvez aussi choisir pièce par pièce, plus bas.`,
  have: () => _`Saisissez le débit : les ressources suivent. Saisissez une ressource : elle devient une limite, et le débit suit. L’eau est illimitée.`,
  mapmax: () => S.prog.limit ? _`Tous les filons et puits de la carte, à 100 % de cadence, avec votre foreuse Mk.${S.set.mk}. Vos usines enregistrées dans cette partie comptent aussi, même celles qui restent à bâtir. L’eau est illimitée.` : _`Tous les filons et puits de la carte, à 100 % de cadence, avec la meilleure foreuse. Vos usines enregistrées dans cette partie comptent aussi, même celles qui restent à bâtir. L’eau est illimitée.`,
  wire: () => _`Manifold : la ligne passe devant toutes les machines et chacune se sert. Les ratios restent justes, mais il faut quelques minutes pour que tout se remplisse. Équilibré : le débit est divisé d’avance avec des séparateurs et des groupeurs, donc tout démarre en même temps.`,
  draw: () => _`Modifiable à tout moment avec le bouton Affichage, ou dans la fiche d’une machine.`,
  gear: () => _`Sert à dire combien de convoyeurs, de tuyaux ou de foreuses il te faut. Choisis le meilleur que tu as débloqué.`,
  hours: () => _`Le temps pendant lequel l’usine terminée doit tourner pour fabriquer toutes les pièces de la phase. La construction n’est pas comptée. Moins d’heures donne une usine plus grosse, donc plus longue à bâtir. Au-delà d’un certain chiffre, elle ne rapetisse plus : il reste toujours une machine de chaque pièce débloquée.`,
  margin: () => _`Une production en plus, prête pour la phase suivante, pour ne pas devoir reconstruire. 25 % suffit pour bien démarrer.`,
  mam: () => _`Le M.A.M. est la machine de recherche. Coche ce que tu y as étudié : caterium, quartz, soufre…`,
  altr: () => _`Des recettes de rechange, souvent plus efficaces, débloquées en analysant les disques durs des épaves.`,
  size: () => _`Juste la phase : le minimum. Prévoir la suite : une réserve pour la phase suivante. Grande : deux fois « Prévoir la suite » : les pièces sont prêtes deux fois plus vite, mais il y a deux fois plus à bâtir.`,
  world: () => _`Total de la carte avec des foreuses Mk.${S.prog.limit ? S.set.mk : 3}, à 100 %, sans surcadençage ni accélérateur. Tu changes le modèle de foreuse dans Réglages.`,
  rt: () => _`Du départ jusqu’au retour au même quai, chargement et déchargement compris.`,
  carry: () => _`Combien d’objets ou de m³ doivent arriver chaque minute à destination.`,
  mk: () => _`Mk.1, Mk.2 et Mk.3 extraient de plus en plus vite. Le débit affiché en tient compte.`,
};
const drawOpt = () => `<h3>${_`Comment dessiner l’usine`} ${inf('draw')}</h3>` + opts('drawx', [[1, _`Plan éclaté`, _`Chaque machine est dessinée et branchée, comme dans le jeu`], [0, _`Plan épuré`, _`Une seule icône par étape, avec le nombre (×4)`]], +S.set.x) + `<h3>${_`Branchements`} ${inf('wire')}</h3>` + opts('wirex', [[0, _`Manifold`, _`Une ligne droite longe chaque rangée de machines. Propre et compact`], [1, _`Équilibré`, _`Chaque machine reçoit sa part exacte par ses propres lignes. Plus chargé`]], +S.set.eq);
const altTag = r => (r.alt ? `<span class="tag">${_`alternative`}</span>` : '') + (shutR(r.id) ? `<span class="tag no">${_`pas débloquée`}</span>` : '');
const low = i => esc(LANG === 'de' ? name(i) : name(i).toLowerCase());
function inspect() {
  const el = $('#insp'), n = sel && C.N[sel]; if (App.steps?.draw(el)) return; if (P.man && MAN.inspect(el)) return; el.hidden = !n; if (!n) return;
  const s = C.st[n.id], r = n.k === 'r' && RATE[n.r], main = mainOut(n), grp = n.g ? P.nodes.filter(m => m.g === n.g) : [n], many = grp.length > 1, sum = f => grp.reduce((t, m) => t + f(m), 0), num = cnt(n);
  const io = (o, got, bad, dir) => Object.keys(o).map(i => `<button class="${i in bad ? 'ko' : ''}" data-act="${dir}" data-n="${n.id}" data-i="${i}">${icon(i)}<span><b>${o[i] === Infinity ? nf(got[i] || 0) : i in bad && dir === 'in' ? `${nf(got[i] || 0)} / ${nf(o[i])}` : nf(o[i])}${unit(i)}</b>${esc(name(i))}</span></button>`).join('');
  // pourquoi plusieurs bâtiments, ou une cadence réduite : un branchement ne dépasse pas un convoyeur
  const capTxt = i => { const f = fluid(i); return `${nf(lineCap(i))}${unit(i)} (${f ? _`Tuyau` : _`Convoyeur`} Mk.${kit()[f ? 'pipe' : 'belt'] + 1})`; }, nb = many ? grp.length : num;
  const why = P.man ? '' : nb > 1 && (isEnd(n) || n.k === 'src' && !s.ext) ? `<p class="nt">${_`${nf(nb)} bâtiments : chacun n’a qu’un branchement, limité à ${capTxt(n.item)}.`}</p>` : n.lim ? `<p class="nt">${_`Cadence réduite et machines ajoutées : un branchement ne dépasse pas ${capTxt([...Object.entries(s.need), ...Object.entries(s.make)].sort((a, b) => b[1] / lineCap(b[0]) - a[1] / lineCap(a[0]))[0][0])}.`}</p>` : '';
  const lock = `<button class="sw${S.set.lock ? ' on' : ''}" data-act="lock" aria-pressed="${S.set.lock}"><span>${_`Garder les ratios`}<small>${S.set.lock ? _`Toute la chaîne suit quand tu changes un chiffre` : _`Seul ce bâtiment change`}</small></span></button>`;
  const boom = P.man ? MAN.extra(n) : many ? `<div class="bts x2"><button class="bt" data-act="burst1">${_`Regrouper ces ${nf(grp.length)}`}</button><button class="bt" data-act="burst" data-v="0">${_`Tout regrouper`}</button></div>` : num > 1 ? `<div class="bts x2"><button class="bt" data-act="burst1">${_`Éclater ces ${nf(num)}`}</button><button class="bt" data-act="burst" data-v="1">${_`Tout éclater`}</button></div>` : '';
  const feed = Object.keys(s.miss).length ? `<button class="cta" data-act="feed">${_`Construire tout ce qu’il lui faut`}</button>` : '';
  const head = (p, k, t, d) => `<div class="hd">${artFixed() ? `<span class="pic">${p}</span>` : `<button class="pic" data-act="pic" data-i="${k}" aria-label="${_`Changer l’image`}">${p}</button>`}<div><h2>${t}</h2><p>${d}</p></div><button class="x" data-act="desel" aria-label="${_`Fermer`}">${X}</button></div>`;
  let h, more = '';
  if (r) {
    const alts = recipesFor(main).length;
    h = head(mach(r.m), 'm:' + r.m, esc(mname(r.m)), `${esc(rname(n.r))}${altTag(r)}<br>${r.gen ? _`Produit ${mw(-s.mw)}` : _`Consomme ${mw(s.mw)}`}`) + `
    ${many ? `<p class="nt">${_`Une des ${grp.length} machines du groupe. Les réglages changent tout le groupe.`}</p>` : ''}<div class="ctl"><label for="f-n">${_`Bâtiments`}${stepper('f-n', sum(m => m.n), _`Nombre de bâtiments`)}</label><label for="f-q">${r.gen ? _`Puissance (MW)` : _`Production` + unit(main)}${stepper('f-q', plain(sum(m => r.gen ? -C.st[m.id].mw : C.st[m.id].make[main] || 0)), _`Production`)}</label></div>
    ${r.geo != null ? '' : `<label class="fld" for="f-c" style="margin-top:8px">${_`Cadence`} ${pcs(nf(n.c))} ${inf('clock')}${n.c > 100.05 ? ` · ${_`${Math.ceil((n.c - 100) / 50 - 1e-3)} éclat(s) par machine`}` : ''}<input id="f-c" type="range" min="1" max="250" step="1" value="${Math.round(n.c)}"></label>`}
    <div class="io"><div><h3>${_`Entrées`}</h3>${io(s.need, s.got, s.miss, 'in') || `<p>${_`Aucune`}</p>`}</div><div><h3>${_`Sorties`}</h3>${io(s.make, s.used, {}, 'out') || `<p>${mw(-s.mw)}</p>`}</div></div>
    ${Object.keys(r.loop).map(i => `<p class="nt">${_`Renvoie ${nf(r.loop[i] * amount(n))}${unit(i)} de ${low(i)} en boucle vers son entrée (déjà déduit).`}</p>`).join('')}`;
    if (alts > 1 && !r.gen) more = `<button class="bt" data-act="swap">${_`Autre recette (${alts - 1})`}</button>`;
  } else {
    const e = s.ext, hb = byHand(n), t = { src: e ? mname(e.m) : hb ? _`Dépôt manuel dans un conteneur` : fluid(n.item) ? _`Entrée par tuyau` : _`Conteneur d’entrée`, out: _`Livraison`, sink: mname('ResourceSink') }[n.k];
    const stop = n.via && stopOf(n); h = stop ? head(mach(stop), 'm:' + stop, esc(mname(stop)), `${n.k === 'src' ? _`Arrive ici : ${esc(name(n.item))}` : _`Part d’ici : ${esc(name(n.item))}`}<br>${_`Consomme ${mw(s.mw)}`}`) : head(icon(n.item), n.item, esc(name(n.item)), `${esc(t)}${e ? ` · ${mw(s.mw)}` : ''}${n.k === 'sink' ? ` · ${_`${nf(sum(m => C.st[m.id].points))} points/min`}` : ''}`);
    if (n.k !== 'sink') h += `<div class="ctl"><label for="f-q">${n.k === 'src' ? _`Débit` : _`Objectif`}${unit(n.item)}${stepper('f-q', n.rate ? plain(sum(m => m.rate)) : '', _`Débit`)}</label><label>${n.k === 'src' ? _`Disponible` : _`Reçu`}<span class="st ro">${nf(n.k === 'src' ? s.left[n.item] || 0 : sum(m => C.st[m.id].got[n.item] || 0))}</span></label></div>`;
    if (n.via) h += App.hopBox(n, s.hop);
    if (e && n.item !== 'Water' && !n.sh) h += `<div class="fld" style="margin-top:10px">${_`Pureté du nœud`} ${inf('pur')}${seg('pur', [['imp', _`Impur`], ['norm', _`Normal`], ['pur', _`Pur`]], n.pur || 'norm')}</div>`;
    if (e && !n.sh) h += `<p class="nt">${_`${bats(e.n)} × ${esc(mname(e.m))} à ${nf(e.n / bats(e.n) * 100)} %, soit ${nf(e.per)}${unit(n.item)} chacun au maximum.`}</p>`;
    if (e) h += App.digs.note(n);
    if (hb) { const q = sum(m => m.rate); h += `<div class="hbx">${HANDSVG}<div><b>${_`Vous déposez cette matière vous-même.`}</b><p>${HOW[n.item]()}</p><p>${_`Quantité : ${nf(q * 60)} par heure de jeu. Un conteneur plein dure ${nf(24 * ITEMS[n.item][4] / q / 60, 1)} h.`}</p></div></div>`; }
    if (n.k !== 'sink' && (n.item !== 'Water' || n.via) && !hb) more = `<button class="bt" data-act="haul" data-i="${n.item}" data-q="${n.k === 'src' ? n.rate : n.rate || s.got[n.item] || 0}"${n.via ? ` data-rt="${n.rt}"` : ''}>${_`Calculer le transport`}</button>`;
  }
  if (el.dataset.n !== n.id) el.scrollTop = 0; el.dataset.n = n.id;
  el.innerHTML = h.replace('<div class="ctl">', feed + '<div class="ctl">') + why + (n.k === 'sink' ? '' : lock) + boom + `<a class="wk" target="_blank" rel="noopener" href="${WIKI.url(n.via ? MACH[stopOf(n)][1] : ITEMS[r ? main : n.item]?.[0] || MACH[r.m][0])}">${_`Voir sur le wiki`} ↗</a>` + App.codex.link(r ? 'm:' + r.m : n.via ? 'm:' + stopOf(n) : n.item) + `<div class="bts">${more}<button class="bt${n.done ? ' on' : ''}" data-act="done">${n.done ? _`Construit` : _`Marquer construit`}</button><button class="bt" data-act="dup">${_`Dupliquer`}</button><button class="bt del" data-act="del">${_`Démolir`}</button></div>`; if (P.man) MAN.relier(el, n);
}
function setField(id, v) {
  if (!C.N[sel] || !(v > 0)) return render();
  whole_(() => {
    const n = C.N[sel];
    const was = n.k === 'r' ? amount(n) : n.rate;
    if (id === 'f-n') { n.n = Math.max(1, Math.round(v)); }
    if (id === 'f-rt') { n.rt = Math.min(600, Math.max(.1, v)); return; }
    if (id === 'f-c') n.c = Math.min(250, Math.max(1, v));
    if (id === 'f-q') { if (n.k !== 'r') n.rate = v; else { const r = RATE[n.r]; setAmount(n, v / (r.gen ? r.out.Power : r.netOut[mainOut(n)])); } }
    const now = n.k === 'r' ? amount(n) : n.rate;
    if (S.set.lock && was > 0 && Math.abs(now / was - 1) > 1e-9) scaleChain(P, n.id, now / was);
    autolink(P, new Set([n.id]));
  });
}

// ---- Panneaux ----
const sheet = $('#sheet'); let onPick = null, back = null;
function open(title, body, foot = '', id = title) { $('#toast').classList.remove('on'); const same = !sheet.hidden && sheet.dataset.t === id, y = same ? sheet.querySelector('.bd').scrollTop : 0; sheet.dataset.t = id; sheet.innerHTML = `<header>${back ? `<button class="bt bk" data-act="close">${_`Retour`}</button>` : ''}<h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="${_`Fermer`}">${X}</button></header><div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}`; sheet.hidden = $('#veil').hidden = false; sheet.classList.toggle('kill', same); sheet.classList.remove('nw'); sheet.querySelector('.bd').scrollTop = y; }
function close() { if (liveT) live(); if (back) { const b = back; back = null; return b(); } sheet.hidden = $('#veil').hidden = true; $('#info').hidden = true; sheet.dataset.t = ''; }
const shut = () => { back = null; close(); };
let tT; const toast = (m, b) => { const t = $('#toast'); t.textContent = m; if (b) t.insertAdjacentHTML('beforeend', `<button data-act="${b[0]}" data-v="1">${b[1]}</button>`); t.classList.toggle('tb', !!b); t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), b ? 9000 : 3200); };
const ing = o => `<span class="ing">${Object.entries(o).filter(([i]) => i !== 'Power').map(([i, q]) => `<span>${icon(i)}${nf(q)}</span>`).join('')}</span>`;
const li = (pic, t, sub, right, data, ref) => `<button class="li${ref ? lkc(ref) : ''}" ${data}${ref ? lka(ref) : ''}><span class="pic">${pic}</span><div><b>${t}</b>${sub}</div>${right ? `<em>${right}</em>` : ''}</button>`;
const score = (r, i) => (r.alt ? 10 : 0) + (Object.keys(r.out)[0] === i ? 0 : 5) + (r.id.startsWith('Unpack') ? 6 : 0) + (oreSwap(r) ? 8 : 0) + (shutR(r.id) ? 20 : 0) - (r.name === ITEMS[i]?.[0] ? 1 : 0);
const recipesFor = i => Object.values(RATE).filter(r => !r.gen && i in r.netOut).sort((a, b) => score(a, i) - score(b, i));
const recRow = (r, a, data) => li(mach(r.m), esc(rname(r.id)) + altTag(r), `<small>${esc(mname(r.m))}</small>` + ing(scaled(r.netIn, a)), '×' + bats(a), data, 'r:' + r.id);

function pick(title, list, cb) {
  onPick = cb;
  open(title, `<div class="srch"><input id="q-item" type="search" placeholder="${_`Chercher en français ou en anglais`}" autocomplete="off"></div><div class="grid" id="g-item"></div>`);
  const draw = () => { $('#g-item').innerHTML = lit(found(list, $('#q-item').value), i => 'i:' + i).map(i => tile('i', i)).join('') || `<p style="grid-column:1/-1">${_`Aucune pièce de ce nom. Essaie un mot plus court.`}</p>`; };
  $('#q-item').oninput = draw; draw(); if (matchMedia('(hover:hover)').matches) $('#q-item').focus();
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').trim();
const found = (list, q) => { q = norm(q); return list.filter(i => !q || norm(i === 'Power' ? 'electricite power energie energy mw' : META[i][0] + ' ' + ITEMS[i][0] + ' ' + name(i)).includes(q)); };
// Logistique : [clé, nom, bâtiment, ce qui le débloque]. Les gares viennent à la suite.
const LOGB = { split: 'Splitter', merge: 'Merger', tee: 'PipeJunction', out: 'StorageContainerMk1', sink: 'ResourceSink' }, LOG = () => [...Object.entries(LOGB).map(([k, b]) => [k, k === 'out' ? _`Conteneur` : mname(b), b, '']), ...Object.entries(STOPS).map(([b, s]) => [b, mname(b), b, s.ref])];
const lref = (t, id) => t === 'l' ? STOPS[id]?.ref : t + ':' + id, lkOf = r => r ? lkc(r) : '', laOf = r => r ? lka(r) : '';
// Une gare se cherche aussi par son véhicule.
const foundL = q => { q = norm(q); return LOG().filter(([k, n, b]) => norm([n, ...MACH[b], ...(STOPS[k]?.v || []).flatMap(v => [v, ...{ train: [_`Train`], truck: ['camion', _`Camion`], tractor: ['tracteur', _`Tracteur`], drone: [_`Drone`] }[v]])].join(' ')).includes(q)); };
const tile = (t, id) => t === 'l' ? `<button class="tile${lkOf(lref(t, id))}" data-t="l" data-id="${id}"${laOf(lref(t, id))}><i>${mach(LOGB[id] || id)}${STOPS[id]?.fl ? `<u>${icon('Water')}</u>` : ''}</i><span>${esc(LOG().find(l => l[0] === id)[1])}</span></button>` : t === 'r' ? `<button class="tile${lkc('r:' + id)}" data-t="r" data-id="${id}"${lka('r:' + id)}><i>${mach(RATE[id].m)}<u>${icon(Object.keys(RATE[id].in)[0])}</u></i><span>${esc(name(Object.keys(RATE[id].in)[0]))}</span></button>` : `<button class="tile${lkc('i:' + id)}" data-t="i" data-id="${id}"${lka('i:' + id)}><i>${icon(id)}</i><span>${esc(name(id))}</span></button>`;
const craft = Object.keys(META).filter(i => Object.values(RATE).some(r => !r.gen && !oreSwap(r) && i in r.netOut) && !(i in RAW));
const inputs = Object.keys(META).filter(i => i !== 'PortableMiner');

// ---- Calculateur ----
/* Le débit et les ressources sont toujours tous deux affichés. mode 'rate' : le débit est saisi, les ressources sont calculées. mode 'max' : une ou plusieurs
   ressources sont saisies, le débit et le reste sont calculés. have : [objet, quantité] ; une ressource à 0 est permise mais calculée ; une pièce vient d'une autre usine. */
const isRes = i => i in RAW || NATURE.includes(i), parts = () => S.calc.have.filter(h => !isRes(h[0])), r2q = q => Math.round(q * 100) / 100;
let ban = null; // recettes interdites le temps d'une suggestion : ces pièces viennent d'une autre usine
function request() {
  const c = S.calc, rate = c.mode !== 'max', have = {};
  for (const [i, v] of c.have) if (!isRes(i)) { if (v > 0) have[i] = v; } else if (!rate && v > 0) have[i] = v; else if (c.only) have[i] = Infinity;
  if (c.want === 'Power' && c.gen === 'mix') return App.mixReq(c, have);
  if (c.kind === 'phase') { const { goals, full } = App.phaseReq(c.ph, c.solo); return { ...full, goals, alts: altsOf(c.alts), burn: c.burn, ...(Object.keys(c.rec || {}).length ? { pins: c.rec } : {}) }; }
  return { goals: { [c.want]: rate ? c.rate : 1 }, max: !rate, ...(c.want === 'Power' ? { net: App.netMW() } : {}), have, only: c.only, alts: altsOf(c.alts), ...(Object.keys(c.rec || {}).length ? { pins: c.rec } : {}), burn: c.burn, ...(c.gen && c.want === 'Power' ? { gens: new Set([c.gen]) } : {}), ...lk(), ...(ban ? { locked: new Set([...(lk().locked || []), ...ban]) } : {}) };
}
const toRate = App.toRate = () => { const c = S.calc; if (c.mode === 'rate') return; c.mode = 'rate'; if (!c.only) c.have = parts(); };
// Une quantité saisie devient la limite ; les autres ressources suivent.
const setRes = (i, v) => { const c = S.calc; if (isRes(i) && c.mode !== 'max') { c.mode = 'max'; c.have = [...(c.only ? c.have.filter(h => isRes(h[0])).map(h => [h[0], 0]) : []), ...parts()]; } const h = c.have.find(h => h[0] === i); h ? h[1] = v : c.have.push([i, v]); lastI = i; };
// « J'ai des ressources » : le nouveau produit vit-il surtout d'une ressource saisie ? Sinon (120 de fer pour du carburant de fusée), la limite ne voudrait plus rien dire et le calcul s'envolerait.
const mainRes = () => { const c = S.calc, r = solve({ ...request(), max: false, goals: { [c.want]: 1 }, have: {}, only: false }), L = Object.keys(r.raw || {}).filter(x => isRes(x) && x !== 'Water').sort((a, b) => r.raw[b] * (RAW[b] || 1) - r.raw[a] * (RAW[a] || 1)); return !L.length || c.have.some(h => h[1] > 0 && (h[0] === L[0] || !isRes(h[0]))); };
// La ressource saisie ne sert plus au nouveau produit : on prend sa ressource principale.
App.refit = () => { const c = S.calc; if (c.mode !== 'max' || c.gen === 'mix') return; const r = solve({ ...request(), max: false, goals: { [c.want]: 1 }, have: {}, only: false }), L = Object.keys(r.raw || {}).filter(x => isRes(x) && x !== 'Water'); if (L.length && !c.have.some(h => r.raw[h[0]])) c.have = [[L.sort((a, b) => r.raw[b] * (RAW[b] || 1) - r.raw[a] * (RAW[a] || 1))[0], 120], ...parts()]; };
// La carte et ce qu'il en reste. Total : tous les filons et puits à 100 %, avec la foreuse du joueur (la meilleure si tout est débloqué). Même règle dans Ma base et pour les centrales.
App.mapTot = () => S.prog.limit ? Object.fromEntries(Object.entries(App.world()).filter(([i]) => i !== 'Water').map(([i, e]) => [i, e.max])) : App.worldMax();
// Ce que prennent déjà les usines enregistrées de la partie ouverte, même celles qui restent à bâtir. Calculé une seule fois tant qu'elles ne changent pas.
let othK = '', othV = null; const others = () => {
  const L = S.plans.filter(p => p.saved && p.nodes.length), k = S.set.mk + '|' + S.set.belt + '|' + L.map(p => p.id + ':' + p.nodes.reduce((t, n) => t + (n.n || 1) * (n.c || 100) + (n.rate || 0) + (n.via ? .5 : 0), p.nodes.length)).join() + JSON.stringify(App.digs.taken()); if (k === othK && othV) return othV;
  const raw = {}; let n = 0; for (const p of L) { const t = mined(compute(p, S.set).tot); let any = false; for (const i in t) if (i !== 'Water' && t[i] > 1e-6) { raw[i] = (raw[i] || 0) + t[i]; any = true; } if (any) n++; } for (const [i, q] of Object.entries(App.digs.taken())) raw[i] = (raw[i] || 0) + q; othK = k; return othV = { raw, n };
};
const leftMap = () => { const w = App.mapTot(), u = others().raw; return Object.fromEntries(Object.entries(w).map(([i, v]) => [i, Math.max(0, v - (u[i] || 0))])); };
// La ressource la plus sollicitée, par rapport à ce qui reste : au-dessus de 1, la carte ne suffit pas
const shareOf = s => { const w = leftMap(); return Object.entries(s.raw).filter(([i, v]) => i in w && v > 1e-6).map(([i, v]) => [i, w[i] > 1e-6 ? v / w[i] : Infinity]).sort((a, b) => b[1] - a[1])[0] || ['OreIron', 0]; };
const capped = q => { const w = leftMap(); return { ...q, cap: w, have: Object.fromEntries(Object.entries(q.have || {}).map(([i, v]) => [i, Math.min(v, w[i] ?? v)])) }; };
function mapMax(q, got, f) { // débit que donne la carte exploitée en entier, avec les recettes choisies
  for (let R = got / Math.max(f, 1e-9) * 3, k = 0; k < 4; k++, R *= 20) { const r = best(capped({ ...q, max: false, have: q.max && !q.only ? Object.fromEntries(Object.entries(q.have).filter(([i]) => !isRes(i))) : q.have, goals: { [S.calc.want]: R } }), S.calc.hand).s; if (!r.ok) return 0; if (r.t < .999) return Math.floor(r.t * R * 1000 + .01) / 1000; }
  return 0;
}
let sol = null; // { s: solution, goals, name }
const row = (o, d) => Object.entries(o).filter(([, q]) => q > .004).map(([i, q]) => `<span title="${esc(name(i))}">${icon(i)}${nf(q)}</span>`).join('') || d;
const real = p => p.nodes.reduce((s, n) => s + (n.k === 'out' || n.sh ? 0 : cnt(n, p)), 0); // ce qui se construit vraiment, extracteurs compris, sans le conteneur de sortie
function sizing(s, goals, end) { const p = { nodes: [], links: [] }; build(p, s, goals); if (end) App.grind?.(p, goals, true); fitLines(p); const t = compute(p, S.set).tot, ms = {}; p.nodes.forEach(x => { const m = x.k === 'r' ? RATE[x.r].m : x.k === 'sink' ? 'ResourceSink' : x.k === 'out' || x.k === 'src' && !(x.item in RAW) && !fluid(x.item) ? 'StorageContainerMk1' : ''; if (m) ms[m] = (ms[m] || 0) + cnt(x, p); }); return { t, ms, n: real(p) }; }
// ---- À la main ou automatique ? ----
const handOf = s => Object.keys(s.raw || {}).filter(i => NATURE.includes(i));
// Pour une demande : la voie avec récolte manuelle et la voie sans, avec les recettes à débloquer pour l'avoir. null si rien ne se récolte.
let wayK = '', wayV = null;
function ways(q) {
  const k = JSON.stringify([q.goals, q.max, q.have, q.only, q.burn, q.alts === 'all' ? 'all' : [...(q.alts || [])], q.gens && [...q.gens], q.locked && [...q.locked].length, msKey(), S.set.alts, q.noRaw && [...q.noRaw], q.pins, q.cap]); if (k === wayK) return wayV; wayK = k;
  const ok = r => r.ok && (q.max ? r.t > 1e-6 : r.t > .999), s0 = solve(q); let hand = ok(s0) && handOf(s0).length ? s0 : null;
  if (!hand) { const h = solve({ ...q, hand: true }); if (ok(h) && handOf(h).length) hand = h; }
  if (!hand) return wayV = null;
  const a0 = solve({ ...q, hand: false }); let auto = ok(a0) ? { s: a0, need: [] } : null;
  if (!auto && q.pins && ok(solve({ ...q, pins: undefined, hand: false }))) return wayV = { hand, auto: null, pin: 1, later: [] }; // récolte voulue par le choix d'une recette
  if (!auto) for (const r of autoBy(q).sort((a, b) => (a in DRIVE) - (b in DRIVE))) { const s = solve({ ...q, hand: false, alts: q.alts === 'all' ? 'all' : new Set([...(q.alts || []), r]), locked: q.locked && new Set([...q.locked].filter(x => x !== r)) }); if (ok(s)) { auto = { s, need: [r].filter(shutR) }; break; } }
  const f = auto ? null : solve({ ...q, hand: false, locked: null, noRaw: null, alts: q.alts === 'all' ? 'all' : new Set([...(q.alts || []), ...BYPASS]) });
  return wayV = { hand, auto, later: f && ok(f) ? Object.keys(f.recipes).filter(r => BYPASS.includes(r)) : [] }; // later : automatisable, mais pas avec les paliers actuels
}
const pickWay = (w, c) => w && (c === 'auto' && w.auto || c !== 'hand' && w.auto && !w.auto.need.length) ? 'auto' : 'hand';
const best = (q, hand) => { if (q.mix) return { s: mixSolve(q), w: null }; let s = solve(q); const w = ways(q); if (w) s = pickWay(w, hand) === 'auto' ? w.auto.s : w.hand; return { s, w }; };
const whence = r => r in DRIVE ? _`disque dur` : _`M.A.M.`;
function handBox(w, c) {
  if (!w) return ''; const on = pickWay(w, c), H = handOf(w.hand).map(i => _`${nf(w.hand.raw[i] * 60)} × ${esc(name(i))}`).join(', ');
  if (w.pin) return `<div class="hbx">${HANDSVG}<div><b>${_`Avec récolte manuelle`}</b><p>${_`À déposer par heure : ${H}`}</p></div></div>`;
  if (!w.auto) return `<div class="hbx">${HANDSVG}<div><b>${_`Automatisation complète impossible`}</b><p>${w.later.length ? `${_`Ta progression ne permet pas encore de fabriquer ça.`} ${_`Exige : ${w.later.map(r => `${esc(rname(r))} (${whence(r)})`).join(', ')}`}. ${_`À déposer par heure : ${H}`}.` : _`Aucune recette du jeu ne remplace : ${handOf(w.hand).map(i => esc(name(i))).join(', ')}. À déposer vous-même, par heure : ${H}.`}</p></div></div>`;
  const N = w.auto.need;
  return `<div class="hway"><h3>${_`Approvisionnement`} ${inf('hand')}</h3>${opts('c-hand', [['auto', _`100 % automatique`, N.length ? _`Exige : ${N.map(r => `${esc(rname(r))} (${whence(r)})`).join(', ')}` : _`Aucune intervention de votre part. C’est préférable.`], ['hand', _`Avec récolte manuelle`, _`À déposer par heure : ${H}`]], on)}${on === 'auto' && N.length ? `<button class="bt wide" data-act="h-have" data-v="${N.join()}">${_`J’ai débloqué ces recettes`}</button>` : ''}</div>`;
}
function facts(s, goals) {
  const { t, ms } = sizing(s, goals, true), wet = Object.keys(s.surplus).filter(fluid), hot = Object.keys(s.surplus).filter(i => !fluid(i) && !ITEMS[i][2]);
  return `<div class="ms">${Object.entries(ms).map(([m, k]) => `<span class="${lkc('b:' + m)}">${mach(m)}<i>×${nf(k)}<small>${esc(mname(m))}</small></i></span>`).join('')}</div><dl><dt>${_`Il faut`}</dt><dd>${row(Object.fromEntries(Object.entries(s.raw).filter(([i]) => !NATURE.includes(i))), _`rien`)}</dd>${handOf(s).length ? `<dt class="hd2">${HANDSVG}${_`À la main`}</dt><dd>${row(Object.fromEntries(handOf(s).map(i => [i, s.raw[i]])), '< ' + nf(.01))}</dd>` : ''}<dt>${_`Courant`}</dt><dd>${_`${mw(t.use)} consommés`}${(() => { const x = Object.entries(s.recipes).reduce((a, [r, n]) => a + (PEAK[RATE[r].m] ? RATE[r].mw * n * (PEAK[RATE[r].m] - 1) : 0), 0); return x > t.use * .02 ? `, ${_`avec des pointes jusqu’à ${mw(t.use + x)}`}` : ''; })()}${t.gen ? `, ${_`${mw(t.gen)} produits`}` : ''}</dd>${row(s.surplus, '') ? `<dt>${_`Restes`}</dt><dd>${row(s.surplus)}</dd>` : ''}</dl>${wet.length ? `<p class="nt">${_`Attention : ${wet.map(low).join(', ')} n’a pas de débouché et finira par bloquer l’usine.`}</p>` : ''}${hot.length ? `<p class="nt">${_`Le broyeur refuse : ${hot.map(low).join(', ')}. Prévois du stockage.`}</p>` : ''}${s.prime?.length ? `<p class="nt">${_`À déposer une seule fois, à la main, pour démarrer la boucle : ${s.prime.map(low).join(', ')}. Ensuite, elle se nourrit seule.`}</p>` : ''}${near(s)}`;
}
// Où prendre les ressources, et quel transport devient utile, si la base est placée.
function near(s) {
  if (!S.me.base || !App.near) return ''; const L = Object.entries(s.raw).filter(([i]) => i !== 'Water').map(([i, q]) => [i, App.digs.share(i, q)?.own ?? q]).filter(e => e[1] > .01).map(([i, q]) => [i, q, App.near(i, q)]).filter(e => e[2]); if (!L.length) return '';
  const how = (i, q, d) => d < 500 ? (fluid(i) ? _`tuyau` : _`convoyeur`) : d < 1500 ? (fluid(i) ? _`tuyau avec pompes ou train` : _`long convoyeur ou camion`) : _`train conseillé`;
  return `<div class="nr"><p>${_`Le plus proche de ta base`} ${inf('near')}</p>${L.map(([i, q, n]) => `<button data-act="n-go" data-i="${i}" data-q="${q}" data-m="${n.d}"><span class="pic">${icon(i)}</span><span><b>${n.d < 1000 ? nf(n.d) + ' m' : nf(n.d / 1000, 1) + ' km'}</b> ${n.k > 1 ? _`${n.k} filons` : _`1 filon`} · ${how(i, q, n.d)}</span></button>`).join('')}</div>`;
}
function result() {
  const c = S.calc, say = m => `<div class="res"><p>${m}</p></div>`, ph = c.kind === 'phase', pw = !ph && c.want === 'Power'; if (!ph) c.kind = pw ? 'power' : 'part'; if (pw && !c.gen) c.gen = App.firstFuel(); if (!c.rec || S.prog.limit && c.alts === 'all') { c.rec ||= {}; c.alts = 'std'; } // avant, « mes alternatives » s'activait toute seule
  App.recClean(c.rec); App.recNote(); let q = request(), qm = null; sol = null; // qm : même demande sans les verrous, quand la pièce n'est pas encore débloquée
  if (!ph && c.mode === 'max' && !Object.values(q.have).some(v => v < Infinity)) return say(_`Ajoute au moins une ressource pour savoir jusqu’où tu peux aller.`);
  let { s, w } = best(q, c.hand); if (!s.ok && s.why !== 'unbounded') { const f = App.recFix(q, c.rec, c.alts); if (f) { c.rec = f; q = request(); ({ s, w } = best(q, c.hand)); } }
  if (!s.ok) {
    if (s.why === 'unbounded') return say(_`Rien ne limite la production : ce produit n’utilise pas ce que tu as mis. Ajoute une ressource dont il a besoin, ou choisis « Je veux un débit ».`);
    const f = S.prog.limit && solve({ ...q, locked: null, noRaw: null }); if (f && f.ok) { s = f; qm = { ...q, locked: null, noRaw: null }; } // seuls les verrous empêchent : les chiffres restent lisibles, la construction est fermée
    else return say(c.only ? _`Impossible avec ces ressources seulement. Désactive « Rien d’autre que ces ressources » ou ajoute ce qui manque.` : _`Aucune recette autorisée n’y arrive. Essaie avec toutes les alternatives.`);
  }
  let got = ph ? 1 : c.mode === 'max' ? s.t : s.t * c.rate, [top, part] = shareOf(s), lim = 0;
  if (pw) { // courant réel, bâtiments entiers compris (un pressuriseur tourne à plein même pour peu d'azote)
    const net = x => { const t = sizing(x, q.goals).t; return t.gen - t.use; }; if (c.mode === 'max') got = Math.max(0, net(s)); else for (let k = 0, d; k < 3 && (d = c.rate - net(s)) > .5; k++) { q.goals.Power += d; const r = best(q, c.hand).s; if (!r.ok) break; s = r; }
    q.goals.Power = c.mode === 'max' ? 1 : c.rate; [top, part] = shareOf(s);
  }
  if (part > 1 + 1e-6 && !ph && !s.mix) { const r = best(capped(qm || q), c.hand).s; if (c.mode !== 'max' && r.ok && r.t > .99999) { s = r; [top, part] = shareOf(s); } else lim = part < Infinity ? mapMax(qm || q, got, part) : 0; } // un autre dosage tient parfois dans la carte
  App.recPrune(c, s); const miss = lacks(s); sol = { s, q, qm, got, hand: c.hand, goals: q.goals, miss, name: () => ph ? _`Usine complète, phase ${c.ph + 1}` : pw ? `${App.fuelName(c.gen)} ${mw(got)}` : `${name(c.want)} ${nf(got)}${unit(c.want)}` };
  const big = ph ? `${App.phaseIcon(c.ph)}<span>${_`Phase ${c.ph + 1}`} <small>${_`${Object.keys(q.goals).length} pièces différentes`}</small></span>` : `${icon(c.want)}<span>${pw ? mw(got).replace(/ (.W)$/, '<small> $1</small>') : `${nf(got)}<small>${unit(c.want)}</small>`}</span>`;
  return lackBox(miss) + `<div class="res"><div class="big">${big}</div>${pw ? App.powerNote(sizing(s, q.goals).t, s) : ''}${s.mix ? App.mixNote(s, got) : s.t < .999 && c.mode !== 'max' ? `<p class="nt">${_`Tes ressources ne permettent que ${nf(s.t * 100)} % du débit voulu.`}</p>` : ''}${part ? mapBar(s, part, lim) : ''}${App.digs.tip(s, got)}${pw || c.burn ? '' : nukeNote(s)}${facts(s, q.goals)}<div id="c-tip"></div></div>${handBox(w, c.hand)}${ph ? `<button class="bt wide" data-act="pw" data-p="${c.ph}">${icon('Power')}${_`Bâtir la centrale qu’il lui faut`}</button><h3>${_`Produit par minute`}</h3><div class="mini">${Object.entries(q.goals).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<span>${icon(i)}<span><b>${nf(v)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : ''}`;
}
// Une pièce faite de déchets radioactifs oblige à bâtir des réacteurs : il faut le dire, sinon ce courant semble sortir de nulle part.
const nukeNote = s => { const L = Object.entries(s.recipes).filter(([r, n]) => RATE[r].gen && n > 1e-6); if (!L.length) return ''; const n = L.reduce((t, [, k]) => t + Math.ceil(k - 1e-3), 0), w = Object.keys(RATE[L[0][0]].netOut).find(i => i !== 'Power'); return `<p class="nt nuk">${icon('Power')}<span>${w ? _`Il faut : ${low(w)}. Seule une centrale en produit : ${n} × ${esc(mname(RATE[L[0][0]].m))} incluse(s), qui donnent aussi ${mw(L.reduce((t, [r, k]) => t + k * RATE[r].netOut.Power, 0))}.` : _`Centrales incluses : ${n}.`}</span></p>`; };
const mapBar = (s, f, lim) => { // une ligne par matière première : cette usine, et derrière elle ce que prennent déjà les autres
  const w = App.mapTot(), o = others(), pct = f => { const p = f * 100; return pcs(p > 0 && p < .1 ? '< ' + nf(.1) : nf(p)); }, L = Object.entries(s.raw).filter(([i, v]) => w[i] && v > 1e-6).map(([i, v]) => [i, v / w[i], (o.raw[i] || 0) / w[i]]).sort((a, b) => b[1] + b[2] - a[1] - a[2]), some = L.some(e => e[2] > 1e-6), over = f > 1 + 1e-6, alone = L.some(e => e[1] > 1 + 1e-6);
  return `<div class="msh"><p><span>${_`Part de la carte`} ${inf('mapmax')}</span></p>${some ? `<p class="mlg"><span><i></i>${_`Cette usine`}</span><span><i class="o"></i>${o.n ? _`Vos autres usines (${o.n})` : _`Filons marqués sur la carte`}</span></p>` : ''}<div class="mrs">${L.map(([i, a, b]) => `<div class="mr${a + b > 1 + 1e-6 ? ' over' : ''}">${icon(i)}<div><p><b>${esc(name(i))}</b><em>${pct(a)}</em></p><div class="bar"><i class="o" style="width:${Math.min(100, b * 100)}%"></i><i style="width:${Math.max(a * 100 > .6 ? 0 : .6, Math.min(100 - Math.min(100, b * 100), a * 100))}%"></i></div>${b > 1e-6 ? `<small>${_`Avec vos autres usines : ${`<b>${pct(a + b)}</b>`}`}</small>` : ''}</div></div>`).join('')}</div>${over ? `<p class="mno">${alone ? _`La planète entière n’y suffit pas. Un tel appétit est noté à votre dossier.` : _`Vos autres usines en prennent déjà trop : la carte ne peut plus tout fournir.`}</p>` : ''}${lim ? `<button class="tip" data-act="c-map">${_`Ramener au maximum de la carte : ${`<b>${nf(lim)}${unit(S.calc.want)}</b>`}`}</button>` : ''}</div>`;
};
// Lignes de ressources : saisies (limites) ou calculées, dans un ordre fixe pour ne pas bouger pendant la frappe
function resRows() {
  const c = S.calc, raw = sol?.s.raw || {}, ord = i => { const k = Object.keys(RAW).indexOf(i); return k < 0 ? 99 : k; }, max = c.mode === 'max', L = [...new Set([...c.have.filter(h => isRes(h[0])).map(h => h[0]), ...Object.keys(raw).filter(isRes)])].sort((a, b) => ord(a) - ord(b));
  const line = (i, v, set, sub, rm) => `<div class="have hv${set ? ' set' : ''}" data-i="${i}"><button class="pk" data-act="c-item" data-i="${i}" aria-label="${_`Changer`}">${icon(i)}</button><div><b>${esc(name(i))}</b><small>${sub}</small></div>${stepper('h-' + i, plain(r2q(v)), name(i) + unit(i))}${rm ? `<button class="rm" data-act="c-rm" data-i="${i}" aria-label="${_`Retirer`}">×</button>` : ''}</div>`;
  const used = (i, v) => { const u = raw[i] || 0; return !sol ? '' : u > v * .999 ? `<em class="lim">${_`Limite : tout est utilisé`}</em>` : _`${nf(u)} utilisés sur ${nf(v)}`; };
  return L.map(i => { const h = c.have.find(h => h[0] === i), typed = max && h && h[1] > 0; return line(i, typed ? h[1] : raw[i] || 0, typed, (typed ? used(i, h[1]) : isRes(i) && raw[i] ? '' : _`calculé`) + (raw[i] ? App.digs.line(i, raw[i]) || (typed ? '' : _`calculé`) : ''), typed || h && c.only); }).join('') + parts().map(([i, v]) => line(i, v, true, `${_`D’une autre usine`}${sol ? ' · ' + used(i, v) : ''}`, true)).join('');
}
const inGW = () => S.calc.kind === 'power' && S.calc.gw, shown = q => inGW() ? plain(q / 1000) : plain(r2q(q));
// Mise à jour pendant la frappe : le champ actif n'est jamais reconstruit, le calcul attend une pause.
let liveT = 0, tipT = 0, cost_ = 40;
function live() {
  clearTimeout(liveT); liveT = 0; const t0 = performance.now(), c = S.calc, on = document.activeElement, box = $('#c-rows'); if (!box) return;
  $('#calc-res').innerHTML = result(); const r = $('#h-rate'); if (r !== on && sol) r.value = shown(sol.got); r.closest('.fld').classList.toggle('set', c.mode === 'rate'); $('#c-rk').textContent = c.mode === 'rate' ? howR() : _`calculé`; if ($('#c-one')) $('#c-one').innerHTML = oneAt();
  const tmp = document.createElement('div'); tmp.innerHTML = resRows(); const keep = on.matches?.('input') && box.contains(on) ? on.closest('.have') : null, twin = keep && [...tmp.children].find(x => x.dataset.i === keep.dataset.i);
  if (twin) { keep.className = twin.className; keep.querySelector('small').innerHTML = twin.querySelector('small').innerHTML; const rm = twin.querySelector('.rm'), old = keep.querySelector('.rm'); if (rm && !old) keep.append(rm); if (!rm && old) old.remove(); const L = [...tmp.children], k = L.indexOf(twin); [...box.children].forEach(x => x !== keep && x.remove()); keep.before(...L.slice(0, k)); keep.after(...L.slice(k + 1)); } else box.replaceChildren(...tmp.children);
  document.querySelectorAll('[data-act="c-mode"]').forEach(b => { b.classList.toggle('on', b.dataset.v === c.mode); b.setAttribute('aria-pressed', b.dataset.v === c.mode); });
  App.recDraw(); sheet.querySelector('.ft').innerHTML = foot(); cost_ = performance.now() - t0; tips();
}
const later = () => { clearTimeout(liveT); liveT = setTimeout(live, Math.min(600, Math.max(70, cost_ * 1.5))); };
// Le conseil sur les recettes demande plusieurs calculs : il vient après, sans retenir l'affichage.
function tips() { clearTimeout(tipT); const now = sol; tipT = setTimeout(() => { if (!sol || sol !== now || last || sheet.dataset.t !== 'calc') return; $('#c-tip').innerHTML = App.recTip(sol.q, sol.s, sol.hand, S.calc.alts); if (S.calc.tipped) App.recDraw(); }, 350); }
const lkTag = i => closed(i) ? `<span class="tag no">${_`Pas débloqué`}</span> ` : '';
const foot = () => { const no = sol?.miss?.length, x = no ? 'aria-disabled="true" data-lk="*"' : sol ? '' : 'disabled'; return `<button class="bt${no ? ' lkd' : ''}" data-act="c-here" ${x}>${_`Ajouter à l’usine ouverte`}</button><button class="cta${no ? ' lkd' : ''}" data-act="c-new" ${x}>${_`Bâtir l’usine`}</button>`; };
// D'où vient le débit affiché : proposé par l'app, ou tapé par la personne
const howR = () => S.calc.kind === 'part' && Math.abs(S.calc.rate - App.rate(S.calc.want)) < 1e-6 ? _`conseillé` : _`saisi`;
// Ce qu'une seule machine fabrique à 100 %, avec la recette du calcul (deux au plus, si la pièce vient de plusieurs recettes)
const oneAt = () => { const i = S.calc.want, U = Object.entries(sol?.s.recipes || {}).filter(([id, n]) => n > 1e-6 && RATE[id].netOut[i] > 0).sort((a, b) => b[1] * RATE[b[0]].netOut[i] - a[1] * RATE[a[0]].netOut[i]).map(e => e[0]), L = U.length ? U : recipesFor(i).filter(r => !r.alt).slice(0, 1).map(r => r.id); return L.slice(0, 2).map(id => `<span>${mach(RATE[id].m)}<span>${_`1 ${esc(mname(RATE[id].m))} à 100 % : ${`<b>${new Intl.NumberFormat(LANG, { maximumFractionDigits: 3 }).format(RATE[id].netOut[i])}${unit(i)}</b>`}`}</span></span>`).join(''); };
let last = null; // dernier aperçu ouvert, pour le redessiner
function calc() {
  last = null; if (!S.prog.limit && !S.set.alts.length && S.calc.alts === 'mine') S.calc.alts = 'std';
  const c = S.calc; if (c.kind === 'part' && !(c.rate > 0)) c.rate = App.rate(c.want); // première ouverture
  const sw = (k, on, t, d) => `<button class="sw${on ? ' on' : ''}" data-act="${k}"><span>${t}<small>${d}</small></span></button>`, res = result();
  const k = c.kind, pw = k === 'power', lab = pw ? _`Puissance fournie, centrale déduite` : _`Débit (${unit(c.want).trim().replace(/^\//, LANG === 'en' ? 'per ' : LANG === 'fr' ? 'par ' : '/')})`;
  const both = () => `${pw ? App.powerPane(c) : `<h3>${_`Quelle pièce ?`}</h3><button class="want" data-act="c-want"><span class="pic">${icon(c.want)}</span><span><b>${esc(name(c.want))}</b>${lkTag(c.want)}${_`Toucher pour changer`}</span></button>`}
  <h3>${_`Que savez-vous déjà ?`}</h3>${opts('c-mode', [['rate', pw ? _`Je veux une puissance` : _`Je veux un débit`, pw ? _`Saisissez-la : les ressources suivent.` : _`Saisissez un débit : les ressources suivent.`], ['max', _`J’ai des ressources`, pw ? _`Saisissez une quantité : le courant suit.` : _`Saisissez une quantité : le débit suit.`]], c.mode)}
  <div class="fld rt${c.mode === 'rate' ? ' set' : ''}"><label for="h-rate">${lab} · <i id="c-rk">${c.mode === 'rate' ? howR() : _`calculé`}</i></label>${pw ? '' : `<small id="c-one">${oneAt()}</small>`}<div${pw ? ' class="p3"' : ''}>${stepper('h-rate', shown(c.mode === 'rate' ? c.rate : sol?.got || 0), lab)}${pw ? seg('nu-gw', [[0, 'MW'], [1, 'GW']], +!!c.gw) : ''}<button class="bt" data-act="c-map">${_`Maximum de la carte`}</button></div></div>${pw ? App.powerChips(c) : ''}
  <h3>${_`Ressources par minute`} ${inf('have')}</h3><div id="c-rows">${resRows()}</div>
  <div class="row qk">${[60, 120, 240, 300, 480, 600, 780, 1200].map(v => `<button data-act="c-qk" data-v="${v}">${v}</button>`).join('')}</div>
  <button class="bt" data-act="c-add" style="margin-top:10px;width:100%">${_`Ajouter une ressource ou une pièce`}</button>`;
  open(_`Nouvelle usine`, `${App.kindBar(c)}<div class="two"><div class="a">${k === 'phase' ? App.phasePane(c) : both()}</div>
  <div class="r"><div id="calc-res">${res}</div>${App.digs.sw()}${drawOpt()}</div>
  <div class="o"><div id="rec-box">${App.recBox()}</div>
  ${pw ? '' : sw('c-burn', c.burn, _`Brûler les restes de carburant`, _`Les sous-produits pétroliers alimentent des génératrices au lieu du broyeur`)}
  ${k === 'phase' ? '' : sw('c-only', c.only, _`Rien d’autre que ces ressources`, _`Sinon les minerais manquants sont ajoutés. L’eau reste permise.`)}</div></div>`, foot(), 'calc');
  sheet.classList.add('nw');
  sheet.classList.add('wide'); tips();
}
// Aperçu d'une demande à plusieurs produits (usines de phase, dépôt de construction)
function preview(o) {
  let { title, text = '', goals, s, q, full } = o; last = o; full ||= { goals, ...lk(), ...q };
  App.recClean(o.rec ||= {}); App.recNote(); let w = null, pq = { ...full, alts: o.alts ? altsOf(o.alts) : full.alts, ...(Object.keys(o.rec).length ? { pins: o.rec } : {}) };
  if (o.alts || pq.pins || !s) s = solve(pq); if (!s.ok) { const f = App.recFix(pq, o.rec, o.alts || 'std'); if (f) { o.rec = f; pq = { ...pq, pins: f }; s = solve(pq); } }
  if (!s.ok && S.prog.limit) s = solve({ ...pq, locked: null, noRaw: null }); else if (s.ok) ({ s, w } = best(pq, o.hand)); const miss = lacks(s); sol = s.ok ? { s, q: pq, hand: o.hand, goals, miss, name: () => title } : null; App.recTip(pq, s, o.hand, 'all');
  open(title, `${text ? `<p style="margin-bottom:12px">${text}</p>` : ''}${s.ok ? `${lackBox(miss)}<div class="res">${facts(s, goals)}</div>${handBox(w, o.hand)}<div id="rec-box">${App.recBox()}</div>${drawOpt()}<h3>${_`Produit par minute`}</h3><div class="mini">${Object.entries(goals).sort((a, b) => b[1] - a[1]).map(([i, v]) => `<span>${icon(i)}<span><b>${nf(v)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : `<div class="res"><p>${_`Impossible avec ta progression actuelle.`}</p></div><div id="rec-box">${App.recBox()}</div>`}`, foot());
}
function place(asNew) {
  if (!sol || sol.miss?.length) return; if (sol.s.mix) sol = App.mixCut(sol); const { s, goals } = sol, T = { nodes: [], links: [] }; if (P.nodes.length ? !asNew && P.gear : (delete P.gear, 0)) T.gear = P.gear; // ajoutée à une usine : même équipement qu'elle
  build(T, s, goals, { mine: App.digs.split(asNew || !P.nodes.length ? null : P) }); App.grind?.(T, goals); fitLines(T);
  if (asNew && P.nodes.length) { rest(); asleep = null; const p = mkPlan(''); S.plans.unshift(p); P = p; S.cur = p.id; undo = []; redo = []; }
  if (!P.nodes.length) { P.man = false; P.links = []; P.name = sol.name().slice(0, 60); if (sol.pow) P.pow = sol.pow; P.h = land(); P.x = S.set.x; P.eq = S.set.eq; }
  const huge = machines(T, S.set.mk) > LOT; T.x = !huge && (P.man || P.x); if (huge && !P.nodes.length) P.x = false; T.h = P.h; T.eq = !P.man && P.eq; T.wide = P.man; spread(T); fresh.clear();
  T.h = P.h; sel = null; T.nodes.forEach(n => fresh.add(n.id)); shut(); go('build');
  act(() => { const ox = P.nodes.length ? Math.max(...P.nodes.map(n => n.x)) + 6 : 0, oy = P.nodes.length ? Math.min(...P.nodes.map(n => n.y)) : 0; tidy(T, T.nodes, ox, oy); if (P.man) toManual(T, S.set); if (T.x !== P.x && !P.nodes.length) P.x = T.x; P.nodes.push(...T.nodes); P.links.push(...T.links); P.rt = P.man ? [] : [...(P.rt || []), ...(T.rt || [])]; P.ln = lanesKey(P); }, true);
  fit(); if (!$('#toast').classList.contains('on')) toast(huge && !lot(P) && !P.man ? _`${nf(real(P))} machines placées et reliées, une icône par étape.` : _`${real(P)} machines placées et reliées. Touche-en une pour l’ajuster.`, ['steps', _`Étape par étape`]);
}

// Bulles : il manque / il reste
function feedSheet(id, i) {
  const s = C.st[id], q = s.miss[i] || s.need[i]; if (!(q < Infinity)) return;
  const from = P.nodes.filter(n => n.id !== id && C.st[n.id].left[i]), d = a => `data-act="mk" data-v="${a}" data-n="${id}" data-i="${i}"`, ex = i in RAW && extractor({ item: i, rate: q }, kit().mk);
  open(`${name(i)} · ${nf(q)}${unit(i)}`, `<p>${s.miss[i] ? _`Il en manque. Comment veux-tu l’obtenir ?` : _`Cette entrée est déjà alimentée. Tu peux ajouter une autre source.`}</p>
  ${recipesFor(i).length && !(i in RAW) ? `<button class="cta${lkc('i:' + i)}" ${d('all')}${lka('i:' + i)} style="margin:10px 0 8px">${_`Construire toute la chaîne`}</button>` : ''}
  ${from.map(n => li(mach(sprite(n)), _`Relier à ce qui est déjà là`, `<small>${_`${nf(C.st[n.id].left[i])}${unit(i)} disponibles`}</small>`, '', `data-act="join" data-a="${n.id}" data-b="${id}" data-i="${i}"`)).join('')}
  ${ex ? li(mach(ex.m), _`Extraire sur place`, `<small>${esc(mname(ex.m))}</small>`, '', d('src'), 'i:' + i) : ''}
  ${recipesFor(i).map(r => recRow(r, q / r.netOut[i], d(r.id))).join('')}
  ${i in RAW ? '' : NATURE.includes(i) ? li(mach('StorageContainerMk1'), _`Dépôt manuel dans un conteneur`, `<small>${HOW[i]()}</small>`, '', d('src')) : li(mach(inlet(i)), fluid(i) ? _`Entrée par tuyau` : _`Conteneur d’entrée`, `<small>${_`La pièce vient d’une autre usine. Le transport reste à votre choix.`}</small>`, '', d('src'))}`);
}
function useSheet(id, i) {
  const s = C.st[id], q = s.left[i] || s.make[i], d = a => `data-act="use" data-v="${a}" data-n="${id}" data-i="${i}"`;
  const to = P.nodes.filter(n => n.id !== id && C.st[n.id].miss[i]), cons = Object.values(RATE).filter(r => i in r.netIn).sort((a, b) => shutR(a.id) - shutR(b.id) || a.alt - b.alt || b.gen - a.gen);
  open(`${name(i)} · ${nf(q)}${unit(i)}`, `<p>${_`Que veux-tu en faire ?`}</p>${to.map(n => li(mach(sprite(n)), _`Relier à : ${low(mainOut(n))}`, `<small>${_`il lui en manque ${nf(C.st[n.id].miss[i])}`}</small>`, '', `data-act="join" data-a="${id}" data-b="${n.id}" data-i="${i}"`)).join('')}
  ${li(mach('StorageContainerMk1'), _`Livrer`, `<small>${_`Produit fini : conteneur, train ou dépôt`}</small>`, '', d('out'))}
  ${!fluid(i) && ITEMS[i][2] ? li(mach('ResourceSink'), esc(mname('ResourceSink')), `<small>${_`${nf(q * ITEMS[i][2])} points/min`}</small>`, '', d('sink')) : ''}
  ${cons.length ? `<h3>${_`Transformer en`}</h3>` : ''}${cons.map(r => { const a = q / r.netIn[i], o = Object.keys(r.out)[0]; return li(r.gen ? mach(r.m) : icon(o), (r.gen ? esc(mname(r.m)) : esc(rname(r.id))) + altTag(r), `<small>${r.gen ? mw(r.out.Power * a) : `${esc(mname(r.m))}, ${nf((r.netOut[o] || 0) * a)}${unit(o)}`}</small>`, '×' + bats(a), d(r.id), 'r:' + r.id); }).join('')}`);
}
// Appui long sur un bâtiment : les actions courantes, écrites en toutes lettres.
function nodeMenu(id) {
  const n = C.N[id], k = n.g ? P.nodes.filter(m => m.g === n.g).length : cnt(n), r = (a, p, t, d) => `<button class="li" data-act="nm" data-v="${a}" data-n="${id}"><span class="pic">${p}</span><div><b>${t}</b><small>${d}</small></div></button>`, G = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#33363c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  open(n.k === 'r' ? `${mname(RATE[n.r].m)} · ${rname(n.r)}` : (n.via ? mname(stopOf(n)) + ' · ' : '') + name(n.item), (n.g && k > 1 ? r('burst1', G('M7 7h10v10H7zM3 3l3 3M21 3l-3 3M3 21l3-3M21 21l-3-3'), _`Regrouper`, _`Remplace les ${k} machines par une seule icône ×${k}`) : k > 1 ? r('burst1', G('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'), _`Éclater`, _`Dessine les ${k} machines une par une, avec leurs branchements`) : '') + r('sel', G('M4 7h9M19 7h1M4 17h2M12 17h8M16 4v6M9 14v6'), _`Régler`, _`Nombre, cadence, recette, entrées et sorties`) + r('done', G('M5 12.500l5 5L19 7'), n.done ? _`Pas encore construit` : _`Marquer construit`, _`Garde le fil de ce que tu as bâti dans le jeu`) + r('dup', G('M8 8h12v12H8zM4 16V4h12'), _`Dupliquer`, _`Pose une copie juste à côté`) + r('del', G('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'), _`Démolir`, _`L’enlève du plan. Tu peux annuler.`));
}
const hook = (a, b, i, n) => { if (P.man) { if (isLogi(P.nodes.find(m => m.id === n)) === false) P.nodes.find(m => m.id === n).rot = P.h ? 0 : 1; MAN.join(a, b, i); } else { P.links.push({ id: uid(), a, b, i }); autolink(P, new Set([n])); } };
function addNear(id, n, d) { const b = C.N[id], [x, y] = P.h ? nearestFree(P, b.x + d * 1.2, b.y) : nearestFree(P, b.x, b.y + d); n.x = x; n.y = y; P.nodes.push(n); fresh.add(n.id); return n; }
// Agrandir une usine existante, dans les deux modes : recettes de base, mais les pièces déjà faites autrement gardent leur recette ; une alternative débloquée seulement si rien d'autre ne va.
function buildQ() {
  const pins = {}, two = new Set(); for (const n of P.nodes) if (n.k === 'r' && !RATE[n.r].gen) { const i = mainOut(n); if (i in pins && pins[i] !== n.r) two.add(i); pins[i] = n.r; } two.forEach(i => delete pins[i]);
  return [{ alts: stdSet(), pins }, { alts: stdSet() }, { alts: mine() }].map(q => ({ ...lk(), ...q }));
}
const extend = only => { for (const q of buildQ()) { const r = complete(P, only, q); if (r.ok) return r; } return { ok: false }; };
// Un bâtiment et son nombre, ou rien pour une livraison vide
const whatOf = n => { if (n.sh) return null; const m = n.via ? stopOf(n) : isLogi(n) ? MAN.kind(n) : n.k === 'r' ? RATE[n.r].m : n.k === 'sink' ? 'ResourceSink' : n.k === 'out' ? 'StorageContainerMk1' : C.st[n.id].ext?.m || (fluid(n.item) ? null : inlet(n.item)); return m && [m, isLogi(n) ? 1 : built(n)]; };
const bill = () => { const ms = {}; let n = 0; const lines = P.man ? P.links.reduce((s, l) => s + (l.par || 1), 0) : kitUse(P, null, S.set).lines; for (const x of P.nodes) { const w = whatOf(x); if (!w) continue; ms[w[0]] = (ms[w[0]] || 0) + w[1]; if (!isLogi(x)) n += w[1]; } return { ms, n, lines, t: C.tot, bad: C.issues.length }; };
// Essai : f transforme l'usine, le résultat est noté, puis tout revient en place. Rien n'est enregistré ni dessiné.
function trial(f) {
  if (other()) return inGear(P, () => trial(f)); C = compute(P, S.set); const s0 = snap(), bare = ['rt', 'ln'].filter(k => !(k in P)), had = new Set(P.nodes.map(n => n.id)), a = bill(); let r;
  try { r = f(); if (!P.man) fitLines(P); C = compute(P, S.set); return { r, s0, s1: snap(), a, b: bill(), ids: P.nodes.filter(n => !had.has(n.id)).map(n => n.id) }; } finally { restore(s0); bare.forEach(k => delete P[k]); C = compute(P, S.set); fresh.clear(); }
}
const FEW = 3; let plan_ = null; // jusque-là, l'ajout se fait d'un coup ; au-delà, il se montre d'abord
// f rend { ok }. L'usine obtenue pendant l'essai est exactement celle qui sera bâtie.
function propose(f) {
  const t = trial(f), n = t.b.n - t.a.n, no = () => toast(_`Impossible avec tes recettes débloquées. Touche une bulle rouge pour choisir une alternative.`); if (!t.r.ok && !t.ids.length) { render(); return no(); } if (t.s1 === t.s0) { render(); return toast(_`Tout est relié`); }
  const go = () => { act(() => { restore(t.s1); t.ids.forEach(id => fresh.add(id)); if (!P.man && t.ids.length) lay(P); }, P.man); fit(); t.r.ok ? toast(t.ids.length ? _`${t.ids.length} blocs ajoutés, ratios ajustés` : _`Tout est relié`, ['undo', _`Annuler`]) : no(); };
  if (n <= FEW) return go(); render(); plan_ = { go, s: t.s0 }; const d = (x, y, f = 1) => Object.keys({ ...x, ...y }).map(k => [k, (y[k] || 0) - (x[k] || 0)]).filter(e => Math.abs(e[1]) > .005 * f).sort((a, b) => b[1] - a[1]), sg = q => (q > 0 ? '+' : '−') + nf(Math.abs(q)), mw_ = (t.b.t.use - t.b.t.gen) - (t.a.t.use - t.a.t.gen), ln = t.b.lines - t.a.lines, raw = d(t.a.t.raw, t.b.t.raw);
  open(_`Compléter l’usine`, `<p>${_`Voici ce que je propose d’ajouter. Rien n’est encore bâti.`}</p><h3>${_`Bâtiments`}</h3><div class="mini">${d(t.a.ms, t.b.ms).map(([m, q]) => `<span>${MAN.icon(m)}<span><b>${sg(q)}</b> ${esc(mname(m))}</span></span>`).join('')}</div>
  ${raw.length ? `<h3>${_`Arrivées par minute`}</h3><div class="mini">${raw.map(([i, q]) => `<span>${icon(i)}<span><b>${sg(q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : ''}
  <h3>${_`Ensemble`}</h3><dl class="bfr"><dt>${_`Machines`}</dt><dd>${sg(n)}</dd>${ln ? `<dt>${_`Lignes`}</dt><dd>${sg(ln)}</dd>` : ''}${Math.abs(mw_) > .05 ? `<dt>${_`Courant`}</dt><dd>${mw_ > 0 ? _`${mw(mw_)} de plus à fournir` : _`${mw(-mw_)} de moins à fournir`}</dd>` : ''}</dl>
  ${t.r.ok ? '' : `<p class="nt">${_`Une partie du manque reste impossible à combler avec vos recettes débloquées.`}</p>`}`, `<button class="bt" data-act="shut">${_`Annuler (fenêtre)`}</button><button class="cta" data-act="fin-go">${_`Ajouter ${nf(n)} machines`}</button>`, 'finish');
}
function finish(only) { propose(() => { if (P.man) return MAN.complete(only); if (P.nodes.some(n => n.g)) only = melt(P)[only] || only; return extend(only); }); } // complète, puis range

// Liste de construction
function report() {
  const ms = {}, cost = {}, R = P.nodes.filter(n => !isLogi(n) && (n.k !== 'out' || n.via || n.rate || C.st[n.id].got[n.item] > .01)), what = whatOf;
  const lg = Object.entries(P.nodes.filter(isLogi).reduce((o, n) => { const k = MAN.kind(n); o[k] = (o[k] || 0) + 1; return o; }, {})); let all = 0, ok = 0;
  for (const n of R) { const c = what(n); if (!c) continue; (ms[c[0]] ||= [0, 0])[0] += c[1]; all += c[1]; if (n.done) { ok += c[1]; ms[c[0]][1] += c[1]; } else for (const [i, q] of Object.entries(COSTS[c[0]] || {})) cost[i] = (cost[i] || 0) + q * c[1]; }
  if (P.nodes.some(n => C.st[n.id].ext?.base && !n.done)) for (const [i, q] of Object.entries(COSTS.FrackingSmasher)) cost[i] = (cost[i] || 0) + q;
  // Gares : la gare ferroviaire commune, et les véhicules, comptés au départ seulement pour ne pas les bâtir deux fois
  const more = (b, k, ok_) => { if (!ok_) for (const [i, q] of Object.entries(COSTS[b])) cost[i] = (cost[i] || 0) + q * k; }, V = {}; if (C.tot.halt) { const ok_ = P.nodes.some(n => n.via === 'train' && n.done); ms[HALT] = [1, +ok_]; all++; if (ok_) ok++; more(HALT, 1, ok_); }
  for (const n of R) if (n.via && n.k === 'out') for (const [b, k] of C.st[n.id].hop.veh) { V[b] = (V[b] || 0) + k; more(b, k, n.done); }
  const T = C.tot, d = T.gen - T.use, mini = o => `<div class="mini">${Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>`;
  open(_`Liste de construction`, !R.length ? `<p>${_`Rien à construire pour l’instant. Pose un bâtiment ou pars d’un modèle.`}</p>` : `<button class="cta" data-act="steps" style="margin-bottom:12px">${_`Monter étape par étape`}</button><div class="bar"><i style="width:${all ? ok / all * 100 : 0}%"></i></div><p style="margin:6px 0 0">${_`${ok} bâtiments construits sur ${all}. Coche-les depuis leur fiche au fil du jeu.`}</p>
  <h3>${_`Électricité`}</h3><p>${_`${mw(T.use)} consommés`}${T.gen ? `, ${_`${mw(T.gen)} produits`} : <b>${d >= 0 ? _`${mw(d)} en trop` : _`${mw(-d)} manquants`}</b>` : ''}</p>
  <h3>${_`Bâtiments`}</h3><div class="mini">${Object.entries(ms).sort((a, b) => b[1][0] - a[1][0]).map(([m, [k, d]]) => `<span>${mach(m)}<span><b>×${k}</b> ${esc(mname(m))}${d ? `<small>${_`${d} déjà construits`}</small>` : ''}</span></span>`).join('')}</div>
  ${Object.keys(V).length ? `<h3>${_`Véhicules`}</h3><div class="mini">${Object.entries(V).map(([m, k]) => `<span>${mach(m)}<span><b>×${nf(k)}</b> ${esc(mname(m))}</span></span>`).join('')}</div>` : ''}
  ${lg.length ? `<h3>${_`Logistique`}</h3><div class="mini">${lg.map(([m, k]) => `<span>${MAN.icon(m)}<span><b>×${k}</b> ${esc(mname(m))}</span></span>`).join('')}</div>` : ''}
  ${Object.keys(cost).length ? `<h3>${_`Matériaux à apporter`}</h3><p>${_`Pour les bâtiments restants, sans convoyeurs ni tuyaux.`}</p>${mini(cost)}` : ''}
  ${Object.keys(T.raw).length ? `<h3>${_`Arrivées par minute`}</h3>${mini(T.raw)}` : ''}${Object.keys(T.make).length ? `<h3>${_`Livré par minute`}</h3>${mini(T.make)}` : ''}`);
}
function issues() {
  open(C.issues.length ? _`À régler` : _`Usine équilibrée`, (C.issues.length ? `<button class="cta" data-act="fixall" style="margin-bottom:8px">${_`Compléter toute l’usine`}</button>` : `<p style="margin-bottom:12px">${_`Chaque machine reçoit tout ce qu’il lui faut.`}</p>`) + (lot(P) ? [...C.issues.reduce((m, e) => { const k = (C.N[e.id].g || e.id) + e.t + e.i, o = m.get(k); o ? o.q += e.q : m.set(k, { ...e }); return m; }, new Map()).values()] : C.issues).map(e => e.t === 'mix' ? li(e.i === '*' ? mach('PipeJunction') : icon(e.i), _`Mauvaise pièce sur un convoyeur`, `<small>${e.i === '*' ? _`Deux fluides se mélangent dans le même réseau` : _`${esc(name(e.i))} arrive à une entrée qui attend autre chose`}</small>`, '', `data-act="e-see" data-v="${e.l}"`) : li(icon(e.i), e.t === 'miss' ? _`Il manque ${nf(e.q)}${unit(e.i)}` : _`${nf(e.q)}${unit(e.i)} sans débouché`, `<small>${esc(name(e.i))} · ${e.t === 'miss' ? _`pour : ${low(mainOut(C.N[e.id]))}` : _`sous-produit de : ${low(mainOut(C.N[e.id]))}`}</small>`, '', `data-act="goto" data-n="${e.id}"`)).join('') + (P.man ? '' : `<button class="bt" data-act="balance" style="margin-top:14px;width:100%">${_`Ajuster l’amont au plus juste`}</button><p style="margin-top:6px">${_`Garde tes produits finis et redimensionne tout ce qui les alimente.`}</p>`));
}
// Mes usines
let sure = null;
function plans() {
  open(_`Mes usines`, `<button class="li go" data-act="games"><div><b>${esc(gname())}</b><small>${_`Changer de partie ou en commencer une autre`}</small></div></button><label class="fld">${_`Nom de cette usine`}<input class="txt" id="p-name" value="${esc(P.name)}" maxlength="60" autocomplete="off"></label><h3>${_`Toutes tes usines`}</h3>${S.plans.map(p => { const i = p.nodes.find(n => n.k === 'out') || p.nodes.find(n => !isLogi(n)); return `<div class="li"><button class="pic" data-act="p-open" data-v="${p.id}" aria-label="${_`Ouvrir`}">${i ? icon(i.k === 'r' && RATE[i.r].gen ? 'Power' : mainOut(i)) : mach('ConstructorMk1')}</button><button data-act="p-open" data-v="${p.id}" style="flex:1;text-align:left"><b>${esc(p.name)}</b><small>${p.id === P.id ? _`Ouverte` + ' · ' : ''}${_`${nf(real(p))} machines`}</small></button><button class="bt del" style="flex:none" data-act="p-del" data-v="${p.id}">${sure === p.id ? _`Confirmer` : _`Supprimer`}</button></div>`; }).join('')}
  <div class="bts"><button class="bt" data-act="p-dup">${_`Dupliquer celle-ci`}</button><button class="bt" data-act="p-share">${_`Code de partage`}</button></div>`, `<button class="bt" data-act="p-new">${_`Nouvelle usine vide`}</button><button class="cta" data-act="p-all">${_`Voir toutes mes usines ensemble`}</button>`);
}
const enc = p => btoa(unescape(encodeURIComponent(JSON.stringify({ n: (p = lite(p)).name, d: p.nodes, l: p.man ? p.links.map(({ id, i, fl, rev, fluid, ...l }) => l) : p.links, h: !!p.h, x: !!p.x, eq: !!p.eq, man: !!p.man })))), dec = s => JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const clean = o => { // un code vient d'ailleurs : on ne garde que ce qu'on connaît
  const f = v => Math.max(-9999, Math.min(1e7, +v || 0)), sid = v => String(v).replace(/[^\w-]/g, '').slice(0, 20).replace(/^(?=__|(constructor|toString|valueOf|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|toLocaleString)$)/, 'x'), p = mkPlan(String(o.n || _`Usine reçue`).slice(0, 60)); p.h = !!o.h; p.x = !!o.x; p.eq = !!o.eq; p.man = !!o.man; const pt = (v, re) => re.test(String(v)) ? { v: String(v) } : null, PRT = /^([io]:\w{1,60}|s[0-3])$/, its = a => Array.isArray(a) ? a.filter(i => Object.hasOwn(ITEMS, i)).slice(0, 8) : undefined;
  p.nodes = o.d.filter(n => n.k === 'r' ? Object.hasOwn(RATE, n.r) : ['src', 'out', 'sink'].includes(n.k) ? Object.hasOwn(ITEMS, n.item) : p.man && ['split', 'merge', 'tee'].includes(n.k)).map(n => ({ id: sid(n.id), k: n.k, x: p.man ? r2(f(n.x)) : Math.round(f(n.x)), y: p.man ? r2(f(n.y)) : Math.round(f(n.y)), ...(p.man ? { rot: Math.round(f(n.rot)) & 3, ...(its(n.pi) ? { pi: its(n.pi) } : {}), ...(its(n.po) ? { po: its(n.po) } : {}), ...(/^s[0-3]$/.test(n.ov) ? { ov: n.ov } : {}) } : {}), done: !!n.done, ...(n.g ? { g: sid(n.g) } : {}), ...(n.x1 ? { x1: true } : {}), ...(n.x0 ? { x0: true } : {}), ...(!p.man && Array.isArray(n.ps) ? { ps: n.ps.slice(0, 2e4).map(q => [f(q?.[0]), f(q?.[1]), !!q?.[2]]) } : {}), ...(!p.man && Array.isArray(n.mv) ? { mv: [f(n.mv[0]), f(n.mv[1])] } : {}), ...(n.fr ? { fr: 1 } : {}), ...(p.man && n.n > 1 && isEnd(n) ? { n: Math.min(9999, Math.round(f(n.n))) } : {}), ...(!p.man && n.ex > 0 ? { ex: f(n.ex), bs: f(n.bs) } : {}), ...(n.k === 'r' ? { r: n.r, n: Math.max(1, Math.round(f(n.n))), c: Math.max(1e-4, Math.min(250, f(n.c))) } : ['split', 'merge', 'tee'].includes(n.k) ? {} : { item: n.item, rate: Math.max(0, f(n.rate)), pur: n.pur in PURITY ? n.pur : 'norm', ...(n.k === 'sink' && n.main ? { main: true } : {}), ...(n.via ? fixVia({ k: n.k, item: n.item, via: String(n.via), rt: f(n.rt) }) : {}) }) }));
  if (p.man) { p.links = o.l.filter(l => Array.isArray(l.pts) && l.pts.length > 1).map(l => ({ id: uid(), a: l.a ? sid(l.a) : null, b: l.b ? sid(l.b) : null, ...(l.a && pt(l.ap, PRT) ? { ap: l.ap } : {}), ...(l.b && pt(l.bp, PRT) ? { bp: l.bp } : {}), pts: l.pts.slice(0, 200).map(q => [r2(f(q?.[0])), r2(f(q?.[1]))]), ...(l.mk >= 0 && l.mk < 6 ? { mk: Math.round(l.mk) } : {}), ...(l.par > 1 ? { par: Math.min(99, Math.round(l.par)) } : {}) })); for (const l of p.links) for (const s of ['a', 'b']) if (l[s]) { const n = p.nodes.find(n => n.id === l[s]); if (!n || !portOf(n, l[s + 'p'])) { l[s] = null; delete l[s + 'p']; } } return p; }
  p.links = o.l.filter(l => Object.hasOwn(ITEMS, l.i)).map(l => ({ id: uid(), a: sid(l.a), b: sid(l.b), i: l.i, ...(l.q > 0 ? { q: f(l.q) } : {}) })); return p; };
// Une base par partie : on choisit où va l'usine, ou on en crée une nouvelle.
const baseRow = (id, on, act) => { const o = id === S.game ? S : stash(id) || {}, n = (o.plans || []).filter(p => p.saved && p.nodes.length).length; return `<button data-act="${act}" data-v="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${esc(gname(id))}</b><small>${o.prog?.cre ? _`Créatif` : _`Phase ${(o.prog?.phase || 0) + 1}`} · ${n === 1 ? _`1 usine` : _`${n} usines`}${id === S.game ? ' · ' + _`ouverte` : ''}</small></button>`; };
const basePick = (cur, act, skip, neu = '') => `<div class="op bases">${S.games.filter(g => g.id !== skip).map(g => baseRow(g.id, g.id === cur, act)).join('')}<button data-act="${act}" data-v="+" class="${cur === '+' ? 'on' : ''}" aria-pressed="${cur === '+'}"><b>+ ${_`Nouvelle base`}</b><small>${_`Une autre partie, séparée de celle-ci`}</small></button></div>${cur === '+' ? `<label class="fld">${_`Nom de la nouvelle base`}<input class="txt" id="k-base" maxlength="40" autocomplete="off" value="${esc(neu)}" placeholder="${esc(_`Partie ${S.games.length + 1}`)}"></label>` : ''}`;
// Range une usine dans une autre base que celle ouverte. Vide si l'appareil n'a plus de place, ou si la base n'existe plus : rien n'a bougé.
function sendTo(p, id, label) {
  const neu = id === '+', t = Date.now(); if (!neu && !S.games.some(g => g.id === id)) return ''; if (neu) { id = uid(); S.games.push({ id, name: label || '' }); }
  const o = stash(id) || {}, q = { ...structuredClone(lite(p)), gm: id, saved: true, t: t + 1 }; if (STORE.frozen) { if (neu) S.games.pop(); return ''; } /* ne jamais écraser une sauvegarde illisible */ if (!q.gear && stOf(q) === 'done') q.gear = kitOf(S.set); delete q.b; q.nodes.forEach(n => { delete n.sh; delete n.from; }); /* ses prêteurs restent dans l'ancienne partie */ o.plans = [q, ...(o.plans || []).filter(x => x.id !== p.id && (x.nodes.length || x.saved))]; o.cur = q.id;
  try { localStorage.setItem(gkey(id), JSON.stringify(o)); } catch { if (neu) S.games.pop(); return ''; }
  S.plans = S.plans.filter(x => x.id !== p.id); S.gone[p.id] = t; if (cloud) cloud(q); /* partie d'ici : un autre onglet ouvert ne la ramène pas */ if (P.id === p.id) { if (!S.plans.length) { const n = mkPlan(NEW()); n.h = land(); n.x = S.set.x; S.plans.push(n); } openPlan(S.plans.find(x => !x.nodes.length) || S.plans[0]); } local(); labels(); return id;
}
const sent = (nm, id) => open(_`Usine enregistrée`, `<div class="nx"><span class="pic">${ICO.ok}</span><div><b>${esc(nm)}</b><span>${_`Elle est rangée dans « ${esc(gname(id))} ».`}</span></div></div>`, `<button class="bt" data-act="shut">${_`Rester ici`}</button><button class="cta" data-act="g-go" data-v="${id}">${_`Ouvrir cette base`}</button>`, 'sent');
let kd = {}; const keepSheet = () => { back = null; open(_`Enregistrer dans Ma base`, `<label class="fld">${_`Nom de cette usine`}<input class="txt" id="k-name" value="${esc(kd.name)}" maxlength="60" autocomplete="off"></label><h3>${_`Dans quelle base ?`}</h3>${basePick(kd.g || S.game, 'k-g', undefined, kd.base)}<h3>${_`Phase du jeu`}</h3>${seg('k-ph', PHASES.map((_x, k) => [k, _`Phase ${k + 1}`]), kd.ph)}<h3>${_`Où en est cette usine dans le jeu ?`}</h3>${stPick('k-st', kd.st)}`, `<button class="cta" data-act="k-ok">${_`Enregistrer`}</button>`, 'keep'); }; // kd : brouillon, l'usine ne change qu'au bouton « Enregistrer »
const draft = o => { Object.assign(kd, o, { name: $('#k-name').value, base: $('#k-base')?.value ?? kd.base }); keepSheet(); };
let mvp = '', mvg = ''; const moveSheet = () => { back = null; const p = S.plans.find(p => p.id === mvp); if (!p) return; open(_`Déplacer vers une autre base`, `<p>${_`« ${esc(p.name)} » quittera cette base.`}</p>${basePick(mvg, 'f-mg', S.game)}`, `<button class="bt" data-act="shut">${_`Annuler (fenêtre)`}</button><button class="cta" data-act="f-mok" ${mvg ? '' : 'disabled'}>${_`Déplacer`}</button>`, 'move'); };
const share = () => { back = plans; open(_`Code de partage`, `<p style="margin-bottom:8px">${_`Copie ce code pour sauvegarder ou envoyer cette usine.`}</p><textarea class="txt" id="p-code" readonly>${enc(P)}</textarea><button class="bt" data-act="p-copy" style="width:100%;margin-top:8px">${_`Copier le code`}</button><h3>${_`Recevoir une usine`}</h3><textarea class="txt" id="p-in" placeholder="${_`Colle un code ici`}"></textarea><button class="cta" data-act="p-import" style="margin-top:8px">${_`Ouvrir cette usine`}</button>`); };

// Tout tient sur un seul écran : aucun réglage caché dans un autre.
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function theme() { const d = S.set.theme === 'dark' || S.set.theme === 'auto' && sysDark.matches; document.documentElement.dataset.theme = d ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#17191c' : '#25272b'; $('#themeb').setAttribute('aria-label', d ? _`Passer en mode clair` : _`Passer en mode sombre`); scale(); }
sysDark.addEventListener?.('change', () => theme());
// ---- Taille de l'interface ----
// Barres, boutons, fiches et fenêtres changent d'échelle ensemble (zoom CSS sur la page, variable --z) ; le terrain, la carte et la maquette gardent la leur : ils se zooment déjà.
// Règle pour tout le code : les mesures et le pointeur sont en pixels d'écran ; une position écrite dans le style d'un élément de l'interface se divise par App.z().
const phone = Math.min(screen.width, screen.height) < 500, slimL = () => phone && land(); // slimL : téléphone couché
let Z = 1, drawer = false; // drawer : panneau des pièces ouvert, téléphone couché seulement
App.z = () => Z; App.phone = phone;
function scale() {
  const r = document.documentElement, k = ['c', 'n', 'g'].includes(S.set.size) ? S.set.size : phone ? 'c' : 'n'; Z = { c: phone ? .9 : .85, n: 1, g: phone ? 1.1 : 1.15 }[k];
  r.dataset.size = k; r.classList.toggle('tel', phone); r.style.setProperty('--z', Z); r.style.setProperty('--fs', phone || Z < 1 ? 12 / Z + 'px' : '0px'); if (phone || Z < 1) minText();
}
// Jamais de texte sous 12 px à l'écran : chaque petite taille de la feuille de style reçoit un plancher, la variable --fs (nulle sur ordinateur en taille normale, et sur le terrain).
let minText = () => { minText = () => {}; const go = L => { for (const r of L) { const s = r.style, v = parseFloat(s?.fontSize); if (v > 0 && v < 16 && /^[\d.]+px$/.test(s.fontSize)) s.setProperty('font-size', `max(${v}px,var(--fs))`, s.getPropertyPriority('font-size')); if (r.cssRules) go(r.cssRules); } }; for (const f of document.styleSheets) try { go(f.cssRules); } catch {} };
// Les Safari d'avant 2025 donnent la place d'un élément dans son unité à lui : on la ramène en pixels d'écran, une fois pour toutes.
{ const d = document.createElement('div'), G = Element.prototype.getBoundingClientRect; d.style.cssText = 'position:absolute;zoom:2;width:10px;height:1px'; document.body.append(d); const old = d.getBoundingClientRect().width < 15; d.remove();
  if (old) Element.prototype.getBoundingClientRect = function () { const r = G.call(this); if (Z === 1 || this.closest('#field,#mc,#m3,#vils,#ghost') || this.closest('#tour') && !this.closest('.say')) return r; return new DOMRect(r.x * Z, r.y * Z, r.width * Z, r.height * Z); }; }
// ---- Tout est-il à jour ? La version de l'app, les recettes connues, les recettes nouvelles. Trois lignes qui se cochent : ça se voit même sans animation. ----
const BUILD = 97, GAME = '1.2', NREC = Object.keys(RECIPES).filter(r => !r.startsWith('Gen_')).length, HOSTED = !/claude|atelier\.local/.test(location.hostname);
let ck = { n: 3, last: null, fail: false }; // n : lignes déjà vérifiées ; last : numéro de la version en ligne (0 : inconnu)
const newest = async () => { if (!HOSTED) return 0; try { const r = await fetch('sw.js', { cache: 'no-store', signal: AbortSignal.timeout?.(1e4) }), m = r.ok && /atelier-(\d+)/.exec(await r.text()); return m ? +m[1] : 0; } catch { return 0; } };
function wikiBox() {
  const w = WIKI.st, D = Object.keys(w.new || {}), M = w.more || [], busy = ck.n < 3, day = t => new Date(t).toLocaleString(LANGS[LANG].loc, { dateStyle: 'short', timeStyle: 'short' }), some = (L, n = 6) => esc(L.slice(0, n).join(', ')) + (L.length > n ? '…' : '');
  const known = !ck.fail && w.at, old = HOSTED && ck.last > BUILD, bad = old || D.length || M.length;
  const rows = [HOSTED && [old ? 'bad' : ck.last ? 'ok' : 'no', old ? _`Une nouvelle version est disponible` : ck.last ? _`Vous avez ma dernière version` : _`Version : pas encore vérifiée`, ''],
    [D.length ? 'bad' : known ? 'ok' : 'no', D.length ? _`Le wiki a changé ${D.length} recette(s)` : known ? _`Les ${NREC} recettes sont identiques au wiki` : _`Recettes : pas encore vérifiées`, some(D.map(rname))],
    [M.length ? 'bad' : known ? 'ok' : 'no', M.length ? _`Le wiki compte ${M.length} recette(s) que je ne connais pas encore` : known ? _`Aucune recette ne manque` : _`Nouvelles recettes : pas encore vérifiées`, M.length ? some(M) + '. ' + _`Elles ne sont ni proposées ni calculées. Les autres recettes ne changent pas.` : '']];
  const state = busy ? 'wait' : bad ? 'bad' : known && (!HOSTED || ck.last) ? 'ok' : 'no', head = { wait: _`Vérification…`, bad: _`Il y a du nouveau`, ok: _`Tout est à jour`, no: ck.fail || ck.last === 0 && HOSTED ? _`Vérification impossible pour l’instant` : _`Pas encore vérifié` }[state];
  const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${{ ok: 'M5 13l4.500 4.500L19 7', bad: 'M12 5v9M12 18.500v.1', no: 'M6 12h12', wait: 'M7 12h.1M12 12h.1M17 12h.1' }[k]}"/></svg>`;
  return `<div class="upd ${state}" role="status"><div class="uh"><i>${ic(state)}</i><span><b>${head}</b><small>Satisfactory ${GAME}${!busy && w.at ? ' · ' + _`vérifié le ${day(w.at)}` : ''}</small></span></div><ul>${rows.map((r, k) => { if (!r) return ''; const e = k < ck.n ? r[0] : 'wait'; return `<li class="${e}${k > ck.n ? ' off' : ''}"><i>${ic(e)}</i><span>${k < ck.n ? r[1] : [_`Version`, _`Recettes`, _`Nouvelles recettes`][k]}${k < ck.n && r[2] ? `<small>${r[2]}</small>` : ''}</span></li>`; }).join('')}</ul>
  <div class="bts">${!busy && old ? `<button class="cta" data-act="wk-up">${_`Mettre à jour`}</button>` : ''}${!busy && D.length ? `<button class="bt on" data-act="wk-use">${_`Utiliser les nouvelles recettes`}</button>` : ''}<button class="bt" data-act="wk-go"${busy ? ' disabled' : ''}>${busy ? _`Vérification…` : _`Vérifier maintenant`}</button></div></div>`;
}
const wikiShow = () => { if ($('#wk')) $('#wk').innerHTML = wikiBox(); };
const wikiGo = async () => { // à l'ouverture, sans bruit : un message seulement s'il y a du nouveau
  const [v, D] = await Promise.all([newest(), WIKI.check().catch(() => null)]); if (ck.n < 3) return; ck.last = v; ck.fail = !D; wikiShow();
  if (v > BUILD) toast(_`Une nouvelle version est disponible`, ['wk-up', _`Mettre à jour`]); else if (D?.length) toast(_`Le wiki a changé ${D.length} recette(s). Va dans Réglages pour les utiliser.`); else if (D && WIKI.fresh()) toast(_`Le wiki compte ${WIKI.st.more.length} recette(s) que je ne connais pas encore. La liste est dans Réglages.`);
};
setTimeout(() => navigator.onLine && wikiGo(), 4000);
function settings() {
  const s = S.set, np = Object.keys(PICS).length;
  open(_`Réglages`, `<section class="gset"><h3>${_`Partie ouverte`}</h3><div class="op bases">${S.games.map(g => baseRow(g.id, g.id === S.game, 's-gm')).join('')}<button data-act="s-gm" data-v="+"><b>+ ${_`Nouvelle base`}</b><small>${_`Une autre partie, séparée de celle-ci`}</small></button></div><p class="nt">${_`Phase, déblocages, recettes, équipement, carte et usines changent avec la partie.`} <button class="lk" data-act="games">${_`Renommer ou supprimer`}</button></p><h3>${_`Équipement de « ${esc(gname())} »`}</h3>${gear()}
  <button class="sw${S.me.map === 0 ? ' on' : ''}" data-act="s-map" aria-pressed="${S.me.map === 0}"><span>${_`Masquer la carte`}<small>${_`Pour découvrir le monde par vous-même, sans révélations`}</small></span></button></section><h3>${_`Langue`}</h3><div class="lgs">${Object.entries(LANGS).map(([k, l]) => `<button class="bt${k === LANG ? ' on' : ''}" data-act="s-lang" data-v="${k}">${l.label}</button>`).join('')}</div>
  <h3>${_`Apparence`}</h3>${seg('s-theme', [['light', _`Clair`], ['dark', _`Sombre`], ['auto', _`Automatique`]], s.theme)}
  <h3 id="s-size">${_`Taille de l’interface`}</h3>${seg('s-size', [['auto', _`Automatique`], ['c', _`Compacte`], ['n', _`Normale`], ['g', _`Grande`]], s.size || 'auto')}<p class="nt">${_`Automatique : compacte sur un téléphone, normale ailleurs. Le terrain et la carte conservent leur propre zoom.`}</p>
${matchMedia('(hover:hover)').matches ? `<h3>${_`Son au survol de la souris`}</h3>${seg('s-snd', [[0, _`Aucun son`], [1, _`Très léger`], [2, _`Léger`]], +s.snd)}` : ''}
  ${STORE.asides().length ? `<button class="li go" data-act="st-copy"><div><b>${_`Données gardées de côté (${STORE.asides().length})`}</b><small>${_`Sauvegardes illisibles, conservées telles quelles. Toucher pour les copier`}</small></div></button>` : ''}
  ${App.backupUI()}<h3>${_`Aide`}</h3><div class="bts" style="margin:0 0 8px"><button class="bt" data-act="h-visit">${_`Tutoriel`}</button><button class="bt" data-act="h-again">${_`Refaire les questions de départ`}</button></div><button class="sw${s.tips ? ' on' : ''}" data-act="s-tips"><span>${_`Afficher les conseils`}<small>${_`Une ligne en haut du terrain te dit quoi faire ensuite`}</small></span></button>
  <h3>${_`Mises à jour`}</h3><div id="wk">${wikiBox()}</div>
  ${artFixed() ? '' : `<h3>${_`Images`}</h3>${typeof GAMEPICS === 'undefined' ? '' : opts('s-pics', [['game', _`Images du jeu`, _`Les vraies icônes de Satisfactory`], ['draw', _`Dessins`, _`Des icônes simplifiées, faites pour cet outil`]], REALPICS ? 'game' : 'draw')}<p>${_`Choisis des images sur ton appareil. Chacune est reconnue par son nom de fichier, en français ou en anglais (Iron_Plate.png, Refinery.png). Elles restent sur cet appareil.`}</p><label class="bt pk2">${np ? _`Importer des images (${np} en place)` : _`Importer des images`}<input type="file" id="pics" accept="image/*" multiple hidden></label>${np ? `<button class="bt del" data-act="pics-rm" style="width:100%;margin-top:8px">${_`Revenir aux dessins`}</button>` : ''}`}
  <div class="bdf">${BRAND()}</div><p style="margin-top:10px;font-size:14px">${typeof GAMEPICS === 'undefined' ? '' : _`Images des pièces et des bâtiments : © Coffee Stain Studios, tirées du wiki.` + ' ' + _`Carte officielle et photos des biomes : © Coffee Stain Studios.` + ' '}${_`Recettes vérifiées avec satisfactory.wiki.gg (contenu CC BY-NC-SA). Projet de fan, sans lien avec Coffee Stain Studios. Satisfactory et ses marques leur appartiennent. Positions des ressources : satisfactory_node_heatmap et satisfactory-logistics (licence MIT).`} ${_`Gisements, créatures et dangers : SatisfactoryMapRenderer et des sauvegardes publiques.`}</p>`, '', 'settings');
}
const gear = () => `<div class="gear"><div class="fld">${_`Meilleur convoyeur`} ${inf('gear')}${seg('s-belt', BELTS.map((b, i) => [i, `Mk.${i + 1}<br><small>${b}</small>`]), S.set.belt, v => 'b:ConveyorBeltMk' + (v + 1))}</div><div class="fld">${_`Meilleur tuyau`}${seg('s-pipe', PIPES.map((b, i) => [i, `Mk.${i + 1}<br><small>${b} m³</small>`]), S.set.pipe, v => v ? 'b:PipelineMK2' : 'b:Pipeline')}</div><div class="fld">${_`Foreuse`}${seg('s-mk', [1, 2, 3].map(v => [v, `Mk.${v}<br><small>${30 * 2 ** v}</small>`]), S.set.mk, v => 'b:MinerMk' + v)}</div></div>${App.gearNote()}`;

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
// Dessins de l'app, cités par <use>. Avec les images du jeu, l'éclair suffit : 2 500 éléments de moins à l'ouverture.
const defs = () => { const e = $('#defs'), k = hasGame() ? 'jeu' : 'tout'; if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = symbols(); } };
function labels() {
  defs(); LANG = LANGS[S.set.lang] ? S.set.lang : 'fr'; document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]:not(.tile)').forEach(e => { if (e !== sheet) e.textContent = tr(e.dataset.t); }); document.querySelectorAll('[data-ta]').forEach(e => e.setAttribute('aria-label', tr(e.dataset.ta)));
  App.sndIcon?.(); $('#langb select').innerHTML = langOpts(); $('#langb b').textContent = LANG.toUpperCase(); $('#langb span').textContent = LANGS[LANG].label; $('#langb select').setAttribute('aria-label', _`Changer de langue`); $('#q-dock').placeholder = _`Chercher`;
}
function go(v) { modes(); if (v !== S.view) $('#toast').classList.remove('on'); S.view = v; v === 'build' ? wake() : rest(); document.body.dataset.view = v; document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-current', b.dataset.v === v); }); $('#catm').hidden = true; local(); if (v === 'build') { render(); fit(); } else App.show?.[v]?.(); }

// ---- Barre de pièces ----
let cat = 'brut', dq = '';
const cats = () => [['logi', _`Logistique`], ['brut', tr(CATS.brut)], ['energie', _`Énergie`], ...Object.entries(CATS).slice(1).map(([k, l]) => [k, tr(l)])];
function dock() {
  const L = cats(); $('#cats').innerHTML = $('#catm').innerHTML = L.map(([k, l]) => `<button data-act="cat" data-v="${k}" class="${k === cat && !dq ? 'on' : ''}">${l}</button>`).join('');
  $('#catm').insertAdjacentHTML('afterbegin', `<button data-act="find">${_`Chercher une pièce`}</button>`);
  $('#catn').textContent = L.find(c => c[0] === cat)[1]; const shut = slimL() ? !drawer : S.set.fold; document.body.classList.toggle('folded', shut); $('#fold span').textContent = shut ? slimL() ? _`Pièces` : _`Afficher les pièces` : _`Masquer`;
  const list = dq ? found(inputs, dq) : inputs.filter(i => META[i][1] === cat);
  $('#tray').innerHTML = cat === 'logi' && !dq ? LOG().map(l => tile('l', l[0])).join('') : cat === 'energie' && !dq ? lit(Object.values(RATE).filter(r => r.gen), r => 'r:' + r.id).map(r => tile('r', r.id)).join('') : (dq ? foundL(dq).map(l => tile('l', l[0])).join('') : '') + lit(list, i => 'i:' + i).map(i => tile('i', i)).join('') || `<p>${_`Aucune pièce de ce nom.`}</p>`;
}
// Téléphone couché : les pièces s'ouvrent par-dessus le terrain et se referment dès que l'une est prise.
App.drawer = on => { if (!slimL() || drawer === !!on) return; drawer = !!on; dock(); };
$('#q-dock').oninput = e => { dq = e.target.value.trim(); dock(); };
function drop(t, id, x, y) {
  const ref = lref(t, id); if (ref && isShut(ref)) return toast(lockMsg(ref)); if (t === 'l' && STOPS[id]) return App.askStop(id, o => putStop(o, x, y));
  if (t === 'l') { if (!P.man) { S.set.man = true; act(MAN.convert); toast(_`Mode manuel : chaque convoyeur est à vous.`); } if (id === 'out' || id === 'sink') return pick(id === 'out' ? _`Que livre ce conteneur ?` : _`Que recevra le broyeur ?`, inputs.filter(i => i !== 'Power' && !(id === 'sink' && (fluid(i) || !ITEMS[i][2]))), i => { shut(); const n = { id: uid(), k: id, item: i, rate: 0, x, y, rot: P.h ? 0 : 1 }; act(() => { [n.x, n.y] = MAN.near(n, x, y); fresh.add(n.id); P.nodes.push(n); }, true); select(n.id); }); return MAN.place(id, x, y); }
  if (!P.nodes.length && !P.links.length && S.set.man !== false) { P.man = true; P.x = false; }
  let n; const r = t === 'i' && !(id in RAW) && !NATURE.includes(id) && recipesFor(id)[0];
  if (t === 'r') n = newRecipe(id, 1, x, y); else if (r) n = newRecipe(r.id, 1, x, y); else n = { id: uid(), k: 'src', item: id, rate: fluid(id) ? 120 : 60, x, y };
  [n.x, n.y] = P.man ? MAN.near(n, x, y) : nearestFree(P, x, y); if (P.man) n.rot = P.h ? 0 : 1; fresh.add(n.id); sel = n.id;
  if (lot(P)) n.fr = 1; act(() => { P.nodes.push(n); autolink(P, new Set([n.id])); }, P.nodes.length > 1 && !P.nodes.every(m => !P.links.length)); reveal(n);
}

// ---- Gares ----
// Deux questions, comme pour un conteneur : le sens, puis la pièce. cb reçoit le bâtiment à poser.
let stopQ = null; App.askStop = (b, cb) => { stopQ = [b, cb]; back = null; const r = (k, t, d) => li(`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${WAY[k]}"/></svg>`, t, `<small>${d}</small>`, '', `data-act="stop-w" data-v="${k}"`); open(mname(b), r('src', _`Arrive ici`, _`D’une autre usine, ou d’un filon éloigné`) + r('out', _`Part d’ici`, _`Vers une autre usine, ou un dépôt`), '', 'stop'); };
const stopPick = k => { const [b, cb] = stopQ, { v, fl } = STOPS[b], via = v.filter(x => x !== 'truck' || !isShut('b:Truck')).at(-1) || v[0]; back = () => App.askStop(b, cb); pick(k === 'src' ? _`Qu’est-ce qui arrive ici ?` : _`Qu’est-ce qui part d’ici ?`, inputs.filter(i => i !== 'Power' && fluid(i) === !!fl), i => { shut(); cb({ k, item: i, rate: k === 'out' ? 0 : fluid(i) ? 120 : 60, via, rt: S.tr.by === 'time' ? Math.min(600, Math.max(.1, S.tr.rt)) || RT : RT }); }); }; // le meilleur véhicule débloqué
// En automatique, l'usine le reste : le conteneur ou les foreuses de la même pièce deviennent cette gare, sinon elle s'ajoute et se relie seule.
function putStop(o, x, y) {
  if (!P.nodes.length && !P.links.length && S.set.man !== false) { P.man = true; P.x = false; } const n = { id: uid(), ...o, x, y };
  if (P.man) { n.rot = P.h ? 0 : 1; act(() => { [n.x, n.y] = MAN.near(n, x, y); fresh.add(n.id); P.nodes.push(n); }, true); return select(n.id); }
  const same = m => m.k === o.k && m.item === o.item && !m.via; let id = n.id;
  if (P.nodes.some(same)) { whole_(() => { const m = P.nodes.find(same); m.via = o.via; m.rt = o.rt; for (const k of ['x1', 'x0', 'ps', 'pur', 'sh', 'from']) delete m[k]; id = m.id; fresh.add(id); }); toast(o.k === 'out' ? _`Cette livraison part maintenant d’ici : ${name(o.item)}` : _`Cette arrivée passe maintenant par ici : ${name(o.item)}`); }
  else { if (o.k === 'src') { let q = 0; for (const i in C.st) q += C.st[i].miss?.[o.item] || 0; if (q > .01) n.rate = q; } [n.x, n.y] = nearestFree(P, x, y); if (lot(P)) n.fr = 1; fresh.add(id); act(() => { P.nodes.push(n); autolink(P, new Set([n.id])); }, !P.nodes.every(m => !P.links.length)); }
  if (C.N[id]) select(id);
}

// ---- Gestes ----
const pts = new Map(); let G = null, hold; const calm = () => { if (!world.classList.contains('mov')) { world.classList.add('mov'); world.classList.remove('grow'); world.querySelectorAll('.pop').forEach(e => e.classList.remove('pop')); } clearTimeout(calm.t); calm.t = setTimeout(() => { if (!G) world.classList.remove('mov'); else calm(); }, 250); };
const cellOf = (x, y) => { const [a, b] = toWorld(x, y); return [Math.round(a / CELL - W / 2), Math.round(b / CELL - W / 2)]; };
const mark = (x, y) => { const c = $('#cell'); c.hidden = false; c.style.left = x * CELL + 'px'; c.style.top = y * CELL + 'px'; };
const buzz = () => { try { navigator.vibrate?.(12); } catch {} };
function lift(id, x, y) { const el = document.querySelector(`[data-node="${id}"]`); if (!el || !C.N[id]) { G = { t: 'lost' }; return; } G = { t: 'node', id, el, n: C.N[id], x, y }; /* redessinée sous le doigt : rien à soulever */ G.el.classList.add('lift'); BIG.lift(id); $('#trash').hidden = false; document.body.classList.add('lifting'); buzz(); }
const together = n => n.g && isEnd(n) && !n.rate ? m => m.g === n.g : m => m === n; // le nombre de broyeurs est automatique : ils partent ensemble
const raze = id => { const f = together(P.nodes.find(n => n.id === id)), out = new Set(P.nodes.filter(f).map(n => n.id)); P.nodes = P.nodes.filter(n => !out.has(n.id)); P.links = P.links.filter(l => !out.has(l.a) && !out.has(l.b)); }; // en automatique
const inTrash = (x, y) => { const r = $('#trash').getBoundingClientRect(); return y > r.top && x > r.left && x < r.right; };
// Le navigateur ne doit rien interpréter lui-même (appui long, élan), sinon il avale parfois le toucher suivant.
field.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false }); // iPhone ignore l'interdiction de zoomer la page
field.addEventListener('pointerdown', e => {
  if (e.button > 0) return; if (document.activeElement?.matches('input')) document.activeElement.blur(); field.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { clearTimeout(hold); if (G?.t === 'man') MAN.cancel(); if (G?.t === 'node') { document.body.classList.remove('lifting'); $('#cell').hidden = $('#trash').hidden = true; render(); } G = { t: 'pinch' }; calm(); return; }
  if (P.man) { G = { t: 'man' }; return MAN.down(e); }
  const b = e.target.closest('.bub'), c = e.target.closest('.chip'), n = e.target.closest('.node') || !c && BIG.at(e.clientX, e.clientY); // n.far : vu de trop loin, on ne fait que le choisir
  G = { t: 'wait', b, n, c, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
  if (n && !n.far && !b && !G.mouse) hold = setTimeout(() => { if (G?.t === 'wait') lift(n.dataset.node, G.x, G.y); }, 260);
});
field.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p || !G) return; const x = e.clientX, y = e.clientY;
  if (G.t === 'pinch') { const o = [...pts.entries()].find(([i]) => i !== e.pointerId)?.[1]; if (o) { const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(x - o[0], y - o[1]); V.x += (x - p[0]) / 2; V.y += (y - p[1]) / 2; zoom(d1 / (d0 || 1), (x + o[0]) / 2, (y + o[1]) / 2); } }
  if (G.t === 'man') MAN.move(e);
  if (G.t === 'wait' && Math.hypot(x - G.x, y - G.y) > 7) {
    clearTimeout(hold);
    if (G.b) { G.t = 'wire'; $('#wire').dataset.on = 1; }
    else if (G.n && !G.n.far && (G.mouse || G.n.dataset.node === sel)) lift(G.n.dataset.node, G.x, G.y);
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
  if (!pts.delete(e.pointerId)) return; clearTimeout(hold); const g = G; if (pts.size) { if (g?.t === 'pinch') G = { t: 'pan' }; return; } G = null; if (!g) return; if (g.t === 'man') return MAN.up(e, e.type === 'pointercancel');
  const dead = g.t === 'node' && inTrash(e.clientX, e.clientY); document.body.classList.remove('lifting');
  $('#cell').hidden = true; $('#trash').hidden = true; $('#trash').classList.remove('hot');
  const off = e.type === 'pointercancel';
  if (g.t === 'node') { g.n = P.nodes.find(n => n.id === g.id); if (!g.n) return render(); // l'usine a pu être redisposée entre-temps
    if (!off && g.to && dead) return void (sel = null, act(() => raze(g.n.id)), toast(_`Démoli. Touche Annuler pour le ravoir.`));
    if (g.to && !off) act(() => { if (lot(P)) [g.n.x, g.n.y] = nearestFree({ nodes: P.nodes.filter(m => m !== g.n) }, ...g.to); else if (g.to[0] !== g.n.x || g.to[1] !== g.n.y) { P.nodes.splice(P.nodes.indexOf(g.n), 1); [g.n.x, g.n.y] = nearestFree(P, ...g.to); P.nodes.push(g.n); } }, true, lot(P)); else { render(); if (!off) nodeMenu(g.id); } return;
  }
  if (g.t === 'wire') {
    $('#wire').setAttribute('d', ''); const o = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.closest?.('.node'))?.closest('.node')?.dataset.node || BIG.at(e.clientX, e.clientY)?.dataset.node, { n, i, bub } = g.b.dataset;
    if (o && o !== n && !off) join(bub === 'out' ? n : o, bub === 'out' ? o : n, i); else if (!off) bub === 'in' ? feedSheet(n, i) : useSheet(n, i); return;
  }
  if (g.t === 'wait' && !off) {
    if (g.b) return g.b.dataset.bub === 'in' ? feedSheet(g.b.dataset.n, g.b.dataset.i) : useSheet(g.b.dataset.n, g.b.dataset.i);
    if (g.c) return linkSheet(g.c.dataset.link);
    if (!g.n) { const l = autoBelt(e.clientX, e.clientY); if (l) return linkSheet(l.id); }
    if (g.n) select(g.n.dataset.node); // une fiche ne se ferme que par son X : ni le terrain ni un second clic n'y touchent
  }
};
field.addEventListener('pointerup', endPtr); field.addEventListener('pointercancel', endPtr);
field.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY); else { V.x -= e.deltaY; view(); } }, { passive: false });
field.addEventListener('contextmenu', e => { e.preventDefault(); if (P.man) return e.pointerType === 'touch' ? undefined : MAN.menu(e.clientX, e.clientY); if (e.pointerType === 'touch') return; const n = e.target.closest('.node') || BIG.at(e.clientX, e.clientY), c = e.target.closest('.chip'); App.ctx(e.clientX, e.clientY, n?.dataset.node, !n && (c ? P.links.find(l => l.id === c.dataset.link) : autoBelt(e.clientX, e.clientY))); });
field.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || pts.size) return; if (P.man) MAN.hover(e); else field.style.cursor = !e.target.closest('.node,.bub,.chip') && (BIG.hit(e.clientX, e.clientY) || autoBelt(e.clientX, e.clientY)) ? 'pointer' : ''; });
// En automatique, un convoyeur se touche aussi : sa fiche propose de le modifier à la main.
function autoBelt(x, y) { if (BIG.on) return BIG.belt(x, y); const [wx, wy] = toWorld(x, y).map(v => v / CELL), t = 11 / (CELL * V.s); let b = null, d0 = t; for (const r of P.rt || []) for (const s of r.seg) { const d = Math.hypot(Math.max(Math.min(s[0], s[2]) - wx, 0, wx - Math.max(s[0], s[2])), Math.max(Math.min(s[1], s[3]) - wy, 0, wy - Math.max(s[1], s[3]))); if (d < d0) { const l = P.links.find(l => covers(r, l)); if (l) { d0 = d; b = l; } } } return b; }
field.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const b = e.target.closest('.bub'), n = e.target.closest('.node'), c = e.target.closest('.chip'); e.preventDefault(); if (b) b.dataset.bub === 'in' ? feedSheet(b.dataset.n, b.dataset.i) : useSheet(b.dataset.n, b.dataset.i); else if (n) select(n.dataset.node); else if (c) P.man ? A['e-see']({ v: c.dataset.link }) : linkSheet(c.dataset.link); });
function join(a, b, i) {
  if (P.man) return void act(() => MAN.join(a, b, i), true);
  const A = C.st[a], B = C.st[b]; if (!(i in A.make) || !(i in B.need)) return toast(i in A.make ? _`Ce bâtiment n’utilise pas : ${name(i).toLowerCase()}` : _`Ce bâtiment ne produit pas : ${name(i).toLowerCase()}`);
  act(() => { if (!P.links.some(l => l.a === a && l.b === b && l.i === i)) P.links.push({ id: uid(), a, b, i }); });
}
function linkSheet(id) {
  const l = P.links.find(l => l.id === id); if (!l) return; const net = !P.eq && P.rt?.find(r => covers(r, l)), q = net ? P.links.filter(o => covers(net, o)).reduce((s, o) => s + C.flow[o.id], 0) : C.flow[id], f = fluid(l.i), tab = f ? PIPES : BELTS, k = tab.findIndex(c => c >= q - 1e-3);
  const what = f ? _`Tuyau` : _`Convoyeur`, own = kit()[f ? 'pipe' : 'belt'], ln = lanes(l.i, q);
  open(`${name(l.i)} · ${nf(q)}${unit(l.i)}`, `<p>${k < 0 ? _`${what} : aucun ne suffit seul. Prévois ${Math.ceil(q / tab.at(-1) - 1e-3)} lignes en Mk.${tab.length}.` : _`${what} Mk.${k + 1} suffit (${tab[k]}${unit(l.i)} max).`}${ln > 1 && k > own ? ' ' + _`Avec ton Mk.${own + 1}, il en faut ${ln} en parallèle.` : ''}</p><button class="cta" data-act="man-go" style="margin:12px 0 0">${_`Modifier les convoyeurs à la main`}</button><p class="nt">${_`Vous pourrez les tirer, les couper, et poser séparateurs et groupeurs.`}</p><div class="bts"><button class="bt" data-act="haul" data-i="${l.i}" data-q="${q}">${_`Calculer le transport`}</button><button class="bt del" data-act="unlink" data-v="${id}">${_`Couper ce lien`}</button></div>`);
}
// Glisser une pièce depuis la barre
let D = null, dropped = false; const onField = e => !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#field,#hud,#go,#trash,#auto');
$('#tray').addEventListener('pointerdown', e => { const t = e.target.closest('.tile'); if (t && !t.dataset.lk && !(e.button > 0)) { D = { t, x: e.clientX, y: e.clientY, id: e.pointerId, on: 0 }; } });
addEventListener('pointermove', e => {
  if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x, dy = e.clientY - D.y;
  if (!D.on && (land() ? dx > 9 && dx > Math.abs(dy) * .8 : dy < -9 && -dy > Math.abs(dx) * .8)) { D.on = 1; if (sel) select(null); const g = $('#ghost'); g.innerHTML = D.t.querySelector('i').firstElementChild.outerHTML; g.style.scale = D.t.dataset.id in LOGI ? .5 : ''; g.hidden = false; document.body.classList.add('drg'); buzz(); }
  if (D.on) { const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; const m = P.man && D.t.dataset.t === 'l' && D.t.dataset.id in LOGI; if (!onField(e)) m ? MAN.out(1) : $('#cell').hidden = true; else if (m) MAN.over(D.t.dataset.id, e.clientX, e.clientY - 34); else mark(...cellOf(e.clientX, e.clientY - 34)); }
});
const endDrag = e => {
  if (!D || e.pointerId !== D.id) return; const d = D; D = null; document.body.classList.remove('drg'); $('#ghost').hidden = $('#cell').hidden = true; MAN.out();
  if (d.on) { dropped = true; setTimeout(() => dropped = false, 40); d.t.dataset.skip = 1; setTimeout(() => delete d.t.dataset.skip, 60); if (e.type === 'pointerup' && onField(e)) setTimeout(App.drawer), drop(d.t.dataset.t, d.t.dataset.id, ...cellOf(e.clientX, e.clientY - 34)); }
};
for (const t of ['touchmove', 'touchend']) $('#tray').addEventListener(t, e => { if ((D?.on || dropped) && e.cancelable) e.preventDefault(); }, { passive: false }); // sinon le toucher suivant est parfois avalé
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// ---- Actions ----
const setCalc = o => { App.kindFor(o); Object.assign(S.calc, o); local(); calc(); };
const inCalc = (t, l, cb) => { back = calc; pick(t, l, i => { back = null; cb(i); }); };
const A = {
  'stop-w': d => stopPick(d.v), via: d => whole_(() => { C.N[sel].via = d.v; }),
  modes: () => modes($('#modem').hidden), 'md-x': d => { modes(); if (!P.nodes.length) { S.set.x = d.v === '1'; local(); burstB(); return toast(S.set.x ? _`Chaque machine dessinée et branchée` : _`Une icône par étape, avec le nombre`); } if (burst_() !== (d.v === '1')) A.burst({ v: d.v }); }, 'md-m': d => { modes(); if (!!P.man !== (d.v === '1')) A.man(); },
  // v : '1' tout éclater, '0' tout regrouper, rien : l'inverse de ce qui est affiché
  burst: (d = {}, _b, then) => {
    if (P.man || !P.nodes.length) return; const on = d.v ? d.v === '1' : !burst_(), n = real(P); if (S.view !== 'build') go('build');
    if (on && n > MOST_) { shut(); return toast(_`${nf(n)} machines : une icône par étape est conservée.`); } // aucun appareil ne tiendrait
    if (on && n > heavy() && !d.ok) return open(_`Tout éclater ?`, `<p>${_`${nf(n)} machines à dessiner. Sur cet appareil, chaque changement peut prendre plusieurs secondes.`}</p>`, `<button class="bt" data-act="shut">${_`Garder les groupes`}</button><button class="cta" data-act="burst" data-v="1" data-ok="1">${_`Tout éclater`}</button>`, 'burst');
    if (d.ok) shut(); $('#toast').classList.remove('on');
    BIG.wait(on ? n : 0, () => {
      spread.ok = 1; try { act(() => { if (on) { P.x = true; P.nodes.forEach(n => delete n.x0); } else { fold(P); P.x = false; P.nodes.forEach(n => { delete n.x1; delete n.x0; delete n.ps; }); tidy(P); } }); } finally { spread.ok = 0; }
      S.set.x = on; local(); fit(); toast(!on ? _`Une icône par étape, avec le nombre de machines` : P.nodes.length > LOT ? _`${nf(n)} machines dessinées. Approchez-vous pour les détails.` : _`Chaque machine est maintenant dessinée et branchée`); then?.();
    });
  },
  'n-go': d => { Object.assign(S.tr, { item: d.i, rate: Math.round(+d.q), by: 'dist', m: Math.round(+d.m), own: null }); shut(); go('transport'); },
  games: () => { gsure = ''; games(); }, 's-gm': d => { if (d.v === '+') return A['g-new'](); if (d.v === S.game) return; if (game(d.v)) { App.hello(); if (S.me.done) settings(); } }, 'g-go': d => { if (game(d.v)) { toast(_`Partie ouverte : ${gname()}`); App.hello(); } },
  'g-new': () => { const id = uid(); S.games.push({ id, name: '' }); if (!game(id)) { S.games.pop(); return; } App.hello(); },
  'g-del': d => { if (gsure !== d.v) { gsure = d.v; return games(); } gsure = ''; for (const p of stash(d.v)?.plans || []) { S.gone[p.id] = Date.now(); if (cloud) cloud({ id: p.id, gone: true, t: Date.now() }); } try { localStorage.removeItem(gkey(d.v)); } catch {} S.gone['g:' + d.v] = Date.now(); S.games = S.games.filter(g => g.id !== d.v); local(); games(); },
  'p-all': () => { shut(); go('base'); A['f-everything'](); },
  keep: () => { back = null; if (P.saved) return open(P.name, `<h3 style="margin-top:0">${_`Où en est cette usine dans le jeu ?`}</h3>${stPick('k-set', stOf(P))}${App.gearTag(P, true)}`, `<button class="bt" data-act="shut">${_`Fermer`}</button><button class="cta" data-act="k-see" data-v="${P.id}">${_`Voir dans Ma base`}</button>`, 'keepst'); kd = { st: stOf(P), ph: App.phOf(P), name: P.name, g: '', base: '' }; keepSheet(); },
  'k-set': d => { setSt(P, d.v); save(); render(); A.keep(); toast(`${P.name} · ${ST()[d.v][0]}`); },
  'k-ph': d => draft({ ph: +d.v }), 'k-st': d => draft({ st: d.v }),
  'k-g': d => { draft({ g: d.v }); $('#k-base')?.focus(); }, 'f-mv': d => { mvp = d.p; mvg = ''; moveSheet(); }, 'f-mg': d => { mvg = d.v; moveSheet(); $('#k-base')?.focus(); },
  'f-mok': () => { const p = S.plans.find(p => p.id === mvp), nm = p?.name, id = p && mvg && sendTo(p, mvg, $('#k-base')?.value.trim()); if (!id) return toast(_`Déplacement impossible : l’espace de cet appareil est plein.`); if (S.view !== 'build') App.show[S.view]?.(); sent(nm, id); },
  'k-ok': () => { const nm = $('#k-name').value.trim() || P.name; if (kd.g && kd.g !== S.game) { const q = { ...structuredClone(lite(P)), name: nm, ph: kd.ph }; setSt(q, kd.st); const id = sendTo(q, kd.g, $('#k-base')?.value.trim()); if (id) { render(); return sent(nm, id); } return toast(_`Déplacement impossible : l’espace de cet appareil est plein.`); } Object.assign(P, { name: nm, ph: kd.ph, saved: true }); setSt(P, kd.st); const ok = save(); render(); if (!ok) { back = null; return open(_`Usine non enregistrée`, `<p>${_`L’espace de cet appareil est plein ou bloqué. L’usine reste ouverte, mais elle disparaîtra à la fermeture. Copiez son code de partage, puis libérez de l’espace.`}</p>`, `<button class="bt" data-act="shut">${_`Fermer`}</button><button class="cta" data-act="p-share">${_`Code de partage`}</button>`, 'keepko'); } open(_`Usine enregistrée`, `<div class="nx"><span class="pic">${ICO.ok}</span><div><b>${esc(P.name)}</b><span>${_`Tu la retrouves dans l’onglet Ma base, avec toutes les autres.`}</span></div></div><div class="mb">${App.thumb(P)}</div>${App.nextCard()}`, `<button class="bt" data-act="shut">${_`Continuer ici`}</button><button class="cta" data-act="k-see" data-v="${P.id}">${_`Voir dans Ma base`}</button>`); },
  look: () => open(_`Affichage du plan`, `<h3 style="margin-top:0">${_`Convoyeurs`}</h3>` + opts('look0', [[0, _`Automatique`, _`Je relie les machines et je range tout`], [1, _`Manuel`, _`Vous posez chaque convoyeur, séparateur et groupeur`]], +!!P.man) + (P.man ? '' : `<h3>${_`Machines`} ${inf('draw')}</h3>` + opts('look1', [[1, _`Plan éclaté`, _`Chaque machine est dessinée et branchée, comme dans le jeu`], [0, _`Plan épuré`, _`Une seule icône par étape, avec le nombre (×4)`]], +burst_()) + `<h3>${_`Branchements`} ${inf('wire')}</h3>` + opts('look2', [[0, _`Manifold`, _`Une ligne droite longe chaque rangée de machines. Propre et compact`], [1, _`Équilibré`, _`Chaque machine reçoit sa part exacte par ses propres lignes. Plus chargé`]], +!!P.eq)), '', 'look'), look0: d => { shut(); if (!!P.man !== (d.v === '1')) A.man(); },
  look1: d => A.burst(d, null, () => { if (sheet.dataset.t === 'look') A.look(); }), look2: d => { S.set.eq = d.v === '1'; local(); if (!!P.eq !== S.set.eq) { act(() => { P.eq = S.set.eq; if (P.nodes.length) lay(P); }); fit(); } A.look(); },
  burst1: () => { act(() => { const n = P.nodes.find(n => n.id === sel); if (n.g) { const g = n.g; fold(P, g); const m = P.nodes.find(n => n.id === g); delete m.x1; delete m.ps; m.x0 = true; sel = g; lay(P); } else { n.x1 = true; delete n.x0; } }); fit(); },
  nm: d => { shut(); if (d.v === 'sel') return select(d.n); sel = d.n; A[d.v](d); if (d.v === 'burst1' || d.v === 'done') select(null); },
  wirex: d => { S.set.eq = d.v === '1'; local(); last ? preview(last) : calc(); }, drawx: d => { S.set.x = d.v === '1'; local(); last ? preview(last) : calc(); },
  quick: d => { App.kindFor({ want: d.i }); const g = S.calc.gen; Object.assign(S.calc, { mode: 'rate', want: d.i, rate: +d.q, have: d.have || [], alts: 'std', rec: {}, recW: '', only: false, gen: d.i === 'Power' ? g : '', burn: false, hand: '' }); local(); ban = d.ban?.length ? d.ban : null; result(); const no = !sol || sol.miss.length || ways(request()); ban = null; if (no) return calc(); place(true); }, // un choix à faire (récolte ou non) : on ouvre le calculateur
  'c-hand': d => { if (last) { last.hand = d.v; preview(last); } else setCalc({ hand: d.v }); },
  'h-have': d => { const pin = Object.fromEntries(d.v.split(',').filter(r => r in DRIVE).map(r => [Object.keys(RATE[r].out)[0], r])); App.learn(d.v.split(','), true); local(); if (last) { last.full = { ...last.full, ...lk(), alts: stdSet(), goals: last.goals }; last.rec = { ...last.rec, ...pin }; preview(last); } else setCalc({ rec: { ...S.calc.rec, ...pin } }); },
  info: (d, b) => { const t = $('#info'); if (!t.hidden && t.dataset.k === d.k) return void (t.hidden = true); t.dataset.k = d.k; t.textContent = INFO[d.k](); t.hidden = false; const r = b.getBoundingClientRect(), w = t.offsetWidth * Z, h = t.offsetHeight * Z; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) / Z + 'px'; t.style.top = (r.bottom + h + 14 < innerHeight ? r.bottom + 8 : r.top - h - 8) / Z + 'px'; },
  theme: () => { S.set.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; local(); theme(); if (S.view === 'map') App.show.map(); },
  close, shut, report, issues, plans, settings, view: d => go(d.v), desel: () => select(null), fit, find: () => { $('#catm').hidden = true; pick(_`Poser une pièce`, inputs, i => { shut(); drop('i', i, ...middle()); }); },
  catmenu: () => { $('#catm').hidden = !$('#catm').hidden; }, fold: () => { if (slimL()) return App.drawer(!drawer); S.set.fold = !S.set.fold; local(); dock(); fit(); }, notips: () => { S.set.tips = false; local(); render(); toast(_`Conseils masqués. Tu peux les remettre dans Réglages.`); }, 's-tips': () => { S.set.tips = !S.set.tips; local(); render(); settings(); },
  'to-prog': () => { shut(); go('progress'); },
  haul: d => { shut(); Object.assign(S.tr, { item: d.i, rate: Math.max(1, Math.round(d.q)), ...(+d.rt ? { by: 'time', rt: +d.rt } : {}), own: P.gear ? { ...P.gear, of: P.name } : null }); go('transport'); },
  undo: () => { if (undo.length) { redo.push(snap()); const q = restore(undo.pop()), t = !lot(P) && tune(P); save(); render(q && !t); seen(); } }, redo: () => { if (redo.length) { undo.push(snap()); const q = restore(redo.pop()), t = !lot(P) && tune(P); save(); render(q && !t); seen(); } },
  tidy: () => { if (P.man) { act(() => { for (const l of P.links) { const a = l.a && portOf(C.N[l.a], l.ap), b = l.b && portOf(C.N[l.b], l.bp), z = l.pts; l.pts = route(P, a || { x: z[0][0], y: z[0][1] }, b || { x: z[z.length - 1][0], y: z[z.length - 1][1] }, l); } }, true); return toast(_`Tous les convoyeurs sont redressés. Les machines n’ont pas bougé.`); } if (P.nodes.length) { act(() => { P.h = land(); autolink(P); lay(P); }); fit(); } }, cat: d => { cat = d.v; dq = $('#q-dock').value = ''; $('#catm').hidden = true; dock(); $('#tray').scrollTo(0, 0); },
  's-map': () => { S.me.map = S.me.map === 0 ? 1 : 0; local(); if (S.view === 'map') App.show.map(); settings(); },
  's-pics': d => { S.set.pics = d.v; REALPICS = d.v !== 'draw'; local(); App.redrawMap?.(); refresh(); },
  's-snd': d => { S.set.snd = +d.v; local(); App.tick?.(); settings(); },
  'wk-go': async () => { // chaque ligne reste un instant en attente, sinon la réponse arrive avant qu'on ait vu la question
    if (ck.n < 3) return; const t = ms => new Promise(ok => setTimeout(ok, ms)), step = n => { ck.n = n; wikiShow(); }, W = WIKI.check().then(() => false, () => true); step(HOSTED ? 0 : 1);
    if (HOSTED) { [ck.last] = await Promise.all([newest(), t(650)]); step(1); } [ck.fail] = await Promise.all([W, t(650)]); step(2); await t(500); step(3); $('#wk [data-act=wk-go]')?.focus({ preventScroll: true });
  },
  // Relit tous les fichiers sur le serveur, puis recharge : sans ça, le navigateur peut garder l'ancienne version une dizaine de minutes.
  'wk-up': async () => { local(); toast(_`Mise à jour…`); await Promise.all([location.pathname, ...[...document.scripts].map(e => e.src), ...[...document.querySelectorAll('link[rel=stylesheet]')].map(e => e.href)].filter(u => u && new URL(u, location.href).origin === location.origin).map(u => fetch(u, { cache: 'reload' }).catch(() => {}))); location.reload(); },
  'wk-use': () => { WIKI.apply(); local(); location.reload(); },
  lock: () => { S.set.lock = !S.set.lock; local(); render(); },
  done: () => act(() => { C.N[sel].done = !C.N[sel].done; }, false, lot(P)), pur: d => whole_(() => { C.N[sel].pur = d.v; }), del: () => { const id = sel; sel = null; act(() => P.man ? MAN.remove(id) : raze(id)); },
  dup: () => act(() => { const n = { ...C.N[sel], id: uid(), done: false }; delete n.g; delete n.x1; delete n.ps; delete n.mv; [n.x, n.y] = P.man ? MAN.near(n, n.x + sizeOf(n) + 2, n.y) : nearestFree(P, n.x + (P.h ? 6 : 4), n.y); if (lot(P)) n.fr = 1; P.nodes.push(n); fresh.add(n.id); sel = n.id; }), feed: () => { const id = sel; sel = null; finish(id); },
  in: d => feedSheet(d.n, d.i), out: d => useSheet(d.n, d.i), unlink: d => { close(); act(() => { const l = P.links.find(l => l.id === d.v), t = !P.eq && P.rt?.find(r => covers(r, l)), g = id => C.N[id].g || id, a = g(l.a); P.links = P.links.filter(o => o !== l && !(t && o.i === l.i && g(o.a) === a)); }); }, join: d => { close(); join(d.a, d.b, d.i); },
  'man-go': () => { shut(); A.man(); }, mk: d => { close(); sel = null; MAN.pend = null; if (d.v === 'all') return P.man ? propose(() => ({ ok: MAN.chain(d.n, d.i, C.st[d.n].miss[d.i] || C.st[d.n].need[d.i]) })) : finish(d.n); const q = C.st[d.n].miss[d.i] || C.st[d.n].need[d.i]; act(() => { const n = addNear(d.n, d.v === 'src' ? { id: uid(), k: 'src', item: d.i, rate: q } : newRecipe(d.v, q / RATE[d.v].netOut[d.i], 0, 0), -5); hook(n.id, d.n, d.i, n.id); }); },
  use: d => { close(); sel = null; MAN.pend = null; const q = C.st[d.n].left[d.i] || C.st[d.n].make[d.i]; act(() => { const n = addNear(d.n, d.v === 'out' || d.v === 'sink' ? { id: uid(), k: d.v, item: d.i, rate: 0 } : newRecipe(d.v, q / RATE[d.v].netIn[d.i], 0, 0), 5); hook(d.n, n.id, d.i, n.id); }); },
  swapto: d => { close(); whole_(() => { const n = C.N[sel], i = mainOut(n), q = C.st[n.id].make[i]; n.r = d.v; n.c = 100; setAmount(n, q / RATE[d.v].netOut[i]); if (P.man) reseat(P, n); autolink(P, new Set([n.id])); }); },
  goto: d => { close(); select(d.n); }, 'fin-go': () => { const p = plan_; plan_ = null; shut(); if (p && snap() === p.s) p.go(); else if (p) finish(); }, fixall: () => { close(); sel = null; finish(); }, balance: () => { close(); const s = snap(), ok = whole_(() => { const r = balance(P); if (!r) restore(s); return r; }); toast(ok ? _`Amont ajusté au plus juste` : _`Rien à ajuster, ou il manque une recette. Complète d’abord l’usine.`); },
  'c-mode': d => { // les chiffres affichés restent les mêmes : seul change celui qui commande
    const c = S.calc; if (d.v === c.mode) return; if (d.v === 'rate') { if (sol) c.rate = r2q(sol.got) || c.rate; toRate(); } else { const [i] = sol ? shareOf(sol.s) : [], raw = sol?.s.raw || {}, k = raw[i] ? i : Object.keys(raw).find(isRes) || 'OreIron'; setRes(k, r2q(raw[k] || 120)); } setCalc({});
  }, 'c-map': () => { if (!sol) return; if (sol.s.mix) return App.mixTop(); const [i, f] = shareOf(sol.s); if (f === Infinity) return toast(_`Vos autres usines prennent déjà tout : ${name(i)}.`); const m = mapMax(sol.qm || sol.q, sol.got, f); if (!m) return toast(_`Aucune ressource de la carte ne limite ce produit.`); toRate(); setCalc({ rate: m }); }, 'c-burn': () => setCalc({ burn: !S.calc.burn }), 'c-only': () => { const c = S.calc; if (!c.only && c.mode === 'rate' && sol) c.have = [...Object.keys(sol.s.raw).filter(i => isRes(i) && i !== 'Water').map(i => [i, 0]), ...parts()]; setCalc({ only: !c.only }); },
  'c-rm': d => { const c = S.calc, h = c.have.filter(h => h[0] !== d.i); if (c.mode === 'max' && !h.some(x => x[1] > 0)) { if (sol) c.rate = r2q(sol.got) || c.rate; c.have = h; toRate(); return setCalc({}); } setCalc({ have: h }); }, // plus aucune limite saisie : le débit commande
  'c-qk': d => { const c = S.calc, raw = sol?.s.raw || {}; setRes(lastI && (c.have.some(h => h[0] === lastI) || raw[lastI]) ? lastI : Object.keys(raw).filter(isRes).sort((a, b) => (raw[b] || 0) * (RAW[b] || 0) - (raw[a] || 0) * (RAW[a] || 0))[0] || c.have[0]?.[0] || 'OreIron', +d.v); setCalc({}); },
  'c-item': d => inCalc(_`Quelle ressource ?`, inputs, i => { const c = S.calc, h = c.have.find(h => h[0] === d.i); if (h && !c.have.some(x => x[0] === i)) h[0] = i; else setRes(i, fluid(i) ? 240 : 120); setCalc({}); }), 'c-add': () => inCalc(_`Quelle ressource ?`, inputs, i => { const c = S.calc; if (!c.have.some(x => x[0] === i)) isRes(i) && c.only && c.mode === 'rate' ? c.have.push([i, 0]) : setRes(i, fluid(i) ? 240 : 120); setCalc({}); }),
  'c-want': () => inCalc(_`Quel produit ?`, craft, i => {
    const c = S.calc, was = c.want; Object.assign(c, { want: i, gen: '' }); if (i !== was) c.rate = App.rate(i); // chaque pièce a son échelle : le débit devient celui que demande la phase
    if (c.mode === 'max' && !mainRes()) toRate();
    setCalc({});
  }), 'c-new': () => { if (liveT) live(); place(true); }, 'c-here': () => { if (liveT) live(); place(false); },
  'p-open': d => { close(); openPlan(S.plans.find(p => p.id === d.v)); }, 'p-new': () => { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.eq = S.set.eq; S.plans.unshift(p); shut(); go('build'); openPlan(p); }, 'p-dup': () => { const p = { ...structuredClone(lite(P)), id: uid(), name: P.name + ' ' + _`(copie)`, t: Date.now() }; S.plans.unshift(p); openPlan(p); save(); plans(); },
  'p-kill': id => { S.gone[id] = Date.now(); S.plans = S.plans.filter(p => p.id !== id); if (cloud) cloud({ id, gone: true, t: Date.now() }); if (!S.plans.length) S.plans.push(mkPlan(NEW())); if (P.id === id) openPlan(S.plans[0]); App.digs.check(); local(); }, 'p-del': d => { if (sure !== d.v) { sure = d.v; return plans(); } sure = null; A['p-kill'](d.v); plans(); },
  'p-share': share, 'p-copy': async () => { try { await navigator.clipboard.writeText($('#p-code').value); toast(_`Code copié`); } catch { $('#p-code').select(); toast(_`Code sélectionné : copie-le à la main`); } },
  'p-import': () => { try { const p = clean(dec($('#p-in').value)); compute(p); S.plans.unshift(p); back = null; close(); openPlan(p); save(); } catch { toast(_`Ce code est incomplet ou abîmé. Recopie-le en entier.`); } },
...Object.fromEntries(['belt', 'pipe', 'mk'].map(k => ['s-' + k, d => { S.set[k] = +d.v; S.tr.own = null; local(); render(); sheet.dataset.t === 'settings' ? settings() : App.show[S.view]?.(); }])), 's-theme': d => { S.set.theme = d.v; local(); theme(); settings(); if (S.view === 'map') App.show.map(); }, 's-size': d => { S.set.size = d.v; local(); theme(); settings(); S.view === 'build' ? (dock(), fit()) : App.show[S.view]?.(); }, 's-lang': d => { S.set.lang = d.v; local(); refresh(); },
  pic: d => { one = d.i; const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => f.files.length && addPics(f.files); f.oncancel = () => one = null; f.click(); }, 'pics-rm': async () => { for (const k in PICS) delete PICS[k]; try { await tx(s => s.clear()); } catch {} refresh(); },
};
Object.assign(A, STORE.acts(toast));
const middle = () => { const A = area(); return cellOf((A.l + A.r) / 2, (A.t + A.b) / 2); };
let lastI = '';
// Un élément verrouillé ne fait rien : il dit seulement comment l'obtenir. data-lk="*" : voir ce qui manque au calcul affiché.
document.addEventListener('click', e => { const b = e.target.closest?.('[data-lk]'); if (!b) return; e.preventDefault(); e.stopPropagation(); toast(lockMsg(b.dataset.lk === '*' ? sol?.miss || [] : b.dataset.lk)); }, true);
document.addEventListener('click', e => {
  const st = e.target.closest('[data-step]'); if (st) return step(st);
  const t = e.target.closest('.tile'); if (t) { if (t.dataset.skip) return; if (!t.closest('#tray')) return onPick?.(t.dataset.id); App.drawer(false); return MAN.tile(t.dataset.t, t.dataset.id) || drop(t.dataset.t, t.dataset.id, ...middle()); }
  if (e.target.id === 'veil') return; if (!e.target.closest('.inf')) $('#info').hidden = true; if (!e.target.closest('#catm,#catb')) $('#catm').hidden = true; if (drawer && e.target.closest('#field')) App.drawer(false); if (!$('#modem').hidden && !e.target.closest('#modem,#burstb')) modes();
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) { if (b.dataset.act !== 'p-del') sure = null; A[b.dataset.act](b.dataset, b); }
});
const nice = q => q >= 2e4 ? 1000 : q >= 2000 ? 100 : q >= 200 ? 30 : q >= 60 ? 10 : q >= 20 ? 5 : 1; // pas du bouton +/−
function step(b) { const i = $('#' + b.dataset.step), v = num(i.value) || 0, s = i.id === 'f-n' ? 1 : nice(v + (b.dataset.d < 0 ? -1e-6 : 0)), n = b.dataset.d > 0 ? Math.floor(v / s + 1 + 1e-6) * s : Math.ceil(v / s - 1 - 1e-6) * s; if (n <= 0) return; i.value = plain(n); field_(i); }
function field_(i) {
  const v = num(i.value);
  if (/^f-/.test(i.id)) setField(i.id, v);
  if (/^h-/.test(i.id) && v >= .01) { if (i.id === 'h-rate') { toRate(); S.calc.rate = inGW() ? v * 1000 : v; } else setRes(i.id.slice(2), v); local(); later(); }
  if (App.field?.(i, v)) return;
  if (i.id === 'p-name') { P.name = i.value.trim() || _`Sans nom`; save(); $('#pname').textContent = P.name; }
}
document.addEventListener('change', e => { if ('lang' in e.target.dataset) return A['s-lang']({ v: e.target.value }); if (e.target.id === 'pics') return addPics(e.target.files); if (/^(f-|p-name|x-|pw-|iq-|ib-)/.test(e.target.id)) field_(e.target); });
document.addEventListener('change', e => { if (/^h-/.test(e.target.id) && !(num(e.target.value) >= .01)) setTimeout(live); }); // saisie vide ou nulle : le champ reprend le chiffre calculé
document.addEventListener('input', e => { if (/^h-|^p-name/.test(e.target.id)) field_(e.target); });
document.addEventListener('focusin', e => { if (e.target.matches('.st input')) { e.target.select(); if (/^h-(?!rate)/.test(e.target.id)) lastI = e.target.id.slice(2); } });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); return; }
  if (e.key === 'Escape') { if (!$('#modem').hidden) { modes(); return $('#burstb').focus(); } if (MAN.busy()) return MAN.cancel(); if (!sheet.hidden) return close(); MAN.pend = null; if (App.steps.on) return A['st-off'](); return select(null); }
  if (S.view !== 'build' || !sheet.hidden || !$('#hello').hidden) return; const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey; // une touche ne modifie jamais une usine cachée par une page ou une fenêtre
  if (cmd && (k === 'z' || k === 'y')) { e.preventDefault(); return k === 'y' || e.shiftKey ? A.redo() : A.undo(); }
  if (k === 'delete' || k === 'backspace') return P.man && MAN.selL ? A['e-del']() : sel ? A.del() : undefined;
  if (k === 'r' && !cmd && P.man && sel && !isLogi(C.N[sel])) A['e-rot']();
});
let wasW = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - wasW) > 40) { wasW = innerWidth; modes(); if (phone) { drawer = false; dock(); } if (S.view === 'build') fit(); else App.show?.[S.view]?.(); } });

// Touche Retour d'Android : ferme ce qui est ouvert, sinon revient à l'usine. false = rien à fermer.
App.back = () => {
  if (!$('#tour').hidden) { A['tour-x'](); return true; } if (!$('#info').hidden) { $('#info').hidden = true; return true; }
  if (!$('#hello').hidden) { A['h-skip'](); return true; } if (!sheet.hidden) { close(); return true; }
  if (App.steps.on) { A['st-off'](); return true; }
  if (S.view === 'build' && (sel || MAN.selL || MAN.busy())) { if (P.man && MAN.busy()) MAN.cancel(); else select(null); return true; } if (S.view !== 'build') { go('build'); return true; } return false;
};
App.linkSheet = id => linkSheet(id); Object.assign(App, { whatOf: n => whatOf(n), rname, area: () => area() }); App.redo_ = () => { save(); render(); }; App.low = low; App.ed = { HUB, hubsAt, hubs, aside, kit, cnt: (n, p) => cnt(n, p), get undo() { return undo; }, set undo(v) { undo = v; redo = []; }, touch: () => { rev++; asleep = null; }, tally, nodeHtml, face, curve, elbow, shifts, chip: chipOf, lanes, mkOf, color, sprite, byHand, get rev() { return rev; }, $, CELL, SZ, V, esc, nf, name, mname, unit, toast, act, render, select, seg, toWorld, view, calm, buzz, inTrash, fit, fresh, MAXX, get P() { return P; }, get C() { return C; }, set C(v) { C = v; }, get sel() { return sel; }, set sel(v) { sel = v; }, line: lineC, lineSvg, CASE, marks, setCat: v => { cat = v; dock(); } };
App.cloudPut = p => cloud?.(p); App.redrawAll = () => { theme(); App.redrawMap?.(); refresh(); };
Object.assign(App, { still, partsAll: () => craft, recipesFor, DEF, KEY, pack, stash, enter, settings, kit, cnt, bill, retune: p => tune(p, true), rest: () => rest(), wake: () => wake(), pcs, used, closed, shutR, buildQ, lkc, lka, lit, lacks, opens, openTxt, lkTag, mineQ, best, base: stdSet, last: () => last, sol: () => sol, recRow, swapOf: () => { const n = C.N[sel], i = mainOut(n); return { n, i, q: C.st[n.id].make[i] }; }, HANDSVG, myMs, msKey, setCalc: o => setCalc(o), pickNode: id => select(id), sheetName: () => sheet.hidden ? '' : sheet.dataset.t, gname, ST, stOf, setSt, stPick, openPlan: p => openPlan(p), calcSet: o => Object.assign(S.calc, o), unsel: () => select(null), keep: (...l) => { l.filter(Boolean).forEach(p => { p.t = Date.now(); if (cloud) cloud(p); }); local(); }, opts, inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, render, fit, go, open, shut, toast, seg, stepper, found, craft, mine, lk, sizing, preview, later, real, gear, recipesFor, dock, land, norm, slim, idbPut: (u, id) => tx(s => s.put(u, id)), pickItem: pick });
// ---- Démarrage (appelé par start.js une fois toutes les vues chargées) ----
App.start = () => {
theme(); gearK = gk(); setTimeout(() => { gearK = ''; if (regear()) { local(); S.view === 'build' ? render() : App.show[S.view]?.(); } }, 700); S.plans.forEach(p => { p.gm ||= S.game; if (p.saved === undefined) p.saved = !p.demo && p.nodes.length > 0; }); // usines d'avant le bouton Enregistrer
labels(); dock();
if (!S.plans.length) { const p = mkPlan(NEW()); p.h = land(); p.x = S.set.x; p.demo = true; p.t = 0; S.plans.push(p); }
const v0 = App.show[S.view] && S.view !== 'transport' ? S.view : 'build'; S.view = document.body.dataset.view = 'build';
// Largeur de la barre d'outils, qui change avec la langue : le nom de l'usine s'arrête avant elle.
{ const e = $('#side'); new ResizeObserver(() => $('#build').style.setProperty('--sw', e.offsetWidth + 'px')).observe(e); $('#build').style.setProperty('--sw', e.offsetWidth + 'px'); }
openPlan(S.plans.find(p => p.id === S.cur) || S.plans[0], v0 === 'build'); STORE.report();
go(v0); App.hello();
document.fonts?.ready.then(() => App.held || fit()); // vue retrouvée après un rechargement : on n'y touche pas
if (!artFixed()) idb().then(d => { const r = d.transaction('p').objectStore('p').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { if (c.key === 'map:bg') App.mapBg?.(c.value); else if (c.value) PICS[c.key] = c.value; c.continue(); } else if (Object.keys(PICS).length) refresh(); }; }).catch(() => {});
// Copie dans le nuage quand la page est servie par claude.ai : chaque usine est un document privé.
(async () => {
  const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'), id = await user?.id?.(); if (!db || !id) return;
  const root = 'data/users/' + id, busy = {};
  const put = async p => { if (busy[p.id]) { busy[p.id] = p; return; } busy[p.id] = true; try { await db.doc(`${root}/${p.id}`).set(p.gone ? { gone: true, t: p.t } : { t: p.t, gm: p.gm || 'a', gn: S.games.find(g => g.id === (p.gm || 'a'))?.name || '', json: JSON.stringify(lite(p)) }); } catch {} const n = busy[p.id]; delete busy[p.id]; if (n !== true) put(n); };
  try {
    const seen = {}, r = await db.collection(root).get(); let ch = false;
    for (const d of r.docs) { const v = d.data(), gm = v.gm || 'a'; seen[d.id] = v.t; if (gm !== S.game && !v.gone) { if (S.gone[d.id] >= v.t) continue; if (!S.games.some(g => g.id === gm)) { S.games.push({ id: gm, name: v.gn || '' }); ch = true; } const o = stash(gm) || { me: { done: true } }, L = o.plans ||= [], j = L.findIndex(p => p.id === d.id); if (j < 0 || L[j].t < v.t) { try { const q = JSON.parse(v.json); j < 0 ? L.push(q) : L[j] = q; localStorage.setItem(gkey(gm), JSON.stringify(o)); } catch {} } continue; } const i = S.plans.findIndex(p => p.id === d.id); if (v.gone) { if (i >= 0 && S.plans[i].t <= v.t && S.plans.length > 1) { S.plans.splice(i, 1); ch = true; } continue; } if (S.gone[d.id] >= v.t) continue; if (i < 0 || S.plans[i].t < v.t) { let o; try { o = JSON.parse(v.json); } catch { continue; } if (i < 0) S.plans.push(o); else S.plans[i] = o; ch = true; } }
    // une usine déplacée sur un autre appareil ne reste que dans sa nouvelle base : la copie la plus récente gagne
    const G = S.games.filter(g => g.id !== S.game).map(g => [gkey(g.id), stash(g.id)]).filter(e => e[1]), every = () => [...S.plans, ...G.flatMap(e => e[1].plans)], top = {}; for (const p of every()) top[p.id] = Math.max(top[p.id] || 0, p.t);
    for (const [k, o] of [[null, S], ...G]) { const L = o.plans.filter(p => p.t >= top[p.id]); if (L.length === o.plans.length) continue; o.plans = L; if (!k) { ch = true; if (!L.length) L.push(mkPlan(NEW())); } else try { localStorage.setItem(k, JSON.stringify(o)); } catch {} }
    cloud = put;
    for (const p of every()) if (p.t && !(seen[p.id] >= p.t)) put(p); for (const g in S.gone) if (seen[g] && seen[g] < S.gone[g] && !(top[g] > S.gone[g])) put({ id: g, gone: true, t: S.gone[g] });
    if (ch) { const real = S.plans.filter(p => p.t); if (real.length && P.demo && !P.t) { S.plans = real; openPlan(real.sort((a, b) => b.t - a.t)[0]); } else { const p = S.plans.find(p => p.id === P.id); if (p && p !== P || !p) openPlan(p || S.plans[0]); } labels(); local(); }
  } catch {}
})().catch(() => {});
if ('serviceWorker' in navigator && window.top === window && !/claude/.test(location.hostname)) {
  // Mise à jour sans rien faire : une nouvelle version trouvée à l'ouverture recharge la page une seule fois ; plus tard, elle attend qu'on quitte l'app et y revienne. resume.js remet la personne où elle était.
  const sw = navigator.serviceWorker, had = !!sw.controller, t0 = performance.now(); let due = false, last = Date.now(); const go = () => { due = false; local(); location.reload(); }, calm = () => sheet.hidden && $('#tour').hidden && $('#hello').hidden && !document.activeElement?.matches('input,textarea,select');
  sw.addEventListener('controllerchange', () => { if (!had || due) return; if (performance.now() - t0 < 2e4 && calm()) go(); else due = true; });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (due) return go(); if (Date.now() - last > 6e4) { last = Date.now(); r.update().catch(() => {}); } })).catch(() => {});
}
};
}
