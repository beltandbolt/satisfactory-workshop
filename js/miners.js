// Mémoire des foreuses et des extracteurs. Une foreuse tourne à plein ; ce que son usine n'utilise pas reste disponible pour les suivantes de la même partie.
// Rien n'est noté à part : la réserve d'une usine enregistrée = ce que ses extracteurs sortent à 100 %, moins ce qu'elle prend, moins ce que d'autres lui empruntent.
// Un emprunt est un nœud « src » marqué sh:1, from: l'usine qui prête. Il ne compte aucune foreuse, puisqu'elle est déjà bâtie là-bas.
{
const { S, A, nf, name, mname, esc, icon } = App, EPS = 1e-3, own = n => n.k === 'src' && !n.sh && !n.via && n.item in RAW && n.item !== 'Water', mkOf = p => (p.gear || S.set).mk; // l'eau est partout : personne ne l'emprunte à une autre usine
const units = (n, mk, p) => n.item === 'NitrogenGas' ? Math.ceil((extractor(n, mk)?.n || 1) - EPS) : App.ed.cnt(n, p);
const live = () => S.plans.filter(p => p.nodes.length && (p.saved || p === App.ed.P));
// Capacité libre, emprunts non déduits : par usine enregistrée { id: { item: q } }, puis par filon marqué à la main sur la carte ('node_12').
// Un filon relié à une usine remplace une de ses foreuses supposées « normales » par la vraie : sa pureté, son modèle, sa cadence.
function stock() {
  const F = {}, N = App.nodes?.() || []; for (const p of live()) { const f = F[p.id] = {}, k = {}, per = {}, mk = mkOf(p); for (const n of p.nodes) if (own(n)) { const e = extractor(n, mk); if (!e) continue; const u = units(n, mk, p); f[n.item] = (f[n.item] || 0) + u * e.per - n.rate; k[n.item] = (k[n.item] || 0) + u; per[n.item] = e.per; } for (const x of N) if (x.p === p.id && k[x.item]-- > 0) f[x.item] += x.cap - per[x.item]; }
  for (const x of N) if (!hosted(x) && x.q !== undefined) F[x.id] = { [x.item]: x.cap - x.q }; return F;
}
const hosted = x => x.p && S.plans.some(p => p.id === x.p && p.saved && p.nodes.some(n => own(n) && n.item === x.item));
// Ce qu'on peut encore prêter. Négative : on lui emprunte plus qu'elle n'a.
function pool() { const F = stock(); for (const id in F) for (const i in F[id]) F[id][i] = Math.max(0, F[id][i]); for (const p of live()) for (const n of p.nodes) if (n.sh && F[n.from]) F[n.from][n.item] = (F[n.from][n.item] || 0) - n.rate; return F; }
// Usines enregistrées qui extraient elles-mêmes cette ressource, et celle à qui un filon qu'on vient de marquer appartient sans doute : la plus ancienne qui a encore une foreuse sans filon
const hosts = i => S.plans.filter(p => p.saved).map(p => { const L = p.nodes.filter(n => own(n) && n.item === i), mk = mkOf(p); return { p, k: L.reduce((t, n) => t + units(n, mk, p), 0), used: L.reduce((t, n) => t + n.rate, 0) }; }).filter(x => x.k), guess = i => { const N = App.nodes(), x = hosts(i).filter(x => N.filter(n => n.p === x.p.id && n.item === i).length < x.k).pop(); return x ? x.p.id : ''; };
const takers = id => S.plans.filter(p => p.saved || p === App.ed.P).map(p => [p, p.nodes.reduce((t, n) => t + (n.sh && n.from === id ? n.rate : 0), 0)]).filter(e => e[1] > EPS);
const taken = () => { const o = {}; for (const x of App.nodes?.() || []) if (!hosted(x) && x.q > 0) o[x.item] = (o[x.item] || 0) + x.q; return o; }; // pris à la main sur la carte : compte aussi dans la part de la carte
const nameOf = id => /^node_/.test(id) ? App.nodeName(id.slice(5)) : id === App.ed.P?.id && !S.plans.find(p => p.id === id)?.saved ? _`cette usine` : S.plans.find(p => p.id === id)?.name || '';
// Comment sortir q de la ressource i : on n'emprunte que si cela évite de bâtir une foreuse, et seulement ce qu'il faut pour que les nouvelles tournent à plein.
function share(i, q, to) { // to : usine à laquelle on ajoute, ou rien pour une nouvelle
  const mk = to?.gear?.mk || S.set.mk, e = i === 'Water' ? extractor({ item: i, rate: q }, mk) : i in RAW ? extractor({ item: i, rate: q }, mk) : null; if (!e) return null; const need = Math.ceil(e.n - EPS), o = { i, q, e, need, m: need, own: q, L: [] }; if (i === 'Water' || S.set.mine === false) return o;
  const F = pool(), L = Object.entries(F).filter(([id, f]) => f[i] > .05 && (id !== App.ed.P?.id || S.plans.find(p => p.id === id)?.saved || to)).map(([id, f]) => [id, f[i]]).sort((a, b) => b[1] - a[1]), free = L.reduce((s, x) => s + x[1], 0), m = Math.max(0, Math.ceil((q - free) / e.per - EPS)); if (m >= need) return o;
  let left = Math.max(0, q - m * e.per); if (left < .01) return o; o.m = m; o.own = q - left; const one = L.filter(x => x[1] >= left - EPS).pop(); // une seule usine suffit : la plus petite réserve qui convient, pour garder les grosses
  for (const [id, f] of one ? [one] : L) { const t = Math.min(left, f); if (t > EPS) o.L.push({ id, q: t, name: nameOf(id), f }); left -= t; if (left < EPS) break; } return o;
}
// Au moment de bâtir : coupe chaque source en « mes foreuses » et « empruntée à telle usine »
const split = to => add => { for (const n of [...add]) { if (!own(n)) continue; const o = share(n.item, n.rate, to); if (!o?.L.length) continue; const L = o.L.map(x => ({ id: uid(), k: 'src', item: n.item, rate: x.q, sh: 1, from: x.id, x: 0, y: 0 })); if (o.own > EPS) n.rate = o.own; else add.splice(add.indexOf(n), 1); add.push(...L); } };
// Un prêteur supprimé, réduit ou agrandi peut ne plus suffire : l'emprunt redevient une vraie foreuse. Les emprunts les plus récents cèdent d'abord.
function fix() {
  if (!S.plans.some(p => p.nodes.some(n => n.sh))) return []; const F = stock(), hit = [];
  for (const p of [...S.plans].reverse()) for (const n of p.nodes) if (n.sh) { const f = F[n.from]; if (f && f[n.item] >= n.rate - .02) { f[n.item] -= n.rate; continue; } delete n.sh; delete n.from; if (!hit.includes(p)) hit.push(p); }
  return hit;
}
const check = quiet => { const L = fix(); if (!L.length) return; const P = App.ed.P; for (const p of L) if (p !== P) App.keep(p); if (!quiet && L.includes(P)) { App.ed.touch(); App.redo_?.(); } App.ed.toast(L.length > 1 ? _`${L.length} usines perdent un extracteur partagé : j’en ai remis un à chacune.` : _`« ${L[0].name} » perd un extracteur partagé : je lui en ai remis un.`); };
// Texte d'une ligne de ressource dans le calculateur
const pc = x => App.pcs(nf(x * 100)), line = (i, q, to) => { const o = q > EPS && share(i, q, to); if (!o) return ''; const { e, m, own: w, L } = o, from = L.map(x => _`${nf(x.q)}${App.unit(i)} de « ${esc(x.name)} »`).join(', ');
  if (!m) return `<span class="mn ok">${_`Déjà extrait : ${from}`}</span>`; const k = `${m} × ${esc(mname(e.m))}`, r = m * e.per - w; return `<span class="mn${L.length ? ' ok' : ''}">${L.length ? _`${k} à ${pc(1)}, et ${from}` : _`${k}, à ${pc(w / (m * e.per))}`}${i !== 'Water' && r > .05 ? ` · ${_`reste ${nf(r)}${App.unit(i)}`}` : ''}</span>`; };
// Un peu plus de débit remplit parfois une foreuse sans en ajouter aucune : on le propose, sans jamais l'imposer.
function fill(s, got) {
  let f = Infinity, who = ''; for (const [i, q] of Object.entries(s.raw)) { if (i === 'Water' || q < .01) continue; const o = share(i, q); if (!o) continue; const c = o.m ? (o.m * o.e.per + o.L.reduce((t, x) => t + x.f, 0)) / q : o.L.reduce((t, x) => t + x.f, 0) / q; if (c < f) { f = c; who = i; } }
  const r = Math.floor(got * f * 100 + 1e-6) / 100; return who && f < 1.35 && r > got * 1.004 ? { r, i: who } : null;
}
const tip = (s, got) => { const c = S.calc, o = c.kind === 'part' && c.mode === 'rate' && s.t > .999 && fill(s, got); return o ? `<button class="tip mnf" data-act="c-fill" data-v="${o.r}">${_`Monter à ${`<b>${nf(o.r, 2)}${App.unit(c.want)}</b>`} : l’extraction de ${App.low(o.i)} tourne à plein, sans extracteur de plus`}</button>` : ''; };
const sw = () => Object.values(pool()).some(f => Object.values(f).some(q => q > .05)) || S.set.mine === false ? `<button class="sw${S.set.mine === false ? '' : ' on'}" data-act="c-mine" aria-pressed="${S.set.mine !== false}"><span>${_`Utiliser la réserve de mes extracteurs`}<small>${_`Les extracteurs de vos usines enregistrées sortent parfois plus qu’il ne faut. J’y puise avant d’en ajouter.`}</small></span></button>` : '';
// Fiche d'une source de l'usine ouverte
function note(n, L) {
  const P = App.ed.P, i = n.item, u = App.unit(i); if (n.sh) { const p = S.plans.find(p => p.id === n.from), nd = /^node_/.test(n.from) && n.from.slice(5); return `<div class="mnb"><p>${_`Vient d’un extracteur de « ${esc(nameOf(n.from))} », qui a de la réserve. Aucun extracteur à ajouter ici : tirez seulement la ligne.`}</p><div class="bts">${nd ? `<button class="bt" data-act="m-see" data-i="${nd}">${_`Voir sur la carte`}</button>` : ''}${p && p !== P ? `<button class="bt" data-act="p-open" data-v="${p.id}">${_`Voir cette usine`}</button>` : ''}<button class="bt" data-act="mn-own">${_`Bâtir mon propre extracteur`}</button></div></div>`; }
  if (!own(n)) return ''; const free = pool()[P.id]?.[i] || 0, to = S.plans.filter(p => p !== P && (p.saved || p === P)).map(p => [p, p.nodes.reduce((t, m) => t + (m.sh && m.from === P.id && m.item === i ? m.rate : 0), 0)]).filter(e => e[1] > EPS);
  return `${to.length ? `<p class="nt">${_`Alimente aussi : ${to.map(([p, q]) => `« ${esc(p.name)} » (${nf(q)}${u})`).join(', ')}.`}</p>` : ''}${free > .05 ? `<p class="nt mnr">${_`Réserve à pleine cadence : ${`<b>${nf(free)}${u}</b>`}.`} ${P.saved ? _`Je la proposerai à vos prochaines usines.` : _`Enregistrez l’usine : je la proposerai aux suivantes.`}</p>` : ''}`;
}
const free = i => Object.entries(pool()).reduce((t, [id, f]) => t + (/^node_/.test(id) || S.plans.find(p => p.id === id)?.saved ? Math.max(0, f[i] || 0) : 0), 0);
App.digs = { nameOf, hosts, guess, takers, taken, share, split, check, line, tip, sw, note, free, pool, fill };
Object.assign(A, { 'c-mine': () => { S.set.mine = S.set.mine === false; App.local(); A.calc({}); }, 'c-fill': d => App.setCalc({ mode: 'rate', rate: +d.v }), 'mn-own': () => App.ed.act(() => { const n = App.ed.C.N[App.ed.sel]; delete n.sh; delete n.from; }) });
}
