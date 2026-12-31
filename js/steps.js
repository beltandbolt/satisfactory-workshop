// Le montage, étape par étape, comme un livret Lego : une étape = un bloc de machines, ses pièces, ses lignes, et le plan qui n'éclaire que lui.
// L'ordre vient des branchements : rien n'est proposé avant ce qui l'alimente, et chaque branche se termine avant qu'on passe à la suivante. L'avancement est celui des machines cochées « construites » : il n'y a rien d'autre à retenir.
function buildSteps(plan, C) {
  const N = plan.nodes.filter(n => !isLogi(n)), base = n => plan.man ? n.k === 'r' ? 'r' + n.r : [n.k, n.item, n.from, n.via].join('/') : n.g || n.id, IN = [], T = new Map(), up = {}, top = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }, join = (a, b) => { up[top(a)] = top(b); };
  for (const n of N) up[n.id] = n.id;
  // IN : [qui reçoit, pièce, débit, lignes, d'où, carrefours, réseau]
  if (!plan.man) { const net = new Map(); if (!plan.eq) for (const r of plan.rt || []) for (const id in r.at) { const k = id + ' ' + r.i; net.has(k) ? net.get(k).push(r) : net.set(k, [r]); }
    for (const l of plan.links) { const q = C.flow[l.id] || 0; if (q > .005 && C.N[l.a] && C.N[l.b]) IN.push([l.b, l.i, q, [l], [l.a], [], (net.get(l.b + ' ' + l.i) || []).filter(r => l.a in r.at)]); } }
  else {
    const at = {}; for (const l of plan.links) for (const s of ['a', 'b']) if (l[s]) (at[l[s]] ||= []).push([l, s]);
    for (const n of N) for (const [l0, s0] of at[n.id] || []) {
      const port = l0[s0 + 'p'] || ''; if (port[0] !== 'i') continue; const i = port.slice(2), L = new Set(), from = [], J = new Set(), go = (l, s) => { if (L.has(l)) return; L.add(l); const e = s === 'a' ? 'b' : 'a', m = C.N[l[e]]; if (!m) return; if (!isLogi(m)) { if ((l[e + 'p'] || '')[0] === 'o') from.push(m.id); return; } J.add(m); for (const [x, t] of at[m.id] || []) if (x !== l && (m.k === 'tee' || t === 'b')) go(x, t); };
      go(l0, s0); IN.push([n.id, i, l0.fl?.[i] ?? Math.abs(C.flow[l0.id] || 0), [...L], from, [...J], [...L]]);
    }
  }
  // Une étape ne dépasse pas une ligne : les machines pareilles nourries par le même convoyeur vont ensemble, les autres attendent leur tour. Sans réseau connu, tout le groupe reste entier.
  const G = {}, first = new Map(), cut = plan.man || !plan.eq && plan.rt?.length; for (const n of N) (G[base(n)] ||= []).push(n); if (!cut) for (const L of Object.values(G)) L.forEach(n => join(n.id, L[0].id));
  else { for (const [b, i, , , , , R] of IN) for (const r of R) { const k = base(C.N[b]), m = first.get(r) || first.set(r, {}).get(r); m[k] ? join(b, m[k]) : m[k] = b; }
    const fed = new Set(IN.map(e => e[0])), to = {}; for (const [b, , , , A] of IN) for (const a of A) (to[a] ||= new Set()).add(top(b)); for (const L of Object.values(G)) { const by = {}; for (const n of L) if (!fed.has(n.id)) for (const t of to[n.id] || ['-']) by[t] ? join(n.id, by[t]) : by[t] = n.id; } }
  const U = new Map(), of = {}, taken = new Set(); for (const n of N) { const k = of[n.id] = top(n.id); if (!U.has(k)) U.set(k, { k, base: base(n), nodes: [], in: {}, out: {}, links: new Set(), logi: [] }); U.get(k).nodes.push(n); }
  for (const [b, i, q, L, A, J] of IN) { const u = U.get(of[b]), S = A.filter(a => of[a] !== of[b]); if (!S.length && A.length) continue; const e = u.in[i] ||= { q: 0, from: new Set() }; e.q += q; L.forEach(l => u.links.add(l)); for (const a of S) { e.from.add(of[a]); (U.get(of[a]).out[i] ||= { q: 0, to: new Set() }).to.add(of[b]); } for (const x of J) if (!taken.has(x.id)) { taken.add(x.id); u.logi.push(x); } }
  for (const u of U.values()) for (const i in u.out) u.out[i].q = u.nodes.reduce((t, n) => t + (C.st[n.id].used?.[i] || 0), 0);
  const src = u => [...new Set(Object.values(u.in).flatMap(e => [...e.from]))], D = new Map(), deep = (k, st = new Set()) => { if (D.has(k)) return D.get(k); if (st.has(k)) return 0; st.add(k); const d = 1 + Math.max(0, ...src(U.get(k)).map(x => deep(x, st))); st.delete(k); D.set(k, d); return d; };
  const seen = new Set(), visit = (k, L) => { if (seen.has(k)) return; seen.add(k); for (const x of src(U.get(k)).sort((a, b) => deep(b) - deep(a))) visit(x, L); L.push(k); };
  const ends = [...U.values()].filter(u => !Object.keys(u.out).length), rank = u => u.nodes[0].k === 'out' ? 0 : u.nodes[0].k === 'sink' ? 2 : 1, list = [];
  for (const u of [...ends.sort((a, b) => rank(a) - rank(b) || deep(b.k) - deep(a.k)), ...U.values()]) { // une branche secondaire (un reste à broyer) se place juste après ce qui la nourrit
    const L = []; visit(u.k, L); if (!L.length) continue; const pre = Math.max(-1, ...L.flatMap(k => src(U.get(k))).filter(k => !L.includes(k)).map(k => list.indexOf(k))); pre < 0 ? list.push(...L) : list.splice(pre + 1, 0, ...L);
  }
  const O = list.map(k => U.get(k)), n = {}; for (const u of O) u.no = n[u.base] = (n[u.base] || 0) + 1; for (const u of O) u.of = n[u.base]; return O;
}
if (typeof App !== 'undefined') (() => {
const E = App.ed, { $, CELL, V, esc, nf, name, mname, unit, act, seg } = E, { S, A, mw } = App, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'stv'; svg.style.display = 'none'; $('#world').append(svg);
let on = '', L = [], cur = 0, all = false, list = false; // on : l'usine suivie ; all : usine entière à l'écran ; list : sommaire ouvert
const X_ = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', OK = '<svg viewBox="0 0 24 24"><path d="M5 12.500l5 5L19 7"/></svg>';
const live = () => !!on && on === E.P.id && S.view === 'build', real = u => u.nodes.some(n => App.whatOf(n)), done = u => u.nodes.every(n => n.done), left = () => { const k = L.findIndex(u => !done(u)); return k < 0 ? L.length : k; };
const what = u => { let k = 0, m = ''; for (const n of u.nodes) { const w = App.whatOf(n); if (w) { m = w[0]; k += w[1]; } } return { m, k, n: u.nodes[0] }; }, one = n => n.k === 'r' && RATE[n.r].gen ? mname(RATE[n.r].m) : n.k === 'r' ? App.rname(n.r) : name(n.item);
const who = K => [...K].map(k => L.find(u => u.k === k)).filter(Boolean).map(u => { const n = u.nodes[0]; return `<b>${L.indexOf(u) + 1}</b> ${esc(n.k === 'out' ? _`Livraison` : n.k === 'sink' ? mname('ResourceSink') : one(n))}`; }).join(', ');
// Une ligne : la pièce, son débit, le convoyeur à prendre, et le numéro de l'étape au bout
const wire = (i, q, K, dir) => { const f = fluid(i), ln = E.lanes(i, q); return `<div class="stl"><span class="pic">${icon(i)}</span><span><b>${esc(name(i))} · ${nf(q)}${unit(i)}</b><small>${ln > 1 ? ln + ' × ' : ''}${f ? _`Tuyau` : _`Convoyeur`} ${E.mkOf(i, q)}${K.size ? ` · ${dir ? '→' : '←'} ${who(K)}` : ''}</small></span></div>`; };
const pure = u => [...new Set(u.nodes.map(n => n.k === 'r' ? Math.round(n.c * 100) / 100 : 100))];
function panel(el) {
  const N = L.length, end = cur >= N, head = (t, s) => `<div class="hd"><div><h2>${t}</h2><p>${s}</p></div><button class="x" data-act="st-off" aria-label="${_`Fermer`}">${X_}</button></div><div class="bar mtb"><i style="width:${N ? L.filter(done).length / N * 100 : 0}%"></i></div>`;
  const foot = `<div class="row stx"><button data-act="st-list" class="${list ? 'on' : ''}">${_`Toutes les étapes`}</button><button data-act="st-all" class="${all ? 'on' : ''}">${_`Usine entière`}</button></div>`;
  if (list) return el.innerHTML = head(_`Montage`, _`${L.filter(done).length} étapes faites sur ${N}`) + `<div class="sts">${L.map((u, k) => { const w = what(u); return `<button data-act="st-to" data-v="${k}" class="${k === cur ? 'on' : ''}${done(u) ? ' ok' : ''}"><i>${done(u) ? OK : k + 1}</i><span class="pic">${w.m ? mach(w.m) : icon(w.n.item)}</span><span><b>${esc(one(w.n))}${u.of > 1 ? ` <em>${u.no}/${u.of}</em>` : ''}</b><small>${w.m ? `${nf(w.k)} × ${esc(mname(w.m))}` : _`Ligne à tirer`}</small></span></button>`; }).join('')}</div>` + foot;
  if (end) return el.innerHTML = head(_`Montage terminé`, _`${N} étapes faites sur ${N}`) + `<div class="stp1"><span class="pic">${OK}</span><p>${_`Tout est bâti et branché. Un rendement remarquable, compte tenu des moyens employés.`}</p></div>${E.P.saved ? '' : `<button class="cta" data-act="keep">${_`Enregistrer dans Ma base`}</button>`}<div class="bts"><button class="bt" data-act="st-to" data-v="${N - 1}">${_`Précédent`}</button><button class="bt" data-act="st-off">${_`Fermer`}</button></div>` + foot;
  const u = L[cur], { m, k, n } = what(u), C = E.C, r = n.k === 'r' && RATE[n.r], ok = done(u), clk = pure(u), use = u.nodes.reduce((t, n) => t + Math.max(0, C.st[n.id].mw || 0), 0), so = L.slice(0, cur + 1).flatMap(u => u.nodes).reduce((t, n) => t + Math.max(0, C.st[n.id].mw || 0), 0);
  const cost = {}; if (m) for (const [i, q] of Object.entries(COSTS[m] || {})) cost[i] = q * k; const lg = {}; for (const x of u.logi) { const b = MAN.kind(x); lg[b] = (lg[b] || 0) + 1; for (const [i, q] of Object.entries(COSTS[b] || {})) cost[i] = (cost[i] || 0) + q; }
  const set = []; if (r && !r.gen) set.push(_`Recette : ${`<b>${esc(App.rname(n.r))}</b>`}`); if (r && clk.some(c => Math.abs(c - 100) > .05)) set.push(_`Cadence : ${`<b>${clk.map(c => App.pcs(nf(c))).join(', ')}</b>`}`); if (n.k === 'src' && C.st[n.id].ext && !n.sh && n.item !== 'Water') set.push(_`Filon : ${`<b>${{ imp: _`Impur`, norm: _`Normal`, pur: _`Pur` }[n.pur || 'norm']}</b>`}`); if (n.k === 'src' && n.sh) set.push(_`Partez de l’extracteur déjà bâti : ${`<b>${esc(App.digs.nameOf(n.from))}</b>`}`);
  const I = Object.entries(u.in), O = Object.entries(u.out);
  el.innerHTML = head(_`Étape ${cur + 1} sur ${N}`, `${esc(one(n))}${u.of > 1 ? ' · ' + _`ligne ${u.no} sur ${u.of}` : ''}${ok ? ' · ' + _`déjà construite` : ''}`) +
    `<div class="stp1"><span class="pic">${m ? mach(m) : icon(n.item)}</span><div>${m ? `<b class="stn">${nf(k)} ×</b> <b>${esc(mname(m))}</b>` : `<b>${esc(name(n.item))}</b>`}${set.map(t => `<small>${t}</small>`).join('')}</div></div>
    ${Object.keys(lg).length ? `<div class="mini">${Object.entries(lg).map(([b, q]) => `<span>${MAN.icon(b)}<span><b>×${q}</b> ${esc(mname(b))}</span></span>`).join('')}</div>` : ''}
    ${I.length ? `<h3>${_`Entrées`}</h3>${I.map(([i, e]) => wire(i, e.q, e.from, 0)).join('')}` : ''}${O.length ? `<h3>${_`Sorties`}</h3>${O.map(([i, e]) => wire(i, e.q, e.to, 1)).join('')}` : ''}
    ${Object.keys(cost).length ? `<h3>${_`Pièces pour cette étape`}</h3><div class="mini">${Object.entries(cost).sort((a, b) => b[1] - a[1]).map(([i, q]) => `<span>${icon(i)}<span><b>${nf(q)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : ''}
    ${use > .05 ? `<p class="nt">${_`Courant : ${mw(use)} pour cette étape, ${mw(so)} depuis le début.`}</p>` : ''}
    <div class="stf"><button class="bt" data-act="st-to" data-v="${cur - 1}" ${cur ? '' : 'disabled'} aria-label="${_`Précédent`}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="cta" data-act="st-ok">${ok ? _`Étape suivante` : _`C’est bâti, suivant`}</button></div>${ok ? `<button class="bt wide" data-act="st-un">${_`Pas encore construit`}</button>` : ''}` + foot;
}
// Voile sur tout le plan, troué à l'endroit de l'étape ; ses lignes par-dessus, en orange
function lines(u) {
  const P = E.P, had = new Set(), c = v => v * CELL, d = [], poly = p => 'M' + p.map(q => q.join(' ')).join('L'), ids = new Set(u.nodes.map(n => n.id)), LS = u.links.size ? [...u.links] : P.man ? P.links.filter(l => ids.has(l.a) || ids.has(l.b)) : P.links.filter(l => ids.has(l.a));
  for (const l of LS.slice(0, 1500)) { if (P.man) { d.push(poly(l.pts.map(q => q.map(c)))); continue; } if (!E.C.N[l.a] || !E.C.N[l.b]) continue;
    const r = !P.eq && P.rt?.find(r => covers(r, l)); if (r) { if (had.has(r)) continue; had.add(r); for (const s of r.seg) d.push(`M${c(s[0])} ${c(s[1])}L${c(s[2])} ${c(s[3])}`); for (const [id, x, y, x2, y2] of r.drop) if (E.C.N[id]) d.push(`M${c(x)} ${c(y)}L${c(x2)} ${c(y2)}`); }
    else if (P.eq) { const o = E.shifts()[l.id], v = E.curve(E.C.N[l.a], E.C.N[l.b], o.a, o.b); d.push(poly(Array.from({ length: 13 }, (_x, t) => v.at(t / 12)))); } else d.push(poly(E.elbow(l).xy)); }
  return [d.join(''), [...had].map(E.hubs).join('')];
}
function veil() {
  const u = live() && !all && !list && L[cur]; svg.style.display = u ? '' : 'none'; if (!u) return; const b = 1e5, z = n => sizeOf(n) * CELL, B = [...u.nodes, ...u.logi], hole = n => { const x = n.x * CELL - 9, y = n.y * CELL - 9, w = z(n) + 18; return `M${x} ${y}h${w}v${w}h${-w}z`; };
  const [ln, hb] = lines(u); svg.innerHTML = `<path class="v" fill-rule="evenodd" d="M${-b} ${-b}H${b}V${b}H${-b}z${B.map(hole).join('')}"/><path class="l0" d="${ln}"/><path class="l1" d="${ln}"/>${hb}${u.nodes.map(n => `<rect class="${n.done ? 'ok' : ''}" x="${n.x * CELL - 6}" y="${n.y * CELL - 6}" width="${z(n) + 12}" height="${z(n) + 12}" rx="14"/>`).join('')}`;
}
function look() { const u = L[cur]; if (!u || all) return E.fit(); const A = App.area(), N = [...u.nodes, ...u.logi], X = N.map(n => n.x * CELL), Y = N.map(n => n.y * CELL), x0 = Math.min(...X) - 130, x1 = Math.max(...X) + 226, y0 = Math.min(...Y) - 110, y1 = Math.max(...Y) + 206, w = A.r - A.l, h = A.b - A.t; V.s = Math.max(.12, Math.min(.85, w / (x1 - x0), h / (y1 - y0))); V.x = A.l + (w - (x1 - x0) * V.s) / 2 - x0 * V.s; V.y = A.t + (h - (y1 - y0) * V.s) / 2 - y0 * V.s; E.view(); }
const show = () => { E.render(); look(); }, to = k => { cur = Math.max(0, Math.min(L.length, k)); all = list = false; $('#insp').scrollTop = 0; show(); };
const mark = v => { const u = L[cur], big = E.P.nodes.length > LOT; act(() => u.nodes.forEach(n => { const m = E.P.nodes.find(x => x.id === n.id); m.done = v; m.ps?.forEach(q => q[2] = v); }), false, big); };
App.steps = {
  get on() { return live(); }, off: () => { on = ''; svg.style.display = 'none'; },
  draw: el => { if (!live()) return false; L = buildSteps(E.P, E.C); if (cur > L.length) cur = L.length; el.hidden = false; el.dataset.n = 'montage'; const y = el.scrollTop; panel(el); el.scrollTop = y; return true; }, veil,
  pick: id => { const k = L.findIndex(u => u.nodes.some(n => n.id === id)); if (k >= 0) to(k); }
};
Object.assign(A, {
  steps: () => { App.shut(); if (!E.P.nodes.length) return E.toast(_`Rien à monter pour l’instant.`); if (live()) return A['st-off'](); if (S.view !== 'build') App.go('build'); App.unsel(); on = E.P.id; L = buildSteps(E.P, E.C); $('#toast').classList.remove('on'); to(left()); },
  'st-off': () => { App.steps.off(); E.render(); E.fit(); }, 'st-to': d => to(+d.v), 'st-ok': () => { if (!L[cur]) return; if (!done(L[cur])) mark(true); const k = L.findIndex((u, k) => k > cur && !done(u)); to(k < 0 ? left() : k); }, 'st-un': () => { mark(false); show(); },
  'st-list': () => { list = !list; show(); const e = $('.sts .on'); e?.scrollIntoView({ block: 'center' }); }, 'st-all': () => { all = !all; list = false; show(); }
});
})();
