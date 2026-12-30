// Recettes d'une usine : la recette de base partout, sauf choix du joueur. Section repliable du calculateur et des aperçus, sans fenêtre.
{
const { S, $, A, inf, esc, nf, name, mname, seg, lk, mine } = App;
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>', main = r => Object.keys(RATE[r].out)[0];
let openI = '', shown = null, advice = null, note = '', lastK = '';
const usable = App.usable = r => !S.prog.limit || !lk().locked?.has(r) && (!RATE[r].alt || mine().has(r));
const stateOf = () => App.last() || S.calc, costOf = x => Object.entries(x.raw).reduce((a, [i, v]) => a + (RAW[i] || 0) * v, 0);
const optsOf = i => Object.values(RATE).filter(r => !r.gen && !oreSwap(r) && !r.id.startsWith('Unpack') && main(r.id) === i).map(r => r.id);
const setAll = o => { const l = App.last(); if (l) { Object.assign(l, o); App.preview(l); } else App.setCalc(o); };
const from = r => { const o = OPENS['r:' + r]?.map(id => MS[id]), m = o?.find(m => m.kind !== 'r') || o?.[0]; return RATE[r].alt || !m ? App.srcOf(RATE[r]) : m.kind === 'r' ? `${_`Recherche du M.A.M.`} · ${esc(tr(m.en))}` : `${_`Palier ${m.tier}`} · ${esc(tr(m.en))}`; };

// Impossible telle quelle ? On retire les choix fautifs ; et si aucune recette de base ne fait la pièce, on prend la seule qui existe. → choix corrigés, ou null
App.recFix = (q, rec, alts) => {
  const go = (p, a = q.alts) => App.best({ ...q, alts: a, pins: p }).s; let keep = {}, out = [];
  if (go(keep).ok) { for (const i in rec) if (go({ ...keep, [i]: rec[i] }).ok) keep[i] = rec[i]; else out.push(i); if (!out.length) return null; note = _`Choix retiré, impossible dans cette usine : ${out.map(i => esc(name(i))).join(', ')}.`; return keep; }
  if (alts !== 'std') return null; const own = q.alts || new Set(), pool = S.prog.limit ? mine() : 'all', f = go({}, pool); if (!f.ok) return null;
  let add = Object.keys(f.recipes).filter(r => RATE[r].alt && !own.has(r)); for (const r of [...add]) { const L = add.filter(x => x !== r); if (go({}, new Set([...own, ...L])).ok) add = L; }
  keep = Object.fromEntries(add.map(r => [main(r), r])); if (!go(keep).ok) return null;
  note = _`Aucune recette de base ne suffit. Recette retenue : ${add.map(r => esc(RATE[r].name)).join(', ')}.`; return keep;
};
App.recNote = () => note = '';
// Choix encore valables : débloqués, et portant sur une pièce de l'usine quand le produit voulu a changé
App.recClean = rec => { for (const i in rec) if (!RATE[rec[i]] || !usable(rec[i])) delete rec[i]; return rec; };
App.recPrune = (c, s) => { const w = App.kindKey(c); if (c.recW === w) return; const m = new Set(Object.keys(s.recipes).filter(r => !RATE[r].gen).map(main)); if (c.recW) for (const i in c.rec) if (!m.has(i)) delete c.rec[i]; c.recW = w; };

// Conseil : ce que d'autres recettes économiseraient, calculé avec exactement ces choix. Rien n'est appliqué.
App.recTip = (q, s, hand, alts) => {
  advice = null; if (alts === 'all' || q.mix) return '';
  for (const pool of S.prog.limit ? [mine(), 'all'] : ['all']) {
    const b = App.best({ ...q, alts: pool, pins: undefined }, hand).s; if (!b.ok) continue;
    const big = {}; for (const r in b.recipes) if (!RATE[r].gen && !(main(r) in RAW) && (!big[main(r)] || b.recipes[r] > b.recipes[big[main(r)]])) big[main(r)] = r;
    const L = Object.values(big).filter(r => RATE[r].alt && !(r in s.recipes)); if (!L.length) continue;
    const rec = { ...q.pins, ...Object.fromEntries(L.map(r => [main(r), r])) }, p = App.best({ ...q, pins: rec }, hand).s; if (!p.ok) continue;
    const less = 1 - costOf(p) / costOf(s), more = p.t / s.t - 1;
    if (q.max ? !(more > .02 && Object.keys(p.raw).every(i => i === 'Water' || i in s.raw)) : !(less > .05)) continue;
    advice = L; return `<button class="tip" data-act="r-tip">${q.max ? _`Des recettes alternatives donneraient ${nf(Math.round(more * 100))} % de production en plus :` : _`Des recettes alternatives exigeraient ${nf(Math.round(less * 100))} % de ressources en moins :`} ${L.slice(0, 4).map(r => esc(RATE[r].name)).join(', ')}${L.length > 4 ? '…' : '.'} ${_`Toucher pour le détail.`}</button>`;
  }
  return '';
};

// Effet d'une recette sur l'usine affichée
const tally = s => ({ c: costOf(s), n: Object.values(s.recipes).reduce((a, v) => a + Math.ceil(v - 1e-3), 0), w: Object.entries(s.recipes).reduce((a, [r, v]) => a + RATE[r].mw * v, 0), t: s.t });
const sg = d => (d > 0 ? '+' : d < 0 ? '−' : '') + nf(Math.abs(d)), pc = (a, b) => App.pcs(sg(b > 1e-6 ? Math.round((a / b - 1) * 100) : 0));
function effect(i, r) {
  const { q, s, hand } = App.sol(), x = App.best({ ...q, pins: { ...q.pins, [i]: r } }, hand).s; if (!x.ok || !q.max && x.t < s.t * .999) return { no: _`Impossible seule dans cette usine.` };
  if (!(r in x.recipes)) return { no: _`Inutile ici : un sous-produit fournit déjà cette pièce.` };
  const a = tally(x), b = tally(s), good = q.max ? a.t > b.t * 1.005 : a.c < b.c * .995, bad = q.max ? a.t < b.t * .995 : a.c > b.c * 1.005;
  return { h: `<small class="ef"><em class="${good ? 'ok' : bad ? 'ko' : ''}">${q.max ? _`Production ${pc(a.t, b.t)}` : _`Ressources ${pc(a.c, b.c)}`}</em><em>${_`Machines ${sg(a.n - b.n)}`}</em><em>${_`Courant ${pc(a.w, b.w)}`}</em></small>` };
}
// Une ligne par pièce, du produit fini vers les matières
function rowsOf({ s, goals }) {
  const by = {}, seen = [], P = Object.keys(s.recipes); for (const r of P) if (!RATE[r].gen) (by[main(r)] ||= []).push(r);
  const todo = [...Object.keys(goals), ...P.filter(r => RATE[r].gen).flatMap(r => Object.keys(RATE[r].netIn))]; for (const i of todo) if (!seen.includes(i)) { seen.push(i); for (const r of by[i] || P.filter(r => i in RATE[r].netOut)) todo.push(...Object.keys(RATE[r].netIn)); }
  Object.keys(by).forEach(i => seen.includes(i) || seen.push(i));
  return seen.filter(i => i !== 'Power' && !(i in RAW)).map(i => ({ i, L: (by[i] || []).sort((a, b) => s.recipes[b] - s.recipes[a]), via: P.filter(r => !RATE[r].gen && i in RATE[r].netOut) })).filter(e => e.L.length || e.via.length && optsOf(e.i).length);
}
const title = r => esc(RATE[r].alt || LANG === 'en' ? RATE[r].name : name(main(r)));
function choices(i, L) {
  const { q, s } = App.sol(), need = L.reduce((a, r) => a + s.recipes[r] * RATE[r].netOut[i], 0) || Object.keys(s.recipes).reduce((a, r) => a + (RATE[r].netIn[i] || 0) * s.recipes[r], 0) || 1;
  const all = optsOf(i).sort((a, b) => !usable(a) - !usable(b) || RATE[a].alt - RATE[b].alt || L.includes(b) - L.includes(a));
  return `<div class="rcs" role="group" aria-label="${esc(name(i))}">${all.map(r => {
    const R = RATE[r], on = L.includes(r), free = usable(r), e = on && L.length === 1 ? { h: '' } : effect(i, r), off = (!free || !!e.no) && !on, k = need / R.netOut[i];
    return `<button class="rco${on ? ' on' : ''}${free ? '' : ' lk'}${off ? ' off' : ''}" ${off ? 'aria-disabled="true"' : `data-act="r-set" data-i="${i}" data-v="${r}"`} aria-pressed="${on}"><span class="pic">${free ? mach(R.m) : LOCK}</span><span><b>${title(r)}</b> <span class="tag${R.alt ? '' : ' bs'}">${R.alt ? _`alternative` : _`recette de base`}</span>${on ? ` <span class="tag use">${_`utilisée`}</span>` : advice?.includes(r) ? ` <span class="tag adv">${_`conseillée`}</span>` : ''}
    <span class="ing">${Object.entries(R.netIn).map(([x, v]) => `<span title="${esc(name(x))}">${icon(x)}${nf(v * k)}</span>`).join('')}<i>→</i><span>${icon(i)}${nf(need)}</span></span><small>${esc(mname(R.m))} ×${Math.max(1, Math.ceil(k - 1e-3))}</small>${free ? '' : `<small class="src">${from(r)}</small>`}${e.no ? `<small class="src">${e.no}</small>` : e.h}</span></button>`;
  }).join('')}${i in (q.pins || {}) ? `<button class="bt" data-act="r-un" data-i="${i}">${_`Reprendre le choix d’origine`}</button>` : ''}</div>`;
}
App.recBox = () => { if (App.noRec()) return `<p class="nt">${_`Recettes de base partout. Pour en choisir d’autres, bâtissez la source voulue à part.`}</p>`;
  const c = stateOf(), sl = App.sol(), alts = c.alts || 'std', rec = c.rec || {}, k = App.last()?.title || App.kindKey(c); if (k !== lastK) { lastK = k; openI = ''; shown = null; c.tipped = 0; }
  const R = sl ? rowsOf(sl) : [], isNew = e => e.i in rec || e.L.some(r => RATE[r].alt && r in DRIVE), n = R.filter(isNew).length, vis = shown ?? R.length <= 12, mod = n || alts !== 'std' || Object.keys(rec).length;
  const sw = [['std', _`Base`], ...(S.prog.limit || S.set.alts.length ? [['mine', _`Mes alternatives (${mine().size})`]] : []), ...(S.prog.limit ? [] : [['all', _`Toutes`]])], miss = (advice || []).filter(r => !R.some(e => e.i === main(r)));
  return `<section class="rcb${mod ? ' mod' : ''}"><button class="rch" data-act="r-fold" data-v="${+!vis}" aria-expanded="${vis}"><span><b>${_`Recettes de cette usine`}</b><small>${n ? _`Modifiées : ${n} sur ${R.length}` : _`Recettes de base partout`}</small></span><i>${vis ? '−' : '+'}</i></button>${note ? `<p class="nt">${note}</p>` : ''}
  ${vis ? `<div class="rcg"><span>${_`Pour toute l’usine`} ${inf('alts')}</span>${seg('c-alts', sw, alts)}</div>${mod ? `<button class="bt wide" data-act="r-base">${_`Revenir aux recettes de base`}</button>` : ''}${c.tipped && miss.length ? `<p class="nt">${_`Conseillées aussi, pour des pièces absentes de l’usine actuelle : ${miss.map(r => `${title(r)}${usable(r) ? '' : ` (${from(r)})`}`).join(', ')}.`}</p>` : ''}${c.tipped && advice?.some(usable) ? `<button class="bt wide" data-act="r-adv">${_`Appliquer les recettes conseillées`}</button>` : ''}
  <div class="rcl">${R.map(e => { const many = optsOf(e.i).length > 1 || !e.L.length, on = many && openI === e.i, t = isNew(e), hint = c.tipped && advice?.find(r => main(r) === e.i), m = e.L.length ? e.L.map(title).join(' + ') : _`Sous-produit : ${e.via.map(title).join(', ')}`, in_ = `<span class="pic">${icon(e.i)}</span><span><b>${esc(name(e.i))}</b><small>${m}${e.L.length ? ` · ${esc(mname(RATE[e.L[0]].m))} ×${e.L.reduce((a, r) => a + Math.ceil(sl.s.recipes[r] - 1e-3), 0)}` : ''}</small>${t ? `<span class="tag use">${_`modifiée`}</span>` : hint ? `<span class="tag adv">${usable(hint) ? '' : LOCK}${_`Conseil : ${title(hint)}`}</span>` : ''}</span>`;
    return many ? `<button class="rcr${t ? ' mod' : ''}" data-act="r-open" data-i="${e.i}" aria-expanded="${on}">${in_}<i>${on ? '−' : '+'}</i></button>${on ? choices(e.i, e.L) : ''}` : `<div class="rcr one">${in_}</div>`; }).join('')}</div>` : ''}</section>`;
};
const redraw = App.recDraw = () => { const b = $('#rec-box'); if (b) b.innerHTML = App.recBox(); }, focusRow = i => $(`#rec-box [data-act="r-open"][data-i="${i}"]`)?.focus({ preventScroll: true });
Object.assign(A, {
  'r-fold': d => { shown = d.v === '1'; redraw(); $('#rec-box .rch')?.focus({ preventScroll: true }); }, 'r-open': d => { openI = openI === d.i ? '' : d.i; redraw(); focusRow(d.i); },
  'r-set': d => {
    const { q, s, hand } = App.sol(), rec = { ...stateOf().rec }, L = Object.keys(s.recipes).filter(r => !RATE[r].gen && main(r) === d.i); if (L.length === 1 && L[0] === d.v) return;
    delete rec[d.i]; const b = App.best({ ...q, pins: rec }, hand).s, was = b.ok ? Object.keys(b.recipes).filter(r => !RATE[r].gen && main(r) === d.i) : []; if (was.length !== 1 || was[0] !== d.v) rec[d.i] = d.v; // déjà le choix d'origine : rien à imposer
    setAll({ rec }); focusRow(d.i);
  },
  'r-un': d => { const rec = { ...stateOf().rec }; delete rec[d.i]; setAll({ rec }); focusRow(d.i); }, 'r-base': () => { openI = ''; setAll({ rec: {}, alts: 'std', tipped: 0 }); },
  'r-tip': () => { stateOf().tipped = 1; shown = true; openI = ''; redraw(); $('#rec-box')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  'r-adv': () => setAll({ rec: { ...stateOf().rec, ...Object.fromEntries(advice.filter(usable).map(r => [main(r), r])) }, tipped: 0 }),
  'c-alts': d => setAll({ alts: d.v, rec: {}, tipped: 0 }),
  // Usine déjà bâtie : les recettes débloquées d'abord, les autres en sombre
  swap: () => {
    const { n, i, q } = App.swapOf(), L = App.recipesFor(i).filter(r => r.id !== n.r).sort((a, b) => !usable(a.id) - !usable(b.id));
    App.open(_`Autre recette`, `<p>${_`Pour garder ${nf(q)}${App.unit(i)} de ${App.low(i)}.`}</p>${L.map(r => usable(r.id) ? App.recRow(r, q / r.netOut[i], `data-act="swapto" data-v="${r.id}"`) : App.recRow(r, q / r.netOut[i], 'aria-disabled="true"').replace('class="li"', 'class="li lk rlk"').replace('</div>', `<small class="src">${LOCK}${from(r.id)}</small></div>`)).join('')}`);
  },
});
}
