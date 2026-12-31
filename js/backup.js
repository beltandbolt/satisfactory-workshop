// Sauvegarde complète : toutes les parties dans un seul fichier lisible, et sa relecture.
// Un fichier vient d'ailleurs : chaque champ connu est vérifié (forme, taille, caractères), le reste est jeté. Cette première partie est du calcul pur, sans DOM.
const BACKUP = (() => {
  const APP = 'Satisfactory Workshop', OLD = 'Factory Workshop', // les sauvegardes faites sous l'ancien nom restent valides
     V = 1, MAX = 2e7, GAMES = 50, PLANS = 1000, MAXN = 2e4, MAXL = 1e5;
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), NOPE = /^(__\w+__|constructor|toString|valueOf|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|toLocaleString)$/, okKey = s => typeof s === 'string' && s.length <= 80 && /^[\w:.,$|/+ -]*$/.test(s) && !NOPE.test(s);
  // Types : N nombre, B oui/non, K identifiant (jamais de chevron, guillemet ou esperluette), V l'un des trois, T texte du joueur (toujours échappé à l'affichage), M carte de V, A carte de quantités, X objet simple.
  // [t, n] : liste d'au plus n éléments ; { … } : champs connus. Rend undefined pour ce qui ne va pas.
  const text = (s, n = 60) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : undefined;
  const one = (...L) => v => L.includes(v), int = (a, b) => v => Number.isInteger(v) && v >= a && v <= b, has = o => v => typeof v === 'string' && Object.hasOwn(o, v), part = v => has(ITEMS)(v) && has(META)(v), amount = v => typeof v === 'number' && v >= 0 && v < 1e9, node = v => int(0, NODES.length - 1)(v);
  function fit(v, t, d = 0) {
    if (typeof t === 'function') return t(v) ? v : undefined;
    switch (t) {
      case 'N': return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e15 ? v : undefined;
      case 'B': return typeof v === 'boolean' ? v : v === 1 || v === 0 ? !!v : undefined;
      case 'P': return Array.isArray(v) && v.length > 2 ? [fit(v[0], 'N') ?? null, fit(v[1], 'N') ?? null, !!v[2]] : undefined; // place et état d'une machine d'un groupe ; la place peut manquer
      case 'K': return okKey(v) ? v : undefined;
      case 'V': return typeof v === 'boolean' ? v : typeof v === 'number' ? fit(v, 'N') : fit(v, 'K');
      case 'T': return text(v);
      case 'M': return each(v, () => 'V'); case 'A': return each(v, () => amount);
      case 'X': return v === null ? null : Array.isArray(v) ? d > 5 ? undefined : v.slice(0, 5000).map(x => fit(x, 'X', d + 1)).filter(x => x !== undefined) : obj(v) ? d > 5 ? undefined : each(v, () => 'X', d + 1) : fit(v, 'V');
    }
    if (Array.isArray(t)) return Array.isArray(v) ? v.slice(0, t[1] || 5000).map(x => fit(x, t[0], d + 1)).filter(x => x !== undefined) : undefined;
    return obj(v) ? each(v, k => Object.hasOwn(t, k) ? t[k] : null, d + 1) : undefined;
  }
  function each(v, type, d = 0) { if (!obj(v)) return undefined; const o = {}; let n = 0; for (const k of Object.keys(v)) { const t = type(k); if (!t || !okKey(k) || n++ > 5000) continue; const x = fit(v[k], t, d); if (x !== undefined) o[k] = x; } return o; }
  const Q = ['N', 5], KIT = { belt: int(0, BELTS.length - 1), pipe: int(0, PIPES.length - 1), mk: int(1, 3) };
  const NODE = { id: 'K', k: 'K', r: 'K', item: 'K', n: 'N', c: 'N', x: 'N', y: 'N', rate: 'N', pur: 'K', done: 'B', main: 'B', g: 'K', x1: 'B', x0: 'B', sh: one(1), from: 'K', fr: 'N', bs: 'N', ex: 'N', md: 'N', ps: ['P', 2e4], mv: Q, lim: ['V', 3], rot: 'N', ov: 'K', pi: ['K', 8], po: ['K', 8], via: has(VEHICLES), rt: v => amount(v) && v >= .1 && v <= 600 };
  const LINK = { id: 'K', a: 'K', b: 'K', i: 'K', q: 'N', ap: 'K', bp: 'K', pts: [Q, 400], mk: 'N', par: 'N' }, RT = { i: 'K', seg: [Q], drop: [['V', 5]], dot: [Q], chip: Q };
  const PLAN = { id: 'K', saved: 'B', demo: 'B', ph: 'N', name: 'T', t: 'N', st: 'K', man: 'B', h: 'B', x: 'B', eq: 'B', wide: 'B', ln: v => typeof v === 'string' && v.length < 1e6 && /^[\w,|;:.-]*$/.test(v), b: Q, gear: KIT, pow: 'X' };
  const PROG = { phase: int(0, PHASES.length - 1), limit: 'B', cre: 'B', off: ['K'], ms: [has(MS)], hours: 'A', margin: v => amount(v) && v <= 1000, mem: [has(MS)], mam2: 'N', auto: [has(MS)] };
  const CALC = { mode: one('max', 'rate'), have: [['V', 2], 100], want: 'K', rate: amount, alts: one('std', 'mine', 'all'), rec: 'M', recW: 'K', burn: 'B', only: 'B', gen: 'K', kind: one('part', 'power', 'phase'), ph: int(0, PHASES.length - 1), cut: 'N', gw: 'B', mix: 'X', mem: 'X', solo: 'B', hand: 'K' };
  const MAP = { hide: ['K'], pur: ['N', 3], finds: [has(FINDS)], sel: [node], used: [node], clock: v => amount(v) && v >= 1 && v <= 250, got: 'X', fauna: 'M', ico2: 'N', free: 'B', ex: 'N', open: 'M', take: 'X' };
  const ME = { done: 'B', seen: 'B', goal: one('', 'phase', 'mini', 'mega', 'free', 'nut'), start: v => v === '' || v === 'map' || int(0, 99)(v), base: ['N', 2], own: 'M', qty: 'A', inf: 'A', toured: 'B', tut: 'N', view: one('list', 'vil'), map: one(0, 1), fold: 'M', showDone: 'B', run: one('nut'), nut: 'N', ga: KIT };
  const GAME = { cur: 'K', prog: PROG, tpl: { tab: 'K', size: int(0, 3), raw: part, q: amount }, tr: { item: part, rate: amount, by: one('time', 'dist'), rt: amount, m: amount }, calc: CALC, map: MAP, me: ME, gear: { ...KIT, alts: [has(RATE)], lb: int(0, BELTS.length - 1), lp: int(0, PIPES.length - 1) } };
  const SET = { lang: has(typeof LANGS === 'undefined' ? {} : LANGS), snd: int(0, 2), lock: 'B', fold: 'B', tips: 'B', x: 'B', eq: 'B', theme: one('light', 'dark', 'auto'), size: one('auto', 'c', 'n', 'g'), pics: one('game', 'draw'), man: 'B' };
  const PT = /^([io]:\w{1,60}|s[0-3])$/;
  function plan(p) {
    if (!obj(p) || !Array.isArray(p.nodes) || !Array.isArray(p.links) || p.nodes.length > MAXN || p.links.length > MAXL) return null;
    const q = fit(p, PLAN); q.nodes = fit(p.nodes, [NODE, MAXN]); q.links = fit(p.links, [LINK, MAXL]).filter(l => (!l.pts || l.pts.every(e => e.length > 1)) && ['ap', 'bp'].every(k => !(k in l) || PT.test(l[k])));
    if (Array.isArray(p.rt)) { q.rt = fit(p.rt, [RT, MAXL]).filter(r => r.i && r.seg); p.rt.length === q.rt.length && q.rt.forEach((r, k) => { if (obj(p.rt[k].at)) r.at = each(p.rt[k].at, () => Q); for (const j of ['drop', 'dot']) r[j] ||= []; r.chip ??= null; }); if (p.rt.length !== q.rt.length) delete q.rt; }
    if (q.b && q.b.length !== 2) delete q.b; if (!['plan', 'wip', 'done'].includes(q.st)) delete q.st; return STORE.fixPlan(q);
  }
  // Règles qui touchent plusieurs valeurs à la fois
  const sane = o => { const { calc: c, map: m, me } = o; if (c?.have) c.have = c.have.filter(h => part(h[0]) && amount(h[1])); if (c && c.mix && !obj(c.mix)) c.mix = null; if (c && c.mem && !obj(c.mem)) delete c.mem; for (const k in c?.mem || {}) if (!obj(c.mem[k])) delete c.mem[k]; for (const i in c?.rec || {}) if (!has(RATE)(c.rec[i])) delete c.rec[i]; if (m?.pur && m.pur.length !== 3) delete m.pur; if (m?.got) { if (!obj(m.got)) delete m.got; else for (const k in m.got) if (!Array.isArray(m.got[k])) delete m.got[k]; } if (m?.take) { if (!obj(m.take)) delete m.take; else for (const h in m.take) { const e = m.take[h]; if (!obj(e) || !node(+h) || ![1, 2, 3].includes(e.mk) || !(e.c >= 1 && e.c <= 250) || e.q !== undefined && !(e.q >= 0)) delete m.take[h]; } } if (me?.base && me.base.length !== 2) delete me.base; return o; };
  const game = (id, name, o, L) => { const { plans, ...d } = o; return { id, name, data: { ...d, plans: L } }; };
  // Texte lisible : une usine par ligne, le reste en retrait.
  function write(games, set, now = new Date()) {
    const deep = (v, d) => { const pad = '\n' + ' '.repeat(d + 1), end = '\n' + ' '.repeat(d); if (d > 5 || !v || typeof v !== 'object') return JSON.stringify(v); const L = Array.isArray(v) ? v.map(x => deep(x, d + 1)) : Object.keys(v).filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ': ' + (/^(plans|games|data)$/.test(k) ? deep(v[k], d + 1) : JSON.stringify(v[k]))); return Array.isArray(v) ? L.length ? `[${pad}${L.join(',' + pad)}${end}]` : '[]' : d > 4 ? JSON.stringify(v) : `{${pad}${L.join(',' + pad)}${end}}`; };
    return deep({ app: APP, v: V, at: now.toISOString(), game: games.open, set: fit(set, SET), games: games.map(({ id, name, o }) => game(id, name, fit(o, GAME), (o.plans || []).filter(p => p.nodes?.length || p.saved).map(lite).map(p => ({ ...p, nodes: p.nodes, links: p.links.map(({ fl, fluid, rev, ...l }) => p.man ? (({ i, ...r }) => r)(l) : l) })))) }, 0) + '\n';
  }
  // Lit un texte : { games, set, at, plans, bad } ou { err }. bad : usines illisibles, laissées de côté.
  function read(txt, D) {
    if (typeof txt !== 'string' || !txt.trim()) return { err: 'empty' }; if (txt.length > MAX) return { err: 'big' }; let o; try { o = JSON.parse(txt); } catch { return { err: 'json' }; }
    if (!obj(o) || o.app !== APP && o.app !== OLD || !Array.isArray(o.games)) return { err: 'other' }; if (!(Number.isInteger(o.v) && o.v > 0)) return { err: 'other' }; if (o.v > V) return { err: 'new' }; if (!o.games.length || o.games.length > GAMES) return { err: o.games.length ? 'big' : 'other' };
    let bad = 0, plans = 0; const games = [], ids = new Set();
    for (const g of o.games) { if (!obj(g) || !obj(g.data)) { bad++; continue; } const L = Array.isArray(g.data.plans) ? g.data.plans : [], d = STORE.fixState(sane({ ...fit(g.data, GAME), plans: [] }), D), pid = new Set(); d.plans = []; for (const p of L.slice(0, PLANS)) { let q = null; try { q = plan(p); } catch {} if (!q || pid.has(q.id)) { bad++; continue; } pid.add(q.id); d.plans.push(q); } bad += Math.max(0, L.length - PLANS); plans += d.plans.filter(p => p.nodes.length).length; let id = fit(g.id, 'K') || 'g' + games.length; if (ids.has(id)) id += '_' + games.length; ids.add(id); games.push({ id, name: text(g.name, 40) || '', data: d }); }
    const at = Date.parse(o.at); return games.length ? { games, open: fit(o.game, 'K'), set: fit(o.set || {}, SET) || {}, at: at > 0 ? at : 0, plans, bad } : { err: 'other' };
  }
  // Des identifiants neufs partout : ce qui revient ne se mélange jamais à ce qui est déjà là, ni à ce qui a été supprimé.
  const renew = (g, id, name, now) => { const o = structuredClone(g.data), ren = {}; o.plans.forEach((p, k) => { ren[p.id] = uid(); p.id = ren[p.id]; p.gm = id; p.t = now + k; }); for (const p of o.plans) for (const n of p.nodes) if (n.from) n.from = ren[n.from] || n.from; for (const h in o.map?.take || {}) { const e = o.map.take[h]; if (e?.p) e.p = ren[e.p] || ''; } o.cur = ren[o.cur] || o.plans[0]?.id || null; return { id, name, o }; };
  return { write, read, renew, V, MAX, FIELDS: { ...GAME, set: SET, plan: PLAN, node: NODE, link: LINK } };
})();

