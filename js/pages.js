// Pages Modèles, Phases et Transport.
{
const { opts, inf, S, $, A, esc, nf, plain, name, mname, unit, mw, low, local, seg, stepper, found, craft, mine, toast } = App;
const every = craft.filter(i => i !== 'DissolvedSilica' && i !== 'PortableMiner'); // jamais produits par une recette standard en usine
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) { if (memo.size > 400) memo.clear(); memo.set(k, f()); } return memo.get(k); };
const myAlts = () => S.set.alts.length ? mine() : null;
const plan = (p, own) => { const o = { hours: S.prog.hours[p] || PHASES[p].hours, nextHours: S.prog.hours[p + 1], margin: S.prog.margin / 100, paid: own && p === S.prog.phase ? new Set(S.prog.ms) : undefined, alts: myAlts(), past: !own && p && S.tpl.past ? PHASES.map((x, k) => S.prog.hours[k] || x.hours) : null }; return once('p' + p + JSON.stringify([o.past, o.hours, o.nextHours, o.margin, own ? S.prog.ms : 0, S.set.alts]), () => phasePlan(p, o)); };
const tierTxt = p => { const t = PHASES[p].tiers; return t.length > 1 ? _`Paliers ${t[0]}-${t.at(-1)}` : _`Palier ${t[0]}`; };
const head = (t, d) => `<header class="ph"><h1>${t}</h1><p>${d}</p></header>`;
// Bloc : numéro, titre, une ligne d'explication, contenu repliable. L'état plié est gardé.
const bx = App.bx = (id, n, t, d, body, extra = '') => { const shut = (S.me.fold ||= { gear: 1 })[id]; return `<section class="bx" data-bx="${id}"><header><button data-act="bx" data-v="${id}" aria-expanded="${!shut}"><i class="n">${n}</i><span><b>${t}</b><small>${d}</small></span><i class="ar">${shut ? '+' : '−'}</i></button>${extra}</header>${shut ? '' : `<div class="bb">${body}</div>`}</section>`; };
const sw = (act, on, t, d) => `<button class="sw${on ? ' on' : ''}" data-act="${act}"><span>${t}${d ? `<small>${d}</small>` : ''}</span></button>`;
App.show = {};
function draw(el, html) { el = $(el); const y = el.scrollTop; el.innerHTML = html; el.scrollTop = y; }

