// Codex : tout ce qui porte un nom dans le jeu, rangé par catégorie. Données : js/codex-data.js, plus celles que l'app a déjà (recettes, pièces, jalons, créatures).
// Référence d'une fiche : 'IronPlate' (objet), 'b:' bâtiment ou véhicule, 'c:' créature, 'h:' danger fixe, 's:' jalon, recherche ou article de la boutique, 'r:' recette alternative.
{
const { S, $, A, esc, nf, mw, name, mname, norm, closed } = App, C = CODEX, me = S.me;
const liq = i => i in ITEMS && fluid(i), unit = i => i in ITEMS || i === 'Power' ? App.unit(i) : '/min';
const ALIAS = { ConveyorAttachmentSplitter: 'Splitter', ConveyorAttachmentMerger: 'Merger', ConveyorAttachmentSplitterSmart: 'SmartSplitter', ConveyorAttachmentMergerPriority: 'PriorityMerger', PipelineJunction_Cross: 'PipeJunction' }, mk = b => ALIAS[b] || b; // noms de bâtiments propres à l'app
const FINDK = { Crystal: 'slugMk1', Crystal_mk2: 'slugMk2', Crystal_mk3: 'slugMk3', WAT1: 'somersloop', WAT2: 'mercerSphere', HardDrive: 'hardDrive' }; // objets que la carte sait montrer
const FAUNA = { Hog: 'HogParts', AlphaHog: 'HogParts', CliffHog: 'HogParts', NuclearHog: 'HogParts', Stinger_Child: 'StingerParts', Stinger: 'StingerParts', EliteStinger: 'StingerParts', CrabHatcher: 'HatcherParts', BigCrabHatcher: 'HatcherParts' }, dropOf = c => FAUNA[c] || (/^Spitter/.test(c) ? 'SpitterParts' : '');
// Deux êtres que les fichiers du jeu nomment sans leur donner ni nom officiel, ni icône, ni point d'apparition : BP_FlyingBabyCrab et AFGManta.
const EXTRA = { FlyingCrab: ['Flying Crab', () => _`Jaillit des éclosoirs, en groupe. Détruire l’éclosoir règle la question.`, 1], Manta: ['Flying Manta', () => _`Survole la planète sans s’intéresser à vous. Aucun point d’apparition ne figure dans les données.`, 0] };
const BUSH = { Berry: 2164, Nut: 1525, Shroom: 1615 }; // plants relevés dans les niveaux du jeu (gamedata.json de SatisfactoryMapRenderer, bfd2fc4)
const SEC = () => ({ make: _`Fabrication`, mine: _`Extraction`, gen: _`Centrales`, wire: _`Distribution`, belt: _`Convoyeurs et ascenseurs`, split: _`Aiguillage`, pipe: _`Tuyaux`, supp: _`Supports et passages`, road: _`Route et air`, rail: _`Trains`, move: _`Déplacements du pionnier`, stock: _`Stockage`, site: _`Installations`, light: _`Éclairage`, sign: _`Panneaux`, floor: _`Fondations`, ramp: _`Rampes et escaliers`, inv: _`Rampes inversées`, quart: _`Courbes`, wall: _`Murs`, door: _`Portes`, win: _`Fenêtres`, beam: _`Poutres et piliers`, roof: _`Toits`, walk: _`Passerelles`, rail2: _`Garde-corps et accessoires`, xdeco: _`Décorations` });
const MAT = () => ({ ficsit: 'FICSIT', concrete: _`Béton`, asphalt: _`Asphalte`, coated: _`Béton enduit`, grip: _`Métal strié`, steel: _`Acier`, metal: _`Métal`, tar: _`Goudron`, glass: _`Verre` });
const TREE = () => [['Caterium', _`Caterium`], ['Quartz', _`Quartz`], ['Sulfur', name('Sulfur')], ['Mycelia', name('Mycelia')], ['Nutrients', _`Nutriments`], ['PowerSlugs', _`Limaces énergétiques`], ['Alien_', _`Technologie extraterrestre`], ['A', _`Mégafaune extraterrestre`]];
// Groupes, puis catégories de chaque groupe
const GROUPS = () => [
  ['mat', _`Pièces et matières`, 'IronPlateReinforced', [['raw', _`Ressources`], ['ing', _`Lingots`], ['part', _`Pièces`], ['elec', _`Électronique`], ['adv', _`Avancé`], ['oil', _`Fluides et carburants`], ['nuc', _`Nucléaire`], ['proj', _`Ascenseur spatial`], ['bio', _`Biomasse et restes`]]],
  ['eq', _`Équipement`, 'JetPack', [['gear', _`Équipement et outils`], ['weap', _`Armes`], ['ammo', _`Munitions et explosifs`], ['use', _`Consommables`], ['find', _`Trouvailles`]]],
  ['bld', _`Bâtiments`, 'b:ManufacturerMk1', [['b1', _`Machines de production`], ['b2', _`Électricité`], ['b3', _`Logistique`], ['b4', _`Transport`], ['b5', _`Organisation`], ['b6', _`Fondations`], ['b7', _`Murs et toits`], ['b8', _`Structure`]]],
  ['cre', _`Créatures`, 'c:AlphaHog', [['foe', _`Hostiles`], ['ok', _`Paisibles`], ['haz', _`Dangers fixes`]]],
  ['unl', _`Déblocages`, 'HardDrive', [['mil', _`Jalons du HUB`], ['mam', _`Recherches du M.A.M.`], ['alt', _`Recettes alternatives`], ['shop', _`Boutique A.W.E.S.O.M.E.`]]],
  ['fun', _`Style et événement`, 'BoomBox', [['look', _`Personnalisation`], ['tape', _`Cassettes`], ['xmas', 'FICSMAS']]],
];
const BCAT = { b1: 'make mine', b2: 'gen wire', b3: 'belt split pipe supp', b4: 'road rail move', b5: 'stock site light sign', b6: 'floor ramp inv quart', b7: 'wall door win roof', b8: 'beam walk rail2', xmas: 'xdeco' };
const MCAT = { brut: 'raw', lingot: 'ing', piece: 'part', elec: 'elec', petrole: 'oil', avance: 'adv', projet: 'proj', nucleaire: 'nuc' }, ACAT = i => /^(Cartridge|Nobelisk|Rebar_|SpikedRebar|Gunpowder)/.test(i) ? 'ammo' : /^Crystal|Alien(DNA|Prot)/.test(i) ? /^Crystal/.test(i) ? 'find' : 'bio' : /Filter|PortableMiner/.test(i) ? 'gear' : 'bio', FLU = ['AluminaSolution', 'SulfuricAcid', 'NitricAcid', 'DissolvedSilica', 'DarkEnergy', 'QuantumEnergy'];

// ---- Index : construit à la première ouverture ----
let IX = null; const main = {}, unlk = {}; // variante → bâtiment ; référence → conditions
function index() {
  if (IX) return IX; const E = new Map(), put = (id, cat, sec = '') => E.set(id, { id, cat, sec }), by = {};
  for (const i in META) put(i, FLU.includes(i) ? 'oil' : META[i][1] === 'autre' ? ACAT(i) : MCAT[META[i][1]]); put('Geyser', 'raw'); for (const i in C.I) put(i, C.I[i][1]);
  for (const c in BCAT) for (const s of BCAT[c].split(' ')) by[s] = c; for (const b in C.B) { put('b:' + b, by[C.B[b][1]], C.B[b][1]); for (const [v] of C.B[b][4] || []) main[v] = b; }
  for (const k of App.wild.MOB) put(k, App.wild.foe(k) ? 'foe' : 'ok'); for (const k in EXTRA) put('c:' + k, EXTRA[k][2] ? 'foe' : 'ok'); for (const k of App.wild.HAZ) put(k, 'haz');
  for (const k in C.S) { const [, g, t, , , tape] = C.S[k]; put('s:' + k, tape ? 'tape' : /XMas|^Ficsmas/i.test(k) ? 'xmas' : { t: 'mil', m: 'mil', r: 'mam', s: 'shop' }[g] || 'tape', g === 'r' ? TREE().find(([x]) => k.startsWith('Research_' + x))?.[0] || '' : g === 'm' || g === 't' ? 't' + t : ''); }
  for (const r in RATE) if (RATE[r].alt) put('r:' + r, 'alt');
  for (const [cond, L] of C.U) for (const ref of L.split(' ')) unlk[ref] = cond; const G = {}; for (const r in unlk) for (const c of unlk[r]) for (const s of c) (G[s] ||= []).includes(r) || G[s].push(r);
  return IX = { E, G };
}
const has = id => index().E.has(id), item = i => i in META || i in C.I || i === 'Geyser', toB = b => 'b:' + (main[b] || b);
// Nom affiché : celui de l'app s'il existe, sinon le nom officiel de la langue, sinon l'anglais
const NM = { WAT1: () => tr('Boucle Somer'), WAT2: () => tr('Sphère Mercer'), HardDrive: () => _`Disque dur` };
const enOf = id => { const k = id.slice(2); return id[1] !== ':' ? ITEMS[id]?.[0] || C.I[id]?.[0] || 'Geyser' : id[0] === 'b' ? C.B[k][0] : id[0] === 's' ? C.S[k][0] : id[0] === 'r' ? RATE[k]?.name || C.X[k][0] : EXTRA[k]?.[0] || (LANG === 'en' ? App.wild.label(id) : id[0] === 'c' ? App.wild.label(id) : ''); };
function nm(id) {
  const k = id.slice(2), own = C.N[LANG]?.[id[1] === ':' ? id : 'i:' + id]; if (id[1] !== ':') return id in META || id === 'Geyser' ? name(id) : NM[id]?.() || own || tr(C.I[id][0]);
  if (id[0] === 'b') return LANG !== 'en' && MACH[mk(k)] ? mname(mk(k)) : own || tr(C.B[k][0]); if (id[0] === 's') return own || tr(C.S[k][0]); if (id[0] === 'r') return own || enOf(id); return EXTRA[k]?.[0] || App.wild.label(id);
}
const catN = c => { for (const [, , , L] of GROUPS()) for (const [k, l] of L) if (k === c) return l; return ''; }, grpOf = c => GROUPS().find(g => g[3].some(x => x[0] === c))?.[0];
// Image : celle de l'app, sinon une case d'une planche de img/cx, sinon une case neutre avec les initiales. Une planche n'est chargée que si elle sert.
const NOPIC = new Set(['Wall_Window_8x4_03_Steel', 'c:FlyingCrab']);
const AT = new Map(CXPICS.split(' ').map((k, i) => [k, i])), SHEETS = {};
const sheetOf = n => SHEETS[n] ||= (() => { const im = new Image(), o = { ok: true }; im.onerror = () => { o.ok = false; document.querySelectorAll(`.cxs[data-s="${n}"]`).forEach(e => { e.outerHTML = blank(e.dataset.cx); }); }; im.src = `img/cx/${n}.webp`; return o; })();
const cxImg = (f, t) => { const i = AT.get(f), n = i / 80 | 0; return i === undefined || !sheetOf(n).ok ? blank(t) : `<i class="ic cxs" aria-hidden="true" data-s="${n}" data-cx="${esc(t)}" style="background-image:url(img/cx/${n}.webp);background-position:${i % 10 / 9 * 100}% ${(i % 80 / 10 | 0) / 7 * 100}%"></i>`; }, blank = t => `<i class="cxz" aria-hidden="true">${esc([...t.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/)].slice(0, 2).map(w => [...w][0]).join('').toUpperCase())}</i>`, lazy = h => h.replace('decoding="async"', 'loading="lazy" decoding="async"');
const giver = k => { const G = index().G[k] || [], g = G.find(r => r[0] === 'b') || G[0]; return g ? g[0] === 'b' ? toB(g.slice(2)) : Object.keys((RECIPES[g.slice(2)] || C.X[g.slice(2)])[RECIPES[g.slice(2)] ? 6 : 5])[0] : ''; };
function pic(id, v) { // v : image d'une variante de matériau
  const k = id.slice(2), t = nm(id); if (id[1] !== ':') return id in META || id === 'Geyser' ? lazy(icon(id)) : hasGame() ? cxImg(id, t) : blank(t);
  if (id[0] === 'b') { if (v && v !== k) return hasGame() && !NOPIC.has(v) ? cxImg(v, t) : blank(t); return DRAWN(mk(k)) ? lazy(mach(mk(k))) : hasGame() ? cxImg(k, t) : blank(t); }
  if (id[0] === 'c' || id[0] === 'h') return EXTRA[k] ? hasGame() && GAMEPICS.has(id) ? lazy(icon(id)) : blank(t) : ((g = id.replace('BigCrab', 'Crab')) => lazy(hasGame() && GAMEPICS.has(g) ? icon(g) : App.wild.pic(id)))();
  if (id[0] === 'r') return pic(Object.keys(RATE[k].out)[0]);
  const s = C.S[k], g = Object.keys(s[4].i || {})[0]; return s[5] ? pic('BoomBox') : g && item(g) ? pic(g) : giver(k) ? pic(giver(k)) : typeof s[3] === 'number' ? pic('ResourceSinkCoupon') : Object.keys(s[3])[0] ? pic(Object.keys(s[3])[0]) : blank(t);
}
const DRAWN = b => b in MACH && (!hasGame() || GAMEPICS.has('m:' + b)); // un bâtiment que l'app sait déjà montrer

// ---- Verrous : 1 débloqué, 0 verrouillé, -1 inconnu (l'app ne suit ni la boutique, ni les jalons sans rapport avec une usine) ----
const known = s => { const G = S.prog; if (G.ms.includes(s)) return 1; const m = MS[s]; if (m && (m.kind === 'r' || m.rec.length || m.bld.length)) return 0; const c = C.S[s]; return c?.[1] === 'm' && c[2] > Math.max(...PHASES[G.phase].tiers) ? 0 : -1; };
const unl = ref => { const L = unlk[ref]; if (!L?.length) return -1; let any = 0; for (const c of L) { const k = c.map(s => s ? known(s) : 1); if (k.every(x => x === 1)) return 1; if (!k.includes(0)) any = -1; } return any; };
function state(id) {
  if (!S.prog.limit) return 1; index(); const k = id.slice(2);
  if (id[1] !== ':') return id in META ? closed(id) ? 0 : 1 : (L => L.length ? Math.max(...L.map(r => unl('r:' + r))) || (L.some(r => unl('r:' + r) < 0) ? -1 : 0) : -1)(Object.keys(C.X).filter(r => id in C.X[r][5]));
  if (id[0] === 'b') return 'b:' + mk(k) in OPENS ? App.lkc('b:' + mk(k)) ? 0 : 1 : unl(id); if (id[0] === 'r') return App.shutR(k) ? 0 : 1; if (id[0] === 's' && /[tmr]/.test(C.S[k][1])) return known(k); return -1;
}
const hid = id => me.map === 0 && !st.peek && (/^[ch]:/.test(id) || index().E.get(id)?.cat === 'find' && id !== 'ResourceSinkCoupon' && id !== 'CrystalShard'); // carte masquée : on demande d'abord

// ---- Écran ----
let st = { g: 'mat', c: '', q: '', f: '', id: '', h: [], peek: 0, all: 0 };
const X_ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>', OKS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.500l5 5L20 6.500"/></svg>';
const tile = (id, sub) => { const s = state(id); return `<button class="cxt${s ? '' : ' lk'}" data-act="cx" data-v="${id}"><span class="pic">${pic(id)}</span><span class="t">${esc(nm(id))}${sub ? `<small>${sub}</small>` : ''}</span>${s ? '' : `<i class="kd" role="img" aria-label="${_`Verrouillé`}">${LOCK}</i>`}</button>`; };
const byName = new Intl.Collator(undefined, { numeric: true }), cut = L => st.f ? L.filter(e => state(e.id)) : L;
const listOf = c => { const L = [...index().E.values()].filter(e => e.cat === c); return /^(b\d|alt|shop|tape|look|xmas)$/.test(c) ? L.map(e => [e, nm(e.id)]).sort((a, b) => byName.compare(a[1], b[1])).map(e => e[0]) : L; };
const count = c => { index(); let n = 0; for (const e of IX.E.values()) if (e.cat === c) n++; return n; }, total = () => index().E.size;
const secName = (c, s) => c === 'mam' ? TREE().find(t => t[0] === s)?.[1] || '' : c === 'mil' ? s === 't0' ? _`Démarrage du HUB` : _`Palier ${s.slice(1)}` : SEC()[s] || '';
const spoil = () => `<div class="cxs"><b>${_`Surprises en vue`}</b><p>${_`Vous avez choisi de garder la carte masquée. Cette section révèle des créatures et des trouvailles.`}</p><button class="cta" data-act="cx-peek">${_`Montrer quand même`}</button></div>`;
function grid(c, head = true) {
  let L = cut(listOf(c)); if (L.some(e => hid(e.id)) || c === 'foe' && hid('c:Hog')) return `<section><h3>${catN(c)}</h3>${spoil()}</section>`; if (!L.length) return head ? `<section><h3>${catN(c)}</h3><p class="nt">${_`Rien de débloqué ici pour l’instant.`}</p></section>` : '';
  const order = c === 'mam' ? TREE().map(t => t[0]) : c === 'mil' ? ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9'] : (BCAT[c] || '').split(' '), secs = order.filter(s => s && L.some(e => e.sec === s)), G = secs.length > 1 ? secs.map(s => [secName(c, s), L.filter(e => e.sec === s)]) : [['', L]], rest = secs.length > 1 ? L.filter(e => !secs.includes(e.sec)) : []; if (rest.length) G.push(['', rest]);
  return `<section><h3>${catN(c)} <small>${nf(L.length)}</small></h3>${G.map(([t, l]) => `${t ? `<h4>${esc(t)}</h4>` : ''}<div class="cxg">${l.map(e => tile(e.id)).join('')}</div>`).join('')}</section>`;
}
// Recherche dans toutes les langues à la fois
let words = null; const keyw = () => words ||= [...index().E.keys()].map(id => { const L = LANG, k = new Set(); for (const l in LANGS) { LANG = l; k.add(norm(nm(id))); } LANG = L; k.add(norm(enOf(id))); return [id, [...k].join('|')]; });
// Mots des conseils, titres compris, dans toutes les langues : ils passent après les noms
let hints = null; const hintw = () => hints ||= (() => { const L = LANG, o = {}; for (const l in LANGS) { LANG = l; const T = TIPS(nm, _), N = TIPT(); for (const i in T) o[i] = (o[i] || '') + '|' + norm(Object.keys(T[i]).map(k => N[k] + ' ' + T[i][k].flat().join(' ')).join(' ')); } LANG = L; return o; })();
function found(q) { const Q = norm(q).split(/\s+/), F = norm(q), n = []; for (const [id, k] of keyw()) if (Q.every(w => k.includes(w))) n.push([id, ('|' + k).includes('|' + F) ? 0 : (' ' + k).includes(' ' + F) ? 1 : 2]); else if (F.length > (/[^\x00-\u024f\u0400-\u04ff]/.test(F) ? 0 : 2) && hintw()[id] && Q.every(w => (' ' + hintw()[id]).includes(' ' + w) || F !== w && hintw()[id].includes(w) || /[^\x00-\u04ff]/.test(w) && hintw()[id].includes(w))) n.push([id, 3]); const last = id => +/^(shop|tape|look|xmas|alt)$/.test(index().E.get(id)?.cat); return n.sort((a, b) => a[1] - b[1] || last(a[0]) - last(b[0])).map(e => e[0]); } // à égalité, l'animal avant sa statue de la boutique
function hits() {
  let L = cut(found(st.q).map(id => ({ id }))).map(e => e.id); const h = L.filter(hid); L = L.filter(id => !hid(id)); const n = L.length, top = st.all ? L : L.slice(0, 90);
  return `<p class="nt" role="status">${n ? n > 1 ? _`${nf(n)} fiches trouvées` : _`1 fiche trouvée` : _`Aucune fiche de ce nom. Mes archives sont pourtant complètes : vérifiez l’orthographe.`}</p><div class="cxg">${top.map(id => tile(id, /^[rs]:/.test(id) ? catN(index().E.get(id).cat) : '')).join('')}</div>${n > top.length ? `<button class="bt wide" data-act="cx-all">${_`Tout afficher (${nf(n)})`}</button>` : ''}${h.length ? spoil() : ''}`;
}
const pane = () => st.q ? hits() : st.id ? (hid(st.id) ? spoil() : card(st.id)) : (([, , , L]) => `<div class="cxc" role="group" aria-label="${_`Catégories`}"><button data-act="cx-c" data-v="" class="${st.c ? '' : 'on'}" aria-pressed="${!st.c}">${_`Tout`}</button>${L.map(([k, l]) => `<button data-act="cx-c" data-v="${k}" class="${st.c === k ? 'on' : ''}" aria-pressed="${st.c === k}">${l} <small>${nf(count(k))}</small></button>`).join('')}</div>${L.filter(([k]) => !st.c || st.c === k).map(([k], i) => i < 2 ? grid(k) : `<div data-late="${k}"></div>`).join('')}`)(GROUPS().find(g => g[0] === st.g));
const rail = () => GROUPS().map(([g, l, p, L]) => `<button data-act="cx-g" data-v="${g}" class="${!st.q && st.g === g ? 'on' : ''}" aria-current="${!st.q && st.g === g}"><span class="pic">${pic(p)}</span><span><b>${l}</b><small>${nf(L.reduce((s, [k]) => s + count(k), 0))}</small></span></button>`).join('');
const bar = () => `${st.id || st.q || st.h.length ? `<button class="bt cxb" data-act="cx-back">${X_}<span>${_`Retour`}</span></button>` : ''}`;
const bd = () => $('#sheet .bd'), up = () => App.sheetName() === 'codex' && !!$('#cx-m');
// Les sections du bas s'ajoutent à l'image suivante : l'ouverture ne fige jamais.
let turn = 0; const late = () => { const t = ++turn, go = () => { const e = t === turn && $('#cx-m [data-late]'); if (!e) return; e.outerHTML = grid(e.dataset.late); requestAnimationFrame(go); }; requestAnimationFrame(go); };
function draw(y = 0) {
  if (!up()) { App.open(_`Codex`, `<div class="cx"><div class="cxh"><span id="cx-b"></span><input id="q-cx" type="search" autocomplete="off" enterkeyhint="search" placeholder="${_`Chercher dans tout le jeu`}" aria-label="${_`Chercher dans tout le jeu`}"><span id="cx-f"></span></div><nav class="cxn" id="cx-n" aria-label="${_`Catégories`}"></nav><div class="cxm" id="cx-m"></div></div>`, '', 'codex'); $('#q-cx').value = st.q; }
  $('#q-cx').placeholder = S.prog.limit && innerWidth <= 480 ? _`Chercher` : _`Chercher dans tout le jeu`; // téléphone : le bouton « Débloqué » prend la place de la phrase entière
  $('#cx-b').innerHTML = bar(); $('#cx-f').innerHTML = S.prog.limit ? `<button class="bt cxf" data-act="cx-f" aria-pressed="${!!st.f}">${st.f ? OKS : ''}<span>${_`Débloqué`}</span></button>` : ''; $('#cx-n').innerHTML = rail(); $('#cx-n .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('#cx-m').innerHTML = pane(); bd().classList.toggle('one', !!st.id && !st.q); late();
  if ($('#q-cx').value !== st.q) $('#q-cx').value = st.q; if (y !== null) bd().scrollTop = y; if (y > 0) setTimeout(() => { if (up()) bd().scrollTop = y; }, 90);
}
const snap = () => ({ g: st.g, c: st.c, q: st.q, id: st.id, y: up() ? bd().scrollTop : 0 }), push = () => { st.h.push(snap()); if (st.h.length > 60) st.h.shift(); };
const show = id => { index(); if (!has(id)) return; if (up()) { if (st.id === id && !st.q) return; push(); } else st.h = []; const g = grpOf(IX.E.get(id).cat); if (g) st.g = g; st.c = ''; st.q = ''; st.id = id; draw(); };
Object.assign(A, {
  cx: d => { if (d.v) return show(d.v); if (d.g) Object.assign(st, { g: d.g, c: '' }); Object.assign(st, { id: '', q: d.q || '', h: [], all: 0 }); draw(); },
  'cx-g': d => { if (st.id || st.q) push(); Object.assign(st, { g: d.v, c: '', id: '', q: '' }); draw(); }, 'cx-c': d => { st.c = d.v; draw(); }, 'cx-f': () => { st.f = st.f ? '' : '1'; draw(null); }, 'cx-peek': () => { st.peek = 1; draw(null); }, 'cx-all': () => { st.all = 1; draw(null); },
  'cx-back': () => { const o = st.h.pop() || { g: st.g, c: '', q: '', id: '', y: 0 }; Object.assign(st, { g: o.g, c: o.c, q: o.q, id: o.id }); draw(o.y); if (!$('#cx-b button')) $('#q-cx').focus({ preventScroll: true }); },
  'cx-map': d => { const M = S.map, ore = !/:/.test(d.v) && !(d.v in FINDS); App.shut(); if (ore) M.finds = []; App.go('map'); if (me.map === 0) return; if (!ore) return A['w-solo'](d); A['m-solo'](d); if (d.v === 'LiquidOil') A['m-tog']({ v: 'LiquidOil*' }); },
});
let typing = 0; document.addEventListener('input', e => {
  if (e.target.id === 'q-cx0') { const q = e.target.value; if (!q.trim()) return; e.target.value = ''; A.cx({ q }); const i = $('#q-cx'); i.focus(); i.setSelectionRange(q.length, q.length); return; }
  if (e.target.id !== 'q-cx') return; const q = e.target.value; clearTimeout(typing); typing = setTimeout(() => { if (!up()) return; if (q.trim() && !st.q) push(); if (!q.trim() && st.q) { const o = st.h.pop(); st.q = ''; if (o) Object.assign(st, { g: o.g, c: o.c, id: o.id }); } else st.q = q.trim() ? q : ''; st.all = 0; draw(); }, 60);
});
{ const was = App.back; App.back = () => { if (App.sheetName() === 'codex' && $('#tour').hidden && (st.h.length || st.id || st.q)) { A['cx-back'](); return true; } return was(); }; } // touche Retour d'Android : une fiche à la fois

// <conseils> Conseils des fiches : attaques [nom, texte], différences (dif), tactique (tac), après la mort (end), bon à savoir (good), ou paisible (calm).
// Sources : notes de mise à jour officielles (Update 6, 7, 8, 1.0, 1.2), fichier Docs du jeu, en-têtes C++, propriétaire du projet, et le reste seulement quand deux sources s'accordent. Rien de douteux ici.
const TIPS = (L, _) => {
  const O = {}, put = (ids, o) => ids.split(' ').forEach(i => { const t = O[i] ||= {}; for (const k in o) t[k] = [...(t[k] || []), ...o[k]]; });
  const stun = () => _`${L('Rebar_Stunshot')} : la cible reste immobile 5 secondes. C’est long, en situation.`, car = () => _`Un véhicule blesse les créatures qu’il percute, selon sa vitesse et sa taille. FICSIT ne recommande pas la méthode. FICSIT la constate.`;
  const quiet = () => _`Elle voit et elle entend, mais n’entend pas un pionnier accroupi.`, back = () => _`Une fois abattue, elle ne réapparaît pas près d’un bâtiment de production.`;
  // Hogs
  const H = 'c:Hog c:AlphaHog', K = 'c:CliffHog c:NuclearHog';
  put(H, { att: [[_`Charge`, _`Se cabre, puis fonce droit devant. Le cabrage est votre seul préavis.`]], tac: [_`Un pas de côté ou un saut au moment du départ suffit.`, _`Dos à une falaise, écartez-vous au dernier moment : l’élan l’emporte. La gravité n’est pas facturée.`, _`Depuis un point hors d’atteinte, il ne peut rien contre vous. ${L('RebarGunProjectile')} ou ${L('Rifle')} pour conclure.`] });
  put('c:AlphaHog', { dif: [_`Plus gros, plus résistant, et sa charge frappe bien plus fort. Même préavis, heureusement.`] });
  put(K, { att: [[_`Charge`, _`La charge des autres hogs, en plus rapide et plus brutal.`], [_`Charge bélier`, _`Vous pousse devant lui sans s’arrêter, et blesse tout du long.`]] });
  put('c:CliffHog', { att: [[_`Rocher`, _`Lancé sur toute cible lointaine ou hors d’atteinte.`]], dif: [_`Dépasse l’Alpha Hog en santé, en dégâts, en taille et en vitesse. Deux attaques en plus : le bélier et le rocher.`] });
  put('c:NuclearHog', { att: [[_`Rocher radioactif`, _`Lancé sur toute cible lointaine ou hors d’atteinte. Le projectile est radioactif, lui aussi.`], [_`Rayonnement`, _`Irradie tout ce qui l’approche, sans effort particulier de sa part.`]], dif: [_`Dépasse le Cliff Hog en santé, en dégâts, en taille et en vitesse. La radioactivité est comprise.`], tac: [_`${L('HazmatSuit')} et ${L('HazmatFilter')} avant toute approche.`] });
  put(K, { tac: [_`Se percher ne suffit pas : il lance des rochers sur les cibles hors d’atteinte. Prévoyez un abri, pas seulement de la hauteur.`, _`${L('Rebar_Explosive')} ou ${L('NobeliskExplosive')}, à distance et à couvert.`, _`Évitez le bord du vide : sa poussée vous y conduirait.`] });
  put('c:NuclearHog', { end: [_`Même mort, il reste radioactif. Gardez la combinaison pour ramasser ses restes.`] });
  put(H + ' ' + K, { tac: [stun(), car()] });
  // Cracheurs
  const sm = 'c:SpitterForestSmall c:SpitterForestRedSmall c:SpitterDesertSmall c:SpitterAquaticSmall', al = 'c:SpitterForestAlpha c:SpitterForestRedAlpha c:SpitterDesertAlpha', aq = 'c:SpitterAquaticAlpha', SP = `${sm} ${al} ${aq}`;
  put(sm, { att: [[_`Boule de feu`, _`À distance. Une brève préparation précède le tir : c’est le moment de bouger.`]] });
  put('c:SpitterForestAlpha c:SpitterForestRedAlpha', { att: [[_`Rafale`, _`Quatre boules de feu d’affilée.`]] }); put('c:SpitterDesertAlpha', { att: [[_`Boule de feu à fragments`, _`Une grosse boule, qui se divise en plusieurs petites pendant le vol.`]] });
  put(al, { att: [[_`Boule de feu explosive`, _`Elle éclate à l’impact, blesse tout autour et vous projette au loin.`]] });
  put(aq, { att: [[_`Rafale`, _`Quatre tirs rapprochés, chacun assez faible.`], [_`Tir chargé`, _`Un seul tir, de loin, précis et nettement plus fort.`]] });
  put(SP, { att: [[_`Souffle de feu`, _`De près, une onde brûlante qui vous repousse. Reculez au moment du tir, puis revenez.`]] });
  put('c:SpitterForestRedSmall', { dif: [_`Le cracheur des forêts, en rouge, pour se fondre dans les forêts rouges. Même animal, autre uniforme.`] });
  put('c:SpitterDesertSmall c:SpitterAquaticSmall', { dif: [_`Moins résistant que le cracheur des forêts.`] });
  put(al, { dif: [_`Plus gros et plus résistant que le petit. Ses tirs explosent.`] }); put(aq, { dif: [_`Plus gros et plus résistant que le petit. Le tir chargé lui est propre.`] });
  put('c:SpitterForestRedAlpha', { dif: [_`Le cracheur des forêts, en rouge, pour se fondre dans les forêts rouges. Même animal, autre uniforme.`] });
  put('c:SpitterDesertAlpha ' + aq, { dif: [_`Moins résistant que l’alpha des forêts.`] });
  put(SP, { tac: [_`Un rocher, un mur ou un simple conteneur arrête ses tirs.`, _`Une balle ou un coup bien placé détruit sa boule de feu en vol.`, _`Ses tirs blessent aussi les autres cracheurs. Placez-les dans la ligne de tir et laissez-les régler cela entre eux.`, _`Entre deux tirs, approchez-vous : ${L('StunSpear')} fait le reste.`, stun()] });
  // Dardeurs
  const ST = 'c:Stinger_Child c:Stinger c:EliteStinger';
  put('c:Stinger_Child', { att: [[_`Coups de pattes`, _`Rapides et difficiles à esquiver, mais peu puissants.`]], dif: [_`Bien plus fragile que l’Alpha Stinger, et rarement seul.`], tac: [_`Dos au mur, pour ne pas être encerclé.`] });
  put('c:Stinger', { att: [[_`Bond`, _`Saute de loin sur sa cible. Il la touche plus souvent qu’on ne le souhaite.`]] });
  put('c:EliteStinger', { att: [[_`Nuage toxique`, _`Libère un ou plusieurs nuages de gaz, d’environ 15 mètres de rayon, qui persistent environ 25 secondes. Reculez d’autant.`], [_`Bond`, _`Saute de loin, et plus souvent que l’Alpha Stinger.`]], dif: [_`Plus résistant que l’Alpha Stinger, et toxique.`], tac: [_`${L('Gasmask')} et ${L('Filter')} obligatoires. Sans masque, sortez du nuage avant de riposter.`], end: [_`Gardez le masque jusqu’à la dissipation du dernier nuage. Ses restes attendront.`] });
  put('c:Stinger c:EliteStinger', { att: [[_`Lacération`, _`Coups de pattes à courte portée.`]], tac: [_`Gardez vos distances, avec l’aide de ${L('JumpingStilts')}.`, _`${L('Rifle')} ou ${L('Rebar_Explosive')} quand il retombe d’un bond.`] });
  put(ST, { tac: [_`${L('Rebar_Spreadshot')} : très efficace de près.`, _`Insensible au gaz : ${L('NobeliskGas')} ne lui fait rien.`, stun(), car()], good: [_`Le jeu offre un mode arachnophobie, et un réglage de partie qui supprime tous les dardeurs. Aucun jugement ne sera consigné.`] });
  // Crabes
  const HA = 'c:CrabHatcher c:BigCrabHatcher';
  put('c:CrabHatcher', { att: [[_`Nuée`, _`Immobile, il libère trois crabes volants dès qu’on l’approche ou qu’on lui tire dessus. D’autres suivent jusqu’à sa destruction.`]] }); put('c:BigCrabHatcher', { att: [[_`Nuée`, _`Immobile, il libère des crabes volants à votre approche. Il recommence jusqu’à sa destruction.`]] });
  put(HA, { tac: [_`Détruisez-le de loin, et vite, car le premier tir le réveille : ${L('RebarGunProjectile')} ou ${L('Rifle')}.`, _`Accroupi, vous pouvez l’approcher sans le réveiller.`, _`${L('NobeliskGas')} : le nuage élimine les crabes dès leur sortie.`, _`Le Turbo Bass de ${L('BoomBox')} élimine les crabes volants proches. La musique a donc une utilité.`] });
  put('c:BigCrabHatcher', { dif: [_`Même principe, en bien plus résistant. Les conseils ne changent pas.`] });
  put('c:FlyingCrab', { att: [[_`Explosion`, _`Fonce sur sa cible et explose à son contact.`]], tac: [_`Un seul coup suffit, de n’importe quelle arme.`, _`${L('CartridgeSmartProjectile')} : elles le suivent d’elles-mêmes.`, _`Il en viendra d’autres tant que l’éclosoir existe. Commencez par l’éclosoir.`] });
  put(`${H} ${K} ${SP} ${ST}`, { good: [quiet(), back()] }); put(HA, { good: [back()] });
  // Paisibles
  put('c:SpaceRabbit', { calm: [_`Aucune attaque. Il fuit les inconnus.`], good: [_`Pour l’apprivoiser, posez une baie près de lui (${L('Berry')}), reculez et laissez-le manger. Approchez ensuite, et caressez-le.`, _`Apprivoisé, il peut recevoir un nom. Il rapporte de temps à autre un objet au hasard, un seul à la fois : videz sa poche pour qu’il recommence.`, _`Il ne rapporte plus de matières radioactives depuis la version 1.0. Les précédentes n’avaient pas cette délicatesse.`, _`Un enclos le protège de la faune hostile. Et de vos convoyeurs.`] });
  put('c:SpaceGiraffe', { calm: [_`Aucune attaque. Il se déplace, et c’est déjà beaucoup.`], end: [_`Aucun butin. L’abattre ne rapporte qu’une mention à votre dossier.`], good: [_`On peut lui sauter dessus : son dos fait trampoline. Utilité nulle. Information consignée malgré tout.`] });
  put('c:NonFlyingBird', { calm: [_`Aucune attaque. Il s’enfuit, sans jamais décoller. Son nom l’annonçait.`] });
  put('c:Beetle', { calm: [_`Aucune attaque. Aucune inquiétude à avoir, d’un côté comme de l’autre.`] });
  put('c:Manta', { calm: [_`Aucune attaque. Elle se contente de passer, ce qui la distingue du reste de la faune.`], good: [_`Un pionnier peut se tenir sur son dos et voyager ainsi. Restez près du centre : les ailes s’inclinent, et vous font tomber.`, _`Elle traverse les bâtiments. Pas vous : ils vous poussent dans le vide. Les véhicules, eux, passent à travers son dos.`, _`Recharger une sauvegarde la ramène à son point de départ, sans vous. FICSIT ne rembourse pas le trajet.`] });
  // Dangers fixes
  put('h:gas', { att: [[_`Gaz toxique`, _`Diffusé en permanence. Il blesse tant que vous restez dedans.`]], tac: [_`${L('NobeliskExplosive')} ou ${L('Rebar_Explosive')} : le pilier explose et ne produit plus de gaz.`, _`Plusieurs piliers alimentent parfois un même nuage. Il disparaît avec le dernier.`, _`Pour passer sans rien détruire : ${L('Gasmask')} et ${L('Filter')}.`] });
  put('h:spore', { att: [[_`Nuage de spores`, _`S’ouvre à votre approche, puis libère un gaz toxique.`]], tac: [_`${L('NobeliskExplosive')} ou ${L('Rebar_Explosive')} : elle est détruite, et son gaz avec elle.`, _`Pour passer sans rien détruire : ${L('Gasmask')} et ${L('Filter')}.`] });
  // Équipement et trouvailles
  put('NobeliskExplosive NobeliskDetonator', { good: [_`Maintenez le lancer pour envoyer la charge plus loin, puis déclenchez à distance.`, _`Détruit les rochers fissurés, la végétation, les piliers de gaz et les fleurs à spores.`] });
  put('NobeliskShockwave', { good: [_`Son souffle projette aussi les pionniers : un double saut, pour qui accepte le principe.`] });
  put('NobeliskGas', { good: [_`Redoutable contre les éclosoirs et leurs crabes volants. Sans effet sur les dardeurs.`] });
  put('Rebar_Explosive', { good: [_`Détruit aussi les piliers de gaz et les fleurs à spores.`] }); put('Rebar_Stunshot', { good: [_`Immobilise la cible pendant 5 secondes.`] }); put('Rebar_Spreadshot', { good: [_`Très efficace de près, décevante de loin.`] });
  put('CartridgeSmartProjectile', { good: [_`Suivent la cible visée, crabes volants compris.`] }); put('CartridgeChaos', { good: [_`Grande capacité et cadence élevée, au prix de la précision.`] });
  put('Gasmask', { good: [_`Requis près des piliers de gaz, des fleurs à spores et du Gas Stinger. Emportez des filtres de rechange.`] });
  put('HazmatSuit', { good: [_`Requise près de l’uranium, des déchets nucléaires et du Radioactive Cliff Hog, même mort. Les filtres ne s’usent qu’en zone radioactive.`] });
  put('ObjectScanner', { good: [_`Le signal s’accélère quand l’objet est proche et que vous lui faites face.`, _`Les recherches du M.A.M. ajoutent des cibles : limaces, plantes, créatures hostiles.`] });
  put('WAT1', { good: [_`Placée dans une machine de production, elle augmente ce qui en sort, sans matière de plus. À étudier d’abord au M.A.M.`, _`Dix exemplaires permettent aussi de bâtir ${L('b:AlienPowerBuilding')}, qui ajoute du courant selon la taille du réseau.`] });
  put('WAT2', { good: [_`Avec du SAM, elle ouvre le dépôt dimensionnel : vos matériaux restent accessibles partout, pour bâtir comme pour fabriquer.`] });
  put('Parachute', { good: [_`Réutilisable. Il annule les dégâts de chute, s’il est ouvert à temps.`] }); put('JumpingStilts', { good: [_`Elles amortissent aussi les atterrissages.`] });
  put('BoomBox', { good: [_`Son Turbo Bass blesse les créatures proches. Le Lizard Doggo y est insensible.`] }); put('Berry', { good: [_`Sert aussi à apprivoiser un ${L('c:SpaceRabbit')}.`] });
  return O;
};
// </conseils>
const inl = i => has(i) ? `<button class="cxin" data-act="cx" data-v="${i}">${esc(nm(i))}</button>` : esc(nm(i)); let tipL = '', tipO = null; const tipsOf = id => { if (tipL !== LANG) { tipL = LANG; tipO = TIPS(inl, _); } return tipO[id]; };
const TIPT = () => ({ att: _`Attaques`, calm: _`Attaques`, dif: _`Différences avec la version normale`, tac: _`Points faibles et tactique`, end: _`Après sa mort`, good: _`Bon à savoir` });
const tipBox = id => { const t = tipsOf(id); if (!t) return ''; const N = TIPT(); return `<div class="cxts">${Object.keys(N).filter(k => t[k]).map(k => `<section class="cxt2 ${k}"><h3>${N[k]}</h3><ul>${t[k].map(e => Array.isArray(e) ? `<li><b>${e[0]}</b> ${e[1]}</li>` : `<li>${e}</li>`).join('')}</ul></section>`).join('')}</div>`; };

// ---- Fiche ----
const chip = (id, n = '', sub = '', v) => { if (!has(id)) return ''; const s = state(id); return `<button class="cxi${s ? '' : ' lk'}" data-act="cx" data-v="${id}"><span class="pic">${pic(id, v)}</span><span>${n ? `<b>${n}</b>` : ''}<span class="t">${esc(nm(id))}</span>${sub ? `<small>${sub}</small>` : ''}</span></button>`; };
const cost = o => typeof o === 'number' ? `<div class="cxl2">${chip('ResourceSinkCoupon', '×' + nf(o))}</div>` : `<div class="cxl2">${Object.entries(o).map(([i, q]) => chip(i, '×' + nf(q))).join('')}</div>`;
const tierOf = s => { const e = C.S[s]; return e[1] === 'm' ? _`Palier ${e[2]}` : e[1] === 't' ? _`Démarrage du HUB` : e[1] === 'r' ? _`M.A.M.` : _`Boutique`; };
const need = s => { const k = !S.prog.limit ? 1 : known(s); return `<button class="cxk${k === 1 ? ' ok' : k ? '' : ' no'}" data-act="cx" data-v="s:${s}">${k === 1 ? OKS : k ? '' : LOCK}<span><small>${tierOf(s)}</small>${esc(nm('s:' + s))}</span></button>`; };
const how = ref => { index(); const L = unlk[ref]; return !L?.length ? '' : L[0][0] === '' ? `<p class="nt">${_`Disponible dès le départ.`}</p>` : `<div class="cxu">${L.map(c => `<span>${c.map(need).join('<i>+</i>')}</span>`).join(`<em>${_`ou`}</em>`)}</div>`; };
const rnm = r => { const X = C.X[r], q = RECIPES[r]; return X || q[3] || r.startsWith('Gen_') ? (has('r:' + r) ? nm('r:' + r) : C.N[LANG]?.['r:' + r] || (X ? tr(X[0]) : q[3] ? q[0] : name(Object.keys(q[5])[0]))) : name(Object.keys(q[6])[0]); };
const HAND = () => new Map(C.H.map(h => [h.replace('*', ''), h.endsWith('*') ? 'w' : 'b'])); let hand = null;
// Une recette, comme dans le jeu : ingrédients, machine et durée, produits
function recipe(r) {
  hand ||= HAND(); const q = RECIPES[r], x = C.X[r], [m, t, i, o] = q ? [q[1], q[2], q[5], q[6]] : [x[1], x[2], x[4], x[5]], gen = r.startsWith('Gen_'), alt = q?.[3], h = q ? hand.get(r) : x[3], lk = S.prog.limit && (q ? App.shutR(r) : !unl('r:' + r));
  const side = L => `<div class="sd">${Object.entries(L).map(([k, n]) => k === 'Power' ? `<span class="cxi"><span class="pic">${icon('Power')}</span><span><b>${mw(n)}</b><span class="t">${_`Électricité`}</span></span></span>` : chip(k, gen ? nf(n) + unit(k) : '×' + nf(n) + (liq(k) ? ' m³' : ''), !gen && m ? nf(n * 60 / t) + unit(k) : '')).join('')}</div>`;
  const tags = `<span class="tag${alt ? '' : ' bs'}">${gen ? _`carburant` : alt ? _`alternative` : _`recette de base`}</span>${h ? `<span class="tag bs">${h === 'w' ? _`à la main, à l’atelier d’équipement` : _`à la main, à l’établi`}</span>` : ''}${lk ? `<span class="tag no">${_`Pas débloqué`}</span>` : ''}`;
  return `<article class="cxr${lk ? ' lk' : ''}"><header><b>${esc(rnm(r))}</b>${tags}</header><div class="fl">${Object.keys(i).length ? side(i) : ''}<div class="mc">${m ? `<button data-act="cx" data-v="b:${m}" aria-label="${esc(nm('b:' + m))}"><span class="pic">${pic('b:' + m)}</span><small>${esc(nm('b:' + m))}</small></button>` : `<button data-act="cx" data-v="b:Workshop"><span class="pic">${pic('b:Workshop')}</span><small>${esc(nm('b:Workshop'))}</small></button>`}<em>${gen || !m ? '' : `${nf(t)} s`}<i class="ax"></i></em></div>${side(o)}</div>${alt ? `<p class="src">${App.srcOf(RATE[r])}</p>` : gen ? '' : how('r:' + r)}</article>`;
}
const box = (t, h, n) => h ? `<section class="cxq"><h3>${t}${n ? ` <small>${nf(n)}</small>` : ''}</h3>${h}</section>` : '';
// Longue liste : les premières, le reste d'un appui
const many = (L, k = 12) => L.length > k + 3 ? `<div class="cxl2">${L.slice(0, k).join('')}</div><details class="cxd"><summary><b>${_`Voir les ${nf(L.length - k)} autres`}</b></summary><div class="cxl2">${L.slice(k).join('')}</div></details>` : L.length ? `<div class="cxl2">${L.join('')}</div>` : '';
const recs = () => [...Object.keys(RECIPES), ...Object.keys(C.X)], io = r => RECIPES[r] ? [RECIPES[r][5], RECIPES[r][6], RECIPES[r][1]] : [C.X[r][4], C.X[r][5], C.X[r][1]];
const rank = r => (RECIPES[r]?.[3] ? 2 : 0) + (/^Unpack/.test(r) || RATE[r] && oreSwap(RATE[r]) ? 1 : 0);
const FACT = { mw: v => [_`Consommation`, mw(v)], mw2: v => [_`Consommation`, v[0] ? `${nf(v[0])} – ${mw(v[1])}` : _`jusqu’à ${mw(v[1])}`], gen: v => [_`Puissance fournie`, mw(v)], grid: v => [_`Bonus au réseau`, '+' + App.pcs(nf(v))], slots: v => [_`Emplacements`, nf(v)], m3: v => [_`Capacité`, nf(v) + ' m³'], belt: v => [_`Débit`, nf(v) + '/min'], flow: v => [_`Débit`, nf(v) + ' m³/min'], head: v => [_`Hauteur de refoulement`, nf(v) + ' m'], len: v => [_`Longueur maximale`, nf(v) + ' m'], mwh: v => [_`Réserve`, nf(v) + ' MWh'], reveal: v => [_`Rayon révélé`, nf(v) + ' m'], lift: v => [_`Vitesse`, nf(v) + ' m/s'],
  hp: v => [_`Santé rendue`, v === 10 ? _`1 segment` : _`${nf(v / 10)} segments`], mag: v => [_`Chargeur`, nf(v)], range: v => [_`Portée`, nf(v) + ' m'], reload: v => [_`Rechargement`, nf(v) + ' s'], filter: v => [_`Durée d’un filtre`, nf(v) + ' min'], run: v => [_`Vitesse de course`, '×' + nf(v)], jump: v => [_`Hauteur de saut`, '×' + nf(v)], clock: v => [_`Cadence supplémentaire`, '+' + App.pcs(nf(v))], boost: v => [_`Production supplémentaire`, '+' + App.pcs(nf(v))], rad: () => [_`Radioactif`, _`Combinaison requise`] };
const facts = L => (L = L.filter(Boolean)).length ? `<dl class="cxo">${L.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '', extra = (f, no = []) => Object.entries(f || {}).filter(([k]) => FACT[k] && !no.includes(k)).map(([k, v]) => FACT[k](v));
const uses = i => { // recettes, bâtiments, jalons et recherches qui en demandent
  const R = recs().filter(r => i in io(r)[0]).sort((a, b) => rank(a) - rank(b)), rc = R.map(r => { const o = Object.keys(io(r)[1]).find(k => k !== 'Power'); return r.startsWith('Gen_') ? chip('b:' + RECIPES[r][1], '×' + '', '') : chip(o, '', RECIPES[r]?.[3] || C.X[r] && rnm(r) !== nm(o) ? esc(rnm(r)) : ''); }).map(h => h.replace('<b>×</b>', ''));
  const B = Object.keys(C.B).filter(b => i in C.B[b][2]), Q = Object.keys(C.S).filter(s => typeof C.S[s][3] === 'object' && i in C.S[s][3]), P = PHASES.flatMap((p, k) => i in p.need ? [`<div class="cxi"><span class="pic">${pic('b:SpaceElevator')}</span><span><b>×${nf(p.need[i])}</b><span class="t">${_`Livraison de la phase ${k + 1}`}</span></span></div>`] : []);
  return box(_`Livrée à l’ascenseur spatial`, P.length ? `<div class="cxl2">${P.join('')}</div>` : '') + box(_`Entre dans ces recettes`, many([...new Set(rc)]), new Set(rc).size) + box(_`Nécessaire pour construire`, many(B.map(b => chip('b:' + b, '×' + nf(C.B[b][2][i])))), B.length) + box(_`Demandée par ces jalons et recherches`, many(Q.map(s => chip('s:' + s, '×' + nf(C.S[s][3][i]), tierOf(s))), 8), Q.length);
};
const act = (a, d, t, cls = 'bt') => `<button class="${cls}" data-act="${a}" ${d}>${t}</button>`, wiki = en => `<a class="bt" target="_blank" rel="noopener" href="${WIKI.url(en)}">${_`Voir sur le wiki`} ↗</a>`;
const shopOf = i => Object.keys(C.S).filter(s => i in (C.S[s][4].i || {})).map(s => chip('s:' + s, '', `${_`Donne ${nf(C.S[s][4].i[i])}`} · ${C.S[s][3] === 1 ? _`1 coupon` : _`${nf(C.S[s][3])} coupons`}`));
function card(id) {
  index(); const k = id.slice(2), e = IX.E.get(id), en = enOf(id), s = state(id), T = id[1] === ':' ? id[0] : 'i'; let f = [], h = '', b = '', note = '', sub = catN(e.cat);
  if (T === 'i') {
    const M = ITEMS[id], I = C.I[id], x = M ? C.F[id] : I?.[5], stack = M ? M[4] : I?.[2], pts = M ? M[2] : I?.[3], mj = M ? M[3] : I?.[4], R = recs().filter(r => id in io(r)[1]).sort((a, c) => rank(a) - rank(c)), mine_ = RAW[id] !== undefined && id !== 'Water' ? id : id === 'Geyser' ? id : '';
    f = [stack ? [_`Pile`, nf(stack)] : 0, pts ? [_`Points du broyeur`, nf(pts)] : 0, mj ? [_`Valeur énergétique`, nf(mj) + (liq(id) ? ' MJ/m³' : ' MJ')] : 0, ...extra(x)];
    note = id === 'Geyser' ? _`Vapeur sous pression. Une génératrice géothermique s’y pose, et rien d’autre.` : BUSH[id] ? _`Se cueille à la main. ${nf(BUSH[id])} plants relevés sur la planète.` : id in FINDK ? _`${nf(FINDS[FINDK[id]].length)} exemplaires relevés sur la planète.` : id === 'ResourceSinkCoupon' ? _`Imprimé par le broyeur en échange de points. S’échange à la boutique. Sans valeur affective reconnue.` : NATURE.includes(id) && HOW[id] ? HOW[id]() : '';
    const from = Object.entries({ OreIron: 1, OreCopper: 1, Stone: 1, Coal: 1, OreGold: 1, RawQuartz: 1, Sulfur: 1, OreBauxite: 1, OreUranium: 1, SAM: 1 }).some(([o]) => o === id) ? ['MinerMk1', 'MinerMk2', 'MinerMk3'] : { LiquidOil: ['OilPump', 'FrackingExtractor'], Water: ['WaterPump', 'FrackingExtractor'], NitrogenGas: ['FrackingExtractor'], Geyser: ['GeneratorGeoThermal'] }[id] || [], foes = App.wild.MOB.filter(c => dropOf(c.slice(2)) === id), sh = shopOf(id);
    h = box(id === 'Geyser' ? _`S’exploite avec` : _`S’extrait avec`, from.length ? `<div class="cxl2">${from.map(m => chip('b:' + m, '', C.B[m][3].out && !(id === 'Water' && m[0] === 'F') ? _`${nf(C.B[m][3].out)}${unit(id)} sur un nœud normal` : '')).join('')}</div>` : '') + box(_`Laissé par ces créatures`, foes.length ? hid('c:Hog') ? spoil() : `<div class="cxl2">${foes.map(c => chip(c)).join('')}</div>` : '') + box(R.length > 1 ? _`Recettes` : _`Recette`, R.map(recipe).join(''), R.length > 1 ? R.length : 0) + box(_`À la boutique A.W.E.S.O.M.E.`, sh.length ? `<div class="cxl2">${sh.join('')}</div>` : '') + uses(id);
    b = (App.craft.includes(id) ? `<button class="cta${App.lkc('i:' + id)}" data-act="t-line" data-i="${id}" data-q="${whole(id, 1e-3)}"${App.lka('i:' + id)}>${_`Bâtir une usine`}</button>` : '') + (mine_ || id in FINDK ? act('cx-map', `data-v="${FINDK[id] || id}"`, _`Voir sur la carte`) : '');
  } else if (T === 'b') {
    const B = C.B[k], V = B[4], all = recs().filter(r => io(r)[2] === k).sort((a, c) => rank(a) - rank(c)), gen = all.filter(r => r.startsWith('Gen_')), mk_ = all.filter(r => !r.startsWith('Gen_') && !/^Unpack/.test(r) && !(RATE[r] && oreSwap(RATE[r]))), out = [...new Set(mk_.map(r => Object.keys(io(r)[1])[0]))]; sub += ` · ${secName(e.cat, e.sec) || sub}`; if (sub.split(' · ')[0] === sub.split(' · ')[1]) sub = sub.split(' · ')[0];
    f = extra(B[3], ['out']); if (B[3].out && k !== 'WaterPump') f.push([_`Extraction, nœud normal`, nf(B[3].out) + (k[0] === 'M' ? '/min' : ' m³/min')]); else if (B[3].out) f.push([_`Extraction`, nf(B[3].out) + ' m³/min']);
    h = box(_`Coût de construction`, Object.keys(B[2]).length ? cost(B[2]) : `<p class="nt">${_`Gratuit.`}</p>`) + box(_`Se débloque avec`, how('b:' + k)) + box(_`Matériaux`, V ? `<div class="cxv">${V.map(([v, m, c]) => `<div><span class="pic">${pic(id, v)}</span><b>${MAT()[m]}</b>${c ? `<span class="ing">${Object.entries(c).map(([i, q]) => `<span title="${esc(nm(i))}">${pic(i)}${nf(q)}</span>`).join('')}</span>` : ''}${v !== k ? how('b:' + v) : ''}</div>`).join('')}</div>` : '') + box(_`Carburants`, gen.map(recipe).join('')) + box(_`Fabrique`, many(out.map(i => chip(i)), 24), mk_.length ? out.length : 0) + (/^(Workshop|WorkBench)$/.test(k) ? (L => box(_`Fabrique`, many(L.map(i => chip(i)), 24), L.length))([...new Set(recs().filter(r => k === 'Workshop' ? (C.X[r]?.[3] || (hand ||= HAND()).get(r)) === 'w' : (hand ||= HAND()).get(r) === 'b').map(r => Object.keys(io(r)[1])[0]))]) : '');
  } else if (T === 'c' || T === 'h') {
    const x = EXTRA[k], d = T === 'c' && dropOf(k), z = Object.entries(C.Z[k] || {}).sort((a, c) => c[1] - a[1]), n = x ? 0 : App.wild.n(id); note = x ? x[1]() : App.wild.note(id); f = [n ? [T === 'c' ? _`Points d’apparition` : _`Emplacements relevés`, nf(n)] : 0, z.length ? [_`Biomes`, nf(z.length)] : 0];
    h = box(_`Laisse derrière elle`, d ? `<div class="cxl2">${chip(d)}</div>${(R => R.length ? `<p class="nt">${_`Ce qui en sort : ${R.map(r => esc(name(Object.keys(RECIPES[r][6])[0]))).filter((v, i, a) => a.indexOf(v) === i).join(', ')}.`}</p>` : '')(recs().filter(r => RECIPES[r] && d in RECIPES[r][5]))}` : '') + (/CrabHatcher/.test(k) ? box(_`Libère`, `<div class="cxl2">${chip('c:FlyingCrab')}</div>`) : k === 'FlyingCrab' ? box(_`Provient de`, `<div class="cxl2">${chip('c:CrabHatcher')}${chip('c:BigCrabHatcher')}</div>`) : '') + box(_`Où la trouver`, z.length ? `<ul class="cxw">${z.map(([i, q]) => `<li><span>${esc(local2(BIOMES[i].en, BIOMES[i].fr))}</span><i style="--w:${q / z[0][1] * 100}%"></i><b>${nf(q)}</b></li>`).join('')}</ul>` : '') + (T === 'c' ? box(_`Même famille`, (L => L.length > 1 ? `<div class="cxl2">${L.filter(c => c !== id).map(c => chip(c)).join('')}</div>` : '')([...IX.E.keys()].filter(c => c[0] === 'c' && c[1] === ':' && dropOf(c.slice(2)) === d && d))) : '');
    b = n ? act('cx-map', `data-v="${id}"`, _`Voir sur la carte`) : '';
  } else if (T === 's') {
    const [, g, t, c, o, tape] = C.S[k], G = IX.G[k] || [], bl = [...new Set(G.filter(r => r[0] === 'b').map(r => toB(r.slice(2))))], rc = [...new Set(G.filter(r => r[0] === 'r').map(r => r.slice(2)))], ex = [o.x?.inv ? _`${o.x.inv} emplacements d’inventaire` : '', o.x?.arm ? _`${o.x.arm} emplacement d’équipement pour les mains` : ''].filter(Boolean); sub = g === 'm' ? `${sub} · ${_`Palier ${t}`}` : sub;
    h = box(_`Coût`, typeof c === 'number' || Object.keys(c).length ? cost(c) : '') + box(_`Contenu`, o.i ? `<div class="cxl2">${Object.entries(o.i).map(([i, q]) => chip(i, '×' + nf(q))).join('')}</div>` : '') + box(_`Ce que ça débloque`, [ex.length ? `<p class="nt">${ex.join(' · ')}</p>` : '', many([...bl.map(x => chip(x)), ...[...new Map(rc.map(r => [Object.keys(io(r)[1])[0], r])).values()].map(r => chip(Object.keys(io(r)[1])[0], '', RECIPES[r]?.[3] ? esc(rnm(r)) : ''))], 24)].join(''), bl.length + rc.length > 3 ? bl.length + rc.length : 0);
    if (g === 's') note = tape ? _`Une cassette pour la boombox. La musique n’améliore pas le rendement ; des études sont en cours.` : ''; else if (tape) note = _`Une cassette pour la boombox, hors du catalogue de la boutique.`; if (g === 'r' && !bl.length && !rc.length && !ex.length && !o.i) note = _`Une étape de recherche. Elle ouvre les suivantes.`; b = MS[k] && S.prog.limit && /[tmr]/.test(g) && (MS[k].kind === 'r' || MS[k].rec.length || MS[k].bld.length) ? act('g-see', `data-m="${k}"`, _`Voir dans la Progression`) : '';
  } else { const o = Object.keys(RATE[k].out)[0], same = recs().filter(r => o in io(r)[1] && r !== k && rank(r) < 3 && Object.keys(io(r)[1])[0] === o); h = recipe(k) + box(_`Autres recettes pour la même pièce`, same.map(recipe).join('')); b = act('cx', `data-v="${o}"`, _`Fiche de la pièce`); }
  const t = nm(id), wk = T === 'i' || T === 'b' || T === 'c' && !EXTRA[k] ? wiki(T === 'c' ? en.replace(/ \(.*/, '') : en.replace(/ \(\d.*m\)$/, '')) : '';
  return `<div class="cxe"><div class="top"><span class="pic big">${pic(id)}</span><div><h2 tabindex="-1">${esc(t)}</h2><p>${sub}${en && en !== t ? ` · <span lang="en">${esc(en)}</span>` : ''}</p>${S.prog.limit && s >= 0 && !/^[ch]:/.test(id) ? `<span class="cxst ${s ? 'ok' : 'no'}">${s ? OKS + _`Débloqué` : LOCK + _`Verrouillé`}</span>` : ''}</div></div>${note ? `<p class="${T === 'h' || (EXTRA[k] ? EXTRA[k][2] : App.wild.foe(id)) ? 'wr' : 'nt'}">${note}</p>` : ''}${id === 'c:Manta' && hasGame() ? '<img class="cxph" src="img/manta.webp" width="960" height="540" alt="" loading="lazy" onerror="this.remove()">' : ''}${facts(f)}${b || wk ? `<div class="bts">${b}${wk}</div>` : ''}${tipBox(id)}${h}</div>`;
}
const HOW = { Leaves: () => tr('Cueillez les buissons et les plantes.'), Wood: () => tr('Coupez des arbres à la tronçonneuse.'), Mycelia: () => tr('Cueillez des champignons, surtout dans les grottes.'), HogParts: () => tr('Abattez des hogs, puis ramassez leurs restes.'), SpitterParts: () => tr('Abattez des cracheurs, puis ramassez leurs restes.'), StingerParts: () => tr('Abattez des dardeurs, puis ramassez leurs restes.'), HatcherParts: () => tr('Détruisez des éclosoirs, puis ramassez leurs restes.') };

// Encadré de la Progression : recherche et groupes. Lien depuis la fiche d'un bâtiment de l'usine.
const inBox = () => `<p class="nt">${_`Tout ce que FICSIT a jugé utile de nommer : ${nf(total())} fiches.`}</p><input id="q-cx0" class="txt" type="search" autocomplete="off" placeholder="${_`Chercher dans tout le jeu`}" aria-label="${_`Chercher dans tout le jeu`}"><div class="cxbx">${GROUPS().map(([g, l, p, L]) => `<button data-act="cx" data-g="${g}"><span class="pic">${pic(p)}</span><span><b>${l}</b><small>${_`${nf(L.reduce((s, [k]) => s + count(k), 0))} fiches`}</small></span></button>`).join('')}</div>`;
App.codex = { box: () => App.bx('codex', '8', _`Codex`, _`Pièces, recettes, bâtiments, créatures`, inBox()), link: id => { index(); const i = id.startsWith('m:') ? toB(Object.keys(ALIAS).find(a => ALIAS[a] === id.slice(2)) || id.slice(2)) : id; return has(i) ? `<button class="wk cxa" data-act="cx" data-v="${i}">${_`Fiche du codex`}</button>` : ''; }, card, index, state, nm, pic };
// Où en est le codex, pour s'y remettre après un rechargement
App.codexAt = s => { if (s === undefined) return up() ? { ...snap(), f: st.f, peek: st.peek, h: st.h.slice(-20) } : null; index(); if (s.id && !has(s.id)) return; const y = s.y; Object.assign(st, s); delete st.y; draw(y); };
}
