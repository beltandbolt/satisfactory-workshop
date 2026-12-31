// Pages Modèles, Phases et Transport.
{
const { opts, inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, seg, stepper, found, craft, mine, toast, used, closed, shutR, lkc, lka, lit, lacks } = App;
const every = craft.filter(i => i !== 'DissolvedSilica' && i !== 'PortableMiner'); // jamais produits par une recette standard en usine
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) { if (memo.size > 400) memo.clear(); memo.set(k, f()); } return memo.get(k); };
const myAlts = App.base; // la recette de base partout ; une alternative se choisit usine par usine
const many = x => Object.values(x?.full.sol.recipes || {}).reduce((t, n) => t + Math.ceil(n - 1e-6), 0); // machines entières d'un plan de phase
const plan = (p, own, solo) => { const o = { solo, hours: PHASES.map((x, k) => S.prog.hours[k] || x.hours), margin: S.prog.margin / 100, paid: own && S.prog.limit && p === S.prog.phase ? new Set(S.prog.ms) : undefined, alts: myAlts(), ms: App.myMs() }; return once('p' + p + (solo ? 's' : '') + JSON.stringify([o.hours, o.margin, !!own, App.msKey()]), () => phasePlan(p, o)); };
const tierTxt = App.tierTxt = p => { const t = PHASES[p].tiers; return t.length > 1 ? _`Paliers ${t[0]}-${t.at(-1)}` : _`Palier ${t[0]}`; };
const head = App.head = (t, d) => `<header class="ph"><h1>${MARK()}${t}</h1><p>${d}</p></header>`;
// Bloc : numéro, titre, une ligne d'explication, contenu repliable. L'état plié est gardé.
const bx = App.bx = (id, n, t, d, body, extra = '') => { const shut = (S.me.fold ||= { gear: 1 })[id]; return `<section class="bx" data-bx="${id}"><header><button data-act="bx" data-v="${id}" aria-expanded="${!shut}"><i class="n">${n}</i><span><b>${t}</b><small>${d}</small></span><i class="ar">${shut ? '+' : '−'}</i></button>${extra}</header>${shut ? '' : `<div class="bb">${body}</div>`}</section>`; };
const sw = (act, on, t, d) => `<button class="sw${on ? ' on' : ''}" data-act="${act}"><span>${t}${d ? `<small>${d}</small>` : ''}</span></button>`;
App.show = {};
function draw(el, html) { el = $(el); const y = el.scrollTop; el.innerHTML = html; el.scrollTop = y; }

