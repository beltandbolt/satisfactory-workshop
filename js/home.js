// Accueil (quelques questions), visite guidée et page « Ma base ».
{
const { S, $, A, esc, nf, name, mname, unit, mw, local, land, inf, seg, toast, open, shut, go } = App;
const me = S.me, svg = (d, s = '') => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" style="${s}"><path d="${d}"/></svg>`;
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// ---- Pièces utiles de la phase et prochaine usine conseillée ----
const kept = () => S.plans.filter(p => p.saved && p.nodes.length);
const made = () => { const o = new Set(Object.keys(me.own)); for (const p of kept()) if (App.stOf(p) !== 'plan') for (const n of p.nodes) if (n.k === 'out') o.add(n.item); return o; };
const root = $('#hello');
const wanted = (p = S.prog.phase) => { const order = Object.keys(META), g = App.phaseGoals(p); return Object.keys(g).filter(i => !(i in RAW) && !fluid(i) && !(p > 1 && ['Biofuel'].includes(i))).sort((a, b) => order.indexOf(a) - order.indexOf(b)); };
let cmK = '', cmV = {}; const canMake = i => { const k = S.prog.limit ? S.prog.ms.join() : ''; if (k !== cmK) { cmK = k; cmV = {}; } return cmV[i] ??= solve({ goals: { [i]: 1 }, ...App.lk() }).ok; };
const PLAIN = ['IronIngot', 'CopperIngot', 'SteelIngot', 'GoldIngot', 'AluminumIngot']; // des étapes, pas des usines à part
// ---- Propositions : pièces de la phase, dans l'ordre où elles dépendent les unes des autres ----
const BIG = new Set(App.LINES.flat()), dm = {};
const depsOf = i => dm[i] ||= (() => { const o = new Set(), go2 = (x, d) => { const r = App.recipesFor(x)[0]; if (r && d < 6) for (const y in r.netIn) { if (y in RAW || y === i) continue; BIG.has(y) ? o.add(y) : go2(y, d + 1); } }; go2(i, 0); return [...o]; })();
const byState = () => { const o = {}; for (const i in me.own) o[i] = 'done'; for (const p of kept()) { const s = App.stOf(p); for (const n of p.nodes) if (n.k === 'out' && (o[n.item] !== 'done')) o[n.item] = s === 'plan' ? o[n.item] || 'plan' : s; } return o; };
let sgK = '', sgV = [];
function sugg() {
  const st = byState(), p = S.prog.phase, need = {}; // ce que des usines enregistrées attendent d'une autre usine
  for (const q of kept()) { const t = compute(q, S.set).tot; for (const i in t.make) if (i !== 'Power') need[i] = (need[i] || 0) - t.make[i]; for (const i in t.raw) if (!(i in RAW)) { need[i] = (need[i] || 0) + t.raw[i]; (need.$ ||= {})[i] ||= q.name; } }
  const k = JSON.stringify([p, S.prog.limit && S.prog.ms, st, need, S.tpl.size, S.tpl.past, S.prog.hours, S.prog.margin, S.set.alts, me.qty]); if (k === sgK) return sgV;
  const names = need.$ || {}; delete need.$; const set = new Set([...wanted(p), ...App.LINES[p]].filter(i => !fluid(i) && !PLAIN.includes(i) && canMake(i))), out = [], seen = new Set();
  const visit = (i, d = 0) => { if (seen.has(i) || d > 9) return; seen.add(i); depsOf(i).forEach(x => set.has(x) && visit(x, d + 1)); out.push(i); };
  const short = Object.keys(need).filter(i => i in names && need[i] > .01 && canMake(i)); short.forEach(i => set.add(i)); short.forEach(i => visit(i)); [...set].forEach(i => visit(i));
  const low_ = i => me.qty[i] > 0 && !kept().some(q => q.nodes.some(n => n.k === 'out' && n.item === i)) && App.rateOf(p, i) > me.qty[i] * 1.05; // coché, mais en quantité insuffisante
  const free = out.filter(i => short.includes(i) || (st[i] !== 'done' && st[i] !== 'wip' && st[i] !== 'plan' || low_(i)));
  const L = [...free.filter(i => short.includes(i)), ...free.filter(i => !short.includes(i))].map(i => ({ i, q: short.includes(i) ? Math.ceil(need[i] * 100 - 1e-6) / 100 : low_(i) ? Math.ceil((App.rateOf(p, i) - me.qty[i]) * 100) / 100 : App.rateOf(p, i), low: !short.includes(i) && low_(i) ? [me.qty[i], App.rateOf(p, i)] : 0, for: short.includes(i) ? names[i] : '', miss: depsOf(i).filter(x => !st[x] || st[x] === 'plan'), ok: depsOf(i).filter(x => st[x] === 'done' || st[x] === 'wip') }));
  sgK = k; return sgV = L;
}
const nextOne = () => sugg()[0]?.i;
App.propose = () => {
  const L = sugg(), n = L.slice(0, land() ? 5 : 6), lack = kept().reduce((s, p) => { const t = compute(p, S.set).tot; return s + t.use - t.gen; }, -App.infraMW()), wip = kept().filter(p => App.stOf(p) === 'wip');
  return `<h2>${_`Choisis une pièce, l’usine se bâtit toute seule`}</h2><p>${n.length ? _`Phase ${S.prog.phase + 1}, dans l’ordre conseillé. Ce que tu as déjà est retiré.` : _`Toutes les pièces de la phase ${S.prog.phase + 1} sont en route. Bravo !`}</p>
  <div class="qks">${n.map((e, k) => `<button data-act="sg" data-i="${e.i}" data-q="${e.q}"><i class="nb">${k + 1}</i><span>${icon(e.i)}</span><b>${esc(name(e.i))}</b><small>${nf(e.q)}${unit(e.i)}</small>${e.low ? `<em>${_`Tu en fais ${nf(e.low[0])}, il en faut ${nf(e.low[1])}`}</em>` : e.for ? `<em>${_`Attendu par ${esc(e.for)}`}</em>` : e.miss.length ? `<em>${_`Demande aussi : ${e.miss.slice(0, 2).map(x => esc(name(x))).join(', ')}`}${e.miss.length > 2 ? '…' : ''}</em>` : `<em class="ok">${e.ok.length ? _`Tu as tout ce qu’il faut` : _`Aucune autre usine requise`}</em>`}</button>`).join('')}</div>
  <div class="bts" style="margin-top:9px">${lack > 1 ? `<button class="bt" data-act="pw">${icon('Power')}${_`Il manque ${mw(lack)}`}</button>` : ''}${wip.length ? `<button class="bt" data-act="b-wip">${_`${wip.length} en cours`}</button>` : ''}${n.length ? '' : `<button class="bt" data-act="view" data-v="progress">${_`Changer de phase`}</button>`}<button class="bt" data-act="calc">${_`Autre pièce ou autre quantité`}</button></div>`;
};
// Avant de bâtir : ce qui vient d'une autre usine, ce qui se fabrique sur place
let sg = null;
function sgSheet() {
  const { i, q } = sg, st = byState(), full = solve({ goals: { [i]: q }, ...App.lk() }), use = {}; if (full.ok) for (const r in full.recipes) for (const x in RATE[r].netIn) use[x] = (use[x] || 0) + RATE[r].netIn[x] * full.recipes[r]; sg.use = use;
  const ext = sg.D.filter(x => sg.out[x]), miss = ext.filter(x => st[x] !== 'done' && st[x] !== 'wip');
  App.open(`${name(i)} ${nf(q)}${unit(i)}`, `<p>${_`Cette usine a besoin des pièces suivantes. Pour chacune, choisis d’où elle vient.`}</p>${sg.D.map(x => `<div class="dep"><span class="pic">${icon(x)}</span><div><b>${esc(name(x))}</b><small>${nf(use[x] || 0)}${unit(x)} · ${{ done: me.qty[x] ? _`tu en produis ${nf(me.qty[x])}${unit(x)}` : _`tu la produis déjà`, wip: _`usine en cours`, plan: _`en projet` }[st[x]] || _`pas encore produite`}</small></div><div class="seg"><button data-act="sg-src" data-i="${x}" data-v="" class="${sg.out[x] ? '' : 'on'}">${_`Fabriquer ici`}</button><button data-act="sg-src" data-i="${x}" data-v="1" class="${sg.out[x] ? 'on' : ''}">${_`Autre usine`}</button></div></div>`).join('')}
  ${miss.length ? `<div class="warn"><b>${_`Il te faudra aussi une autre usine`}</b><p>${_`Pour faire tourner celle-ci, bâtis à côté : ${miss.map(x => `${esc(name(x))} ${nf(use[x] || 0)}${unit(x)}`).join(', ')}. L’app te la proposera ensuite en premier.`}</p>${miss.filter(canMake).slice(0, 2).map(x => `<button class="bt" data-act="sg" data-i="${x}" data-q="${Math.ceil(use[x] || 1)}">${_`Commencer par : ${esc(name(x))}`}</button>`).join('')}</div>` : `<p class="nt">${ext.length ? _`Les pièces des autres usines arrivent toutes faites, par convoyeur ou par train.` : _`Tout est fabriqué ici, à partir des minerais. Aucune autre usine n’est requise.`}</p>`}`, `<button class="cta" data-act="sg-go">${_`Bâtir l’usine`}</button>`, 'sg');
}
Object.assign(A, {
  sg: d => { const i = d.i, st = byState(), D = depsOf(i); sg = { i, q: +d.q, D, out: Object.fromEntries(D.filter(x => st[x] === 'done' || st[x] === 'wip').map(x => [x, 1])) }; if (!D.length) return A.quick(d); sgSheet(); },
  'sg-src': d => { if (d.v) sg.out[d.i] = 1; else delete sg.out[d.i]; sgSheet(); if (d.v) $('#sheet .warn')?.scrollIntoView({ block: 'nearest' }); },
  'sg-go': () => { shut(); A.quick({ i: sg.i, q: sg.q, have: sg.D.filter(x => sg.out[x]).map(x => [x, Math.ceil((sg.use[x] || 0) * 1.01)]) }); },
  'b-wip': () => { me.f = 'wip'; setView('list'); go('base'); },
});

// ---- Inventaire : par jalon, chaque pièce produite (et combien) et chaque bâtiment (et combien) ----
const partsOf = m => [...new Set(m.rec.filter(r => RATE[r] && !r.startsWith('Unpack')).map(r => Object.keys(RATE[r].netOut)[0]))], bldOf = m => m.bld.filter(b => MACH[b]);
const sumOf = m => { const P = partsOf(m); return [P.length ? _`${P.filter(i => me.own[i]).length} sur ${P.length} pièces produites` : '', bldOf(m).filter(b => me.inf[b]).map(b => `${me.inf[b]} × ${esc(mname(b))}`).join(', ')].filter(Boolean).join(' · '); };
App.invSum = () => document.querySelectorAll('.ig small[data-ms]').forEach(e => { e.innerHTML = sumOf(MS[e.dataset.ms]); });
const openI = new Set(); let invP = -1;
function inv() {
  const p = S.prog.phase, ms = new Set(S.prog.ms), all = Object.values(MS).filter(m => partsOf(m).length || bldOf(m).length); if (invP !== p) { invP = p; openI.clear(); App.msOf(p).forEach((m, k) => k < 1 && openI.add(m.id)); }
  const shown = new Set(), row = i => { shown.add(i); const on = !!me.own[i]; return `<div class="iv${on ? ' on' : ''}"><button data-act="iv-i" data-v="${i}" aria-pressed="${on}"><i class="cb"></i><span class="pic">${icon(i)}</span><b>${esc(name(i))}</b></button>${on ? `<label><input id="iq-${i}" inputmode="decimal" placeholder="?" value="${me.qty[i] ? App.plain(me.qty[i]) : ''}" aria-label="${esc(name(i))}">${unit(i)}</label>` : ''}</div>`; };
  const bld = b => { const n = me.inf[b] || 0; return `<div class="iv${n ? ' on' : ''}"><span class="lb"><span class="pic">${mach(b)}</span><b>${esc(mname(b))}</b></span><span class="nb2"><button data-act="iv-b" data-v="${b}" data-d="-1" aria-label="${_`Moins`}">−</button><input id="ib-${b}" inputmode="numeric" value="${n}" aria-label="${esc(mname(b))}"><button data-act="iv-b" data-v="${b}" data-d="1" aria-label="${_`Plus`}">+</button></span></div>`; };
  const grp = m => { const P = partsOf(m), B = bldOf(m), u = ms.has(m.id), o = openI.has(m.id); return `<section class="ig${u ? ' un' : ''}"><header><button data-act="iv-o" data-v="${m.id}" aria-expanded="${o}"><span class="pic">${App.msIcon(m)}</span><span><b>${esc(tr(m.en))}</b><small data-ms="${m.id}">${sumOf(m)}</small></span><i class="ar">${o ? '−' : '+'}</i></button><button class="lk${u ? ' on' : ''}" data-act="iv-m" data-v="${m.id}" aria-pressed="${u}">${u ? _`Débloqué` : _`Pas débloqué`}</button></header>${o ? `<div class="igb">${P.length ? `<h4>${_`Pièces que je produis`}<button data-act="iv-a" data-v="${m.id}">${P.every(i => me.own[i]) ? _`Tout décocher` : _`Tout cocher`}</button></h4><div class="ivs">${P.map(row).join('')}</div>` : ''}${B.length ? `<h4>${_`Bâtiments que j’ai construits`}</h4><div class="ivs">${B.map(bld).join('')}</div>` : ''}</div>` : ''}</section>`; };
  const cur = all.filter(m => m.kind !== 'r' && PHASES[p].tiers.includes(m.tier)), old = all.filter(m => m.kind !== 'r' && m.tier < PHASES[p].tiers[0]), mam = all.filter(m => m.kind === 'r'), fold_ = (k, t, L) => !L.length ? '' : `<button class="bt wide fo" data-act="iv-o" data-v="${k}">${t} · ${L.length} ${openI.has(k) ? '−' : '+'}</button>${openI.has(k) ? L.map(grp).join('') : ''}`;
  return `<div class="inv">${cur.map(grp).join('')}${fold_('$old', _`Paliers précédents`, old)}${fold_('$mam', _`Recherches du M.A.M.`, mam)}</div>`;
}
const invSheet = () => App.open(_`Ce que je produis déjà`, `<p class="nt">${_`Coche chaque pièce que tu produis vraiment. La quantité est facultative : si elle ne suffit pas, l’app te dira ce qu’il manque.`}</p>${inv()}`, `<button class="cta" data-act="iv-x">${_`Terminé`}</button>`, 'inv');
const reInv = () => { local(); if (!root.hidden) { const y = root.querySelector('.hb').scrollTop, z = root.scrollTop; hello(); root.querySelector('.hb').scrollTop = y; root.scrollTop = z; } else invSheet(); };
const setMs = (id, on) => { const m = new Set(S.prog.ms); on ? m.add(id) : m.delete(id); S.prog.ms = [...m]; App.gearUp(); App.dock(); };
Object.assign(A, {
  inv: () => { shut(); invSheet(); }, 'iv-x': () => { shut(); App.render(); App.show[S.view]?.(); },
  'iv-o': d => { openI.has(d.v) ? openI.delete(d.v) : openI.add(d.v); reInv(); },
  'iv-i': d => { if (me.own[d.v]) { delete me.own[d.v]; delete me.qty[d.v]; } else { me.own[d.v] = 1; const L = Object.values(MS).filter(m => partsOf(m).includes(d.v)); if (L.length && !L.some(m => S.prog.ms.includes(m.id))) setMs(L[0].id, true); } reInv(); },
  'iv-b': d => { const n = Math.max(0, (me.inf[d.v] || 0) + +d.d); if (n) { me.inf[d.v] = n; const L = Object.values(MS).filter(m => m.bld.includes(d.v)); if (L.length && !L.some(m => S.prog.ms.includes(m.id))) setMs(L[0].id, true); } else delete me.inf[d.v]; reInv(); },
  'iv-m': d => { const on = !S.prog.ms.includes(d.v); setMs(d.v, on); if (on) openI.add(d.v); else { partsOf(MS[d.v]).forEach(i => { delete me.own[i]; delete me.qty[i]; }); bldOf(MS[d.v]).forEach(b => delete me.inf[b]); } reInv(); },
  'iv-a': d => { const P = partsOf(MS[d.v]), all = P.every(i => me.own[i]); P.forEach(i => { if (all) { delete me.own[i]; delete me.qty[i]; } else me.own[i] = 1; }); if (!all) setMs(d.v, true); reInv(); },
});

// ---- Accueil ----
let step = 0;
const PH = () => [[_`Je débute`, _`Fer, cuivre, béton et premières machines`, 'IronPlate'], [_`J’ai l’acier en vue`, _`Charbon, acier, premiers véhicules`, 'SteelPlate'], [_`Je passe au pétrole`, _`Plastique, caoutchouc, ordinateurs, trains`, 'Plastic'], [_`Grosse industrie`, _`Aluminium, uranium, drones`, 'AluminumCasing'], [_`Fin du jeu`, _`SAM, convertisseurs, machines quantiques`, 'SAMFluctuator']];
const GO = () => [['phase', _`Finir la phase en cours`, _`Les usines sont calculées pour la phase, avec une réserve pour la suivante`, 'M4 21V3M4 4h13l-3 4 3 4H4'], ['mini', _`Aller vite, rester petit`, _`Le strict minimum pour avancer, sans réserve`, 'M13 2L5 14h6l-1 8 9-13h-6z'], ['mega', _`Bâtir une méga-usine`, _`Tout en double, avec une grosse réserve`, 'M3 21V10l6 4v-4l6 4V4h6v17zM8 21v-3M13 21v-3'], ['free', _`Juste calculer des ratios`, _`Aucun objectif : l’app ne te pousse à rien`, 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01']];
const STARTS = [0, 13, 17, 20];
const card = (act, v, on, pic, t, d) => `<button data-act="${act}" data-v="${v}" class="hc${on ? ' on' : ''}" aria-pressed="${!!on}"><span class="pic">${pic}</span><span><b>${t}</b><small>${d}</small></span></button>`;
function hello() {
  root.hidden = false; document.body.classList.add('hi'); let t, d, b;
  if (step === 0) { t = _`Où en es-tu dans le jeu ?`; d = _`L’app te proposera seulement ce que tu peux déjà construire.`; b = PH().map(([a, c, i], k) => card('h-phase', k, S.prog.phase === k && me.seen, icon(i), `${_`Phase ${k + 1}`} · ${a}`, c)).join(''); }
  if (step === 1) { t = _`Qu’est-ce que tu as déjà ?`; d = _`Coche chaque pièce que tu produis vraiment. La quantité est facultative : si elle ne suffit pas, l’app te dira ce qu’il manque.`; b = inv(); }
  if (step === 2) { t = _`C’est quoi ton but ?`; d = _`Ça règle la taille des usines proposées. Tu peux changer d’avis plus tard.`; b = GO().map(([v, a, c, p]) => card('h-goal', v, me.goal === v, svg(p), a, c)).join(''); }
  if (step === 3) { t = _`Où est ta base ?`; d = _`L’app te dira à quelle distance sont les ressources, et quand un train ou un camion devient utile.`; b = STARTS.map(k => card('h-start', k, me.start === k, `<i class="blob" style="background:${BIOMES[k].c}"></i>`, esc(LANG === 'fr' ? BIOMES[k].fr : BIOMES[k].en), _`Zone de départ`)).join('') + card('h-map', '', me.start === 'map', svg('M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14'), _`Ailleurs`, me.start === 'map' ? _`Emplacement choisi sur la carte` : _`Je la place moi-même sur la carte`); }
  if (step === 4) { const n = nextOne(), q = n && App.rateOf(S.prog.phase, n); t = _`C’est prêt !`; d = n && me.goal !== 'free' ? _`D’après tes réponses, voici ta prochaine usine :` : _`Choisis une pièce, l’app bâtit l’usine.`; b = n && me.goal !== 'free' ? `<div class="nx"><span class="pic">${icon(n)}</span><div><b>${esc(name(n))}</b><span>${nf(q)}${unit(n)}</span></div></div>` : ''; b += `<button class="cta" data-act="h-tour">${_`Visite guidée (1 minute)`}</button>${n && me.goal !== 'free' ? `<button class="bt wide" data-act="h-build" data-i="${n}" data-q="${q}">${_`Bâtir cette usine tout de suite`}</button>` : ''}<button class="bt wide" data-act="h-end">${_`Explorer par moi-même`}</button>`; }
  root.innerHTML = `<div class="hw"><header><div class="dots">${[0, 1, 2, 3, 4].map(k => `<i class="${k <= step ? 'on' : ''}"></i>`).join('')}</div><select class="lg2" data-lang aria-label="${_`Changer de langue`}">${langOpts()}</select>${step < 4 ? `<button data-act="h-skip">${_`Tout passer`}</button>` : ''}</header><h1>${t}</h1><p>${d}</p><div class="hb s${step}">${b}</div>${step && step < 4 ? `<footer><button class="bt" data-act="h-back">${_`Retour`}</button><button class="cta" data-act="h-next">${step === 3 && !me.base ? _`Plus tard` : _`Continuer`}</button></footer>` : ''}</div>`;
}
const end = () => { me.done = true; root.hidden = true; document.body.classList.remove('hi'); local(); App.render(); };
const setGoal = v => { me.goal = v; S.tpl.size = { phase: 1, mini: 0, mega: 2, free: 1 }[v]; S.prog.margin = { phase: 25, mini: 0, mega: 100, free: 25 }[v]; };
Object.assign(A, {
  'h-phase': d => { me.seen = true; A['g-phase']({ v: d.v }); $('#toast').classList.remove('on'); step = 1; hello(); }, 'h-goal': d => { setGoal(d.v); step = 3; local(); hello(); },
  'h-own': d => { if (me.own[d.v]) { delete me.own[d.v]; delete me.qty[d.v]; } else me.own[d.v] = 1; local(); App.show.base(); },
  'h-start': d => { me.start = +d.v; me.base = BIOMES[me.start].at[0].map(Math.round); step = 4; local(); hello(); },
  'h-map': () => { root.hidden = true; document.body.classList.remove('hi'); App.placeBase(() => { me.start = 'map'; if (!me.done) { step = 4; go('build'); hello(); } }); },
  'h-back': () => { step--; hello(); }, 'h-next': () => { step++; hello(); }, 'h-skip': () => { end(); toast(_`Tu peux refaire l’accueil et la visite dans les Réglages.`); }, 'h-end': end,
  'h-build': d => { end(); go('build'); newPlan(); A.sg(d); }, 'h-tour': () => { end(); tour(); }, 'h-again': () => { shut(); step = 0; hello(); }, 'h-visit': () => { shut(); tour(); },
});
const newPlan = () => { const e = S.plans.find(p => !p.nodes.length); if (e) App.openPlan(e); else A['p-new'](); };
App.reset = () => { mark_ = null; edit = false; fitted = false; pick = ''; $('#base').innerHTML = ''; };
App.hello = () => { if (!root.hidden) hello(); else if (!me.done) { step = 0; hello(); } };

// ---- Visite guidée : on touche les vrais boutons ----
let T = null; const box = $('#tour');
const steps = () => [
  { s: '#go, #auto [data-act=calc]', tap: true, t: _`Voici la magie. Touche ce bouton : l’app calcule et bâtit une usine complète à ta place.`, pre: () => { go('build'); newPlan(); const n = nextOne() || 'IronPlateReinforced'; App.calcSet({ mode: 'rate', want: n, rate: App.rateOf(S.prog.phase, n), have: [], only: false }); } },
  { s: '#sheet .want', t: _`Choisis la pièce que tu veux et combien par minute. Si tu pars plutôt de tes filons, prends « J’ai des ressources ».` },
  { s: '#sheet .res', t: _`Le résultat s’affiche tout de suite : machines, ressources et courant.` },
  { s: '#sheet [data-act=c-new], #sheet .ft .cta', tap: true, wait: 1900, t: _`Touche ici pour bâtir.` },
  { s: '.node.r', tap: true, ok: () => target({ s: '#insp' }), t: _`Chaque machine est placée et branchée, avec les bons ratios. Touche-en une.` },
  { s: '#insp', t: _`Change le nombre ou la production : toute la chaîne suit. Garde le doigt sur une machine pour la déplacer.`, post: () => App.unsel() },
  { s: '#keep', t: _`Usine à ton goût ? Ce bouton l’enregistre dans Ma base, avec son nom et sa phase.` },
  { s: '#side [data-act=look]', t: _`Affichage : vois chaque machine une par une, ou une seule icône par étape.` },
  { s: '#nav [data-v=map]', tap: true, wait: 1300, t: _`La carte 3D montre tous les filons, biomes et objets à ramasser. Touche pour l’ouvrir.` },
  { s: '#mc', t: _`Un doigt pour glisser, deux doigts pour zoomer, tourner et incliner. Touche une ressource ou un biome pour sa fiche.`, mid: true },
  { s: '#nav [data-v=base]', tap: true, wait: 500, t: _`Et ici, Ma base : toutes tes usines réunies, et ce qu’il te reste à faire.` },
  { s: '#nav [data-v=models]', t: _`Dernier truc : des modèles tout prêts pour chaque phase du jeu. Bonne construction !` },
];
function tour() { me.toured = true; local(); T = { k: -1, L: steps() }; box.hidden = false; T.tm = setInterval(place, 120); step2(); }
function stop() { clearInterval(T?.tm); T = null; box.hidden = true; }
function step2() { if (!T) return; const old = T.L[T.k]; old?.post?.(); T.k++; const c = T.L[T.k]; if (!c) { stop(); go('build'); return; } c.pre?.(); T.miss = 0; T.key = ''; box.classList.toggle('last', T.k === T.L.length - 1); place(); }
const target = c => [...document.querySelectorAll(c.s)].find(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; });
function place() {
  if (!T || T.busy) return; const c = T.L[T.k]; if (c.ok?.()) return advance(c); const e = target(c); if (!e) { if (++T.miss > 14) step2(); return; }
  let r = e.getBoundingClientRect(); const g = c.mid ? 0 : 6, x = Math.max(0, r.left - g), y = Math.max(0, r.top - g), w = Math.min(innerWidth, r.right + g) - x, h = Math.min(innerHeight, r.bottom + g) - y, key = [x, y, w, h, LANG].map(v => typeof v === 'number' ? Math.round(v) : v).join(); if (key === T.key) return; T.key = key;
  box.innerHTML = `<i class="b" style="left:0;top:0;right:0;height:${y}px"></i><i class="b" style="left:0;top:${y + h}px;right:0;bottom:0"></i><i class="b" style="left:0;top:${y}px;width:${x}px;height:${h}px"></i><i class="b" style="left:${x + w}px;top:${y}px;right:0;height:${h}px"></i>${c.tap ? '' : `<i class="b" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`}<i class="hole${c.tap ? ' tap' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i><div class="say" role="dialog"><p>${c.t}</p><div><small>${T.k + 1} / ${T.L.length}</small><button data-act="tour-x">${T.k === T.L.length - 1 ? '' : _`Quitter`}</button>${c.tap ? '' : `<button class="cta" data-act="tour-n">${T.k === T.L.length - 1 ? _`Terminer` : _`Suivant`}</button>`}</div></div>`;
  const s = box.querySelector('.say'), sw = s.offsetWidth, sh = s.offsetHeight, m = 12; let sx = Math.max(m, Math.min(innerWidth - sw - m, x + w / 2 - sw / 2)), sy;
  if (c.mid) { sx = innerWidth / 2 - sw / 2; sy = m + 60; } else if (y + h + sh + m * 2 < innerHeight) sy = y + h + m; else if (y - sh - m > 0) sy = y - sh - m; else { sy = Math.max(m, Math.min(innerHeight - sh - m, y + h / 2 - sh / 2)); sx = x > sw + m * 2 ? x - sw - m : x + w + sw + m < innerWidth ? x + w + m : m; }
  s.style.left = sx + 'px'; s.style.top = sy + 'px';
}
document.addEventListener('click', e => { if (!T || T.busy) return; const c = T.L[T.k]; if (!c.tap || c.ok || !e.target.closest(c.s)) return; advance(c); }, true);
const advance = c => { T.busy = true; box.classList.add('off'); setTimeout(() => { if (!T) return; T.busy = false; box.classList.remove('off'); step2(); }, c.wait || 450); };
Object.assign(A, { 'tour-n': step2, 'tour-x': stop });

// ---- Ma base : maquette en lecture seule de toutes les usines ----
const W = 400, H = 240, PW = 146, PH_ = 84, V = { x: 0, y: 0, k: .8 }; let pick = '', fitted = false, B = [], edit = false, held = null;
const iso = (i, j) => [(i - j) * W / 2, (i + j) * H / 2];
const slots = n => { const L = []; for (let r = 0; L.length < n; r++) for (let i = 0; i <= r; i++) for (const [a, b] of i === r ? [[r, r]] : [[r, i], [i, r]]) L.push([a, b]); return L.slice(0, n); };
const info = p => { const c = compute(p, S.set), total = machines(p, S.set.mk), done = p.nodes.reduce((s, n) => s + (n.k !== 'out' && n.done ? count(n, S.set.mk) : 0), 0), real = p.nodes.filter(n => n.k !== 'out').reduce((s, n) => s + count(n, S.set.mk), 0); return { p, c, total, real, done: Math.min(done, real), pc: real ? Math.round(done / real * 100) : 0, out: Object.keys(c.tot.make) }; };
function plot(b) {
  const { p, pc, out } = b, [x, y] = iso(...p.b), w = PW, h = PH_, on = pick === p.id, L = []; for (const n of p.nodes) { const m = n.k === 'r' ? RATE[n.r].m : n.k === 'sink' ? 'ResourceSink' : n.k === 'src' ? extractor(n, S.set.mk)?.m : null; if (m && DRAW[m]) L.push({ m, n: count(n, S.set.mk), d: n.done }); }
  const all = L.reduce((s, e) => s + e.n, 0), side = all <= 4 ? 2 : all <= 9 ? 3 : 4, cap = side * side, show = []; if (all <= cap) L.forEach(e => { for (let k = 0; k < e.n; k++) show.push(e); }); else { const G = {}; L.forEach(e => { const g = G[e.m + !!e.d] ||= { ...e, n: 0 }; g.n += e.n; }); const E = Object.values(G).sort((a, b) => b.n - a.n).slice(0, cap); E.forEach(e => show.push(e)); for (let k = 0; show.length < cap && k < 200; k++) { const e = E[k % E.length]; if (show.filter(s => s === e).length < Math.ceil(e.n / all * cap)) show.push(e); } }
  const z = { 2: 96, 3: 74, 4: 60 }[side], cells = []; for (let k = 0; k < cap; k++) cells.push([Math.floor(k / side), k % side]); cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  const body = cells.map(([i, j], k) => { const e = show[i * side + j]; if (!e) return ''; const u = (i + .5) / side * 2 - 1, v = (j + .5) / side * 2 - 1, X = x + (u - v) * w * .43, Y = y + (u + v) * h * .43; return `<use href="#m-${e.m}" x="${X - z / 2}" y="${Y - z * .72}" width="${z}" height="${z}" opacity="${e.d ? 1 : .42}"/>`; }).join('');
  const sign = out[0] || p.nodes.find(n => n.k === 'r') && mainOut(p.nodes.find(n => n.k === 'r')), nm = esc(p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name), sw = Math.min(210, 58 + nm.length * 8);
  return `<g class="plot${on ? ' on' : ''}" data-plot="${p.id}" tabindex="0" role="button" aria-label="${nm} ${pc} %"><path d="M${x} ${y - h - 8}L${x + w + 14} ${y}L${x} ${y + h + 8}L${x - w - 14} ${y}z" class="pad"/><path d="M${x} ${y - h}L${x + w} ${y}L${x} ${y + h}L${x - w} ${y}z" class="slab"/>${body}<g transform="translate(${x - sw / 2} ${y + h - 14})"><rect width="${sw}" height="38" rx="10" class="sg"/>${sign ? `<use href="#i-${sign}" x="5" y="4" width="30" height="30"/>` : ''}<text x="${sign ? 40 : 12}" y="17">${nm}</text><rect x="${sign ? 40 : 12}" y="24" width="${sw - (sign ? 52 : 24)}" height="7" rx="3.500" class="tk"/><rect x="${sign ? 40 : 12}" y="24" width="${(sw - (sign ? 52 : 24)) * pc / 100}" height="7" rx="3.500" class="pg"/></g></g>`;
}
function drawVillage() {
  const free = slots(B.length + 1).find(s => !B.some(b => b.p.b[0] === s[0] && b.p.b[1] === s[1])), [fx, fy] = iso(...free), n = Math.max(3, ...B.flatMap(b => b.p.b)) + 2, tree = (i, j) => { const [x, y] = iso(i, j); return `<g transform="translate(${x} ${y})"><path d="M-4 0h8v-12h-8z" fill="#7a5638"/><path d="M0-58l20 34H9l14 16h-46l14-16h-11z" class="tr1"/></g>`; };
  let road = ''; for (let k = 0; k < n - 1; k++) { const a = iso(k - .5, -.5), b = iso(k - .5, n - 1.5), c = iso(-.5, k - .5), d = iso(n - 1.5, k - .5); road += `M${a}L${b}M${c}L${d}`; }
  const [t, r, bt, l] = [iso(-1.6, -1.6), iso(n - .6, -1.6), iso(n - .6, n - .6), iso(-1.6, n - .6)];
  $('#vil').innerHTML = `<path d="M${t}L${r}L${bt}L${l}z" class="soil"/><path d="M${iso(-1, -1)}L${iso(n - 1, -1)}L${iso(n - 1, n - 1)}L${iso(-1, n - 1)}z" class="lawn"/><path d="${road}" class="rd"/>${Array.from({ length: n * 2 }, (_x, k) => k % 2 ? tree(-.92, k / 2 - .3) : tree(k / 2 - .1, -.92)).join('')}<g class="plus" data-plus="1" tabindex="0" role="button" aria-label="${_`Nouvelle usine`}"><path d="M${fx} ${fy - 66}L${fx + 116} ${fy}L${fx} ${fy + 66}L${fx - 116} ${fy}z"/><text x="${fx}" y="${fy - 2}" class="p1">+</text><text x="${fx}" y="${fy + 24}">${_`Nouvelle usine`}</text></g>${[...B].sort((a, b) => a.p.b[0] + a.p.b[1] - b.p.b[0] - b.p.b[1]).map(plot).join('')}`;
  const s = $('#vils'); s.setAttribute('viewBox', `${V.x} ${V.y} ${s.clientWidth / V.k} ${s.clientHeight / V.k}`);
}
const look = () => { const s = $('#vils'); s.setAttribute('viewBox', `${V.x} ${V.y} ${s.clientWidth / V.k} ${s.clientHeight / V.k}`); };
function fitV() { const s = $('#vils'), w = s.clientWidth, h = s.clientHeight; if (!w) return; const P = [...B.map(b => b.p.b), slots(B.length + 1).find(q => !B.some(b => b.p.b[0] === q[0] && b.p.b[1] === q[1]))].map(p => iso(...p)), x0 = Math.min(...P.map(p => p[0])) - 190, x1 = Math.max(...P.map(p => p[0])) + 190, y0 = Math.min(...P.map(p => p[1])) - 130, y1 = Math.max(...P.map(p => p[1])) + 130; V.k = Math.max(.25, Math.min(1.3, w / (x1 - x0), h / (y1 - y0))); V.x = (x0 + x1) / 2 - w / V.k / 2; V.y = (y0 + y1) / 2 - h / V.k / 2; }
App.thumb = p => { const b = p.b; p.b = [0, 0]; const h = `<svg viewBox="-175 -105 350 215" aria-hidden="true">${plot(info(p))}</svg>`; if (b) p.b = b; else delete p.b; return h.replace(/ tabindex="0" role="button" aria-label="[^"]*"/, ''); };
const seen = () => { const L = kept(); return me.show ? L.filter(p => me.show.includes(p.id)) : L; };
const goalOf = p => p.nodes.filter(n => n.k === 'out').map(n => n.item)[0] || (p.nodes.some(n => n.k === 'r' && RATE[n.r].gen) ? 'Power' : null);
let mark_ = null, askDel = ''; // mode sélection : ensemble d'identifiants
const viewSeg = () => `<div class="vw">${seg('b-view', [['list', _`Mes usines`], ['vil', _`Vue d’ensemble`]], me.view || 'list')}</div>`;
const worldBars = () => { const w = App.world(), use = {}; for (const p of kept()) { const t = compute(p, S.set).tot.raw; for (const i in t) if (w[i]) use[i] = (use[i] || 0) + t[i]; } const L = Object.entries(w).sort((a, b) => (use[b[0]] || 0) / b[1].max - (use[a[0]] || 0) / a[1].max); return `<h3>${_`Ressources de la carte exploitées`} ${inf('world')}</h3><div class="wb">${L.map(([i, e]) => { const q = use[i] || 0, pc = q / e.max * 100; return `<div><span class="pic">${icon(i)}</span><div><b>${esc(name(i))} <em class="${pc > 100 ? 'ko2' : ''}">${pc > 0 && pc < .1 ? '< 0,1'.replace(',', LANG === 'fr' ? ',' : '.') : nf(pc)} %</em></b><div class="bar"><i style="width:${Math.min(100, pc)}%"></i></div><small>${nf(q)} ${_`sur`} ${nf(e.max)}${unit(i)} · ${_`${e.un} filons marqués sur ${e.n}`}</small></div></div>`; }).join('')}</div><button class="bt wide" data-act="view" data-v="map">${_`Marquer mes filons sur la carte`}</button>`; };
function listView() {
  const pg = $('#base'), y = pg.querySelector('.bl')?.scrollTop || 0, all = kept(), f0 = me.f || '', L = f0 && !mark_ ? all.filter(p => App.stOf(p) === f0) : all, D = S.plans.filter(p => !p.saved && p.nodes.length), cardOf = p => { const f = info(p), g = goalOf(p), on = mark_?.has(p.id); return `<div class="uc${on ? ' on' : ''}" data-fc="${p.id}" role="button" tabindex="0" aria-pressed="${!!on}">${App.thumb(p)}<div><b>${esc(p.name)}</b><span class="phb">${_`Phase ${(p.ph ?? 0) + 1}`}</span>${p.saved ? `<button class="stb ${App.stOf(p)}" data-act="f-menu" data-v="${p.id}">${App.ST()[App.stOf(p)][0]}</button>` : ''}<small>${_`${f.real} machines, ${f.pc} % construites`}</small><span class="ing">${Object.entries(f.c.tot.make).slice(0, 3).map(([i, q]) => `<span>${icon(i)}${nf(q)}</span>`).join('') || (g ? `<span>${icon(g)}</span>` : '')}</span></div>${mark_ ? `<i class="uk">${on ? '✓' : ''}</i>` : `<button class="mo" data-act="f-menu" data-v="${p.id}" aria-label="${_`Options`}">⋯</button>`}</div>`; };
  pg.innerHTML = `<div class="bl">${viewSeg()}<h1>${mark_ ? _`${mark_.size} usines choisies` : _`Mes usines`}</h1><button class="gb" data-act="games">${esc(App.gname())}<span>${_`Changer de partie`}</span></button><p class="nt">${mark_ ? _`Touche les usines à réunir dans la vue d’ensemble.` : _`Touche une usine pour la regarder. Garde le doigt dessus pour la supprimer, la copier ou changer sa phase.`}</p>
  ${all.length && !mark_ ? `<div class="flt">${[['', _`Toutes`], ...Object.entries(App.ST()).map(([v, [l]]) => [v, l])].map(([v, l]) => `<button data-act="f-flt" data-v="${v}" class="${f0 === v ? 'on' : ''}">${l} <small>${v ? all.filter(p => App.stOf(p) === v).length : all.length}</small></button>`).join('')}</div>` : ''}
  ${all.length ? `<div class="bts" style="margin:12px 0">${mark_ ? `<button class="bt" data-act="f-all">${mark_.size === all.length ? _`Tout décocher` : _`Tout sélectionner`}</button><button class="bt" data-act="f-stop">${_`Annuler la sélection`}</button><button class="cta" data-act="f-map" ${mark_.size ? '' : 'disabled'}>${_`Voir ces usines ensemble`}</button>` : `<button class="bt" data-act="f-sel">${_`Choisir des usines`}</button><button class="cta" data-act="f-everything">${_`Voir toute ma base d’un coup`}</button>`}</div>` : ''}
  <div class="ucs">${L.map(cardOf).join('') || all.length && `<p class="nt">${_`Aucune usine dans cet état.`}</p>` || `<div class="emp"><b>${_`Aucune usine enregistrée`}</b><p>${_`Bâtis une usine, puis touche « Enregistrer » à côté du bouton « Bâtir pour moi ».`}</p><button class="cta" data-act="view" data-v="build">${_`Aller bâtir`}</button></div>`}</div>
  ${D.length && !mark_ ? `<h2>${_`Brouillons`}</h2><p class="nt">${_`Pas encore enregistrés. Ils ne comptent pas dans ta base.`}</p><div class="ucs">${D.map(cardOf).join('')}</div>` : ''}${mark_ ? '' : `<div class="wbx">${worldBars()}</div>`}</div>`;
  pg.querySelector('.bl').scrollTop = y;
}
const menu = id => { const p = S.plans.find(p => p.id === id); if (!p) return; open(p.name, `<div class="mb">${App.thumb(p)}</div>${p.saved ? `<h3>${_`Où en est cette usine dans le jeu ?`}</h3>${App.stPick('f-st', App.stOf(p), `data-p="${id}"`)}` : ''}<h3>${_`Phase du jeu`}</h3>${seg('f-ph', PHASES.map((_x, k) => [k, _`Phase ${k + 1}`]), p.ph ?? 0).replaceAll('data-act="f-ph"', `data-act="f-ph" data-p="${id}"`)}<div class="col">${p.saved ? '' : `<button class="bt wide" data-act="f-save" data-p="${id}">${_`Enregistrer dans Ma base`}</button>`}<button class="bt wide" data-act="f-copy" data-p="${id}">${_`Dupliquer`}</button><button class="bt wide del" data-act="f-del" data-p="${id}">${askDel === id ? _`Toucher encore pour supprimer pour de bon` : _`Supprimer cette usine`}</button></div>`, `<button class="bt" data-act="b-look" data-v="${id}">${_`Regarder`}</button><button class="cta" data-act="b-open" data-v="${id}">${_`Modifier cette usine`}</button>`, 'fmenu'); };
App.show.base = () => {
  if ((me.view || 'list') === 'list') return listView();
  B = seen().map(info); const taken = new Set(), S2 = slots(S.plans.length + 8); B.forEach(b => { if (b.p.b && taken.has('' + b.p.b)) delete b.p.b; if (b.p.b) taken.add('' + b.p.b); }); B.forEach(b => { if (!b.p.b) { b.p.b = S2.find(s => !taken.has('' + s)); taken.add('' + b.p.b); } });
  const use = B.reduce((s, b) => s + b.c.tot.use, 0), gen = B.reduce((s, b) => s + b.c.tot.gen, 0) + App.infraMW(), real = B.reduce((s, b) => s + b.real, 0), done = B.reduce((s, b) => s + b.done, 0), net = {}, m = made(), w = wanted(), n = nextOne(), cur = B.find(b => b.p.id === pick);
  for (const b of B) { for (const i in b.c.tot.make) net[i] = (net[i] || 0) + b.c.tot.make[i]; for (const i in b.c.tot.raw) if (!(i in RAW)) net[i] = (net[i] || 0) - b.c.tot.raw[i]; }
  const items = Object.entries(net).filter(([i, q]) => i !== 'Power' && Math.abs(q) > .01).sort((a, b) => a[1] - b[1]), y = $('#base .bp')?.scrollTop || 0;
  const side = cur ? `<div class="hd"><span class="pic">${icon(cur.out[0] || goalOf(cur.p) || 'IronPlate')}</span><div><h2>${esc(cur.p.name)}</h2><p>${_`Phase ${(cur.p.ph ?? 0) + 1}`} · ${_`${cur.real} machines, ${cur.pc} % construites`}</p></div><button class="x" data-act="b-pick" data-v="" aria-label="${_`Fermer`}">${X}</button></div><div class="bar" style="margin:10px 0"><i style="width:${cur.pc}%"></i></div><p class="nt">${_`Tu regardes seulement : ici, rien ne peut être modifié par accident.`}</p>
    <h3>${_`Produit par minute`}</h3><div class="mini">${Object.entries(cur.c.tot.make).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}</b> ${esc(name(i))}</span></span>`).join('')}${cur.c.tot.gen ? `<span>${icon('Power')}<span><b>${mw(cur.c.tot.gen)}</b> ${_`Courant`}</span></span>` : ''}${cur.c.tot.gen || cur.out.length ? '' : `<span>${_`Rien ne sort encore de cette usine.`}</span>`}</div><h3>${_`Consomme`}</h3><div class="mini">${Object.entries(cur.c.tot.raw).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}</b> ${esc(name(i))}</span></span>`).join('')}<span>${icon('Power')}<span><b>${mw(cur.c.tot.use)}</b> ${_`Courant`}</span></span></div>
    <button class="cta" data-act="b-open" data-v="${cur.p.id}" style="margin-top:14px">${_`Modifier cette usine`}</button><h3>${_`Où en est cette usine dans le jeu ?`}</h3>${App.stPick('b-st', App.stOf(cur.p), `data-p="${cur.p.id}"`)}`
    : `<h2>${_`Vue d’ensemble`}</h2><p class="nt">${_`Touche une usine pour la voir. Les machines pâles ne sont pas encore construites dans le jeu.`}</p>${me.show ? `<button class="bt wide" data-act="f-everything">${_`Seulement ${B.length} usines choisies. Tout afficher`}</button>` : ''}
    <div class="kp"><div><b>${B.length}</b><small>${_`usines`}</small></div><div><b>${real ? Math.round(done / real * 100) : 0} %</b><small>${_`construit`}</small></div><div class="${gen < use ? 'ko' : ''}"><b>${mw(gen - use)}</b><small>${_`courant restant`} ${inf('grid')}</small></div></div>${gen < use ? `<button class="bt wide" data-act="pw">${icon('Power')}${_`Bâtir une centrale`}</button>` : ''}
    <h3>${_`Phase ${S.prog.phase + 1} : pièces à produire`} ${inf('todo')}</h3><div class="bar"><i style="width:${w.length ? w.filter(i => m.has(i)).length / w.length * 100 : 0}%"></i></div><p class="nt">${_`${w.filter(i => m.has(i)).length} sur ${w.length}. Coche celles que tu fabriques déjà dans le jeu.`}</p>
    ${n ? `<button class="tip2" data-act="b-next" data-i="${n}"><span class="pic">${icon(n)}</span><span><small>${_`Prochaine usine conseillée`}</small><b>${esc(name(n))} · ${nf(App.rateOf(S.prog.phase, n))}${unit(n)}</b></span></button>` : ''}
    <button class="bt wide" data-act="inv">${_`Détailler pièce par pièce, avec mes bâtiments`}</button><div class="own">${w.map(i => `<button data-act="h-own" data-v="${i}" class="${m.has(i) ? 'on' : ''}" aria-pressed="${m.has(i)}" ${m.has(i) && !me.own[i] ? 'disabled' : ''}><span class="pic">${icon(i)}</span>${esc(name(i))}</button>`).join('')}</div>
    ${items.length ? `<h3>${_`Entre mes usines`} ${inf('net')}</h3><div class="mini">${items.map(([i, q]) => `<span class="${q < 0 ? 'ko' : ''}">${icon(i)}<span><b>${q > 0 ? '+' : '−'}${nf(Math.abs(q))}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : ''}
    ${B.length > 1 ? `<button class="bt wide${edit ? ' on' : ''}" data-act="b-edit">${edit ? _`Terminer le rangement` : _`Déplacer les usines sur la maquette`}</button>` : ''}${worldBars()}`;
  if (!$('#vils')) $('#base').innerHTML = `<svg id="vils"><g id="vil"></g></svg><div id="vsg"></div><aside class="bp"></aside>`;
  $('#vsg').innerHTML = viewSeg(); $('#base .bp').innerHTML = side; $('#base .bp').scrollTop = cur ? 0 : y; $('#base').classList.toggle('mv', edit); if (!fitted && $('#vils').clientWidth) { fitted = true; fitV(); } drawVillage();
};
{ // liste : toucher = regarder ou cocher, garder le doigt = menu
  let t, held = false, at; const pg = $('#base'), of = e => e.target.closest('[data-act]') ? null : e.target.closest('.uc');
  pg.addEventListener('pointerdown', e => { const f = of(e); held = false; clearTimeout(t); at = [e.clientX, e.clientY]; if (f && !mark_) t = setTimeout(() => { held = true; askDel = ''; navigator.vibrate?.(12); menu(f.dataset.fc); }, 480); });
  pg.addEventListener('pointermove', e => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 9) clearTimeout(t); });
  for (const n of ['pointerup', 'pointercancel']) pg.addEventListener(n, () => { clearTimeout(t); if (held) setTimeout(() => held = false, 350); });
  document.addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true); // le doigt qui se lève ne doit rien toucher
  pg.addEventListener('contextmenu', e => { if (of(e)) { e.preventDefault(); if (e.pointerType === 'mouse') { clearTimeout(t); askDel = ''; menu(of(e).dataset.fc); } } });
  const hit = f => { const id = f.dataset.fc; if (mark_) { mark_.has(id) ? mark_.delete(id) : mark_.add(id); return listView(); } A['b-look']({ v: id }); };
  pg.addEventListener('click', e => { const f = of(e); if (f && !held) hit(f); }); pg.addEventListener('keydown', e => { const f = of(e); if (f && e.key === 'Enter') hit(f); });
}
const setView = v => { me.view = v; mark_ = null; edit = false; if (v === 'list') $('#base').innerHTML = ''; else if (!$('#vils')) { $('#base').innerHTML = ''; fitted = false; } local(); };
Object.assign(A, {
  'b-view': d => { setView(d.v); pick = ''; if (S.view === 'base') App.show.base(); }, 'k-see': d => { shut(); setView('list'); go('base'); $('#base .bl').scrollTop = 0; const e = document.querySelector(`[data-fc="${d.v}"]`); e?.classList.add('new'); e?.scrollIntoView({ block: 'nearest' }); },
  'b-look': d => { shut(); const p = S.plans.find(p => p.id === d.v); if (!p.saved) { go('build'); return App.openPlan(p); } if (me.show && !me.show.includes(p.id)) me.show = null; setView('vil'); pick = p.id; App.show.base(); const [x, y] = iso(...p.b), s = $('#vils'); V.k = Math.min(1.3, s.clientWidth / 420, s.clientHeight / 260); V.x = x - s.clientWidth / V.k / 2; V.y = y - s.clientHeight / V.k / 2; look(); },
  'f-flt': d => { me.f = d.v; local(); listView(); }, 'f-st': d => { const p = S.plans.find(p => p.id === d.p); App.setSt(p, d.v); App.keep(p); if (p.id === S.cur) App.render(); menu(d.p); listView(); toast(`${p.name} : ${App.ST()[d.v][0].toLowerCase()}`); },
  'f-menu': d => { askDel = ''; menu(d.v); }, 'f-ph': d => { const p = S.plans.find(p => p.id === d.p); p.ph = +d.v; App.keep(p); menu(d.p); listView(); },
  'f-save': d => { const p = S.plans.find(p => p.id === d.p); p.saved = true; App.keep(p); shut(); App.render(); listView(); toast(_`Usine enregistrée`); },
  'f-copy': d => { const p = S.plans.find(p => p.id === d.p), q = { ...structuredClone(p), id: uid(), name: (p.name + ' ' + _`(copie)`).slice(0, 60) }; delete q.b; S.plans.unshift(q); App.keep(q); shut(); listView(); },
  'f-del': d => { if (askDel !== d.p) { askDel = d.p; return menu(d.p); } askDel = ''; A['p-kill'](d.p); shut(); listView(); toast(_`Usine supprimée`); },
  'f-sel': () => { mark_ = new Set(); listView(); }, 'f-stop': () => { mark_ = null; listView(); }, 'f-all': () => { const L = kept(); mark_ = new Set(mark_.size === L.length ? [] : L.map(p => p.id)); listView(); },
  'f-map': () => { const L = [...mark_]; me.show = L.length === kept().length ? null : L; fitted = false; setView('vil'); pick = ''; App.show.base(); }, 'f-everything': () => { me.show = null; fitted = false; setView('vil'); pick = ''; App.show.base(); },
});
addEventListener('resize', () => { if (S.view === 'base' && $('#vils')) { fitV(); look(); } });
{ // glisser et zoomer la maquette ; un simple toucher ne fait que montrer la fiche
  const pts = new Map(), pg = $('#base'); let mv = false, from, at = e => { const r = $('#vils').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const zoom = (k, x, y) => { const z = Math.max(.2, Math.min(2.5, V.k * k)); V.x += x / V.k - x / z; V.y += y / V.k - y / z; V.k = z; look(); };
  pg.addEventListener('pointerdown', e => { if (!e.target.closest('#vils')) return; $('#vils').setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) { mv = false; from = at(e); from.t = e.target.closest('.plot,.plus'); held = edit && from.t?.dataset.plot || null; } else { mv = true; held = null; } });
  pg.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const [x, y] = at(e); if (!mv && Math.hypot(x - from[0], y - from[1]) < 8) return; mv = true; if (pts.size === 2) { const o = [...pts].find(([i]) => i !== e.pointerId)[1]; V.x -= (x - p[0]) / 2 / V.k; V.y -= (y - p[1]) / 2 / V.k; zoom(Math.hypot(x - o[0], y - o[1]) / (Math.hypot(p[0] - o[0], p[1] - o[1]) || 1), (x + o[0]) / 2, (y + o[1]) / 2); } else if (held) { const g = [...document.querySelectorAll('.plot')].find(g => g.dataset.plot === held); g.style.transform = `translate(${(x - from[0]) / V.k}px,${(y - from[1]) / V.k}px)`; g.parentNode.append(g); } else { V.x -= (x - p[0]) / V.k; V.y -= (y - p[1]) / V.k; look(); } pts.set(e.pointerId, [x, y]); });
  const up = e => { if (!pts.delete(e.pointerId) || pts.size) return; if (held && mv && e.type === 'pointerup') { const [x, y] = at(e), X = (V.x + x / V.k) / (W / 2), Y = (V.y + y / V.k) / (H / 2), i = Math.max(0, Math.min(9, Math.round((X + Y) / 2))), j = Math.max(0, Math.min(9, Math.round((Y - X) / 2))), a = B.find(b => b.p.id === held).p, o = B.find(b => b.p.b[0] === i && b.p.b[1] === j)?.p; if (o) o.b = a.b; a.b = [i, j]; App.keep(a, o); held = null; return App.show.base(); } if (held && mv) return App.show.base(); if (mv || e.type !== 'pointerup') return; const t = from.t; if (t?.dataset.plus) return A['p-new'](); pick = t && pick !== t.dataset.plot ? t.dataset.plot : ''; App.show.base(); };
  pg.addEventListener('pointerup', up); pg.addEventListener('pointercancel', up); pg.addEventListener('wheel', e => { if (!e.target.closest('#vils')) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), ...at(e)); }, { passive: false });
  pg.addEventListener('keydown', e => { const t = e.target.closest?.('.plot,.plus'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (t.dataset.plus) A['p-new'](); else { pick = t.dataset.plot; App.show.base(); } } });
}
Object.assign(A, {
  'b-pick': d => { pick = d.v; App.show.base(); }, 'b-open': d => { pick = ''; go('build'); App.openPlan(S.plans.find(p => p.id === d.v)); }, 'b-edit': () => { edit = !edit; App.show.base(); if (edit) toast(_`Glisse une usine vers une autre case. Son contenu ne change pas.`); },
  'b-st': d => { const p = S.plans.find(p => p.id === d.p); App.setSt(p, d.v); App.keep(p); if (p.id === S.cur) App.render(); App.show.base(); },
  'b-next': d => { go('build'); newPlan(); A.sg({ i: d.i, q: App.rateOf(S.prog.phase, d.i) }); },
});
}