if (typeof App !== 'undefined') {
const { S, $, A, esc, toast, open, shut } = App, DEF = App.DEF, BEFORE = 'atelier-usine-avant', get = k => { try { return localStorage.getItem(k); } catch { return null; } };
// Dans la page Claude, un téléchargement passe par sa propre fenêtre ; dans l'app Android, il n'y en a pas : il reste la copie.
const inC = !!window.claude?.use, noDl = location.hostname === 'atelier.local'; let dl = null, got = null, mode = 'add'; if (inC) window.claude.use('downloads').then(d => { dl = d; if (App.sheetName() === 'settings') App.settings(); }).catch(() => {});
const canSave = () => inC ? !!dl : !noDl, day = t => new Intl.DateTimeFormat(LANGS[LANG].loc, { dateStyle: 'long', timeStyle: 'short' }).format(t), stamp = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-');
const all = () => { App.rest(); const L = S.games.map(g => ({ id: g.id, name: g.name || '', o: g.id === S.game ? App.pack() : App.stash(g.id) || { plans: [] } })); L.open = S.game; const t = BACKUP.write(L, S.set); App.wake(); return t; };
const copy = async t => { try { await navigator.clipboard.writeText(t); toast(_`Copié`); } catch { open(_`Copier la sauvegarde`, `<p>${_`Je n’ai pas pu copier ce texte. Sélectionnez-le en entier et copiez-le à la main.`}</p><textarea id="bk-t" class="txt" rows="8" readonly></textarea>`, '', 'bk-t'); $('#bk-t').value = t; $('#bk-t').select(); } };
async function save() {
  const t = all(), name = `satisfactory-workshop-${stamp(new Date())}.json`;
  if (inC) { if (!dl) return copy(t); try { await dl.save({ filename: name, data: t }); toast(_`Sauvegarde enregistrée.`); } catch (e) { if (e?.code !== 'declined') copy(t); } return; }
  const u = URL.createObjectURL(new Blob([t], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); toast(_`Sauvegarde enregistrée.`);
}
App.backupUI = () => { const b = get(BEFORE); return `<section class="bks"><h3>${_`Sauvegarde complète`}</h3><p>${_`Un seul fichier contient toutes vos parties : usines, progression, réglages et repères de la carte. Vos images n’y sont pas.`}</p><div class="bts">${canSave() ? `<button class="bt" data-act="bk-save">${_`Sauvegarder toutes mes parties`}</button>` : ''}<button class="bt" data-act="bk-copy">${canSave() ? _`Copier` : _`Copier toutes mes parties`}</button><button class="bt" data-act="bk-in">${_`Restaurer`}</button></div>${b ? `<button class="bt wide" data-act="bk-back">${_`Revoir les parties d’avant le remplacement`}</button>` : ''}</section>`; };
const ERR = { empty: () => _`Il n’y a rien à lire.`, big: () => _`Ce fichier est trop grand pour être une sauvegarde de cet outil.`, json: () => _`Ce fichier est incomplet ou abîmé.`, other: () => _`Ce fichier n’est pas une sauvegarde de cet outil.`, new: () => _`Cette sauvegarde vient d’une version plus récente. Rechargez la page pour vous mettre à jour, puis réessayez.` };
function ask(err) { open(_`Restaurer une sauvegarde`, `<p>${_`Choisissez le fichier, ou collez son texte. Rien ne change avant votre confirmation.`}</p>${err ? `<p class="bkb" role="alert">${ERR[err]()}</p>` : ''}<label class="bt pk2">${_`Choisir un fichier`}<input type="file" id="bk-f" accept=".json,application/json,text/plain" hidden></label><label class="fld">${_`Ou coller le texte ici`}<textarea id="bk-in" class="txt" rows="4" autocomplete="off" spellcheck="false"></textarea></label>`, `<button class="cta" data-act="bk-read">${_`Lire`}</button>`, 'bk-in'); }
function take(t) { const r = BACKUP.read(t, DEF); if (r.err) return ask(r.err); got = r; mode = 'add'; view_(); }
const gLab = (g, k) => g.name || _`Partie ${k + 1}`, nPl = g => g.data.plans.filter(p => p.nodes.length).length, facs = n => n === 1 ? _`1 usine` : _`${n} usines`;
function view_() {
  const n = got.games.length; open(_`Restaurer une sauvegarde`, `<p>${got.at ? _`Sauvegarde du ${day(got.at)}.` : ''} ${n === 1 ? _`Elle contient une partie.` : _`Elle contient ${n} parties.`}</p><div class="bkl">${got.games.map((g, k) => `<div><b>${esc(gLab(g, k))}</b><small>${g.data.prog?.cre ? _`Créatif` : _`Phase ${(g.data.prog?.phase || 0) + 1}`} · ${facs(nPl(g))}</small></div>`).join('')}</div>${got.bad ? `<p class="bkb">${_`Éléments illisibles, laissés de côté : ${got.bad}.`}</p>` : ''}
  ${App.opts('bk-mode', [['add', _`Ajouter à mes parties`, _`Vos parties actuelles ne changent pas`], ['all', _`Remplacer toutes mes parties`, _`Vos parties et vos réglages actuels sont retirés`]], mode)}`, `<button class="bt" data-act="shut">${_`Annuler (fenêtre)`}</button><button class="cta" data-act="bk-go">${mode === 'add' ? _`Ajouter` : _`Remplacer…`}</button>`, 'bk-look');
}
const KEYG = id => App.KEY + '-' + id, note = (L, t) => App.cloudPut && L.forEach(id => App.cloudPut({ id, gone: true, t }));
// Écrit plusieurs textes ou aucun.
function put(W) { const was = W.map(([k]) => [k, get(k)]); try { for (const [k, v] of W) localStorage.setItem(k, v); return true; } catch { for (const [k, v] of was) try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} return false; } }
const full = () => toast(_`Plus assez de place sur cet appareil. Rien n’a changé.`);
function add() {
  const now = Date.now(), N = got.games.map((g, k) => BACKUP.renew(g, uid(), _`${gLab(g, k)} (restaurée)`.slice(0, 40), now)); if (STORE.frozen || !put(N.map(g => [KEYG(g.id), JSON.stringify(g.o)]))) return full();
  S.games.push(...N.map(g => ({ id: g.id, name: g.name }))); App.local(); N.forEach(g => g.o.plans.forEach(p => App.cloudPut?.(p))); got = null; App.settings(); toast(N.length === 1 ? _`Partie ajoutée. Elle vous attend dans la liste.` : _`${N.length} parties ajoutées. Elles vous attendent dans la liste.`);
}
function swap() {
  const now = Date.now(), before = all(), old = S.games.map(g => g.id), dead = S.games.flatMap(g => (g.id === S.game ? S : App.stash(g.id) || {}).plans || []).map(p => p.id), N = got.games.map(g => BACKUP.renew(g, uid(), g.name, now + 1)), k = Math.max(0, got.games.findIndex(g => g.id === got.open)), set = got.set;
  if (STORE.frozen || !put([[BEFORE, before], ...N.map(g => [KEYG(g.id), JSON.stringify(g.o)])])) return full();
  for (const id of dead) S.gone[id] = now; for (const id of old) S.gone['g:' + id] = now; S.games = N.map(g => ({ id: g.id, name: g.name }));
  Object.assign(S.set, set); for (const id of old) try { localStorage.removeItem(KEYG(id)); } catch {} App.enter(N[k].id); note(dead, now); N.forEach(g => g.o.plans.forEach(p => App.cloudPut?.(p))); got = null; LANG = LANGS[S.set.lang] ? S.set.lang : 'fr'; REALPICS = wantReal(S.set); App.redrawAll(); toast(_`Sauvegarde restaurée. Vos parties d’avant sont gardées de côté, dans les Réglages.`);
}
Object.assign(A, {
  'bk-save': save, 'bk-copy': () => copy(all()), 'bk-in': () => ask(), 'bk-read': () => take($('#bk-in').value), 'bk-back': () => { const t = get(BEFORE); if (t) { take(t); if (got) { mode = 'all'; view_(); } } },
  'bk-mode': d => { mode = d.v; if (got) view_(); }, 'bk-go': () => { if (!got) return shut(); if (mode === 'add') return add(); const n = S.games.length; open(_`Tout remplacer ?`, `<p>${n === 1 ? _`Votre partie et vos réglages seront remplacés par ceux de la sauvegarde.` : _`Vos ${n} parties et vos réglages seront remplacés par ceux de la sauvegarde.`} ${_`J’en garde d’abord une copie de côté, à retrouver dans les Réglages.`}</p>`, `<button class="bt" data-act="shut">${_`Annuler (fenêtre)`}</button><button class="cta bad" data-act="bk-all">${_`Tout remplacer`}</button>`, 'bk-all'); }, 'bk-all': () => { if (got) swap(); },
});
document.addEventListener('change', async e => { if (e.target.id !== 'bk-f' || !e.target.files[0]) return; const f = e.target.files[0]; if (f.size > BACKUP.MAX) return ask('big'); try { take(await f.text()); } catch { ask('json'); } });
}