// ---- Modèles ----
App.LINES = LINES;
const DEPOT = [
  { IronPlate: 20, IronRod: 15, Cable: 15, Wire: 15, Cement: 15, IronPlateReinforced: 2 },
  { IronPlate: 20, IronRod: 15, Cable: 15, Cement: 30, IronPlateReinforced: 5, Rotor: 2, ModularFrame: 2, SteelPlate: 15, SteelPipe: 15 },
  { Cement: 30, SteelPlate: 15, SteelPlateReinforced: 4, ModularFrame: 2, Motor: 2, Cable: 15, Plastic: 10, Rubber: 10, CopperSheet: 10 },
  { Cement: 30, SteelPlateReinforced: 6, Motor: 5, ModularFrameHeavy: 1, Computer: 1, Plastic: 10, Rubber: 10, AluminumPlate: 15, AluminumCasing: 10, HighSpeedWire: 30 },
  { Cement: 45, Motor: 5, ModularFrameHeavy: 2, Computer: 2, AluminumPlate: 30, AluminumCasing: 15, ModularFrameFused: .5, ComputerSuper: .5, MotorLightweight: .5, CoolingSystem: 1, FicsiteMesh: 10 },
];
const POWER = () => [
  [_`Biomasse`, _`Le tout début : feuilles compressées en biocarburant`, 'GeneratorBiomass_Automated', { have: [['Leaves', 240]], only: true, gen: 'Gen_Biofuel' }],
  [_`Charbon, petit filon`, _`Ta première centrale automatique`, 'GeneratorCoal', { have: [['Coal', 60]], only: true, gen: 'Gen_Coal' }],
  [_`Charbon, gros filon`, _`Un filon pur en Mk.2, ou normal en Mk.3`, 'GeneratorCoal', { have: [['Coal', 240]], only: true, gen: 'Gen_Coal' }],
  [_`Carburant`, _`Raffine le pétrole et brûle tout`, 'GeneratorFuel', { have: [['LiquidOil', 240]], only: true, gen: 'Gen_LiquidFuel' }],
  [_`Turbocarburant`, _`Ajoute du soufre et du charbon au pétrole`, 'GeneratorFuel', { mode: 'rate', rate: 5000, gen: 'Gen_LiquidTurboFuel' }],
  [_`Carburant de fusée`, _`Beaucoup de courant avec peu de pétrole`, 'GeneratorFuel', { mode: 'rate', rate: 10000, gen: 'Gen_RocketFuel' }],
  [_`Carburant ionisé`, _`Le plus dense des carburants`, 'GeneratorFuel', { mode: 'rate', rate: 10000, gen: 'Gen_IonizedFuel' }],
  [_`Uranium, 1 centrale`, _`Les déchets vont en stockage`, 'GeneratorNuclear', { mode: 'rate', rate: 2500, gen: 'Gen_NuclearFuelRod' }],
  [_`Uranium, 10 centrales`, _`Pour alimenter toute la fin de partie`, 'GeneratorNuclear', { mode: 'rate', rate: 25000, gen: 'Gen_NuclearFuelRod' }],
  [_`Plutonium`, _`Brûle les déchets d’uranium recyclés`, 'GeneratorNuclear', { have: [['NuclearWaste', 100]], gen: 'Gen_PlutoniumFuelRod' }],
  [_`Ficsonium`, _`Élimine les derniers déchets`, 'GeneratorNuclear', { have: [['PlutoniumWaste', 10]], gen: 'Gen_FicsoniumFuelRod' }],
];
const usage_ = (p, i, full) => { const own = p === S.prog.phase && plan(p, true), x = plan(p), q = y => (y && (full ? y.full : y.base)?.use[i]) || 0; return q(own) > .01 ? q(own) : q(x); };
App.need = (p, i) => usage_(p, i, false);
const rateOf = (p, i) => { if (S.tpl.size === 3 && App.nut.plan(p)) return App.nut.rate(p, i); const z = S.tpl.size, u = usage_(p, i, !!z) * (z === 2 ? 2 : 1); return whole(i, Math.max(u, 1e-3)); };
// Le même besoin, sans l'arrondi à la machine : c'est lui qu'on compare à ce qui est déjà bâti.
App.aim = (p, i) => { const z = S.tpl.size, u = usage_(p, i, !!z) * (z === 2 ? 2 : 1), r = rateOf(p, i); return u > .01 && Math.abs(whole(i, u) - r) < 1e-6 ? u : r; };
// Tailles qui s'emboîtent : en partant des pièces finales, chaque pièce couvre ce que demandent les usines suivantes une fois arrondies à la machine. Les plaques suffisent ainsi à toutes les usines qui en prennent.
const LINE1 = new Set(LINES.flat());
const fitAll = p => { const own = p === S.prog.phase, x = plan(p, own), z = S.tpl.size, k = z === 2 ? 2 : 1; if (!x) return {}; return once('fit' + p + z + own + JSON.stringify([PHASES.map((y, h) => S.prog.hours[h] || y.hours), S.prog.margin, App.msKey(), S.prog.limit]), () => {
  const { sol, goals } = z ? x.full : x.base, out = {}, busy = new Set(), main = r => Object.keys(RATE[r].netOut)[0], R = Object.entries(sol.recipes), made = {}; for (const [r, v] of R) for (const i in RATE[r].netOut) made[i] = (made[i] || 0) + RATE[r].netOut[i] * v;
  const size = i => { if (i in out || busy.has(i)) return out[i] ?? (made[i] || 0) * k; busy.add(i); let q = (goals[i] || 0) * k; for (const [r, v] of R) if (i in RATE[r].netIn) { const m = main(r); q += RATE[r].netIn[i] * v * (made[m] > 1e-6 ? size(m) / made[m] : k); } busy.delete(i); return out[i] = LINE1.has(i) ? whole(i, q) : q; };
  for (const i in made) if (!(i in RAW)) size(i); return out;
}); };
App.fit = (p, i) => S.tpl.size > 2 ? rateOf(p, i) : LINE1.has(i) && fitAll(p)[i] || whole(i, Math.max(fitAll(p)[i] || 0, rateOf(p, i))); // une pièce hors des lignes habituelles (filtres…) s'arrondit aussi à la machine
// Qui consomme une pièce, au strict nécessaire : [[pièce fabriquée, débit]…] et ce qui reste en réserve
App.uses = (p, i) => { const x = plan(p, p === S.prog.phase)?.base; if (!x) return { L: [], free: 0 }; const o = {}; for (const r in x.sol.recipes) { const q = (RATE[r].netIn[i] || 0) * x.sol.recipes[r]; if (q > .05) { const k = Object.keys(RATE[r].netOut)[0]; o[k] = (o[k] || 0) + q; } } return { L: Object.entries(o).sort((a, b) => b[1] - a[1]), free: x.goals[i] || 0 }; };
const phaseGoals = (p, solo) => { if (S.tpl.size === 3 && App.nut.plan(p)) return App.nut.goals(p); const x = plan(p, p === S.prog.phase, solo), z = S.tpl.size, g = {}; if (!x) return g; for (const i in (z ? x.full : x.base).goals) g[i] = (z ? x.full : x.base).goals[i] * (z === 2 ? 2 : 1); return g; };
// ---- Centrales : par phase, avec ce que le joueur a sous la main ----
const powerNeed = App.powerNeed = p => { if (S.tpl.size === 3 && App.nut.plan(p)) return Math.ceil(App.nut.plan(p).mw / 50) * 50; const x = plan(p, p === S.prog.phase); if (!x) return 500; const g = phaseGoals(p), z = S.tpl.size, s = (z ? x.full : x.base).sol; return Math.ceil(once('w' + p + z + S.set.mk + S.set.belt + S.set.pipe + JSON.stringify(g), () => App.sizing({ ...s, recipes: Object.fromEntries(Object.entries(s.recipes).map(([k, v]) => [k, v * (z === 2 ? 2 : 1)])), raw: Object.fromEntries(Object.entries(s.raw).map(([k, v]) => [k, v * (z === 2 ? 2 : 1)])) }, g).t.use) * 1.1 / 50) * 50; };
App.infraMW = () => Object.entries(S.me.inf).reduce((s, [m, n]) => { const r = [...Object.values(RATE), RATE.Gen_Geo1].filter(r => r.gen && r.m === m); return s + (r.length ? n * Math.max(...r.map(x => x.out.Power)) : 0); }, 0);
const baseLack = App.lack = () => { let u = -App.infraMW(); for (const p of S.plans) if (p.saved) { const t = compute(p, S.set).tot; u += t.use - t.gen; } return u; };
const card = (pic, t, meta, d, data, cls = '') => `<button class="cd ${cls}" ${data}><span class="pic">${pic}</span><span><b>${t}</b>${meta ? `<em>${meta}</em>` : ''}${d ? `<small>${d}</small>` : ''}</span></button>`;
const setOf = p => { const L = locks(upTo(Math.max(...PHASES[p].tiers))); return { locked: L.locked, noRaw: L.noRaw }; };
// Résout avec ce que le joueur a vraiment coché (jalons, éléments, recherches, alternatives). Sinon, avec toute la phase, et on le signale.
const ownKey = () => S.prog.limit + App.msKey() + S.set.alts.join() + '|' + S.set.belt + S.set.pipe;
const mineFirst = (p, goals, extra = {}) => { const base = { goals, alts: myAlts(), ...extra }, a = S.prog.limit && p <= S.prog.phase ? solve({ ...base, ...App.lk() }) : null; if (a?.ok && (!extra.max || a.t > 1e-6)) return { s: a, full: { ...base, ...App.lk() } }; const b = solve({ ...base, ...setOf(p) }); return { s: b, shut: lacks(b).length > 0, full: { ...base, ...setOf(p) } }; };
function lineCard(p, i) {
  const q = S.tpl.size === 3 && App.nut.plan(p) ? App.nut.line(p, i) : App.fit(p, i), k = `l${p}${i}${q}${S.set.mk}` + ownKey(), z = once(k, () => { const g = { [i]: q }, { s, shut } = mineFirst(p, g); return s.ok ? { ...App.sizing(s, g), raw: s.raw, shut } : null; });
  return card(icon(i), esc(name(i)), `${nf(q)}${unit(i)}${closed(i) ? App.lkTag(i) : z?.shut ? ` <span class="tag no">${_`Il manque un déblocage`}</span>` : ''}`, z ? `${_`${nf(z.n)} machines`} · ${mw(z.t.use)}<span class="ing">${Object.entries(z.raw).map(([r, v]) => `<span>${icon(r)}${nf(v)}</span>`).join('')}</span>${S.tpl.size === 3 ? `<span class="nsh">${App.nut.tag(p, i, z.raw)}</span>` : ''}` : '', `data-act="t-line" data-i="${i}" data-q="${q}"`, closed(i) ? 'lkd' : '');
}
// Fiche encore verrouillée d'un modèle : elle reste lisible pour planifier, seul le bouton « Bâtir » est fermé.
const phShut = p => { const x = S.prog.limit && plan(p, p === S.prog.phase); return x && lacks(x.full.sol).length ? 'hot lkd' : 'hot'; };
const powShut = ([, , m, c]) => (c.gen ? [c.gen] : Object.keys(RATE).filter(r => RATE[r].gen && RATE[r].m === m)).every(shutR) || (c.have || []).some(h => closed(h[0])) ? 'lkd' : '';
App.show.models = () => {
  const T = S.tpl, tabs = [...PHASES.map((_x, p) => ['p' + p, _`Phase ${p + 1}`, tierTxt(p)]), ['power', _`Électricité`, _`De la biomasse au nucléaire`], ['raw', _`Un filon`, _`Que faire d’une ressource`], ['all', _`Toutes les pièces`, _`${every.length} modèles`]];
  let b = '';
  if (/^p\d/.test(T.tab)) {
    const p = +T.tab[1], z = p > 3 && T.size === 1 ? 0 : T.size; // rien après la dernière phase : aucune réserve à prévoir
    b = bx('m-size', '1', _`Taille des modèles`, _`Choisis combien prévoir`, `<div class="ctlr">${seg('t-size', [[0, _`Juste la phase`], ...(p < 4 ? [[1, _`Prévoir la suite`]] : []), [2, _`Grande, ×2`], ...(S.me.goal === 'nut' || T.size === 3 ? [[3, _`La planète`]] : [])], z)}</div>
    <p class="nt">${z === 3 ? _`Chaque filon de la carte à 100 %, avec les foreuses et les convoyeurs de la phase ${p + 1}. Les pièces trop demandées sont réparties entre plusieurs usines.` : z === 2 ? (p < 4 ? _`Le double de « Prévoir la suite » : les pièces de la phase ${p + 1} sont prêtes environ deux fois plus vite (${nf((S.prog.hours[p] || PHASES[p].hours) / 2)} h de production), avec la réserve pour la phase ${p + 2} doublée aussi. Exige deux fois plus de machines, de minerai et de courant.` : _`Le double de « Juste la phase » : les pièces de la phase ${p + 1} sont prêtes environ deux fois plus vite (${nf((S.prog.hours[p] || PHASES[p].hours) / 2)} h de production). Exige deux fois plus de machines, de minerai et de courant.`) : z === 0 ? _`Calculé pour fabriquer les pièces de la phase ${p + 1} en ${S.prog.hours[p] || PHASES[p].hours} h de production au plus, sans réserve.` : p < 4 ? _`Calculé pour fabriquer les pièces de la phase ${p + 1} en ${S.prog.hours[p] || PHASES[p].hours} h de production au plus, avec en réserve ${S.prog.margin} % de ce que la phase ${p + 2} ajoutera. Elle pourra commencer sans rien reconstruire.` : ''}</p>${z === 3 ? '' : `<p class="nt rule">${_`Règle appliquée : au moins une machine à 100 % de chaque pièce débloquée depuis la phase 1, en plus des livraisons. Rien n’est jamais démoli.`}</p>`}
    `, inf('size')) + bx('m-all', '2', _`Tout d’un coup`, _`Une usine complète, prête à bâtir`, `<div class="cds big">${card(icon('SpaceElevatorPart_' + [1, 2, 4, 6, 10][p]), _`Usine complète de la phase ${p + 1}`, '', _`Pièces d’ascenseur et tous les jalons, dans une seule usine`, `data-act="t-phase" data-p="${p}"`, phShut(p))}${card(mach('StorageContainerMk1'), _`Dépôt de construction`, '', _`De quoi bâtir sans jamais manquer de matériaux`, `data-act="t-depot" data-p="${p}"`, Object.keys(DEPOT[p]).some(closed) ? 'hot lkd' : 'hot')}${card(icon('Power'), T.size === 3 ? _`Centrale qui alimente tout` : _`Centrale électrique`, mw(powerNeed(p)), T.size === 3 ? _`Prise sur les mêmes filons, déjà déduite du plan` : _`De quoi alimenter l’usine complète de la phase`, `data-act="pw" data-p="${p}"`, 'hot')}</div>
    `) + bx('m-line', '3', _`Une ligne à la fois`, T.size === 3 ? _`Du minerai au broyeur. Ces lignes et leur centrale occupent la planète entière.` : _`Chaque ligne couvre tous les usages de la pièce pendant la phase.`, `<div class="cds">${(T.size === 3 && App.nut.plan(p) ? App.nut.lines(p) : LINES[p]).map(i => lineCard(p, i)).join('')}</div>`);
  } else if (T.tab === 'power') b = `<button class="cta" data-act="pw" style="margin-bottom:16px">${_`Composer votre centrale`}</button>` + bx('m-pow', '★', _`Centrales toutes prêtes`, _`De la biomasse au nucléaire`, `<div class="cds">${POWER().map(([n, d, m, c], k) => [powShut([n, d, m, c]), n, d, m, c, k]).sort((a, b) => !!a[0] - !!b[0]).map(([no, n, d, m, c, k]) => card(mach(m), n, c.mode ? mw(c.rate) : `${esc(name(c.have[0][0]))} ${c.have[0][1]}${unit(c.have[0][0])}`, d, `data-act="t-pow" data-k="${k}"`, no)).join('')}</div>`);
  else if (T.tab === 'raw') {
    const R = lit(Object.keys(RAW).filter(i => i !== 'Water'), i => 'i:' + i), r = T.raw && !closed(T.raw) ? T.raw : 'OreIron', q = T.q || 120, only = onlyFrom(r), also = [...new Set(Object.values(RATE).filter(x => !x.alt && !x.gen && x.m !== 'Packager' && !oreSwap(x) && (r in x.netIn || only.some(o => o in x.netIn))).flatMap(x => Object.keys(x.netOut)))].filter(i => !only.includes(i) && craft.includes(i));
    const out = (i, o) => once('r' + r + i + q + o, () => { const s = solve({ goals: { [i]: 1 }, max: true, have: { [r]: q }, only: o }); return s.ok ? s.t : 0; });
    const C = (l, o) => lit(l, i => 'i:' + i).map(i => [i, out(i, o)]).filter(x => x[1] > .005).map(([i, v]) => card(icon(i), esc(name(i)), `${nf(v)}${unit(i)}`, '', `data-act="t-raw" data-i="${i}" data-o="${+o}"` + lka('i:' + i), lkc('i:' + i))).join('');
    b = `<div class="rw">${R.map(i => `<button data-act="t-res" data-v="${i}" class="${i === r ? 'on' : lkc('i:' + i)}"${lka('i:' + i)}>${icon(i)}<span>${esc(name(i))}</span></button>`).join('')}</div>
    <div class="ctlr"><span>${_`Débit du filon`}</span>${seg('t-q', [60, 120, 240, 300, 480, 600].map(v => [v, v]), q)}</div>
    ${C(only, true) ? `<h2>${_`Avec cette ressource seulement`}</h2><div class="cds sm">${C(only, true)}</div>` : ''}${C(also, false) ? `<h2>${_`En ajoutant d’autres ressources`}</h2><div class="cds sm">${C(also, false)}</div>` : ''}`;
  } else b = `<input id="x-all" class="txt" type="search" placeholder="${_`Chercher en français ou en anglais`}" autocomplete="off" value="${esc(T.find || '')}"><div id="all">${all()}</div>`;
  draw('#models', head(_`Modèles d’usines`, _`Touche un modèle pour voir ce qu’il demande, ajuste les chiffres, puis bâtis-le.`) + `<div class="cols"><div class="tabs">${tabs.map(([k, l, d]) => `<button data-act="t-tab" data-v="${k}" class="${T.tab === k ? 'on' : S.prog.limit && /^p\d/.test(k) && +k[1] > S.prog.phase ? 'lkd' : ''}"><b>${l}</b><small>${d}</small></button>`).join('')}</div><div class="pane">${b}</div></div>`);
  $('#models .tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if ($('#x-all')) $('#x-all').oninput = e => { T.find = e.target.value; $('#all').innerHTML = all(); };
};
const all = () => Object.entries(CATS).map(([c, l]) => { const L = lit(found(every.filter(i => META[i][1] === c), S.tpl.find || ''), i => 'i:' + i); return L.length ? `<h2>${tr(l)}</h2><div class="cds sm">${L.map(i => card(icon(i), esc(name(i)), '', '', `data-act="t-line" data-i="${i}" data-q="${whole(i, 1e-3)}"` + lka('i:' + i), lkc('i:' + i))).join('')}</div>` : ''; }).join('') || `<p class="nt">${_`Aucune pièce de ce nom. Essaie un mot plus court.`}</p>`;
const load = c => App.setCalc({ mode: 'max', want: 'Power', have: [], alts: 'std', rec: {}, recW: '', hand: '', burn: false, only: false, gen: '', ...structuredClone(c) });
const re = () => { local(); App.show[S.view]?.(); };
Object.assign(A, {
  bx: d => { const f = S.me.fold ||= {}; f[d.v] = f[d.v] ? 0 : 1; re(); }, 'g-goal': d => { App.setGoal(d.v); re(); },
  't-tab': d => { S.tpl.tab = d.v; $('#models').scrollTop = 0; re(); }, 't-size': d => { S.tpl.size = +d.v; re(); }, 't-res': d => { S.tpl.raw = d.v; re(); }, 't-q': d => { S.tpl.q = +d.v; re(); },
  't-line': d => load({ mode: 'rate', want: d.i, rate: +d.q }), 't-pow': d => load(POWER()[d.k][3]), 't-raw': d => load({ have: [[S.tpl.raw || 'OreIron', S.tpl.q || 120]], want: d.i, only: d.o === '1' }),
  't-phase': d => phaseSheet(+d.p),
  't-depot': d => { const { s, full } = mineFirst(+d.p, DEPOT[d.p]); App.preview({ title: _`Dépôt de construction, phase ${+d.p + 1}`, text: _`Branche chaque sortie sur un conteneur ou un dépôt dimensionnel et sers-toi en passant.`, goals: DEPOT[d.p], s, full }); },
});
// Usine de phase : la fenêtre commune s'en charge ; ici, seulement ce qu'il faut produire et avec quels déblocages
App.phaseReq = (p, solo) => { const goals = phaseGoals(p, solo); return { goals, full: mineFirst(p, goals).full }; };
const phaseSheet = p => { App.setKind('phase', { ph: p }); App.setCalc({}); };

// ---- Phases ----
// Recherches du M.A.M. sans lesquelles les livraisons des phases d'avant étaient impossibles (recettes de base). Rien d'autre n'est coché d'office.
const mamNeed = App.mamNeed = p => once('mam' + p, () => { const L = locks(new Set(Object.keys(MS))), used = new Set(); for (let q = 0; q < p; q++) for (const i in PHASES[q].need) { const s = solve({ goals: { [i]: 1 }, locked: L.locked }); if (s.ok) Object.keys(s.recipes).forEach(r => used.add(r)); } return Object.values(MS).filter(m => m.kind === 'r' && m.rec.some(r => used.has(r) && OPENS['r:' + r].every(id => MS[id].kind === 'r'))).map(m => m.id); });
// Les anciennes versions cochaient aussi des recherches « courantes » : on les retire une seule fois.
const OLDMAM = ['Research_Caterium_1', 'Research_Caterium_2', 'Research_Caterium_4_1', 'Research_Caterium_5', 'Research_Quartz_1_1', 'Research_Quartz_1_2', 'Research_Quartz_2', 'Research_Mycelia_1', 'Research_Alien_ActiveSAM', 'Research_Alien_SAMFluctuator'];
App.fixMam = () => { const G = S.prog; if (G.mam2) return; G.mam2 = 1; if (G.phase >= 2) { const k = mamNeed(G.phase); G.ms = G.ms.filter(i => !OLDMAM.includes(i) || k.includes(i)); } G.auto = mamNeed(G.phase); local(); };
App.fixMam();
const msIcon = m => !m.rec.length && !m.bld.length && m.kind === 'r' ? icon(Object.keys(m.cost)[0]) : m.rec[0] ? icon(Object.keys(RATE[m.rec[0]]?.netOut || {})[0] || 'Power') : m.bld.some(b => /Gen/.test(b)) ? icon('Power') : m.bld[0] && /^(Smelter|Foundry|Constructor|Assembler|Manufacturer|Oil|Packager|Blender|Hadron|Converter|Quantum|Miner|Water|Fracking)/.test(m.bld[0]) ? mach(m.bld[0]) : mach({ ConveyorBelt: 'Belt', TruckStatio: 'truck', Locomotive: 'train', DroneStatio: 'drone' }[m.bld[0]?.replace(/Mk\d$|n$/, '')] || 'Belt');
// Tout ce qu'un jalon débloque et que l'app connaît : [image, nom]
App.giveL = m => { // [image, nom, clés de déblocage]
  const L = [], put = (p, t, k) => { const e = L.find(x => x[1] === t); if (e) e[2].push(k); else L.push([p, t, [k]]); };
  for (const b of m.bld) { const n = b.match(/Mk?(\d)$/i)?.[1], k = 'b:' + b; if (/^ConveyorBelt/.test(b)) put(mach('Belt'), `${_`Convoyeur`} Mk.${n}`, k); else if (/^Pipeline/.test(b)) put(mach('Belt'), `${_`Tuyau`} Mk.${/K2$/.test(b) ? 2 : 1}`, k); else if (b === 'GeneratorGeoThermal') put(icon('Power'), tr('Geothermal Generator'), k); else if (MACH[b]) put(mach(b), esc(mname(b)), k); if (b === 'TruckStation') put(mach('truck'), _`Tracteur`, 'x:tractor'); }
  for (const r of m.rec) if (RATE[r] && !r.startsWith('Unpack') && !oreSwap(RATE[r])) { const i = Object.keys(RATE[r].netOut)[0]; put(icon(i), esc(name(i)), 'r:' + r); }
  return L;
};
const gives = m => App.giveL(m).map(e => e[1]).join(', ');
App.msOf = p => Object.values(MS).filter(m => (m.rec.length || m.bld.length) && m.kind !== 'r' && PHASES[p].tiers.includes(m.tier) && m.kind === (m.tier ? 'm' : 't'));
App.msIcon = m => msIcon(m); App.gearUp = () => gearUp();
App.msBtn = (m, act) => { const on = S.prog.ms.includes(m.id), g = gives(m); return `<button class="ck${on ? ' on' : ''}" data-act="${act}" data-v="${m.id}" aria-pressed="${on}"><span class="pic">${msIcon(m)}</span><span><b>${esc(tr(m.en))}</b>${g ? `<small>${g}</small>` : ''}</span></button>`; };
const gearUp = () => Object.assign(S.set, gearOf(App.myMs()));
App.show.progress = () => {
  const G = S.prog, p = G.phase, x = plan(p, true), ms = new Set(G.ms), hours = G.hours[p] || PHASES[p].hours, nm = many(x), nmin = x ? once('low' + p + JSON.stringify([S.prog.margin, App.msKey()]), () => many(phasePlan(p, { hours: PHASES.map((y, k) => k === p ? 500 : S.prog.hours[k] || y.hours), margin: S.prog.margin / 100, paid: S.prog.limit ? ms : undefined, alts: myAlts(), ms: App.myMs() }))) : 0, real = x ? Math.max(...Object.entries(PHASES[p].need).map(([i, q]) => q / (x.full.goals[i] || 1e9) / 60)) : 0;
  const M = Object.values(MS).filter(m => m.rec.length || m.bld.length), grp = (k, t, l) => `<details data-g="${k}" ${openG.has(k) ? 'open' : ''}><summary><b>${t}</b><small>${l.filter(m => ms.has(m.id)).length} / ${l.length}</small></summary><div class="bts"><button class="bt" data-act="g-all" data-v="${k}" data-on="1">${_`Tout cocher`}</button><button class="bt" data-act="g-all" data-v="${k}" data-on="0">${_`Tout décocher`}</button></div><div class="inv">${App.msRows(l)}</div></details>`;
  let f = `<p class="nt">${_`Impossible de calculer cette phase.`}</p>`;
  if (x) {
    const R = Object.entries(x.raw).sort((a, b) => Math.max(b[1].next, b[1].now + b[1].keep) - Math.max(a[1].next, a[1].now + a[1].keep)), top = Math.max(...R.map(([, r]) => Math.max(r.next, r.now + r.keep)));
    const jump = R.filter(([, r]) => r.next > r.now * 1.3 && r.next > 20 && r.now > 1).sort((a, b) => b[1].next / b[1].now - a[1].next / a[1].now).slice(0, 2), fresh = R.filter(([, r]) => r.now < 1 && r.next > 5).map(([i]) => i);
    f = `${jump.length || fresh.length ? bx('soon', '!', _`Attention pour la suite`, _`Ce que la phase ${p + 2} va changer`, `<div class="alert">${jump.map(([i, r]) => `<p>${_`La phase ${p + 2} demandera ${`<b>×${nf(r.next / r.now)}</b>`} plus de ${low(i)} : ${nf(r.now)} aujourd’hui, ${nf(r.next)} ensuite.`}</p>`).join('')}${fresh.length ? `<p>${_`Nouvelles ressources à repérer sur la carte : ${fresh.map(low).join(', ')}.`}</p>` : ''}</div>`) : ''}
    ${bx('raw', '6', _`Minerais à prévoir`, _`Par minute, toutes usines réunies`, `
    <div class="key"><span class="k1">${_`Phase ${p + 1}`}</span><span class="k2">${_`Réserve conseillée`}</span>${p < 4 ? `<span class="k3">${_`Phase ${p + 2} entière`}</span>` : ''}</div>
    <div class="fc">${R.map(([i, r]) => `<div class="${closed(i) ? 'dim' : ''}">${icon(i)}<span class="nm"><b>${esc(name(i))}</b><small>${_`Prévois ${nf(r.now + r.keep)}${unit(i)}`}</small></span><span class="br"><i class="k1" style="width:${r.now / top * 100}%"></i><i class="k2" style="width:${r.keep / top * 100}%"></i>${r.next ? `<u style="left:${Math.min(99, r.next / top * 100)}%"></u>` : ''}</span></div>`).join('')}</div>
    <p class="nt">${_`Limite choisie : on prévoit une seule phase d’avance, et seulement les pièces que tu sais déjà fabriquer. Le reste devient une réserve sur tes filons.`}</p>
`)}
    ${bx('use', '7', _`Combien produire de chaque pièce`, _`Touche une pièce pour bâtir sa ligne`, `<p class="nt">${_`Débit total de la phase, réserve comprise.`}</p>
    <div class="mini tap">${Object.keys(x.full.use).map(i => [i, App.fit(p, i)]).filter(([i, q]) => !(i in RAW) && i !== 'Power' && q > .05 && !NATURE.includes(i)).sort((a, b) => closed(a[0]) - closed(b[0]) || b[1] - a[1]).map(([i, q]) => `<button data-act="t-line" data-i="${i}" data-q="${q}" class="${lkc('i:' + i)}"${lka('i:' + i)}>${icon(i)}<span><b>${nf(q)}${unit(i)}</b> ${esc(name(i))}</span></button>`).join('')}</div>`)}`;
  }
  const own = Object.keys(S.me.own), cur = M.filter(m => m.kind !== 'r' && PHASES[p].tiers.includes(m.tier)), nx = App.next?.(), aft = App.after?.(), fac = App.byDone?.() || {}, all_ = [...new Set([...own, ...Object.keys(fac)])], goal = App.goals();
  const tile = (k, v, b) => `<div><small>${k}</small><b>${v}</b>${b || ''}</div>`;
  draw('#progress', head(_`Ma progression`, _`Dis où tu en es : l’app adapte les recettes, l’équipement et la taille des usines.`) + `
  <div class="sum">${G.cre ? tile(_`Phase en cours`, _`Créatif`, `<small>${_`Sans contrainte de phase`}</small>`) : tile(_`Phase en cours`, _`Phase ${p + 1}`, `<small>${tierTxt(p)}</small>`)}${!G.limit ? tile(_`Jalons débloqués`, _`Tous`) : tile(_`Jalons débloqués`, `${cur.filter(m => ms.has(m.id)).length} / ${cur.length}`, `<span class="bar"><i style="width:${cur.length ? cur.filter(m => ms.has(m.id)).length / cur.length * 100 : 0}%"></i></span>`)}${tile(_`Pièces que je produis`, all_.length, `<small>${all_.length ? all_.slice(-3).map(i => esc(name(i))).join(', ') : _`Rien de coché`}</small>`)}${nx ? `<button data-act="b-next" data-i="${nx.i}"><small>${_`Prochaine usine conseillée`}</small><b>${icon(nx.i)}${esc(nx.i === 'Power' ? _`Centrale électrique` : name(nx.i))}</b><small>${nx.i === 'Power' ? mw(nx.q) : nf(nx.q) + unit(nx.i)} · ${_`Toucher pour bâtir`}</small></button>` : aft ? `<button data-act="g-see" data-m="${aft[2] || ''}"><small>${_`Prochaine étape`}</small><b>${esc(aft[0])}</b><small>${esc(aft[1])}</small></button>` : ''}${App.nut.tile()}</div>${App.nut.box()}
  ${bx('phase', '1', _`Où j’en suis`, _`Choisis ta phase et ton but`, `<div class="phs">${PHASES.map((_x, k) => `<button data-act="g-phase" data-v="${k}" class="${G.cre ? '' : k === p ? 'on' : k < p ? 'past' : ''}"><b>${_`Phase ${k + 1}`}</b><small>${tierTxt(k)}</small></button>`).join('')}<button data-act="g-cre" class="${G.cre ? 'on' : ''}"><b>${_`Créatif`}</b><small>${_`Tout débloqué`}</small></button></div><h3>${_`Mon but`}</h3><div class="gos">${goal.map(([v, t, d]) => `<button data-act="g-goal" data-v="${v}" class="${(S.me.goal || 'phase') === v ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>`)}
  <div class="duo"><div>
  ${!G.limit ? bx('open', '2', _`Ce que j’ai débloqué`, _`Tout`, `<p class="nt" style="margin-top:0">${G.cre ? _`Mode créatif : toutes les recettes sont débloquées. Pour déclarer vos déblocages, choisissez une phase.` : _`Avec le but « Juste calculer des ratios », toutes les recettes sont débloquées. Pour déclarer vos déblocages, choisissez un autre but.`}</p><button class="li go" data-act="alts"><div><b>${_`Recettes alternatives (disques durs)`}</b><small>${_`Choisir celles que les calculs emploient d’office`}</small></div><em>›</em></button>`) : bx('open', '2', _`Ce que j’ai débloqué`, _`Coche tes jalons du HUB`, `
  ${PHASES[p].tiers.map(t => { const l = M.filter(m => m.kind === (t ? 'm' : 't') && m.tier === t); return !l.length ? '' : `<h3>${t ? _`Palier ${t}` : _`Démarrage du HUB`}</h3><div class="inv">${App.msRows(l)}</div>`; }).join('')}
  <div class="flds">${p ? grp('old', _`Paliers précédents`, M.filter(m => m.kind !== 'r' && m.tier < PHASES[p].tiers[0])) : ''}</div>
  <h3>${_`Recherches du M.A.M.`}</h3>${App.mamUI()}
  <button class="li go" data-act="alts"><div><b>${_`Recettes alternatives (disques durs)`}</b><small>${_`${mine().size} débloquées sur ${Object.values(RATE).filter(r => r.alt).length}`}</small></div><em>›</em></button>`, inf('mam'))}
  ${bx('own', '3', _`Ce que je produis déjà`, _`Pour ne plus te le proposer`, `${own.length ? `<div class="mini">${own.map(i => `<span>${icon(i)}<span>${S.me.qty[i] ? `<b>${nf(S.me.qty[i])}${unit(i)}</b> ` : ''}${esc(name(i))}</span></span>`).join('')}</div>` : Object.keys(fac).length ? '' : `<p class="nt">${_`Rien de coché pour l’instant.`}</p>`}${Object.keys(fac).length ? `<p class="nt">${_`Vos usines terminées, comptées d’office :`}</p><div class="mini">${Object.entries(fac).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}${unit(i)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : ''}<button class="bt wide" data-act="inv">${_`Cocher les pièces que je produis`}</button>`)}
  ${bx('gear', '4', _`Mon équipement`, `${_`Convoyeur`} Mk.${S.set.belt + 1} · ${_`Tuyau`} Mk.${S.set.pipe + 1} · ${_`Foreuse`} Mk.${S.set.mk}`, `<p class="nt">${_`Réglé d’après tes paliers. Tu peux le changer.`}</p>${App.gear()}`)}
  </div><div>
  ${bx('plan', '5', p < 4 ? _`Prévoir la phase ${p + 1} et le début de la phase ${p + 2}` : _`Prévoir la phase ${p + 1}`, _`Règle le rythme, puis bâtis`, `<div class="ctl"><label for="x-h">${_`Durée de production (heures)`} ${inf('hours')}${stepper('x-h', plain(hours), _`Heures`)}<small class="hrs">${nm ? `<b>${_`Environ ${nf(nm)} machines à bâtir.`}</b> ${_`Une fois l’usine en marche, les pièces de la phase sont prêtes en ${nf(Math.round(real * 10) / 10)} h.`} ${nm <= nmin * 1.01 ? _`C’est la taille minimale, avec une machine de chaque pièce débloquée : plus d’heures ne la réduit pas.` : _`Moins d’heures = plus de machines.`}` : _`Une fois l’usine bâtie, sans compter la construction.`}</small></label>${p < 4 ? `<div class="fld">${_`Réserve pour la phase suivante`} ${inf('margin')}${seg('g-mar', [[0, _`Aucune`], ...[25, 50, 100].map(v => [v, App.pcs(v)])], G.margin)}</div>` : ''}</div>${x ? `<button class="cta${lacks(x.full.sol).length ? ' lkd' : ''}" data-act="g-build" style="margin:12px 0 0">${_`Bâtir l’usine de la phase ${p + 1}`}</button>` : ''}`)}
  ${f}</div></div>`);
};
const openG = new Set();
$('#progress').addEventListener('toggle', e => { const k = e.target.dataset?.g; if (k) e.target.open ? openG.add(k) : openG.delete(k); }, true);
const group = k => Object.values(MS).filter(m => k === 'mam' ? m.kind === 'r' : m.kind !== 'r' && m.tier < PHASES[S.prog.phase].tiers[0]).map(m => m.id);
Object.assign(A, {
  'g-phase': d => {
    const G = S.prog, p = +d.v, T = PHASES[p].tiers, free = S.me.goal === 'free', had = new Set([...G.ms, ...(G.mem || [])].filter(i => !(G.auto || []).includes(i))), need = mamNeed(p); if (p === G.phase && !G.cre && (G.limit || free && S.me.done)) return; // mem : coches mises de côté par un changement de phase
    G.ms = Object.values(MS).filter(m => m.kind === 'r' ? had.has(m.id) || need.includes(m.id) : m.kind === 't' || m.tier < T[0] || T.includes(m.tier) && had.has(m.id)).map(m => m.id);
    G.auto = need.filter(i => !had.has(i)); G.mam2 = 1; G.mem = [...had].filter(i => !G.ms.includes(i)); G.phase = p; G.cre = false; G.limit = !free; S.tpl.tab = 'p' + p; gearUp(); App.dock(); re(); toast(free ? _`Phase ${p + 1}` : p ? _`Paliers précédents cochés. Ajuste ceux de la phase ${p + 1}.` : _`Coche ce que tu as débloqué.`);
  },
  'g-cre': () => { const G = S.prog; if (G.cre) return; G.cre = true; G.phase = 4; G.limit = false; S.tpl.tab = 'p0'; gearUp(); App.dock(); re(); toast(_`Mode créatif : tout est débloqué.`); },
  'g-ms': d => { const a = S.prog.ms, k = a.indexOf(d.v); k < 0 ? a.push(d.v) : a.splice(k, 1); App.clearOff([d.v]); App.prune(); gearUp(); App.dock(); re(); },
  'g-all': d => { const g = group(d.v), s = new Set(S.prog.ms); g.forEach(i => +d.on ? s.add(i) : s.delete(i)); S.prog.ms = [...s]; App.clearOff(g); App.prune(); gearUp(); App.dock(); re(); },
  'g-mar': d => { S.prog.margin = +d.v; re(); }, 'g-build': () => phaseSheet(S.prog.phase),
  alts: () => { const from = $('#sheet').dataset.t === 'calc'; altSheet(from); }, 'a-tog': (d, b) => { const a = S.set.alts, k = a.indexOf(d.v); if (S.prog.limit) App.learn([d.v], !mine().has(d.v)); else k < 0 ? a.push(d.v) : a.splice(k, 1); const on = S.prog.limit ? mine().has(d.v) : a.includes(d.v); b.classList.toggle('on', on); b.classList.toggle('dim', S.prog.limit && !on); local(); if (S.view === 'progress') App.show.progress(); },
  'a-flt': d => { altF = d.v; altSheet(); },
  'a-all': () => { S.set.alts = Object.values(RATE).filter(r => r.alt).map(r => r.id); re2(); }, 'a-none': () => { S.set.alts = []; re2(); },
});
// Apprend (ou oublie) des recettes : par la recherche du M.A.M. si c'est elle qui les donne, sinon comme recette de disque dur.
App.learn = (L, on) => { L = L.flatMap(r => [r, ...Object.keys(DRIVE).filter(x => DRIVE[x] === r)]); for (const r of L) { const a = S.set.alts, k = a.indexOf(r), m = r in DRIVE ? null : (OPENS['r:' + r] || []).find(id => MS[id].kind === 'r'); if (!on && k >= 0) a.splice(k, 1); if (!m) { if (on && k < 0) a.push(r); continue; } if (mine().has(r) !== on) A['iv-g']({ v: m, k: App.giveL(MS[m]).findIndex(e => e[2].includes('r:' + r)), quiet: 1 }); } App.dock(); };
const re2 = () => { local(); altSheet(); if (S.view !== 'build') App.show[S.view](); };
// Une recette de disque dur peut-elle sortir maintenant ?
const needsOf = r => typeof DRIVE[r] === 'string' ? needsOf(DRIVE[r]) : DRIVE[r] || [], canFind = r => r in DRIVE && needsOf(r).every(id => S.prog.ms.includes(id));
let altF = '';
const src = App.srcOf = r => !(r.id in DRIVE) ? _`Recherche du M.A.M.` : typeof DRIVE[r.id] === 'string' ? _`Offerte avec ${esc(RATE[DRIVE[r.id]].name)}` : _`Disque dur` + (needsOf(r.id).length ? ` · ${_`après : ${needsOf(r.id).map(id => esc(tr(MS[id].en))).join(', ')}`}` : '');
function altSheet() {
  const L = Object.values(RATE).filter(r => r.alt).sort((a, b) => name(Object.keys(a.out)[0]).localeCompare(name(Object.keys(b.out)[0]))), open = !S.prog.limit, own = open ? new Set(S.set.alts) : mine(), got = S.map.got?.hardDrive?.length || 0;
  const F = { '': () => 1, find: r => !own.has(r.id) && canFind(r.id), own: r => own.has(r.id) }, shown = L.filter(F[open && altF === 'find' ? (altF = '') : altF]);
  App.open(_`Recettes alternatives`, `${open ? `<p class="nt">${_`Toutes sont débloquées. La recette de base reste celle d’office ; celles que vous cochez sont proposées dans le calculateur.`}</p>` : ''}<div class="hbx crx"><span class="pic">${icon('hardDrive')}</span><div><b>${_`${FINDS.hardDrive.length} disques durs, dans les carcasses de vaisseaux`}</b><p>${_`Une analyse au M.A.M. propose deux recettes au hasard, parmi celles dont les conditions sont remplies.`}${got ? ' ' + _`Récupérés : ${got}.` : ''}</p>${S.me.map === 0 ? '' : `<button class="bt" data-act="m-crash">${_`Voir les carcasses sur la carte`}</button>`}</div></div>
  <div class="flt">${[['', _`Toutes`], ...(open ? [] : [['find', _`Trouvables maintenant`]]), ['own', open ? _`Cochées` : _`Débloquées`]].map(([v, l]) => `<button data-act="a-flt" data-v="${v}" class="${altF === v ? 'on' : ''}">${l} <small>${L.filter(F[v]).length}</small></button>`).join('')}</div>
  <div class="srch"><input id="q-alt" type="search" placeholder="${_`Chercher une recette`}" autocomplete="off"></div>${altF ? '' : `<div class="bts" style="margin:0 0 6px"><button class="bt" data-act="a-all">${_`Tout cocher`}</button><button class="bt" data-act="a-none">${_`Tout décocher`}</button></div>`}<div id="g-alt">${shown.map(r => { const i = Object.keys(r.out)[0], io = Object.entries(r.netIn).map(([x, q]) => `${icon(x)}${nf(q)}`).join(' '); return `<button class="sw alt${own.has(r.id) ? ' on' : open ? '' : ' dim'}" data-act="a-tog" data-v="${r.id}" data-q="${esc(App.norm(r.name + ' ' + META[i][0] + ' ' + ITEMS[i][0] + ' ' + name(i)))}"><span class="pic">${icon(i)}</span><span>${esc(r.name)}${!open && !own.has(r.id) && canFind(r.id) ? ` <span class="tag">${_`Trouvable`}</span>` : ''}<small>${esc(name(i))} · ${src(r)}</small><small class="ing">${io} → ${icon(i)}${nf(r.netOut[i])}</small></span></button>`; }).join('') || `<p class="nt">${_`Aucune recette dans cette liste.`}</p>`}</div>`);
  $('#q-alt').oninput = e => { const q = App.norm(e.target.value); document.querySelectorAll('#g-alt .sw').forEach(b => b.hidden = !b.dataset.q.includes(q)); };
}

// ---- Transport ----
const clock = m => { const s = Math.round(m * 60); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ' ' + s % 60 + ' s' : ''}`; };
function haulCards() {
  const T = S.tr, fl = fluid(T.item), own = T.own && BELTS[T.own.belt] && PIPES[T.own.pipe] ? T.own : S.set, line = fl ? PIPES[own.pipe] : BELTS[own.belt], opened = S.prog.limit ? locks(App.myMs()).has : () => true;
  const names = { train: _`Train`, truck: _`Camion`, tractor: _`Tracteur`, drone: _`Drone` }, need = { train: 'Locomotive', truck: 'Truck', tractor: 'TruckStation', drone: 'DroneStation' };
  const N = Math.ceil(T.rate / line - 1e-3), belt = `<article class="tc"><header>${mach('Belt')}<div><h2>${fl ? _`Tuyau` : _`Convoyeur`}</h2><p>${_`Aucun trajet à gérer`}</p></div></header><p class="n"><b>${N}</b> ${fl ? _`tuyau(x) Mk.${own.pipe + 1}` : _`convoyeur(s) Mk.${own.belt + 1}`}</p>${own === S.set ? '' : `<p>${_`Calculé avec l’équipement d’origine de « ${esc(own.of || '')} ».`}</p>`}${T.by === 'dist' ? `<p>${_`Environ ${nf(T.m * N)} m à construire.`}</p>` : ''}</article>`;
  return ['train', 'truck', 'tractor', 'drone'].map(v => {
    const rt = T.by === 'time' ? T.rt : estimate(v, T.m), h = haul(v, { item: T.item, rate: T.rate, rt, line }), u = fl ? ' m³' : '';
    const top = `<article class="tc${opened('b:' + need[v]) ? '' : ' lkd'}"><header>${mach(v)}<div><h2>${names[v]}</h2><p>${_`Aller-retour : ${clock(rt)}`}${opened('b:' + need[v]) ? '' : ` · ${_`pas débloqué`}`}</p></div></header>`;
    if (!h) return top + `<p>${loadOf(v, T.item) ? _`Trajet trop court ou débit trop élevé pour ce véhicule.` : _`Ne transporte pas de fluide en vrac. Conditionne-le d’abord.`}</p></article>`;
    const why = _`Pendant ${clock(rt)}, ${nf(h.buffer)}${u} s’accumulent. ${v === 'train' ? _`Un wagon` : _`Un voyage`} en prend ${nf(h.cap)}${u}.`;
    if (v === 'train') return top + `<p class="n"><b>${h.wagons}</b> ${_`wagon(s)`}${h.trains > 1 ? ` × <b>${h.trains}</b> ${_`trains`}` : ''}</p><p>${why}${h.theory < h.wagons * h.trains ? ' ' + _`Sans compter le trajet, on aurait cru que ${h.theory} suffisait.` : ''}</p>${h.byLine ? `<p class="wr">${_`C’est la vitesse de chargement des quais qui limite, pas la place dans les wagons.`}</p>` : ''}<ul><li>${_`${h.locos} locomotive(s), une par tranche de 4 wagons`}</li><li>${_`${h.stations} gares et ${h.platforms} quais de fret`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
    if (v === 'drone') return top + `<p class="n"><b>${h.units}</b> ${_`drone(s)`}</p><p>${why}</p><ul><li>${_`${h.ports} ports, un drone par paire`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
    return top + `<p class="n"><b>${h.units}</b> ${v === 'truck' ? _`camion(s)` : _`tracteur(s)`}</p><p>${why}</p><ul><li>${_`${h.stations} gares routières au total`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
  }).join('') + belt;
}
// Fiche d'une gare posée dans l'usine : véhicule, trajet, et ce qu'il faut bâtir. Mêmes calculs et mêmes phrases que cette page.
App.hopBox = (n, h) => {
  const v = n.via, fl = fluid(n.item), u = fl ? ' m³' : '', L = STOPS[h.b].v, one = (b, k, s = '') => `<span>${mach(b)}<span><b>×${nf(k)}</b> ${esc(mname(b))}${s ? `<small>${s}</small>` : ''}</span></span>`;
  const why = h.bad ? _`Trajet trop court ou débit trop élevé pour ce véhicule.` : _`Pendant ${clock(n.rt)}, ${nf(h.buffer)}${u} s’accumulent. ${v === 'train' ? _`Un wagon` : _`Un voyage`} en prend ${nf(h.cap)}${u}.` + (h.trains > 1 ? ' ' + _`Il faut ${h.trains} trains de ${h.wagons} wagons.` : '') + (h.byLine ? ' ' + _`C’est la vitesse de chargement des quais qui limite, pas la place dans les wagons.` : v !== 'train' && v !== 'drone' && h.k > 1 ? ' ' + _`Une gare n’a que deux branchements, limités à ${nf(h.line)}${unit(n.item)} chacun.` : '');
  return `${L.length > 1 ? `<div class="fld" style="margin-top:10px">${_`Véhicule`}${seg('via', L.map(x => [x, x === 'truck' ? _`Camion` : _`Tracteur`]), v, x => x === 'truck' ? 'b:Truck' : STOPS[h.b].ref)}</div>` : ''}<label class="fld" for="f-rt" style="margin-top:10px">${_`Aller-retour complet, arrêts compris (minutes)`} ${App.inf('rt')}${stepper('f-rt', plain(n.rt), _`Minutes`)}</label>
  <div class="hop"><h3>${_`À bâtir ici`}</h3><div class="mini">${one(h.b, h.k)}${v === 'train' ? one(HALT, 1, _`Une par usine, pour tous ses quais` + ' · ' + mw(HALTMW)) : ''}</div>${h.veh.length ? `<h3>${_`Pour tout le trajet`}</h3><div class="mini">${h.veh.map(([b, k]) => one(b, k)).join('')}</div>` : ''}</div>${h.bad || h.buffer ? `<p class="nt${h.bad ? ' wr' : ''}">${why}</p>` : ''}<p class="nt">${v === 'train' ? _`Il faut autant de quais à l’autre bout. Le courant des trains en marche n’est pas compté.` : v === 'drone' ? _`Il faut autant de ports à l’autre bout. Le carburant n’est pas compté.` : _`Il faut autant de gares à l’autre bout. Le carburant n’est pas compté.`}${n.k === 'src' && n.item in RAW && n.item !== 'Water' ? ' ' + _`L’extraction se compte dans l’usine de départ.` : ''}</p>`;
};
App.phaseGoals = phaseGoals; App.rateOf = rateOf;
App.show.transport = () => {
  const T = S.tr;
  draw('#transport', `<button class="bt bk" data-act="view" data-v="build">${_`Retour à l’usine`}</button>` + head(_`Transport`, _`Plus le trajet est long, plus il faut de wagons ou de véhicules. L’app fait le compte.`) + `<div class="duo tr"><div class="form">
  <h2>${_`Quoi transporter`}</h2><button class="want" data-act="r-item"><span class="pic">${icon(T.item)}</span><span><b>${esc(name(T.item))}</b>${_`Toucher pour changer`}</span></button>
  <label for="x-rate" class="fld" style="margin-top:12px">${_`Combien`}${unit(T.item)} ${inf('carry')}${stepper('x-rate', plain(T.rate), _`Débit`)}</label>
  <h2>${_`Le trajet`}</h2>${opts('r-by', [['time', _`Je connais la durée`, _`Le plus précis : tu as chronométré le trajet`], ['dist', _`Je connais la distance`, _`Pour planifier avant de construire la route`]], T.by)}
  ${T.by === 'time' ? `<label for="x-rt" class="fld" style="margin-top:12px">${_`Aller-retour complet, arrêts compris (minutes)`} ${inf('rt')}${stepper('x-rt', plain(T.rt), _`Minutes`)}</label><p class="nt">${_`Chronomètre un trajet dans le jeu : c’est le chiffre le plus juste.`}</p>` : `<label for="x-m" class="fld" style="margin-top:12px">${_`Distance à vol d’oiseau (mètres)`}${stepper('x-m', plain(T.m), _`Mètres`)}</label><button class="bt" data-act="r-map" style="width:100%;margin-top:8px">${_`Mesurer sur la carte`}</button><p class="nt">${_`Durées estimées avec des vitesses moyennes et des détours : train 90 km/h, camion 55, tracteur 42, drone 250. Mesure un vrai trajet pour affiner.`}</p>`}
  <h2>${_`Mon équipement`}</h2>${App.gear()}</div><div class="tcs">${haulCards()}</div></div>`);
};
Object.assign(A, { 'r-by': d => { S.tr.by = d.v; re(); }, 'r-item': () => App.pickItem(_`Que veux-tu transporter ?`, Object.keys(META), i => { S.tr.own = null; S.tr.item = i; App.shut(); re(); }), 'r-map': () => { App.go('map'); A['m-measure'](); } });
App.field = (i, v) => {
  if (/^i[qb]-/.test(i.id)) { const k = i.id.slice(3), o = i.id[1] === 'q' ? S.me.qty : S.me.inf; if (v > 0) o[k] = Math.min(1e6, i.id[1] === 'q' ? v : Math.round(v)); else delete o[k]; local(); App.invSum(); return true; }
  if (/^x-n[cq]$/.test(i.id)) { App.nodeField(i.id, v); return true; }
  if (!/^(x|pw)-/.test(i.id) || i.id === 'x-all') return false; if (!(v > 0)) { App.show[S.view](); return true; }
  if (i.id === 'x-h') S.prog.hours[S.prog.phase] = Math.min(500, v); if (i.id === 'x-rate') S.tr.rate = v; if (i.id === 'x-rt') S.tr.rt = v; if (i.id === 'x-m') S.tr.m = v; if (i.id === 'x-clk') S.map.clock = Math.min(250, v);
  re(); return true;
};
// Tout est ouvert en créatif ou avec le but « ratios » ; le reste suit les déblocages. S.prog.limit est la seule vérité.
App.sync = () => { const was = S.prog.limit; S.prog.limit = !S.prog.cre && S.me.goal !== 'free'; if (was !== S.prog.limit) gearUp(); App.dock(); };
// Anciennes parties : la limite coupée à la main, ou un accueil passé sans réponse, deviennent le mode créatif.
App.fixLim = () => { const G = S.prog; if (!S.me.done) return; if (!G.cre && !G.limit && S.me.goal !== 'free') { G.cre = true; G.phase = 4; } G.limit = !G.cre && S.me.goal !== 'free'; local(); };
App.fixLim();
}
