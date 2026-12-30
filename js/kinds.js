// Fenêtre « Nouvelle usine » : une pièce, une centrale électrique ou une phase complète. Chacun des trois choix garde ses propres réglages.
{
const { S, A, esc, nf, name, mname, mw, opts, lkc, lka } = App;
const KEYS = ['want', 'mode', 'rate', 'have', 'rec', 'recW', 'alts', 'gen', 'only', 'hand', 'ph', 'solo'], ELEV = [1, 2, 4, 6, 10];
const CHECK = '<svg class="ckm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4.500 4.500L19 7"/></svg>';
App.kindKey = c => c.kind === 'phase' ? 'ph' + c.ph + (c.solo ? 's' : '') : c.want + c.gen;

// ---- Centrales ----
const FUELS = ['Gen_Biofuel', 'Gen_Coal', 'Gen_LiquidFuel', 'Gen_LiquidTurboFuel', 'Gen_RocketFuel', 'Gen_IonizedFuel', 'Gen_NuclearFuelRod', 'Gen_PlutoniumFuelRod', 'Gen_FicsoniumFuelRod'], fuelOf = g => Object.keys(RATE[g].in)[0];
const fuelName = App.fuelName = g => g === 'Gen_NuclearFuelRod' ? name('OreUranium') : g === 'Gen_PlutoniumFuelRod' ? _`Plutonium` : g === 'Gen_FicsoniumFuelRod' ? _`Ficsonium` : name(fuelOf(g)); // les barres de combustible ont des noms trop longs
const firstFuel = App.firstFuel = () => ['Gen_LiquidFuel', 'Gen_Coal', 'Gen_Biofuel'].find(g => !App.shutR(g)) || 'Gen_Biofuel';
// Courant que l'extraction demande, par unité : une centrale paie aussi ses propres machines
App.netMW = () => { const o = {}; for (const i in RAW) { const e = extractor({ item: i, rate: 1000 }, S.set.mk); if (e) o[i] = ((e.base || 0) + e.mw * e.n) / 1000; } return o; };
const lack = () => { const u = App.lack(); return u > 1 ? Math.ceil(u * 1.1) : 0; };
App.powerPane = c => `<h3>${_`Avec quel combustible ?`}</h3><div class="fus" role="group">${FUELS.map(g => { const on = c.gen === g, i = fuelOf(g), ref = 'r:' + g; return `<button class="pickc vrt${on ? ' on' : lkc(ref)}" title="${esc(mname(RATE[g].m))}" data-act="nu-fuel" data-v="${g}"${on ? '' : lka(ref)} aria-pressed="${on}">${icon(i)}<span><b>${esc(fuelName(g))}</b></span>${on ? CHECK : ''}</button>`; }).join('')}</div>`;
App.powerChips = c => { const u = lack(); return `<div class="qk2">${u ? `<button class="bt" data-act="nu-mw" data-v="${u}">${icon('Power')}${_`Ce qu’il manque à votre base : ${mw(u)}`}</button>` : ''}${[500, 2000, 10000, 50000].map(v => `<button class="bt" data-act="nu-mw" data-v="${v}">${nf(c.gw ? v / 1000 : v)} ${c.gw ? 'GW' : 'MW'}</button>`).join('')}</div>`; };
// Bilan de la centrale : ce qui sort vraiment, ce qu'elle garde pour elle, et ses déchets
App.powerNote = (t, s) => `<p class="pwn">${_`${mw(t.gen)} produits, dont ${mw(t.use)} pour la centrale elle-même.`}</p>${['NuclearWaste', 'PlutoniumWaste'].filter(i => s.surplus[i] > 1e-3).map(i => `<div class="wst">${icon(i)}<p><b>${_`${esc(name(i))} : ${nf(s.surplus[i])} par minute`}</b>${_`Un conteneur est plein en ${nf(24 * ITEMS[i][4] / s.surplus[i] / 60, 1)} h. Prévoyez du stockage, loin de vous.`}</p></div>`).join('')}`;

// ---- Phase complète ----
App.phaseIcon = p => icon('SpaceElevatorPart_' + ELEV[p]);
App.phasePane = c => { const p = c.ph; return `<h3>${_`Quelle phase ?`}</h3><div class="phc" role="group">${PHASES.map((_x, k) => `<button class="pickc vrt${k === p ? ' on' : ''}" data-act="nu-ph" data-v="${k}" aria-pressed="${k === p}">${App.phaseIcon(k)}<span><b>${_`Phase ${k + 1}`}</b><small>${App.tierTxt(k)}</small></span>${k === p ? CHECK : ''}</button>`).join('')}</div>
  <h3>${_`Quelle taille ?`}</h3>${(L => opts('nu-size', L, p > 3 && S.tpl.size === 1 ? 0 : S.tpl.size).replace('class="op"', L.length === 3 ? 'class="op tri"' : 'class="op"'))([[0, _`Juste la phase`, _`Le strict nécessaire, sans réserve`], ...(p < 4 ? [[1, _`Prévoir la suite`, _`Avec ${S.prog.margin} % de la phase suivante en réserve`]] : []), [2, _`Grande, ×2`, _`Deux fois plus vite, deux fois plus de tout`], ...(S.me.goal === 'nut' || S.tpl.size === 3 ? [[3, _`La planète`, _`Tous les filons, avec l’équipement de la phase`]] : [])])}
  ${p ? `<h3>${_`Et les phases d’avant ?`}</h3>${opts('nu-solo', [[0, _`Les garder`, _`Leurs pièces restent produites en plus`], [1, _`Cette phase seulement`, _`Si vos usines précédentes tournent déjà`]], +!!c.solo)}` : ''}`; };

// ---- Passer d'un choix à l'autre ----
const base = k => k === 'power' ? { want: 'Power', mode: 'rate', rate: lack() || 500, have: [], gen: firstFuel() } : k === 'phase' ? { mode: 'rate', rate: 1, have: [], gen: '', ph: S.prog.phase, solo: false } : { want: 'IronPlateReinforced', mode: 'rate', rate: 10, have: [], gen: '' };
App.setKind = (k, o = {}) => {
  const c = S.calc, m = c.mem ||= {}; if (c.kind !== 'phase') c.kind = c.want === 'Power' ? 'power' : 'part'; if (c.kind === 'power' && !c.gen) c.gen = firstFuel();
  if (k !== c.kind) { m[c.kind] = structuredClone(Object.fromEntries(KEYS.map(x => [x, c[x]]))); Object.assign(c, { rec: {}, recW: '', alts: 'std', only: false, hand: '', tipped: 0 }, m[k] || base(k)); c.kind = k; } Object.assign(c, o); if (k === 'power' && !o.gen && App.shutR(c.gen)) c.gen = firstFuel(); // combustible reverrouillé par un changement de phase
};
// Un appel qui change le produit ou le mode sans dire quel choix : on devine
App.kindFor = o => { if (o.kind) return App.setKind(o.kind); if ('want' in o) App.setKind(o.want === 'Power' ? 'power' : 'part'); else if ('mode' in o && S.calc.kind === 'phase') App.setKind('part'); if (S.calc.kind === 'power' && 'gen' in o && !o.gen) o.gen = S.calc.gen || firstFuel(); };
App.kindBar = c => `<div class="k3"><h3>${_`Que voulez-vous bâtir ?`}</h3><div role="group">${[['part', icon('IronPlateReinforced'), _`Une pièce`, _`N’importe laquelle, à votre rythme`], ['power', icon('Power'), _`Une centrale électrique`, _`Du courant, avec votre combustible`], ['phase', App.phaseIcon(0), _`Une phase complète`, _`Tout ce qu’exige une phase, de 1 à 5`]].map(([k, i, t, d]) => `<button class="pickc big${c.kind === k ? ' on' : ''}" data-act="nu-go" data-v="${k}" aria-pressed="${c.kind === k}">${i}<span><b>${t}</b><small>${d}</small></span>${c.kind === k ? CHECK : ''}</button>`).join('')}</div></div>`;
const show = () => App.setCalc({}), power = u => { App.toRate(); if (u) S.calc.rate = u; };
Object.assign(A, {
  calc: () => { App.setKind('part'); show(); }, // « Bâtir pour moi »
  'nu-go': d => { App.setKind(d.v); show(); }, 'nu-gw': d => { S.calc.gw = d.v === '1'; show(); }, 'nu-mw': d => { power(+d.v); show(); },
  pw: d => { const u = d?.p != null ? App.powerNeed(+d.p) : lack(); App.setKind('power'); if (u) power(u); show(); }, // « Il manque X MW », « Bâtir une centrale »
  'nu-fuel': d => { Object.assign(S.calc, { gen: d.v, rec: {} }); App.refit(); show(); },
  'nu-ph': d => App.setCalc({ ph: +d.v }), 'nu-solo': d => App.setCalc({ solo: d.v === '1' }), 'nu-size': d => { S.tpl.size = +d.v; show(); },
});
}