// ---- Modèles ----
const LINES = [
  ['IronPlate', 'IronRod', 'IronScrew', 'Cable', 'Cement', 'IronPlateReinforced', 'CopperSheet', 'Rotor', 'ModularFrame', 'SpaceElevatorPart_1'],
  ['SteelPlate', 'SteelPipe', 'SteelPlateReinforced', 'Stator', 'Motor', 'Rotor', 'ModularFrame', 'IronPlateReinforced', 'Cement', 'SpaceElevatorPart_1', 'SpaceElevatorPart_2', 'SpaceElevatorPart_3'],
  ['Plastic', 'Rubber', 'CircuitBoard', 'Computer', 'ModularFrameHeavy', 'Motor', 'SteelPlateReinforced', 'HighSpeedWire', 'CircuitBoardHighSpeed', 'HighSpeedConnector', 'QuartzCrystal', 'CrystalOscillator', 'SpaceElevatorPart_2', 'SpaceElevatorPart_4', 'SpaceElevatorPart_5'],
  ['AluminumPlate', 'AluminumCasing', 'Battery', 'ModularFrameLightweight', 'ComputerSuper', 'AluminumPlateReinforced', 'CoolingSystem', 'ModularFrameFused', 'MotorLightweight', 'ElectromagneticControlRod', 'NuclearFuelRod', 'CopperDust', 'PressureConversionCube', 'SpaceElevatorPart_6', 'SpaceElevatorPart_7', 'SpaceElevatorPart_8', 'SpaceElevatorPart_9'],
  ['SAMIngot', 'SAMFluctuator', 'FicsiteIngot', 'FicsiteMesh', 'Diamond', 'TimeCrystal', 'DarkMatter', 'QuantumOscillator', 'TemporalProcessor', 'SingularityCell', 'SpaceElevatorPart_9', 'SpaceElevatorPart_10', 'SpaceElevatorPart_12', 'SpaceElevatorPart_11'],
];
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
  [_`Charbon, petit filon`, _`Ta première centrale automatique`, 'GeneratorCoal', { have: [['Coal', 60]], only: true }],
  [_`Charbon, gros filon`, _`Un filon pur en Mk.2, ou normal en Mk.3`, 'GeneratorCoal', { have: [['Coal', 240]], only: true }],
  [_`Carburant`, _`Raffine le pétrole et brûle tout`, 'GeneratorFuel', { have: [['LiquidOil', 240]], only: true }],
  [_`Turbocarburant`, _`Ajoute du soufre et du charbon au pétrole`, 'GeneratorFuel', { mode: 'rate', rate: 5000, gen: 'Gen_LiquidTurboFuel' }],
  [_`Carburant de fusée`, _`Beaucoup de courant avec peu de pétrole`, 'GeneratorFuel', { mode: 'rate', rate: 10000, gen: 'Gen_RocketFuel' }],
  [_`Carburant ionisé`, _`Le plus dense des carburants`, 'GeneratorFuel', { mode: 'rate', rate: 10000, gen: 'Gen_IonizedFuel' }],
  [_`Uranium, 1 centrale`, _`Les déchets vont en stockage`, 'GeneratorNuclear', { mode: 'rate', rate: 2500, gen: 'Gen_NuclearFuelRod' }],
  [_`Uranium, 10 centrales`, _`Pour alimenter toute la fin de partie`, 'GeneratorNuclear', { mode: 'rate', rate: 25000, gen: 'Gen_NuclearFuelRod' }],
  [_`Plutonium`, _`Brûle les déchets d’uranium recyclés`, 'GeneratorNuclear', { have: [['NuclearWaste', 100]], gen: 'Gen_PlutoniumFuelRod' }],
  [_`Ficsonium`, _`Élimine les derniers déchets`, 'GeneratorNuclear', { have: [['PlutoniumWaste', 10]], gen: 'Gen_FicsoniumFuelRod' }],
];
const usage_ = (p, i, full) => { const own = p === S.prog.phase && !S.tpl.past && plan(p, true), x = plan(p), q = y => (y && (full ? y.full : y.base)?.use[i]) || 0; return q(own) > .01 ? q(own) : q(x); };
App.need = (p, i) => usage_(p, i, false);
const rateOf = (p, i) => { const z = S.tpl.size, u = usage_(p, i, !!z) * (z === 2 ? 2 : 1); return whole(i, Math.max(u, 1e-3)); };
const phaseGoals = p => { const x = plan(p), z = S.tpl.size, g = {}; if (!x) return g; for (const i in (z ? x.full : x.base).goals) g[i] = (z ? x.full : x.base).goals[i] * (z === 2 ? 2 : 1); return g; };
// ---- Centrales : par phase, avec ce que le joueur a sous la main ----
const FUELS = [['Gen_Biofuel', 'Leaves'], ['Gen_Coal', 'Coal'], ['Gen_LiquidFuel', 'LiquidOil'], ['Gen_LiquidTurboFuel', 'LiquidOil'], ['Gen_NuclearFuelRod', 'OreUranium'], ['Gen_RocketFuel', 'LiquidOil'], ['Gen_IonizedFuel', 'LiquidOil']].filter(f => RATE[f[0]]);
const powerNeed = p => { const x = plan(p); if (!x) return 500; const g = phaseGoals(p), z = S.tpl.size, s = (z ? x.full : x.base).sol; return Math.ceil(once('w' + p + z + S.set.mk + S.tpl.past + JSON.stringify(g), () => App.sizing({ ...s, recipes: Object.fromEntries(Object.entries(s.recipes).map(([k, v]) => [k, v * (z === 2 ? 2 : 1)])), raw: Object.fromEntries(Object.entries(s.raw).map(([k, v]) => [k, v * (z === 2 ? 2 : 1)])) }, g).t.use) * 1.1 / 50) * 50; };
App.infraMW = () => Object.entries(S.me.inf).reduce((s, [m, n]) => { const r = Object.values(RATE).filter(r => r.gen && r.m === m); return s + (r.length ? n * Math.max(...r.map(x => x.out.Power)) : 0); }, 0);
const baseLack = () => { let u = -App.infraMW(); for (const p of S.plans) if (p.saved) { const t = compute(p, S.set).tot; u += t.use - t.gen; } return u; };
const W = () => { const w = S.tpl.w ||= {}; w.p ??= S.prog.phase; w.mode ||= 'mw'; w.mw ||= powerNeed(w.p); w.res ||= w.p ? 'Coal' : 'Leaves'; w.q ||= 240; return w; };
const powerSolve = (g, w) => once('pw' + g + JSON.stringify([w.p, w.mode, w.mw, w.res, w.q, S.set.mk]) + ownKey(), () => { const { s, shut } = mineFirst(w.p, { Power: w.mode === 'mw' ? w.mw : 1 }, { max: w.mode !== 'mw', have: w.mode === 'mw' ? {} : { [w.res]: w.q }, gens: new Set([g]) }); if (!s.ok || !(s.t > 1e-6) && w.mode !== 'mw') return null; const mwv = w.mode === 'mw' ? w.mw : s.t, r = RATE[g], n = Math.ceil(mwv / r.out.Power - 1e-6), z = App.sizing(s, { Power: mwv }); return { mw: mwv, n, m: r.m, raw: s.raw, use: z.t.use, all: z.n, shut, s, goals: { Power: mwv } }; });
function powerUI() {
  const w = W(), lack = baseLack(), L = FUELS.map(([g, r]) => [g, r, w.mode === 'have' && r !== w.res ? null : powerSolve(g, w)]).filter(e => e[2]), src = [...new Set(FUELS.filter(([g]) => powerSolve(g, { ...w, mode: 'mw', mw: 500 })).map(f => f[1]))];
  return `<div class="pw"><h2 style="margin-top:0">${_`Bâtir ma centrale`}</h2><div class="ctlr"><span>${_`Ma phase`}</span>${seg('pw-p', PHASES.map((_x, k) => [k, k + 1]), w.p)}</div>
  ${opts('pw-mode', [['mw', _`Je sais combien de courant il me faut`, _`L’app te propose toutes les centrales possibles à ta phase`], ['have', _`J’ai un filon à brûler`, _`L’app en tire le plus de courant possible`]], w.mode)}
  ${w.mode === 'mw' ? `<label class="fld">${_`Courant voulu (MW)`}</label>${stepper('pw-mw', w.mw)}<div class="qk2">${lack > 1 ? `<button class="bt" data-act="pw-set" data-v="${Math.ceil(lack * 1.1)}">${_`Ce qu’il manque à ma base`} · ${mw(lack * 1.1)}</button>` : ''}<button class="bt" data-act="pw-set" data-v="${powerNeed(w.p)}">${_`Toute la phase ${w.p + 1}`} · ${mw(powerNeed(w.p))}</button>${[500, 2000, 10000].map(v => `<button class="bt" data-act="pw-set" data-v="${v}">${mw(v)}</button>`).join('')}</div>`
    : `<div class="rw">${src.map(i => `<button data-act="pw-res" data-v="${i}" class="${i === w.res ? 'on' : ''}">${icon(i)}<span>${esc(name(i))}</span></button>`).join('')}</div><label class="fld">${_`Débit du filon`}</label>${stepper('pw-q', w.q)}`}
  <h3>${_`Centrales possibles`}</h3><div class="cds">${L.map(([g, , z]) => card(mach(z.m), esc(name(Object.keys(RATE[g].in)[0])), mw(z.mw) + (z.shut ? ` <span class="tag no">${_`Pas débloqué`}</span>` : ''), `${z.n} × ${esc(mname(z.m))}${z.use > .5 ? ' · ' + _`l’usine consomme ${mw(z.use)}` : ''}<span class="ing">${Object.entries(z.raw).map(([r, v]) => `<span>${icon(r)}${nf(v)}</span>`).join('')}</span>`, `data-act="pw-go" data-g="${g}"`, z.shut ? 'shut' : '')).join('') || `<p class="nt">${_`Aucune centrale avec ça à cette phase. Change de filon ou de phase.`}</p>`}</div></div>`;
}
const card = (pic, t, meta, d, data, cls = '') => `<button class="cd ${cls}" ${data}><span class="pic">${pic}</span><span><b>${t}</b>${meta ? `<em>${meta}</em>` : ''}${d ? `<small>${d}</small>` : ''}</span></button>`;
const setOf = p => { const L = locks(upTo(Math.max(...PHASES[p].tiers))); return { locked: L.locked, noRaw: L.noRaw }; };
// Résout avec ce que le joueur a vraiment coché (jalons, éléments, recherches, alternatives). Sinon, avec toute la phase, et on le signale.
const ownKey = () => S.prog.limit + App.msKey() + S.set.alts.join();
const mineFirst = (p, goals, extra = {}) => { const base = { goals, alts: myAlts(), ...extra }, a = S.prog.limit && p <= S.prog.phase ? solve({ ...base, ...App.lk() }) : null; if (a?.ok && (!extra.max || a.t > 1e-6)) return { s: a }; const b = solve({ ...base, ...setOf(p) }); return { s: b, shut: !!a }; };
function lineCard(p, i) {
  const q = rateOf(p, i), k = `l${p}${i}${q}${S.set.mk}` + ownKey(), z = once(k, () => { const g = { [i]: q }, { s, shut } = mineFirst(p, g); return s.ok ? { ...App.sizing(s, g), raw: s.raw, shut } : null; });
  return card(icon(i), esc(name(i)), `${nf(q)}${unit(i)}${z?.shut ? ` <span class="tag no">${_`Pas débloqué`}</span>` : ''}`, z ? `${_`${z.n} machines`} · ${mw(z.t.use)}<span class="ing">${Object.entries(z.raw).map(([r, v]) => `<span>${icon(r)}${nf(v)}</span>`).join('')}</span>` : '', `data-act="t-line" data-i="${i}" data-q="${q}"`, z?.shut || App.lk().locked && !z ? 'shut' : '');
}
App.show.models = () => {
  const T = S.tpl, tabs = [...PHASES.map((_x, p) => ['p' + p, _`Phase ${p + 1}`, tierTxt(p)]), ['power', _`Électricité`, _`De la biomasse au nucléaire`], ['raw', _`Un filon`, _`Que faire d’une ressource`], ['all', _`Toutes les pièces`, _`${every.length} modèles`]];
  let b = '';
  if (/^p\d/.test(T.tab)) {
    const p = +T.tab[1];
    b = bx('m-size', '1', _`Taille des modèles`, _`Choisis combien prévoir`, `<div class="ctlr">${seg('t-size', [[0, _`Juste la phase`], [1, p < 4 ? _`Prévoir la suite` : _`Confortable`], [2, _`Grande, ×2`]], T.size)}</div>
    <p class="nt">${T.size === 2 ? (p < 4 ? _`Le double de « Prévoir la suite » : tu finis la phase ${p + 1} environ deux fois plus vite (${nf((S.prog.hours[p] || PHASES[p].hours) / 2)} h), avec la réserve pour la phase ${p + 2} doublée aussi. Demande deux fois plus de machines, de minerai et de courant.` : _`Le double de « Confortable » : tu finis la phase ${p + 1} environ deux fois plus vite (${nf((S.prog.hours[p] || PHASES[p].hours) / 2)} h). Demande deux fois plus de machines, de minerai et de courant.`) : T.size === 0 ? _`Calculé pour finir la phase ${p + 1} en ${S.prog.hours[p] || PHASES[p].hours} h, sans réserve.` : p < 4 ? _`Calculé pour finir la phase ${p + 1} en ${S.prog.hours[p] || PHASES[p].hours} h, plus ${S.prog.margin} % de ce que la phase ${p + 2} demandera. Tu pourras la commencer sans tout reconstruire.` : _`Calculé pour finir la phase ${p + 1} en ${S.prog.hours[p] || PHASES[p].hours} h.`}</p>${p ? `<div class="swi">${sw('t-past', T.past, p > 1 ? _`Garder aussi la production des phases 1 à ${p}` : _`Garder aussi la production de la phase 1`, _`Pour une usine qui remplace les anciennes`)}${inf('past')}</div>` : ''}
    `, inf('size')) + bx('m-all', '2', _`Tout d’un coup`, _`Une usine complète, prête à bâtir`, `<div class="cds big">${card(icon('SpaceElevatorPart_' + [1, 2, 4, 6, 10][p]), _`Usine complète de la phase ${p + 1}`, '', _`Pièces d’ascenseur et tous les jalons, dans une seule usine`, `data-act="t-phase" data-p="${p}"`, 'hot')}${card(mach('StorageContainerMk1'), _`Dépôt de construction`, '', _`De quoi bâtir sans jamais manquer de matériaux`, `data-act="t-depot" data-p="${p}"`, 'hot')}${card(icon('Power'), _`Centrale électrique`, mw(powerNeed(p)), _`De quoi alimenter l’usine complète de la phase`, `data-act="pw" data-p="${p}"`, 'hot')}</div>
    `) + bx('m-line', '3', _`Une ligne à la fois`, _`Chaque ligne couvre tous les usages de la pièce pendant la phase.`, `<div class="cds">${LINES[p].map(i => lineCard(p, i)).join('')}</div>`);
  } else if (T.tab === 'power') b = powerUI() + bx('m-pow', '★', _`Centrales toutes prêtes`, _`De la biomasse au nucléaire`, `<div class="cds">${POWER().map(([n, d, m, c], k) => card(mach(m), n, c.mode ? mw(c.rate) : `${esc(name(c.have[0][0]))} ${c.have[0][1]}${unit(c.have[0][0])}`, d, `data-act="t-pow" data-k="${k}"`)).join('')}</div>`);
  else if (T.tab === 'raw') {
    const R = Object.keys(RAW).filter(i => i !== 'Water'), r = T.raw || 'OreIron', q = T.q || 120, only = onlyFrom(r), also = [...new Set(Object.values(RATE).filter(x => !x.alt && !x.gen && x.m !== 'Packager' && !oreSwap(x) && (r in x.netIn || only.some(o => o in x.netIn))).flatMap(x => Object.keys(x.netOut)))].filter(i => !only.includes(i) && craft.includes(i));
    const out = (i, o) => once('r' + r + i + q + o, () => { const s = solve({ goals: { [i]: 1 }, max: true, have: { [r]: q }, only: o }); return s.ok ? s.t : 0; });
    const C = (l, o) => l.map(i => [i, out(i, o)]).filter(x => x[1] > .005).map(([i, v]) => card(icon(i), esc(name(i)), `${nf(v)}${unit(i)}`, '', `data-act="t-raw" data-i="${i}" data-o="${+o}"`)).join('');
    b = `<div class="rw">${R.map(i => `<button data-act="t-res" data-v="${i}" class="${i === r ? 'on' : ''}">${icon(i)}<span>${esc(name(i))}</span></button>`).join('')}</div>
    <div class="ctlr"><span>${_`Débit du filon`}</span>${seg('t-q', [60, 120, 240, 300, 480, 600].map(v => [v, v]), q)}</div>
    ${C(only, true) ? `<h2>${_`Avec cette ressource seulement`}</h2><div class="cds sm">${C(only, true)}</div>` : ''}${C(also, false) ? `<h2>${_`En ajoutant d’autres ressources`}</h2><div class="cds sm">${C(also, false)}</div>` : ''}`;
  } else b = `<input id="x-all" class="txt" type="search" placeholder="${_`Chercher en français ou en anglais`}" autocomplete="off" value="${esc(T.find || '')}"><div id="all">${all()}</div>`;
  draw('#models', head(_`Modèles d’usines`, _`Touche un modèle pour voir ce qu’il demande, ajuste les chiffres, puis bâtis-le.`) + `<div class="cols"><div class="tabs">${tabs.map(([k, l, d]) => `<button data-act="t-tab" data-v="${k}" class="${T.tab === k ? 'on' : ''}"><b>${l}</b><small>${d}</small></button>`).join('')}</div><div class="pane">${b}</div></div>`);
  $('#models .tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if ($('#x-all')) $('#x-all').oninput = e => { T.find = e.target.value; $('#all').innerHTML = all(); };
};
const all = () => Object.entries(CATS).map(([c, l]) => { const L = found(every.filter(i => META[i][1] === c), S.tpl.find || ''); return L.length ? `<h2>${tr(l)}</h2><div class="cds sm">${L.map(i => card(icon(i), esc(name(i)), '', '', `data-act="t-line" data-i="${i}" data-q="${whole(i, 1e-3)}"`)).join('')}</div>` : ''; }).join('') || `<p class="nt">${_`Aucune pièce de ce nom. Essaie un mot plus court.`}</p>`;
const load = c => App.setCalc({ mode: 'max', want: 'Power', have: [], alts: S.set.alts.length ? 'mine' : 'std', burn: false, only: false, gen: '', ...structuredClone(c) });
const re = () => { local(); App.show[S.view]?.(); };
Object.assign(A, {
  bx: d => { const f = S.me.fold ||= {}; f[d.v] = f[d.v] ? 0 : 1; re(); }, 'g-goal': d => { App.setGoal(d.v); re(); },
  't-past': () => { S.tpl.past = !S.tpl.past; re(); },
  pw: d => { const p = d.p != null ? +d.p : S.prog.phase, w = W(); if (d.p != null || w.p !== p) { w.p = p; w.mw = powerNeed(p); } App.shut(); S.tpl.tab = 'power'; App.go('models'); $('#models').scrollTop = 0; },
  'pw-p': d => { const w = W(), was = powerNeed(w.p); w.p = +d.v; if (w.mw === was) w.mw = powerNeed(w.p); if (!FUELS.some(([g, r]) => r === w.res && powerSolve(g, { ...w, mode: 'mw', mw: 500 }))) w.res = w.p ? 'Coal' : 'Leaves'; re(); }, 'pw-mode': d => { W().mode = d.v; re(); }, 'pw-set': d => { W().mw = +d.v; re(); }, 'pw-res': d => { W().res = d.v; re(); },
  'pw-go': d => { const w = W(), z = powerSolve(d.g, w); App.preview({ title: `${name(Object.keys(RATE[d.g].in)[0])} ${mw(z.mw)}`, text: z.shut ? lockTxt() : '', goals: { Power: z.mw }, s: mineFirst(w.p, { Power: z.mw }, { gens: new Set([d.g]) }).s }); },
  't-tab': d => { S.tpl.tab = d.v; $('#models').scrollTop = 0; re(); }, 't-size': d => { S.tpl.size = +d.v; re(); }, 't-res': d => { S.tpl.raw = d.v; re(); }, 't-q': d => { S.tpl.q = +d.v; re(); },
  't-line': d => load({ mode: 'rate', want: d.i, rate: +d.q }), 't-pow': d => load(POWER()[d.k][3]), 't-raw': d => load({ have: [[S.tpl.raw || 'OreIron', S.tpl.q || 120]], want: d.i, only: d.o === '1' }),
  't-phase': d => phaseSheet(+d.p, phaseGoals(+d.p)),
  't-depot': d => { const { s, shut } = mineFirst(+d.p, DEPOT[d.p]); App.preview({ title: _`Dépôt de construction, phase ${+d.p + 1}`, text: _`Branche chaque sortie sur un conteneur ou un dépôt dimensionnel et sers-toi en passant.` + (shut ? lockTxt() : ''), goals: DEPOT[d.p], s }); },
});
const lockTxt = () => `<span class="warn" style="display:block">${_`Contient des recettes que vous n’avez pas encore débloquées.`}</span>`;
const phaseSheet = (p, goals) => { const { s, shut } = mineFirst(p, goals); App.preview({ title: _`Usine complète, phase ${p + 1}`, text: _`Tout ce que la phase demande, dans une seule usine. Elle est grande : tu peux aussi bâtir une ligne à la fois.` + (shut ? lockTxt() : ''), goals, s }); };

// ---- Phases ----
// Recherches du M.A.M. sans lesquelles les livraisons des phases d'avant étaient impossibles (recettes de base). Rien d'autre n'est coché d'office.
const mamNeed = App.mamNeed = p => once('mam' + p, () => { const L = locks(new Set(Object.keys(MS))), used = new Set(); for (let q = 0; q < p; q++) for (const i in PHASES[q].need) { const s = solve({ goals: { [i]: 1 }, locked: L.locked }); if (s.ok) Object.keys(s.recipes).forEach(r => used.add(r)); } return Object.values(MS).filter(m => m.kind === 'r' && m.rec.some(r => used.has(r) && OPENS['r:' + r].every(id => MS[id].kind === 'r'))).map(m => m.id); });
// Les anciennes versions cochaient aussi des recherches « courantes » : on les retire une seule fois.
const OLDMAM = ['Research_Caterium_1', 'Research_Caterium_2', 'Research_Caterium_4_1', 'Research_Caterium_5', 'Research_Quartz_1_1', 'Research_Quartz_1_2', 'Research_Quartz_2', 'Research_Mycelia_1', 'Research_Alien_ActiveSAM', 'Research_Alien_SAMFluctuator'];
App.fixMam = () => { const G = S.prog; if (G.mam2) return; G.mam2 = 1; if (G.phase >= 2) { const k = mamNeed(G.phase); G.ms = G.ms.filter(i => !OLDMAM.includes(i) || k.includes(i)); } G.auto = mamNeed(G.phase); local(); };
App.fixMam();
const msIcon = m => m.rec[0] ? icon(Object.keys(RATE[m.rec[0]]?.netOut || {})[0] || 'Power') : m.bld.some(b => /Gen/.test(b)) ? icon('Power') : m.bld[0] && /^(Smelter|Foundry|Constructor|Assembler|Manufacturer|Oil|Packager|Blender|Hadron|Converter|Quantum|Miner|Water|Fracking)/.test(m.bld[0]) ? mach(m.bld[0]) : mach({ ConveyorBelt: 'Belt', TruckStatio: 'truck', Locomotive: 'train', DroneStatio: 'drone' }[m.bld[0]?.replace(/Mk\d$|n$/, '')] || 'Belt');
// Tout ce qu'un jalon débloque et que l'app connaît : [image, nom]
App.giveL = m => { // [image, nom, clés de déblocage]
  const L = [], put = (p, t, k) => { const e = L.find(x => x[1] === t); if (e) e[2].push(k); else L.push([p, t, [k]]); };
  for (const b of m.bld) { const n = b.match(/Mk?(\d)$/i)?.[1], k = 'b:' + b; if (/^ConveyorBelt/.test(b)) put(mach('Belt'), `${_`Convoyeur`} Mk.${n}`, k); else if (/^Pipeline/.test(b)) put(mach('Belt'), `${_`Tuyau`} Mk.${/K2$/.test(b) ? 2 : 1}`, k); else if (b === 'GeneratorGeoThermal') put(icon('Power'), tr('Geothermal Generator'), k); else if (MACH[b]) put(mach(b), esc(mname(b)), k); if (b === 'TruckStation') put(mach('truck'), _`Tracteur`, 'x:tractor'); }
  for (const r of m.rec) if (RATE[r] && !r.startsWith('Unpack')) { const i = Object.keys(RATE[r].netOut)[0]; put(icon(i), esc(name(i)), 'r:' + r); }
  return L;
};
const gives = m => App.giveL(m).map(e => e[1]).join(', ');
App.msOf = p => Object.values(MS).filter(m => (m.rec.length || m.bld.length) && m.kind !== 'r' && PHASES[p].tiers.includes(m.tier) && m.kind === (m.tier ? 'm' : 't'));
App.msIcon = m => msIcon(m); App.gearUp = () => gearUp();
App.msBtn = (m, act) => { const on = S.prog.ms.includes(m.id), g = gives(m); return `<button class="ck${on ? ' on' : ''}" data-act="${act}" data-v="${m.id}" aria-pressed="${on}"><span class="pic">${msIcon(m)}</span><span><b>${esc(tr(m.en))}</b>${g ? `<small>${g}</small>` : ''}</span></button>`; };
const gearUp = () => Object.assign(S.set, gearOf(App.myMs()));
App.show.progress = () => {
  const G = S.prog, p = G.phase, x = plan(p, true), ms = new Set(G.ms), hours = G.hours[p] || PHASES[p].hours;
  const M = Object.values(MS).filter(m => m.rec.length || m.bld.length), grp = (k, t, l) => `<details data-g="${k}" ${openG.has(k) ? 'open' : ''}><summary><b>${t}</b><small>${l.filter(m => ms.has(m.id)).length} / ${l.length}</small></summary><div class="bts"><button class="bt" data-act="g-all" data-v="${k}" data-on="1">${_`Tout cocher`}</button><button class="bt" data-act="g-all" data-v="${k}" data-on="0">${_`Tout décocher`}</button></div><div class="inv">${App.msRows(l)}</div></details>`;
  let f = `<p class="nt">${_`Impossible de calculer cette phase.`}</p>`;
  if (x) {
    const R = Object.entries(x.raw).sort((a, b) => Math.max(b[1].next, b[1].now + b[1].keep) - Math.max(a[1].next, a[1].now + a[1].keep)), top = Math.max(...R.map(([, r]) => Math.max(r.next, r.now + r.keep)));
    const jump = R.filter(([, r]) => r.next > r.now * 1.3 && r.next > 20 && r.now > 1).sort((a, b) => b[1].next / b[1].now - a[1].next / a[1].now).slice(0, 2), fresh = R.filter(([, r]) => r.now < 1 && r.next > 5).map(([i]) => i);
    f = `${jump.length || fresh.length ? bx('soon', '!', _`Attention pour la suite`, _`Ce que la phase ${p + 2} va changer`, `<div class="alert">${jump.map(([i, r]) => `<p>${_`La phase ${p + 2} demandera ${`<b>×${nf(r.next / r.now)}</b>`} plus de ${low(i)} : ${nf(r.now)} aujourd’hui, ${nf(r.next)} ensuite.`}</p>`).join('')}${fresh.length ? `<p>${_`Nouvelles ressources à repérer sur la carte : ${fresh.map(low).join(', ')}.`}</p>` : ''}</div>`) : ''}
    ${bx('raw', '6', _`Minerais à prévoir`, _`Par minute, toutes usines réunies`, `
    <div class="key"><span class="k1">${_`Phase ${p + 1}`}</span><span class="k2">${_`Réserve conseillée`}</span>${p < 4 ? `<span class="k3">${_`Phase ${p + 2} entière`}</span>` : ''}</div>
    <div class="fc">${R.map(([i, r]) => `<div>${icon(i)}<span class="nm"><b>${esc(name(i))}</b><small>${_`Prévois ${nf(r.now + r.keep)}${unit(i)}`}</small></span><span class="br"><i class="k1" style="width:${r.now / top * 100}%"></i><i class="k2" style="width:${r.keep / top * 100}%"></i>${r.next ? `<u style="left:${Math.min(99, r.next / top * 100)}%"></u>` : ''}</span></div>`).join('')}</div>
    <p class="nt">${_`Limite choisie : on prévoit une seule phase d’avance, et seulement les pièces que tu sais déjà fabriquer. Le reste devient une réserve sur tes filons.`}</p>
`)}
    ${bx('use', '7', _`Combien produire de chaque pièce`, _`Touche une pièce pour bâtir sa ligne`, `<p class="nt">${_`Débit total de la phase, réserve comprise.`}</p>
    <div class="mini tap">${Object.entries(x.full.use).filter(([i, q]) => !(i in RAW) && i !== 'Power' && q > .05 && !NATURE.includes(i)).sort((a, b) => b[1] - a[1]).map(([i, q]) => `<button data-act="t-line" data-i="${i}" data-q="${whole(i, q)}">${icon(i)}<span><b>${nf(q)}${unit(i)}</b> ${esc(name(i))}</span></button>`).join('')}</div>`)}`;
  }
  const own = Object.keys(S.me.own), cur = M.filter(m => m.kind !== 'r' && PHASES[p].tiers.includes(m.tier)), nx = App.nextOne?.(), nq = nx && rateOf(p, nx), goal = App.goals();
  const tile = (k, v, b) => `<div><small>${k}</small><b>${v}</b>${b || ''}</div>`;
  draw('#progress', head(_`Ma progression`, _`Dis où tu en es : l’app adapte les recettes, l’équipement et la taille des usines.`) + `
  <div class="sum">${tile(_`Phase en cours`, _`Phase ${p + 1}`, `<small>${tierTxt(p)}</small>`)}${tile(_`Jalons débloqués`, `${cur.filter(m => ms.has(m.id)).length} / ${cur.length}`, `<span class="bar"><i style="width:${cur.length ? cur.filter(m => ms.has(m.id)).length / cur.length * 100 : 0}%"></i></span>`)}${tile(_`Pièces que je produis`, own.length, `<small>${own.length ? own.slice(-3).map(i => esc(name(i))).join(', ') : _`Rien de coché`}</small>`)}${nx && S.me.goal !== 'free' ? `<button data-act="b-next" data-i="${nx}"><small>${_`Prochaine usine conseillée`}</small><b>${icon(nx)}${esc(name(nx))}</b><small>${nf(nq)}${unit(nx)} · ${_`Toucher pour bâtir`}</small></button>` : ''}</div>
  ${bx('phase', '1', _`Où j’en suis`, _`Choisis ta phase et ton but`, `<div class="phs">${PHASES.map((_x, k) => `<button data-act="g-phase" data-v="${k}" class="${k === p ? 'on' : k < p ? 'past' : ''}"><b>${_`Phase ${k + 1}`}</b><small>${tierTxt(k)}</small></button>`).join('')}</div><h3>${_`Mon but`}</h3><div class="gos">${goal.map(([v, t, d]) => `<button data-act="g-goal" data-v="${v}" class="${(S.me.goal || 'phase') === v ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>`)}
  <div class="duo"><div>
  ${bx('open', '2', _`Ce que j’ai débloqué`, _`Coche tes jalons du HUB`, `${sw('limit', G.limit, _`Limiter l’app à ce que j’ai débloqué`, _`Les calculs n’utilisent que les recettes cochées ici`)}
  ${PHASES[p].tiers.map(t => { const l = M.filter(m => m.kind === (t ? 'm' : 't') && m.tier === t); return !l.length ? '' : `<h3>${t ? _`Palier ${t}` : _`Démarrage du HUB`}</h3><div class="inv">${App.msRows(l)}</div>`; }).join('')}
  <div class="flds">${p ? grp('old', _`Paliers précédents`, M.filter(m => m.kind !== 'r' && m.tier < PHASES[p].tiers[0])) : ''}</div>
  <h3>${_`Recherches du M.A.M.`}</h3>${App.mamUI()}
  <button class="li go" data-act="alts"><div><b>${_`Recettes alternatives (disques durs)`}</b><small>${_`${S.set.alts.length} débloquées sur ${Object.values(RATE).filter(r => r.alt).length}`}</small></div><em>›</em></button>`, inf('mam'))}
  ${bx('own', '3', _`Ce que je produis déjà`, _`Pour ne plus te le proposer`, `${own.length ? `<div class="mini">${own.map(i => `<span>${icon(i)}<span>${S.me.qty[i] ? `<b>${nf(S.me.qty[i])}${unit(i)}</b> ` : ''}${esc(name(i))}</span></span>`).join('')}</div>` : `<p class="nt">${_`Rien de coché pour l’instant.`}</p>`}<button class="bt wide" data-act="inv">${_`Cocher les pièces que je produis`}</button>`)}
  ${bx('gear', '4', _`Mon équipement`, `${_`Convoyeur`} Mk.${S.set.belt + 1} · ${_`Tuyau`} Mk.${S.set.pipe + 1} · ${_`Foreuse`} Mk.${S.set.mk}`, `<p class="nt">${_`Réglé d’après tes paliers. Tu peux le changer.`}</p>${App.gear()}`)}
  </div><div>
  ${bx('plan', '5', p < 4 ? _`Prévoir la phase ${p + 1} et le début de la phase ${p + 2}` : _`Prévoir la phase ${p + 1}`, _`Règle le rythme, puis bâtis`, `<div class="ctl"><label>${_`Finir la phase en (heures de jeu)`} ${inf('hours')}${stepper('x-h', plain(hours), _`Heures`)}</label>${p < 4 ? `<div class="fld">${_`Réserve pour la phase suivante`} ${inf('margin')}${seg('g-mar', [[0, _`Aucune`], [25, '25 %'], [50, '50 %'], [100, '100 %']], G.margin)}</div>` : ''}</div>${x ? `<button class="cta" data-act="g-build" style="margin:12px 0 0">${_`Bâtir l’usine de la phase ${p + 1}`}</button>` : ''}`)}
  ${f}</div></div>`);
};
const openG = new Set();
$('#progress').addEventListener('toggle', e => { const k = e.target.dataset?.g; if (k) e.target.open ? openG.add(k) : openG.delete(k); }, true);
const group = k => Object.values(MS).filter(m => k === 'mam' ? m.kind === 'r' : m.kind !== 'r' && m.tier < PHASES[S.prog.phase].tiers[0]).map(m => m.id);
Object.assign(A, {
  'g-phase': d => {
    const G = S.prog, p = +d.v, T = PHASES[p].tiers, had = new Set([...G.ms, ...(G.mem || [])].filter(i => !(G.auto || []).includes(i))), need = mamNeed(p); if (p === G.phase && G.limit) return; // mem : coches mises de côté par un changement de phase
    G.ms = Object.values(MS).filter(m => m.kind === 'r' ? had.has(m.id) || need.includes(m.id) : m.kind === 't' || m.tier < T[0] || T.includes(m.tier) && had.has(m.id)).map(m => m.id);
    G.auto = need.filter(i => !had.has(i)); G.mam2 = 1; G.mem = [...had].filter(i => !G.ms.includes(i)); G.phase = p; G.limit = true; S.tpl.tab = 'p' + p; gearUp(); App.dock(); re(); toast(p ? _`Paliers précédents cochés. Ajuste ceux de la phase ${p + 1}.` : _`Coche ce que tu as débloqué.`);
  },
  'g-ms': d => { const a = S.prog.ms, k = a.indexOf(d.v); k < 0 ? a.push(d.v) : a.splice(k, 1); App.clearOff([d.v]); App.prune(); gearUp(); App.dock(); re(); },
  'g-all': d => { const g = group(d.v), s = new Set(S.prog.ms); g.forEach(i => +d.on ? s.add(i) : s.delete(i)); S.prog.ms = [...s]; App.clearOff(g); App.prune(); gearUp(); App.dock(); re(); },
  'g-mar': d => { S.prog.margin = +d.v; re(); }, 'g-build': () => { const x = plan(S.prog.phase, true); if (x) phaseSheet(S.prog.phase, x.full.goals); },
  alts: () => { const from = $('#sheet').dataset.t === 'calc'; altSheet(from); }, 'a-tog': (d, b) => { const a = S.set.alts, k = a.indexOf(d.v); k < 0 ? a.push(d.v) : a.splice(k, 1); b.classList.toggle('on'); local(); if (S.view === 'progress') App.show.progress(); },
  'a-all': () => { S.set.alts = Object.values(RATE).filter(r => r.alt).map(r => r.id); re2(); }, 'a-none': () => { S.set.alts = []; re2(); },
});
const re2 = () => { local(); altSheet(); if (S.view !== 'build') App.show[S.view](); };
function altSheet() {
  const L = Object.values(RATE).filter(r => r.alt).sort((a, b) => name(Object.keys(a.out)[0]).localeCompare(name(Object.keys(b.out)[0])));
  App.open(_`Recettes alternatives`, `<div class="srch"><input id="q-alt" type="search" placeholder="${_`Chercher une recette`}" autocomplete="off"></div><div class="bts" style="margin:0 0 6px"><button class="bt" data-act="a-all">${_`Tout cocher`}</button><button class="bt" data-act="a-none">${_`Tout décocher`}</button></div><div id="g-alt">${L.map(r => { const i = Object.keys(r.out)[0]; return `<button class="sw${S.set.alts.includes(r.id) ? ' on' : ''}" data-act="a-tog" data-v="${r.id}" data-q="${esc(App.norm(r.name + ' ' + META[i][0] + ' ' + ITEMS[i][0]))}"><span class="pic">${icon(i)}</span><span>${esc(r.name)}<small>${esc(name(i))}</small></span></button>`; }).join('')}</div>`);
  $('#q-alt').oninput = e => { const q = App.norm(e.target.value); document.querySelectorAll('#g-alt .sw').forEach(b => b.hidden = !b.dataset.q.includes(q)); };
}

// ---- Transport ----
const clock = m => { const s = Math.round(m * 60); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ' ' + s % 60 + ' s' : ''}`; };
function haulCards() {
  const T = S.tr, fl = fluid(T.item), line = fl ? PIPES[S.set.pipe] : BELTS[S.set.belt], opened = S.prog.limit ? locks(App.myMs()).has : () => true;
  const names = { train: _`Train`, truck: _`Camion`, tractor: _`Tracteur`, drone: _`Drone` }, need = { train: 'Locomotive', truck: 'Truck', tractor: 'TruckStation', drone: 'DroneStation' };
  const N = Math.ceil(T.rate / line - 1e-3), belt = `<article class="tc"><header>${mach('Belt')}<div><h2>${fl ? _`Tuyau` : _`Convoyeur`}</h2><p>${_`Aucun trajet à gérer`}</p></div></header><p class="n"><b>${N}</b> ${fl ? _`tuyau(x) Mk.${S.set.pipe + 1}` : _`convoyeur(s) Mk.${S.set.belt + 1}`}</p>${T.by === 'dist' ? `<p>${_`Environ ${nf(T.m * N)} m à construire.`}</p>` : ''}</article>`;
  return ['train', 'truck', 'tractor', 'drone'].map(v => {
    const rt = T.by === 'time' ? T.rt : estimate(v, T.m), h = haul(v, { item: T.item, rate: T.rate, rt, line }), u = fl ? ' m³' : '';
    const top = `<article class="tc${opened('b:' + need[v]) ? '' : ' shut'}"><header>${mach(v)}<div><h2>${names[v]}</h2><p>${_`Aller-retour : ${clock(rt)}`}${opened('b:' + need[v]) ? '' : ` · ${_`pas débloqué`}`}</p></div></header>`;
    if (!h) return top + `<p>${loadOf(v, T.item) ? _`Trajet trop court ou débit trop élevé pour ce véhicule.` : _`Ne transporte pas de fluide en vrac. Conditionne-le d’abord.`}</p></article>`;
    const why = _`Pendant ${clock(rt)}, ${nf(h.buffer)}${u} s’accumulent. ${v === 'train' ? _`Un wagon` : _`Un voyage`} en prend ${nf(h.cap)}${u}.`;
    if (v === 'train') return top + `<p class="n"><b>${h.wagons}</b> ${_`wagon(s)`}${h.trains > 1 ? ` × <b>${h.trains}</b> ${_`trains`}` : ''}</p><p>${why}${h.theory < h.wagons * h.trains ? ' ' + _`Sans compter le trajet, on aurait cru que ${h.theory} suffisait.` : ''}</p>${h.byLine ? `<p class="wr">${_`C’est la vitesse de chargement des quais qui limite, pas la place dans les wagons.`}</p>` : ''}<ul><li>${_`${h.locos} locomotive(s), une par tranche de 4 wagons`}</li><li>${_`${h.stations} gares et ${h.platforms} quais de fret`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
    if (v === 'drone') return top + `<p class="n"><b>${h.units}</b> ${_`drone(s)`}</p><p>${why}</p><ul><li>${_`${h.ports} ports, un drone par paire`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
    return top + `<p class="n"><b>${h.units}</b> ${v === 'truck' ? _`camion(s)` : _`tracteur(s)`}</p><p>${why}</p><ul><li>${_`${h.stations} gares routières au total`}</li><li>${_`Rempli à ${nf(h.fill * 100)} %`}</li></ul></article>`;
  }).join('') + belt;
}
App.phaseGoals = phaseGoals; App.rateOf = rateOf;
App.show.transport = () => {
  const T = S.tr;
  draw('#transport', `<button class="bt bk" data-act="view" data-v="build">${_`Retour à l’usine`}</button>` + head(_`Transport`, _`Plus le trajet est long, plus il faut de wagons ou de véhicules. L’app fait le compte.`) + `<div class="duo tr"><div class="form">
  <h2>${_`Quoi transporter`}</h2><button class="want" data-act="r-item"><span class="pic">${icon(T.item)}</span><span><b>${esc(name(T.item))}</b>${_`Toucher pour changer`}</span></button>
  <label class="fld" style="margin-top:12px">${_`Combien`}${unit(T.item)} ${inf('carry')}${stepper('x-rate', plain(T.rate), _`Débit`)}</label>
  <h2>${_`Le trajet`}</h2>${opts('r-by', [['time', _`Je connais la durée`, _`Le plus précis : tu as chronométré le trajet`], ['dist', _`Je connais la distance`, _`Pour planifier avant de construire la route`]], T.by)}
  ${T.by === 'time' ? `<label class="fld" style="margin-top:12px">${_`Aller-retour complet, arrêts compris (minutes)`} ${inf('rt')}${stepper('x-rt', plain(T.rt), _`Minutes`)}</label><p class="nt">${_`Chronomètre un trajet dans le jeu : c’est le chiffre le plus juste.`}</p>` : `<label class="fld" style="margin-top:12px">${_`Distance à vol d’oiseau (mètres)`}${stepper('x-m', plain(T.m), _`Mètres`)}</label><button class="bt" data-act="r-map" style="width:100%;margin-top:8px">${_`Mesurer sur la carte`}</button><p class="nt">${_`Durées estimées avec des vitesses moyennes et des détours : train 90 km/h, camion 55, tracteur 42, drone 250. Mesure un vrai trajet pour affiner.`}</p>`}
  <h2>${_`Mon équipement`}</h2>${App.gear()}</div><div class="tcs">${haulCards()}</div></div>`);
};
Object.assign(A, { 'r-by': d => { S.tr.by = d.v; re(); }, 'r-item': () => App.pickItem(_`Que veux-tu transporter ?`, Object.keys(META), i => { S.tr.item = i; App.shut(); re(); }), 'r-map': () => { App.go('map'); A['m-measure'](); } });
App.field = (i, v) => {
  if (/^i[qb]-/.test(i.id)) { const k = i.id.slice(3), o = i.id[1] === 'q' ? S.me.qty : S.me.inf; if (v > 0) o[k] = Math.min(1e6, i.id[1] === 'q' ? v : Math.round(v)); else delete o[k]; local(); App.invSum(); return true; }
  if (!/^(x|pw)-/.test(i.id) || i.id === 'x-all') return false; if (!(v > 0)) { App.show[S.view](); return true; }
  if (i.id === 'pw-mw') S.tpl.w.mw = Math.min(1e6, v); if (i.id === 'pw-q') S.tpl.w.q = Math.min(1e5, v); if (i.id === 'x-h') S.prog.hours[S.prog.phase] = Math.min(500, v); if (i.id === 'x-rate') S.tr.rate = v; if (i.id === 'x-rt') S.tr.rt = v; if (i.id === 'x-m') S.tr.m = v; if (i.id === 'x-clk') S.map.clock = Math.min(250, v);
  re(); return true;
};
}
