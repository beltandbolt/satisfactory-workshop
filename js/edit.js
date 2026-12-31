// Éditeur manuel : on tire, débranche, déplace et démolit chaque convoyeur et chaque tuyau. Le calcul est dans js/manual.js.
const MAN = { selL: null, pend: null };
{
const E = App.ed, { $, CELL, V, esc, nf, name, mname, unit, toast, act, render, select, seg, toWorld } = E, S = App.S, A = App.A;
const P = () => E.P, C = () => E.C, half = v => Math.round(v * 2) / 2, link = id => P().links.find(l => l.id === id), node = id => C().N[id], len = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
const LN = { split: 'Splitter', merge: 'Merger', tee: 'PipeJunction' }, kindOf = n => n.ov && P().links.some(l => n.k === 'split' ? l.a === n.id && l.ap === n.ov : l.b === n.id && l.bp === n.ov) ? n.k === 'split' ? 'SmartSplitter' : 'PriorityMerger' : LN[n.k], lname = n => mname(kindOf(n)); MAN.icon = k => k === 'PriorityMerger' ? `<span class="pm">${mach('Merger')}<i>1</i></span>` : mach(k); MAN.pic = n => MAN.icon(kindOf(n)); MAN.kind = kindOf;
const lineIc = fl => fl ? `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 33h15V15h25" fill="none" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/><path d="M4 33h15V15h25" fill="none" stroke="${E.CASE}" stroke-width="9.500" stroke-linejoin="round"/><path d="M4 33h15V15h25" fill="none" stroke="${E.line('Water')}" stroke-width="5" stroke-linejoin="round"/><path d="M9 24v18M38 6v18" stroke="${INK}" stroke-width="4"/></svg>` : mach('Belt');
const kind = l => l.fluid ? _`Tuyau` : _`Convoyeur`, own = l => l.fluid ? E.kit().pipe : E.kit().belt, tab = l => l.fluid ? PIPES : BELTS, cap = l => tab(l)[l.mk ?? own(l)] * (l.par || 1);
const midOf = (l, had) => { let b = 1; for (let i = 2; i < l.pts.length; i++) if (len(l.pts[i], l.pts[i - 1]) > len(l.pts[b], l.pts[b - 1])) b = i; const p = l.pts[b - 1], q = l.pts[b], at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (!had) return at(.5);
  const n = len(p, q), T = [.5, .36, .64, .24, .76].filter(t => t === .5 || Math.min(t, 1 - t) * n > .9), m = T.map(at).find(([x, y]) => !had.some(h => Math.abs(h[0] - x) < 1.5 && Math.abs(h[1] - y) < .75)) || at(.5); had.push(m); return m; }; // l'étiquette évite celles déjà posées

// ---- Dessin ----
let PT = []; // tous les branchements visibles, avec le lien qui les occupe
const pathOf = pts => 'M' + pts.map(p => r2(p[0] * CELL) + ' ' + r2(p[1] * CELL)).join('L');
const beltSvg = l => {
  const d = pathOf(l.pts), q = C().flow[l.id] || 0, on = MAN.selL === l.id, i = l.fluid ? Object.keys(l.fl || {})[0] || (l.i && l.i !== '*' ? l.i : 'vide') : '*', f = E.line(i), L = l.pts, z = L[L.length - 1], y = L[L.length - 2], a = Math.atan2(z[1] - y[1], z[0] - y[0]) * 180 / Math.PI, w = 13, back = !l.b ? 13 : l.bp[0] === 's' ? 10 : 18; // la flèche s'arrête avant le branchement, sinon il la cache
  return `<g data-l="${l.id}" class="${on ? 'on' : ''}">${on ? `<path d="${d}" stroke="#fa9549" stroke-width="${w + 12}"/>` : ''}${E.lineSvg(d, i, w, q > .005 ? l.rev ? 'rev' : true : false)}${l.fluid ? '' : `<path d="M${-15 - back} -9L${-back} 0L${-15 - back} 9Z" transform="translate(${z[0] * CELL} ${z[1] * CELL}) rotate(${a})" style="fill:${f};stroke:${INK};stroke-width:3"/>`}${E.marks(L.slice(1).map((e, k) => [...L[k], ...e].map(v => v * CELL)), `Mk.${(l.mk ?? own(l)) + 1}`)}</g>`;
};
// Là où deux convoyeurs se croisent sans se toucher, le second passe sur un petit pont.
function bridges() {
  const H = [], U = []; P().links.forEach((l, k) => { for (let i = 1; i < l.pts.length; i++) { const p = l.pts[i - 1], q = l.pts[i]; Math.abs(p[1] - q[1]) < .02 ? H.push([p[1], Math.min(p[0], q[0]), Math.max(p[0], q[0]), k, l.fluid]) : U.push([p[0], Math.min(p[1], q[1]), Math.max(p[1], q[1]), k, l.fluid]); } });
  U.sort((a, b) => a[0] - b[0]); let d = '', n = 0; for (const h of H) { let lo = 0, hi = U.length; while (lo < hi) { const m = lo + hi >> 1; U[m][0] < h[1] + .2 ? lo = m + 1 : hi = m; } for (; lo < U.length && U[lo][0] < h[2] - .2; lo++) { const u = U[lo]; if (u[3] === h[3] || h[0] < u[1] + .2 || h[0] > u[2] - .2 || ++n > 900) continue; const x = u[0] * CELL, y = h[0] * CELL, top = h[3] > u[3], e = (top ? h : u)[4] ? 11 : 10; d += top ? `M${x - 14} ${y - e}h28M${x - 14} ${y + e}h28` : `M${x - e} ${y - 14}v28M${x + e} ${y - 14}v28`; } }
  return d ? `<path d="${d}" stroke="${INK}" stroke-width="7"/><path d="${d}" stroke="#e9e4d6" stroke-width="3"/>` : '';
}
const endsHtml = () => { let h = ''; for (const l of P().links) { const L = l.pts, z = L[L.length - 1]; for (const [s, e] of [['a', L[0]], ['b', z]]) if (!l[s]) h += `<i class="fe" style="left:${e[0] * CELL}px;top:${e[1] * CELL}px"></i>`; if (MAN.selL === l.id) { for (let i = 1; i < L.length; i++) if (len(L[i], L[i - 1]) > 1.2) h += `<i class="hd3${Math.abs(L[i][0] - L[i - 1][0]) < .02 ? ' v' : ''}" style="left:${(L[i][0] + L[i - 1][0]) / 2 * CELL}px;top:${(L[i][1] + L[i - 1][1]) / 2 * CELL}px"></i>`; for (const e of [L[0], z]) h += `<i class="he" style="left:${e[0] * CELL}px;top:${e[1] * CELL}px"></i>`; } } return h; };
MAN.draw = () => {
  const p = P(), c = C(); let chips = ''; const had = []; if (MAN.selL && !link(MAN.selL)) MAN.selL = null; if (MAN.pend && (!node(MAN.pend.n) || MAN.pend.auto && E.sel !== MAN.pend.n)) MAN.pend = null; if (MAN.hand?.from && !node(MAN.hand.from.n)) MAN.hand = null;
  for (const l of p.links) {
    const q = c.flow[l.id] || 0, on = MAN.selL === l.id, L = l.pts, full = !l.fluid && q > cap(l) - 1e-3, long = Math.max(...L.slice(1).map((e, k) => len(e, L[k])));
    if (on || long > 2.6 && (q > .005 || !l.a || !l.b)) { const [x, y] = midOf(l, on || p.links.length > 900 ? null : had), I = Object.keys(l.fl || {}); chips += `<button class="chip${q < .005 ? ' dry' : full ? ' over' : ''}" data-link="${l.id}" style="left:${x * CELL}px;top:${y * CELL - (on ? 34 : 0)}px" aria-label="${kind(l)} ${nf(q)}">${I.slice(0, 3).map(icon).join('') || (l.i && l.i !== '*' ? icon(l.i) : '')}${nf(q)}${l.par > 1 ? ` · ${_`${l.par} lignes`}` : ''}</button>`; }
  }
  PT = p.nodes.flatMap(n => { const Q = ports(n), k = {}; Q.forEach(q => k[q.io] = (k[q.io] || 0) + 1); return Q.map(q => ({ ...q, n, sm: k[q.io] > 3 && !isLogi(n) })); });
  $('#belts').innerHTML = p.links.map(beltSvg).join('') + bridges() + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips; drawPorts(); if (MAN.hand || MAN.pend) sketch(); else wipe(); bars();
  const h = demo(); if (h) $('#ports').insertAdjacentHTML('beforeend', h);
};
// Première fois : un doigt touche un bâtiment, puis celui à relier.
function demo() {
  MAN.demo = null; if (S.set.wired || S.set.tips === false || P().links.length || MAN.hand || MAN.pend || E.sel) return ''; let b = null; for (const o of PT) if (o.io === 'out') for (const i of PT) if (i.io === 'in' && i.i === o.i && i.n !== o.n) { const d = Math.hypot(o.x - i.x, o.y - i.y); if (!b || d < b[2]) b = [o, i, d]; } if (!b) return '';
  MAN.demo = b; const d = pathOf(route(P(), b[0], b[1])), at = n => `${(n.x + W / 2) * CELL} ${(n.y + W / 2) * CELL}`, T = 'dur="3.6s" repeatCount="indefinite"', still = matchMedia('(prefers-reduced-motion:reduce)').matches, p = (n, a, b) => `<circle cx="${at(n).split(' ')[0]}" cy="${at(n).split(' ')[1]}" r="30" fill="none" stroke="#fff" stroke-width="7" opacity="0"><animate attributeName="opacity" values="0;1;0;0" keyTimes="0;${a};${b};1" ${T}/><animate attributeName="r" values="20;24;58;58" keyTimes="0;${a};${b};1" ${T}/></circle>`;
  return `<svg class="demo"><path d="${d}" stroke="#fff" stroke-width="9" stroke-dasharray="2 17"/>${still ? '' : `${p(b[0].n, .12, .3)}${p(b[1].n, .66, .84)}<g><circle r="21" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="${App.HANDSVG.match(/ d="([^"]+)/)[1]}" transform="translate(-15 -15) scale(1.25)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><animateMotion ${T} keyPoints="0;0;1;1" keyTimes="0;.22;.6;1" calcMode="linear" path="M${at(b[0].n)}L${at(b[1].n)}"/></g>`}</svg>`;
}
function drawPorts() {
  const p = P(), c = C(), busy = {}; p.links.forEach(l => { if (l.a) busy[l.a + l.ap] = l; if (l.b) busy[l.b + l.bp] = l; }); PT.forEach(q => q.l = busy[q.n.id + q.p]);
  const F = MAN.from || MAN.pend?.p && endOf(MAN.pend.n, MAN.pend.p), G = !F && MAN.pend, gi = G && (G.i || carried(node(G.n))), may = G ? new Map(p.nodes.filter(n => !isLogi(n) && (!gi || gi in c.st[n.id].need || gi in c.st[n.id].make)).map(n => [n.id, joint(node(G.n), n, G)])) : null; $('#ports').classList.toggle('pull', !!F);
  $('#ports').innerHTML = `<div class="ends">${endsHtml()}</div><div class="pts">${PT.map(q => { const s = c.st[q.n.id], miss = q.io === 'in' && s.miss[q.i], left = q.io === 'out' && s.left[q.i], j = may?.get(q.n.id), ok = F ? F.p && !q.l && !pair(F, q, F.l).err : j && !q.l && !isLogi(q.n) && q.i === j.i && q.io === (j.a === G.n ? 'in' : 'out'), me = F?.p && F.n === q.n && F.p.p === q.p; return `<i class="prt ${q.io} ${q.dx < 0 ? 'l' : q.dx > 0 ? 'r' : q.dy < 0 ? 't' : 'b'}${q.sm ? ' sm' : ''}${q.l ? ' on' : ''}${miss ? ' miss' : ''}${q.fl ? ' fl' : ''}${ok ? ' ok' : ''}${me ? ' me' : ''}" style="left:${q.x * CELL}px;top:${q.y * CELL}px" data-q="${q.n.id}">${q.i ? icon(q.i) : ''}${miss ? `<b>−${nf(miss)}</b>` : left ? `<b>+${nf(left)}</b>` : ''}</i>`; }).join('')}</div>`;
}
MAN.nodeHtml = n => `<div class="node lg ${n.k}${E.sel === n.id ? ' sel' : ''}${n.done ? ' done' : ''}${E.fresh.has(n.id) ? ' pop' : ''}" data-node="${n.id}" role="button" tabindex="0" aria-label="${esc(lname(n))}" style="left:${n.x * CELL}px;top:${n.y * CELL}px"><div class="sp">${MAN.pic(n)}</div></div>`;

// ---- Règles de branchement ----
const endOf = (id, p) => { const n = node(id); return { n, p: portOf(n, p) }; }, roleOf = e => !e.n ? 'any' : e.p.io, cnt = (n, s, skip) => P().links.filter(l => l !== skip && l[s] === n.id).length;
const canGive = (e, skip) => !e.n || roleOf(e) === 'out' || roleOf(e) === 'any' && (e.n.k === 'tee' || cnt(e.n, 'a', skip) < LOGI[e.n.k].out), canTake = (e, skip) => !e.n || roleOf(e) === 'in' || roleOf(e) === 'any' && (e.n.k === 'tee' || cnt(e.n, 'b', skip) < LOGI[e.n.k].in);
// e1 → e2 dans le sens permis. t : un branchement { n, i, fl, io… } ou un bout { n, p }.
function pair(e1, t, skip) {
  const e2 = 'io' in t ? { n: t.n, p: t } : t, i1 = e1.p?.i, i2 = e2.p?.i; if (e1.n && e1.n === e2.n) return { err: _`Une machine ne se branche pas sur elle-même.` };
  if (e1.p && e2.p && !!e1.p.fl !== !!e2.p.fl) return { err: _`Un tuyau et un convoyeur ne se branchent pas ensemble.` };
  const r1 = roleOf(e1), r2_ = roleOf(e2); if (r1 !== 'any' && r1 === r2_) return { err: r1 === 'out' ? _`Deux sorties ne se relient pas. Il faut une sortie et une entrée.` : _`Deux entrées ne se relient pas. Il faut une sortie et une entrée.` };
  if (i1 && i2 && i1 !== i2) return { err: _`Pièces différentes : ${name(i1)} et ${name(i2)}.` };
  const f = canGive(e1, skip) && canTake(e2, skip), b = canGive(e2, skip) && canTake(e1, skip), rev = e1.n && isLogi(e1.n) && e1.n.k !== 'tee' && !cnt(e1.n, 'b', skip) && cnt(e1.n, 'a', skip) && b; // un carrefour sans entrée en cherche une
  if (rev || !f && b) return { a: e2, b: e1 }; if (f) return { a: e1, b: e2 }; return { err: [e1, e2].some(e => e.n?.k === 'split') ? _`Un séparateur a une entrée et trois sorties, pas plus.` : _`Un groupeur a trois entrées et une sortie, pas plus.` };
}
const spot = e => e.p || { x: e.x, y: e.y, dx: 0, dy: 0 };
function connect(e1, e2, old) { // old : lien dont on déplace un bout
  const r = pair(e1, e2, old); if (r.err) { toast(r.err); return null; } const l = { id: old?.id || uid(), a: r.a.n?.id || null, ap: r.a.p?.p, b: r.b.n?.id || null, bp: r.b.p?.p, pts: route(P(), spot(r.a), spot(r.b), old) }; if (old) { if (old.mk !== undefined) l.mk = old.mk; if (old.par) l.par = old.par; P().links.splice(P().links.indexOf(old), 1); } if (!l.a) delete l.ap; if (!l.b) delete l.bp; if (!old) dress(l, fluidOf(e1) ?? fluidOf(e2)); P().links.push(l); return l;
}
const fluidOf = e => e.p ? !!e.p.fl : undefined;
// Ce qui se trouve sous le doigt pendant qu'on tire un convoyeur
function target(x, y, from, skip) {
  const [wx, wy] = toWorld(x, y).map(v => v / CELL), s = CELL * V.s; let best = null, d0 = Math.max(24, 30 * V.s);
  for (const q of PT) { const d = Math.hypot(q.x - wx, q.y - wy) * s; if (d < d0 && (!q.l || q.l === skip) && !pair(from, q, skip).err) { d0 = d; best = q; } } if (best) return { n: best.n, p: best };
  const by = (a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy), fl = fluidOf(from) ?? skip?.fluid, fits = q => q.l !== skip && (fl === undefined || !!q.fl === fl) && !pair(from, q, skip).err, n = under(wx, wy);
  if (n && n !== from.n) {
    const L = PT.filter(q => q.n === n && (!q.l || q.l === skip) && (fl === undefined || !!q.fl === fl) && !pair(from, q, skip).err).sort(by), want = roleOf(from) === 'out' ? 'in' : 'out'; if (L[0]) return { n, p: L.find(q => q.io === want) || L[0] };
    const b = !isLogi(n) && from.n && PT.filter(q => q.n === n && q.l && fits(q)).sort(by)[0]; if (b) return { belt: b.l, at: [b.x + b.dx * 1.2, b.y + b.dy * 1.2] }; // entrée déjà servie : un groupeur (ou un séparateur) se pose devant
    const f = isLogi(n) && PT.filter(q => q.n === n && q.l && q.l !== skip && (fl === undefined || !!q.fl === fl) && !(from.n && (q.l.a === from.n.id || q.l.b === from.n.id))).sort(by)[0]; if (f) return { belt: f.l, at: [f.x + f.dx * 1.2, f.y + f.dy * 1.2] }; // carrefour plein : on en ajoute un à côté
    const c = PT.filter(q => q.n === n).sort(by)[0]; return { bad: n, why: c && pair(from, c, skip).err };
  }
  const l = beltAt(x, y, 16, fl) || beltAt(x, y, 10); if (l && l !== skip) { const c = PT.filter(q => !q.l && isLogi(q.n) && (q.n.id === l.a || q.n.id === l.b) && Math.hypot(q.n.x + .5 - wx, q.n.y + .5 - wy) < 1.3 && fits(q)).sort((a, b) => Math.hypot(a.x - spot(from).x, a.y - spot(from).y) - Math.hypot(b.x - spot(from).x, b.y - spot(from).y))[0]; return c ? { n: c.n, p: c } : { belt: l, at: [wx, wy] }; } return { x: half(wx), y: half(wy) };
}
const under = (wx, wy) => [...P().nodes].reverse().find(n => { const z = sizeOf(n); return wx > n.x && wx < n.x + z && wy > n.y && wy < n.y + z; });
function beltAt(x, y, tol, fl) { const [wx, wy] = toWorld(x, y).map(v => v / CELL); let b = null, d0 = tol / (CELL * V.s); for (const l of P().links) if (fl === undefined || !!l.fluid === fl) for (let i = 1; i < l.pts.length; i++) { const p = l.pts[i - 1], q = l.pts[i], dx = Math.max(Math.min(p[0], q[0]) - wx, 0, wx - Math.max(p[0], q[0])), dy = Math.max(Math.min(p[1], q[1]) - wy, 0, wy - Math.max(p[1], q[1])), d = Math.hypot(dx, dy); if (d < d0) { d0 = d; b = l; } } return b; }
function finishWire(from, t, old) {
  if (t.bad) return toast(t.why || _`Aucun branchement libre et compatible sur cette machine.`), render(); let r = 0;
  act(() => {
    let e = t; if (t.belt) {
      const l = t.belt, fl = fluidOf(from) ?? old?.fluid; if (fl !== undefined && !!l.fluid !== fl) return toast(_`Un tuyau et un convoyeur ne se branchent pas ensemble.`);
      const gives = roleOf(from) === 'out' || roleOf(from) === 'any' && canGive(from, old) && (!from.n || cnt(from.n, 'b', old) || from.n.k === 'merge'), n = insertOn(P(), l, l.fluid ? 'tee' : gives ? 'merge' : 'split', t.at), c0 = spot(from), F = ports(n).filter(q => !portBusy(P(), n.id, q.p)).sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y))[0]; E.fresh.add(n.id); e = { n, p: F }; C().N[n.id] = n;
    }
    r = connect(from, e, old);
  }, true); if (r) { MAN.pend = null; if (old) MAN.selL = r.id; else if (r.a && r.b && !S.set.wired) { S.set.wired = true; App.local(); } render(); if (old) show(r, midOf(r)); }
}
// Un bout libre posé contre un branchement compatible s'y raccroche.
function snapEnds() { const p = P(), N = Object.fromEntries(p.nodes.map(n => [n.id, n])); for (const l of p.links) for (const s of ['a', 'b']) if (!l[s]) { const e = s === 'a' ? l.pts[0] : l.pts[l.pts.length - 1], o = s === 'a' ? 'b' : 'a', io = s === 'a' ? 'out' : 'in'; for (const n of p.nodes) { if (n.id === l[o]) continue; const q = ports(n).find(q => (q.io === 'any' || q.io === io) && Math.hypot(q.x - e[0], q.y - e[1]) < .4 && !!q.fl === !!l.fluid && (!q.i || !l.i || l.i === '*' || q.i === l.i) && !portBusy(p, n.id, q.p)); if (!q || isLogi(n) && n.k !== 'tee' && p.links.filter(m => m[s] === n.id).length >= LOGI[n.k][s === 'a' ? 'out' : 'in']) continue; l[s] = n.id; l[s + 'p'] = q.p; l.pts = fixEnd(l.pts, q, s === 'a'); break; } } }
// Déplacer ou tourner : les convoyeurs suivent (réglage de base) ou restent où ils sont.
function moved(n, fn) { fn(); for (const l of linksAt(P(), n.id)) for (const s of ['a', 'b']) if (l[s] === n.id) { if (!S.set.fix) { const A_ = l.a && portOf(P().nodes.find(m => m.id === l.a), l.ap), B_ = l.b && portOf(P().nodes.find(m => m.id === l.b), l.bp), z = l.pts; l.pts = route(P(), A_ || { x: z[0][0], y: z[0][1] }, B_ || { x: z[z.length - 1][0], y: z[z.length - 1][1] }, l); } else { l[s] = null; delete l[s + 'p']; } } snapEnds(); }
const free = (n, x, y) => !P().nodes.some(m => { if (m === n) return false; const a = sizeOf(n), b = sizeOf(m); return x < m.x + b - .01 && m.x < x + a - .01 && y < m.y + b - .01 && m.y < y + a - .01; });
const near = (n, x, y) => { x = half(x); y = half(y); for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (const j of Math.abs(i) === r ? Array.from({ length: 2 * r + 1 }, (_x, k) => k - r) : [-r, r]) if (free(n, x + i / 2, y + j / 2)) return [x + i / 2, y + j / 2]; return [x, y]; };
MAN.near = near;
MAN.place = (k, x, y) => { const [cx, cy] = MAN.pos || [x + W / 2, y + W / 2]; let n; MAN.pos = null; act(() => { const l = beltAt(cx * CELL * V.s + V.x, cy * CELL * V.s + V.y, 30 * V.s, k === 'tee'); if (l) n = insertOn(P(), l, k, [cx, cy]); else { n = { id: uid(), k, x: 0, y: 0 }; [n.x, n.y] = near(n, cx - .5, cy - .5); P().nodes.push(n); } E.fresh.add(n.id); }, true); choose(n.id); };

// ---- Gestes ----
let g = null, hold = 0;
function pick(x, y, touch, tap) { // tap : un toucher sec vise le corps d'un carrefour, un glissé vise ses côtés libres
  const [wx, wy] = toWorld(x, y).map(v => v / CELL), s = CELL * V.s, R = touch ? 22 : 13, d = p => Math.hypot(p[0] - wx, p[1] - wy) * s, L = MAN.selL && link(MAN.selL);
  if (L) { for (const e of ['a', 'b']) if (d(e === 'a' ? L.pts[0] : L.pts[L.pts.length - 1]) < R) return { t: 'end', l: L, s: e }; for (let i = 1; i < L.pts.length; i++) { const p = L.pts[i - 1], q = L.pts[i]; if (len(p, q) > 1.2 && d([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) < R) return { t: 'seg', l: L, i }; } }
  for (const l of P().links) for (const e of ['a', 'b']) if (!l[e] && d(e === 'a' ? l.pts[0] : l.pts[l.pts.length - 1]) < Math.min(R, Math.max(13, 48 * V.s + 3))) return { t: 'end', l, s: e };
  const n = under(wx, wy), mid = n && isLogi(n) ? d([n.x + .5, n.y + .5]) : 1e9; let b = null, d0 = 1e9; for (const q of PT) { const k = d([q.x, q.y]); if (k >= d0 || mid < k * .7) continue; const g = isLogi(q.n), z = !g ? touch ? Math.min(R, 48 * V.s + 2) : Math.min(R + 3, 26 * V.s + 6) : touch && !tap && !q.l ? Math.min(R, 34 * V.s + 6) : touch ? Math.max(10, Math.min(R, 15 * V.s + 3)) : 15 * V.s + 3; if (k < z) { d0 = k; b = q; } } if (b) return { t: 'port', q: b };
  if (n) return { t: 'node', n }; const l = beltAt(x, y, touch ? 18 : 9); return l ? { t: 'belt', l } : null;
}
const at_ = e => toWorld(e.clientX, e.clientY).map(v => v / CELL), cell = (x, y, z) => { const c = $('#cell'); c.hidden = false; Object.assign(c.style, { left: x * CELL + 'px', top: y * CELL + 'px', width: z * CELL + 'px', height: z * CELL + 'px' }); }, uncell = () => { const c = $('#cell'); c.hidden = true; c.style.width = c.style.height = ''; };
MAN.down = e => {
  if (MAN.hand) { g = { m: 'hand', mouse: e.pointerType === 'mouse', x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; MAN.at2 = [e.clientX, e.clientY]; return sketch(); }
  const mouse = e.pointerType === 'mouse', chip = (mouse ? e.target : document.elementFromPoint(e.clientX, e.clientY))?.closest?.('.chip'), // au doigt, le navigateur vise parfois l'étiquette d'à côté
     on = chip && link(chip.dataset.link), see = t => { const h = pick(e.clientX, e.clientY, !mouse, t); return on && !['end', 'seg', 'port'].includes(h?.t) ? { t: 'belt', l: on } : h; }, h = see(), tap = mouse ? h : see(true);
  g = { h, tap, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, w: at_(e), mouse, m: 'wait' }; clearTimeout(hold); if (tap?.t === 'node' && !mouse && !MAN.pend) hold = setTimeout(() => { if (g?.m === 'wait') { g.h = g.tap; lift(); E.buzz(); } }, 260);
};
function lift() { g.m = 'node'; g.n = g.h.n; g.el = document.querySelector(`[data-node="${g.n.id}"]`); g.el.classList.add('lift'); document.querySelectorAll(`#ports [data-q="${g.n.id}"]`).forEach(e => e.style.opacity = 0); $('#trash').hidden = false; document.body.classList.add('lifting'); }
const mark = t => { document.querySelectorAll('.prt.hot,.node.no,#belts .hov').forEach(e => e.classList.remove('hot', 'no', 'hov')); if (t?.p) $('#ports .pts')?.children[PT.findIndex(q => q.n === t.p.n && q.p === t.p.p)]?.classList.add('hot'); else if (t?.bad) document.querySelector(`[data-node="${t.bad.id}"]`)?.classList.add('no'); else if (t?.belt) document.querySelector(`[data-l="${t.belt.id}"]`)?.classList.add('hov'); };
const wireTo = (from, t, old) => { mark(t); const e = t.p || (t.belt ? { x: t.at[0], y: t.at[1] } : t.bad ? null : t), w = $('#wire'); if (!e) return; const r = pair(from, t.belt || t.bad ? { x: 0, y: 0 } : t, old), p = r.a && r.a !== from && r.a.n ? route(P(), spot(r.a), spot(from), old) : route(P(), spot(from), e, old); w.setAttribute('d', pathOf(p)); w.dataset.ok = t.p || t.belt ? 1 : 0; };
MAN.move = e => {
  if (!g) return; const x = e.clientX, y = e.clientY, h = g.h;
  if (g.m === 'wait' && Math.hypot(x - g.x, y - g.y) > 7) {
    clearTimeout(hold);
    if (h?.t === 'port') { if (h.q.l) { g.m = 'end'; g.l = h.q.l; g.s = g.l.a === h.q.n.id && g.l.ap === h.q.p ? 'a' : 'b'; } else { g.m = 'wire'; g.from = { n: h.q.n, p: h.q }; } }
    else if (h?.t === 'end') { g.m = 'end'; g.l = h.l; g.s = h.s; } else if (h?.t === 'seg') { g.m = 'seg'; g.l = h.l; g.i = h.i; g.pts = h.l.pts; }
    else if (h?.t === 'node' && (g.mouse || E.sel === h.n.id)) lift(); else g.m = 'pan';
    if (g.m === 'end') { const o = g.s === 'a' ? 'b' : 'a', z = o === 'a' ? g.l.pts[0] : g.l.pts[g.l.pts.length - 1]; g.from = g.l[o] ? endOf(g.l[o], g.l[o + 'p']) : { x: z[0], y: z[1] }; document.querySelector(`[data-l="${g.l.id}"]`)?.classList.add('gh'); }
    if (g.from) { MAN.pend = null; MAN.from = { ...g.from, l: g.l }; drawPorts(); }
  }
  if (g.m === 'hand' && Math.hypot(x - g.x, y - g.y) > 7) g.m = g.mouse ? 'pan' : 'hold'; // souris : on fait défiler ; doigt : on ajuste
  if (g.m === 'hold') MAN.at2 = [x, y - 46];
  if (g.m === 'pan') { E.calm(); V.x += x - g.px; V.y += y - g.py; E.view(); }
  g.px = x; g.py = y; if (g.m !== 'pan' && g.m !== 'wait' && g.m !== 'hand' && !g.raf) g.raf = requestAnimationFrame(step);
};
// Un dessin par image, pas par mouvement. Près d'un bord, le terrain défile.
function step() {
  if (!g) return; g.raf = 0; const x = g.px, y = g.py;
  if (g.m !== 'seg' && Math.hypot(x - g.x, y - g.y) > 40) { const a = g.zone ||= zone(), k = (v, o, lo, hi) => { lo = Math.min(lo + 34, o - 12); hi = Math.max(hi - 34, o + 12); return v < lo ? Math.min(12, (lo - v) / 3) : v > hi ? -Math.min(12, (v - hi) / 3) : 0; }, dx = k(x, g.x, a.l, a.r), dy = g.m === 'node' && y > a.b - 90 ? 0 : k(y, g.y, a.t, a.b); if (dx || dy) { V.x += dx; V.y += dy; E.view(); g.raf = requestAnimationFrame(step); } }
  const [wx, wy] = toWorld(x, y).map(v => v / CELL);
  if (g.m === 'wire' || g.m === 'end') wireTo(g.from, target(x, y, g.from, g.l), g.l);
  if (g.m === 'hold') sketch();
  if (g.m === 'seg') slide(wx, wy);
  if (g.m === 'node') { const n = g.n, hot = E.inTrash(x, y); g.to = [n.x + wx - g.w[0], n.y + wy - g.w[1]]; g.el.style.left = g.to[0] * CELL + 'px'; g.el.style.top = g.to[1] * CELL + 'px'; $('#trash').classList.toggle('hot', hot); const l = !hot && isLogi(n) && !linksAt(P(), n.id).length && beltAt(x, y, 26 * V.s, n.k === 'tee'); mark(l ? { belt: l } : null); if (hot) uncell(); else { const c = near(n, ...g.to); cell(...c, sizeOf(n)); trail(n, c); } }
}
// Les convoyeurs branchés suivent la machine pendant qu'on la glisse. Dessin seulement : le plan ne change qu'au lâcher.
function trail(n, [x, y]) {
  if (S.set.fix || g.at === x + ',' + y) return; g.at = x + ',' + y; const L = linksAt(P(), n.id), was = [n.x, n.y]; if (!L.length) return; [n.x, n.y] = [x, y];
  for (const l of L) { const z = l.pts, e = s => { const m = l[s] && P().nodes.find(m => m.id === l[s]), p = s === 'a' ? z[0] : z[z.length - 1]; return m ? portOf(m, l[s + 'p']) : { x: p[0], y: p[1] }; }; l.pts = route(P(), e('a'), e('b'), l); const el = document.querySelector(`[data-l="${l.id}"]`), c = document.querySelector(`.chip[data-link="${l.id}"]`); if (el) el.outerHTML = beltSvg(l); if (c) { const [a, b] = midOf(l); c.style.left = a * CELL + 'px'; c.style.top = b * CELL - 34 + 'px'; } l.pts = z; }
  [n.x, n.y] = was;
}
const zone = () => { const v = e => { const r = $(e).getBoundingClientRect(); return r.width && r.height ? r : null; }, wide = innerWidth > innerHeight, d = v('#dock'), i = v('#insp'), n = v('#nav'), u = v('#side'), col = u && u.height > u.width ? u.left : 1e9; return wide ? { l: Math.max(n?.right || 0, d?.right || 0, v('#fold')?.right || 0), /* téléphone couché : le bouton Pièces flotte à côté du rail */ r: Math.min(i?.left || innerWidth, col), t: 0, b: innerHeight } : { l: 0, r: Math.min(innerWidth, col), t: 0, b: Math.min(i?.top || 1e9, d?.top || 1e9, n?.top || innerHeight) }; };
// Déplace un tronçon ; ses voisins s'allongent, les deux bouts ne bougent pas.
function slide(wx, wy) {
  const P0 = g.pts[g.i - 1], P1 = g.pts[g.i], H = Math.abs(P0[1] - P1[1]) < .02, d = half(H ? P0[1] + wy - g.w[1] : P0[0] + wx - g.w[0]) - (H ? P0[1] : P0[0]), n = g.pts.length, v = p => H ? [p[0], p[1] + d] : [p[0] + d, p[1]], st = (p, q) => { const k = Math.min(.5, len(p, q) / 3); return H ? [p[0] + Math.sign(q[0] - p[0]) * k, p[1]] : [p[0], p[1] + Math.sign(q[1] - p[1]) * k]; };
  g.l.pts = Math.abs(d) < .02 ? g.pts : tidyPts([...(g.i === 1 ? [P0, st(P0, P1), v(st(P0, P1))] : [...g.pts.slice(0, g.i - 1), v(P0)]), ...(g.i === n - 1 ? [v(st(P1, P0)), st(P1, P0), P1] : [v(P1), ...g.pts.slice(g.i + 1)])]); g.moved = Math.abs(d) >= .02;
  const el = document.querySelector(`[data-l="${g.l.id}"]`); if (el) el.outerHTML = beltSvg(g.l); $('#ports .ends').innerHTML = endsHtml(); const c = document.querySelector(`.chip[data-link="${g.l.id}"]`); if (c) { const [a, b] = midOf(g.l); c.style.left = a * CELL + 'px'; c.style.top = b * CELL - 34 + 'px'; }
}
const clear = () => { clearTimeout(hold); uncell(); mark(); $('#wire')?.setAttribute('d', ''); $('#trash').hidden = true; $('#trash').classList.remove('hot'); document.body.classList.remove('lifting'); MAN.from = null; };
MAN.busy = () => MAN.hand || MAN.pend || g && g.m !== 'wait' && g.m !== 'pan';
MAN.cancel = () => { if (!g) return down(); const k = g; g = null; cancelAnimationFrame(k.raf); clear(); if (k.m === 'seg') k.l.pts = k.pts; if (k.m === 'hand' || k.m === 'hold') { MAN.at2 = null; return sketch(); } if (k.m !== 'wait' && k.m !== 'pan') render(); };
MAN.up = (e, off) => {
  if (g?.raf) { cancelAnimationFrame(g.raf); g.px = e.clientX; g.py = e.clientY; if (!off) step(); if (g.raf) cancelAnimationFrame(g.raf); } const k = g; g = null; if (!k) return clear(); const x = e.clientX, y = e.clientY, dead = k.m === 'node' && E.inTrash(x, y); if (off) { g = k; return MAN.cancel(); }
  if (k.m === 'hand' || k.m === 'hold') { clear(); return drop(k.mouse || k.m === 'hand' ? [x, y] : [x, y - 46]); }
  if (k.m === 'wire' || k.m === 'end') { const t = target(x, y, k.from, k.l); clear(); return finishWire(k.from, t, k.l); } clear();
  if (k.m === 'seg') { const now = k.l.pts; k.l.pts = k.pts; if (k.moved) act(() => { k.l.pts = now; }, true); else render(); return; }
  if (k.m === 'node') {
    if (dead) { E.sel = k.n.id; return A.del(); } if (!k.to || Math.hypot(x - k.x, y - k.y) < 8) { if (!k.mouse) return choose(k.n.id); return render(); }
    return act(() => { const n = k.n, cx = k.to[0] + .5, cy = k.to[1] + .5; if (isLogi(n) && !linksAt(P(), n.id).length) { const s = [cx * CELL * V.s + V.x, cy * CELL * V.s + V.y], l = beltAt(...s, 26 * V.s, n.k === 'tee'); if (l) { P().nodes = P().nodes.filter(m => m !== n); insertOn(P(), l, n.k, [cx, cy]); return; } } moved(n, () => { [n.x, n.y] = near(n, ...k.to); }); }, true);
  }
  if (k.m !== 'wait') return; const h = k.tap;
  if (MAN.pend?.p) { const from = endOf(MAN.pend.n, MAN.pend.p); if (h?.t === 'port' && h.q.n === from.n) { if (h.q.p === from.p.p) return unpend(); if (!h.q.l) return pendTo(h.q); } return finishWire(from, target(x, y, from)); }
  if (MAN.pend) { const o = h?.n || h?.q?.n; if (o?.id === MAN.pend.n) return MAN.pend.auto ? h.t === 'port' && !h.q.l ? pendTo(h.q) : void 0 : down(); if (!MAN.pend.auto || o) { const r = reach(x, y, o); if (r || !MAN.pend.auto) return; } }
  if (h?.t === 'port') return h.q.l ? MAN.pick(h.q.l) : pendTo(h.q); if (h?.t === 'node') return choose(h.n.id); if (h && h.l) return MAN.pick(h.l, [x, y]); if (!E.sel && !MAN.selL) choose(null); // une fiche ouverte ne se ferme que par son X
};
const pendTo = q => { MAN.pend = { n: q.n.id, p: q.p }; select(null); }, unpend = () => { MAN.pend = null; render(); };
MAN.pick = (l, at) => { E.sel = null; MAN.pend = MAN.hand = null; MAN.selL = l.id; MAN.at = at ? toWorld(...at).map(v => v / CELL) : null; render(); show(l, MAN.at || midOf(l)); };
// Garde visible ce qu'on vient de choisir quand le panneau s'ouvre dessus.
const show = (l, [x, y]) => { const a = zone(), T = 104, m = 34, s = CELL * V.s, B = [0, 1].map(k => [Math.min(...l.pts.map(p => p[k])) * s, Math.max(...l.pts.map(p => p[k])) * s]), go = (lo, hi, c, v, e) => { if (hi - lo > e - v - 2 * m) lo = hi = c; return lo < v + m ? v + m - lo : hi > e - m ? e - m - hi : 0; }, dx = go(B[0][0] + V.x, B[0][1] + V.x, x * s + V.x, a.l, a.r), dy = go(B[1][0] + V.y, B[1][1] + V.y, y * s + V.y, T, a.b); if (dx || dy) { V.x += dx; V.y += dy; E.view(); } };
MAN.hit = (x, y) => pick(x, y, false, true); Object.assign(MAN, { LN, nameOf: lname, drop: () => down(), partOf: n => partOf(n), pic1: n => pic1(n) }); // clic droit : voir context.js
MAN.over = (k, x, y) => { const [wx, wy] = MAN.pos = toWorld(x, y).map(v => v / CELL), l = beltAt(x, y, 30 * V.s, k === 'tee'); if (l) { mark({ belt: l }); cell(wx - .5, wy - .5, 1); } else { mark(); cell(...near({ k }, wx - .5, wy - .5), 1); } };
MAN.out = off => { if (off) MAN.pos = null; mark(); uncell(); };
MAN.hover = e => { if (MAN.hand || MAN.pend) { MAN.at2 = [e.clientX, e.clientY]; MAN.hr ||= requestAnimationFrame(() => { MAN.hr = 0; if (MAN.hand || MAN.pend) sketch(); }); if (MAN.hand) { $('#field').style.cursor = 'none'; return; } } const h = pick(e.clientX, e.clientY, false), id = h?.l?.id || h?.q?.l?.id; $('#field').style.cursor = !h ? '' : h.t === 'port' ? 'crosshair' : h.t === 'seg' ? 'move' : h.t === 'end' ? 'grab' : 'pointer'; if (MAN.hov !== id) { document.querySelector(`[data-l="${MAN.hov}"]`)?.classList.remove('hov'); MAN.hov = id; if (id) document.querySelector(`[data-l="${id}"]`)?.classList.add('hov'); } };

// ---- Panneau de droite ----
const btn = (a, t, x = '', c = '') => `<button class="bt ${c}" data-act="${a}" ${x}>${t}</button>`, X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const head = (p, t, d) => `<div class="hd"><span class="pic">${p}</span><div><h2>${t}</h2><p>${d}</p></div><button class="x" data-act="desel" aria-label="${_`Fermer`}">${X}</button></div>`;
const folB = () => `<button class="sw${!S.set.fix ? ' on' : ''}" data-act="e-fol" aria-pressed="${!S.set.fix}"><span>${_`Les convoyeurs suivent`}<small>${!S.set.fix ? _`Ils sont retracés quand une machine bouge` : _`Ils restent en place : rebranchez-les où vous voulez`}</small></span></button>`;
const dir = s => [_`gauche`, _`haut`, _`droite`, _`bas`][s];
MAN.inspect = el => {
  const l = MAN.selL && link(MAN.selL), n = E.sel && node(E.sel); if (MAN.hand) return el.hidden = true; if (!l && !(n && isLogi(n))) return false; el.hidden = false; const c = C(); let h;
  if (l) {
    const q = c.flow[l.id] || 0, I = Object.entries(l.fl || {}), who = s => { const m = l[s] && node(l[s]); return m ? esc(isLogi(m) ? lname(m) : m.k === 'r' ? mname(RATE[m.r].m) + ' · ' + name(mainOut(m)) : name(m.item)) : `<b class="ko">${_`Débranché`}</b>`; };
    h = head(l.i && l.i !== '*' ? icon(l.i) : lineIc(l.fluid), `${kind(l)}${l.i && l.i !== '*' ? ' · ' + esc(name(l.i)) : ''}`, `${nf(q)} / ${nf(cap(l))}${l.fluid ? _` m³/min` : _`/min`}`) + (I.length > 1 ? `<div class="mini">${I.map(([i, v]) => `<span>${icon(i)}<span><b>${nf(v)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : '') +
      `<dl class="bfr"><dt>${l.fluid ? _`Un bout` : _`Départ`}</dt><dd>${who('a')}</dd><dt>${l.fluid ? _`L’autre bout` : _`Arrivée`}</dt><dd>${who('b')}</dd></dl>
      <div class="fld">${_`Modèle`}${seg('e-mk', tab(l).map((v, k) => [k, `Mk.${k + 1}<small>${v}</small>`]), l.mk ?? own(l))}</div>
      <div class="fld row2"><span>${_`Lignes en parallèle`}</span><span class="st"><button data-act="e-par" data-d="-1" aria-label="${_`Moins`}">−</button><output>${l.par || 1}</output><button data-act="e-par" data-d="1" aria-label="${_`Plus`}">+</button></span></div>
      <h3>${_`Ajouter dessus`}</h3><div class="bts">${l.fluid ? btn('e-ins', MAN.pic({ k: 'tee' }) + esc(mname('PipeJunction')), 'data-v="tee"') : btn('e-ins', MAN.pic({ k: 'split' }) + esc(mname('Splitter')), 'data-v="split"') + btn('e-ins', MAN.pic({ k: 'merge' }) + esc(mname('Merger')), 'data-v="merge"')}</div>
      <p class="nt">${_`Tirez un bout pour le rebrancher ailleurs, ou une poignée pour déplacer le tracé.`}</p><div class="bts">${btn('e-line', _`Redresser`)}${l.fluid ? '' : btn('e-flip', _`Inverser le sens`)}${btn('e-del', _`Démolir`, '', 'del')}</div>`;
  } else {
    const L = linksAt(P(), n.id), row = s => L.filter(m => m[s] === n.id).map(m => `<button data-act="e-see" data-v="${m.id}">${m.i && m.i !== '*' ? icon(m.i) : lineIc(m.fluid)}<span><b>${nf(c.flow[m.id] || 0)}${m.i && m.i !== '*' ? unit(m.i) : ''}</b>${dir(+m[s + 'p'][1])}</span></button>`).join('') || `<p>${_`Aucune`}</p>`, O = L.filter(m => m.a === n.id), I = L.filter(m => m.b === n.id);
    const OV = _`Un côté « surplus » ne reçoit que ce que les autres refusent. Le jeu exige alors un séparateur intelligent.`, FI = _`L’entrée « en premier » passe avant les autres. Le jeu exige alors un groupeur prioritaire.`;
    h = head(MAN.pic(n), esc(lname(n)), kindOf(n) === 'SmartSplitter' ? OV : kindOf(n) === 'PriorityMerger' ? FI : n.k === 'split' ? _`Une entrée, trois sorties. Partage également ce qui arrive.` : n.k === 'merge' ? _`Trois entrées, une sortie. Prend à chacune à tour de rôle.` : _`Quatre côtés, sans sens imposé.`) + `<div class="io"><div><h3>${_`Entrées`}</h3>${row('b')}</div><div><h3>${_`Sorties`}</h3>${row('a')}</div></div>` +
      (n.k === 'split' && O.length > 1 ? `<div class="fld">${_`Priorité`}${seg('e-ov', [['', _`Partage égal`], ...O.map(m => [m.ap, _`Surplus : ${dir(+m.ap[1])}`])], n.ov || '')}${n.ov ? '' : `<small>${OV}</small>`}</div>` : '') +
      (n.k === 'merge' && I.length > 1 ? `<div class="fld">${_`Priorité`}${seg('e-ov', [['', _`Partage égal`], ...I.map(m => [m.bp, _`En premier : ${dir(+m.bp[1])}`])], n.ov || '')}${n.ov ? '' : `<small>${FI}</small>`}</div>` : '') +
      `<div class="bts">${n.k === 'tee' ? '' : btn('e-swap', n.k === 'split' ? _`Changer en groupeur` : _`Changer en séparateur`)}${btn('dup', _`Dupliquer`)}${btn('del', _`Démolir`, '', 'del')}</div>${folB()}`;
  }
  const id = l ? l.id : n.id; if (el.dataset.n !== id) el.scrollTop = 0; el.dataset.n = id; el.innerHTML = h; if (n && !l) MAN.relier(el, n); return true;
};
MAN.extra = n => (MOUSE ? '' : `<div class="bts">${btn('e-rot', _`Tourner`)}</div>`) + folB(); // à la souris : clic droit ou touche R
MAN.tip = () => {
  if (MAN.hand || MAN.pend) return ''; // l'étape en cours s'écrit dans sa propre barre
  if (!S.set.tips) return ''; const f = P().links.filter(l => !l.a || !l.b).length; if (f) return `<span>${_`${f} convoyeur(s) débranché(s). Tirez le rond rouge vers une machine.`}</span><button data-act="e-clean">${_`Les démolir`}</button>`;
  if (MAN.demo && !MAN.selL) return `<span>${_`Choisissez un bâtiment, puis celui à relier.`}</span><button data-act="notips">${_`Masquer`}</button>`;
  return E.sel || MAN.selL ? '' : `<span>${!P().nodes.length ? _`Prenez une pièce dans la barre, puis choisissez où la poser.` : _`Choisissez un bâtiment, puis celui à relier.`}</span><button data-act="notips">${_`Masquer`}</button>`;
};

// ---- Passer d'un mode à l'autre ----
MAN.convert = () => { const p = P(); if (p.man) return; if (p.nodes.length) { if (!p.nodes.some(n => n.g) && machines(p, S.set.mk) <= E.MAXX) { p.nodes.forEach(n => delete n.x0); p.x = true; unfold(p, S.set.mk); } p.eq = false; p.wide = true; tidy(p); delete p.wide; toManual(p, S.set); } else { p.man = true; p.x = false; p.rt = []; p.links = []; } };
const lacks = () => C().issues.filter(i => i.t === 'miss').length;
Object.assign(A, {
  man: () => { if (!P().man) { const had = P().nodes.length; S.set.man = true; act(MAN.convert); E.setCat('logi'); render(); if (had) E.fit(); const k = had ? lacks() : 0; toast(k ? _`Mode manuel. ${k} branchement(s) à ajuster : ils sont en rouge.` : _`Mode manuel : chaque convoyeur est à vous.`); return; } if (!P().nodes.length) return A['man-off'](); App.open(_`Revenir en automatique ?`, `<p>${_`Je referai tous les branchements et je rangerai les machines. Vos convoyeurs tracés à la main seront remplacés. Annuler reste possible.`}</p>`, `<button class="bt" data-act="shut">${_`Garder le mode manuel`}</button><button class="cta" data-act="man-off">${_`Passer en automatique`}</button>`, 'man'); },
  'man-off': () => { App.shut(); MAN.selL = MAN.pend = null; act(() => { if (P().nodes.length) toAuto(P(), S.set.x, S.set.mk); else P().man = false; }); S.set.man = false; App.local(); E.setCat('brut'); render(); E.fit(); toast(_`Mode automatique : je relie et je range tout.`); },
  wipe: () => { if (!P().nodes.length && !P().links.length) return toast(_`Il n’y a rien à démolir.`); App.open(_`Tout démolir ?`, `<p>${_`${P().nodes.length} éléments et tous leurs convoyeurs seront retirés de « ${esc(P().name)} ». Annuler les ramène.`}</p>`, `<button class="bt" data-act="shut">${_`Garder l’usine`}</button><button class="cta bad" data-act="wipe-go">${_`Tout démolir`}</button>`, 'wipe'); },
  'wipe-go': () => { App.shut(); MAN.selL = MAN.pend = null; E.sel = null; act(() => { const p = P(); p.nodes = []; p.links = []; p.rt = []; }, true); toast(_`Terrain dégagé. Touchez Annuler pour tout ravoir.`); },
  'e-del': () => { const id = MAN.selL; MAN.selL = null; act(() => { P().links = P().links.filter(l => l.id !== id); }, true); }, 'e-clean': () => act(() => { P().links = P().links.filter(l => l.a && l.b); }, true),
  'e-mk': d => act(() => { link(MAN.selL).mk = +d.v; }, true), 'e-par': d => act(() => { const l = link(MAN.selL), k = Math.max(1, (l.par || 1) + +d.d); if (k > 1) l.par = k; else delete l.par; }, true),
  'e-ins': d => { const l = link(MAN.selL); let n; act(() => { n = insertOn(P(), l, d.v, MAN.at || midOf(l)); E.fresh.add(n.id); }, true); MAN.selL = null; choose(n.id); },
  'e-line': () => act(() => { const l = link(MAN.selL), z = l.pts, a = l.a && portOf(node(l.a), l.ap), b = l.b && portOf(node(l.b), l.bp); l.pts = route(P(), a || { x: z[0][0], y: z[0][1] }, b || { x: z[z.length - 1][0], y: z[z.length - 1][1] }, l); }, true),
  'e-flip': () => { const l = link(MAN.selL), e = s => l[s] ? endOf(l[s], l[s + 'p']) : { x: 0, y: 0 }, a = e('a'), b = e('b'); if (roleOf(a) === 'out' || roleOf(b) === 'in' || !canGive(b, l) || !canTake(a, l)) return toast(_`Impossible : une sortie de machine ne peut pas devenir une entrée.`); act(() => { [l.a, l.b, l.ap, l.bp] = [l.b, l.a, l.bp, l.ap]; l.pts = [...l.pts].reverse(); }, true); },
  'e-see': d => MAN.pick(link(d.v)), 'e-fol': () => { S.set.fix = !S.set.fix; App.local(); render(); }, 'e-esc': unpend,
  'e-ov': d => act(() => { const n = node(E.sel); if (d.v) n.ov = d.v; else delete n.ov; }, true), 'e-rot': d => act(() => { const n = P().nodes.find(n => n.id === (d?.n || E.sel)); moved(n, () => { n.rot = ((n.rot || 0) + 1) % 4; }); }, true),
  'e-swap': () => { const n = node(E.sel), k = n.k === 'split' ? 'merge' : 'split', i = cnt(n, 'b'), o = cnt(n, 'a'); if (i > LOGI[k].in || o > LOGI[k].out) return toast(_`Débranchez d’abord ce qui dépasse.`); act(() => { n.k = k; delete n.ov; }, true); },
  'e-pull': () => { const n = node(E.sel), F = PT.filter(q => q.n === n && !q.l), q = F.find(q => q.io === 'out') || F.find(q => q.io === 'any') || F[0]; if (!q) return toast(_`Tous les branchements sont occupés.`); pendTo(q); },
});
// Démolir un carrefour qui n'a plus que deux branches recolle le convoyeur ou le tuyau.
MAN.remove = id => {
  const p = P(), n = p.nodes.find(n => n.id === id), L = linksAt(p, id); let [i, o] = L;
  if (n && isLogi(n) && L.length === 2 && i !== o) {
    const turn = l => { [l.a, l.b, l.ap, l.bp] = [l.b, l.a, l.bp, l.ap]; l.pts = [...l.pts].reverse(); }, far = l => l.a === id ? l.bp : l.ap; if (i.a === id) [i, o] = [o, i]; const ok = n.k === 'tee' ? !(far(i)?.[0] === 'i' && far(o)?.[0] === 'i') && !(far(i)?.[0] === 'o' && far(o)?.[0] === 'o') : i.b === id && o.a === id;
    if (ok) {
      if (far(i)?.[0] === 'i' || far(o)?.[0] === 'o') [i, o] = [o, i]; if (i.a === id) turn(i); if (o.b === id) turn(o); i.b = o.b; i.bp = o.bp; if (!i.b) delete i.bp; if (!i.a) delete i.ap; const Q = [...i.pts, [n.x + .5, n.y + .5], ...o.pts]; p.links.splice(p.links.indexOf(o), 1);
      for (let k = 1; k < Q.length; k++) if (Math.abs(Q[k][0] - Q[k - 1][0]) > .02 && Math.abs(Q[k][1] - Q[k - 1][1]) > .02) Q.splice(k, 0, [Q[k][0], Q[k - 1][1]]); i.pts = tidyPts(Q);
    }
  }
  p.nodes = p.nodes.filter(m => m.id !== id); for (const l of p.links) for (const s of ['a', 'b']) if (l[s] === id) { l[s] = null; delete l[s + 'p']; }
};
MAN.join = (a, b, i) => { const l = join2(P(), a, b, i); if (!l) toast(_`Aucun branchement libre et compatible sur cette machine.`); return l; };
// Bâtit toute la chaîne d'une pièce à côté, puis la branche.
MAN.chain = (id, i, q) => {
  const p = P(), n = p.nodes.find(n => n.id === id); let s; for (const o of App.buildQ()) if ((s = solve({ goals: { [i]: q }, ...o })).ok && s.t > .999) break; if (!s.ok || s.t < .999) return false; const T = { nodes: [], links: [], h: p.h, x: true, wide: true }; build(T, s, { [i]: q }); T.nodes.forEach(n => { if (n.k === 'out' && n.item === i) n.n = 1; }); fitLines(T); if (machines(T, S.set.mk) <= E.MAXX) unfold(T, S.set.mk); tidy(T); toManual(T, S.set);
  const o = T.nodes.find(m => m.k === 'out' && m.item === i), ax = p.h ? 'x' : 'y', cr = p.h ? 'y' : 'x', K = T.nodes.filter(m => m !== o), end = m => m[ax] + sizeOf(m), hi = Math.max(...K.map(end)), lo = Math.min(...K.map(m => m[ax])), c0 = Math.min(...K.map(m => m[cr])), c1 = Math.max(...K.map(m => m[cr] + sizeOf(m)));
  // juste en amont de la machine, à la première hauteur libre ; sinon tout au bout
  const a = half(n[ax] - 3 - hi), mid = half(n[cr] + W / 2 - (c0 + c1) / 2), hit = v => p.nodes.some(m => m[ax] < hi + a + 1.5 && end(m) > lo + a - 1.5 && m[cr] < c1 + v + 1.5 && m[cr] + sizeOf(m) > c0 + v - 1.5); let c = null; for (let k = 0; k < 400 && c === null; k++) { const v = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / 2; if (!hit(v)) c = v; }
  const u = c === null ? half(Math.min(...p.nodes.map(m => m[ax])) - 3 - hi) : a, dx = p.h ? u : c ?? mid, dy = p.h ? c ?? mid : u;
  T.nodes.forEach(m => { m.x = r2(m.x + dx); m.y = r2(m.y + dy); if (m !== o) E.fresh.add(m.id); }); T.links.forEach(l => l.pts = l.pts.map(([x, y]) => [r2(x + dx), r2(y + dy)])); const into = T.links.find(l => l.b === o.id); p.nodes.push(...T.nodes.filter(m => m !== o)); p.links.push(...T.links.filter(l => l !== into)); if (!into) return true;
  const A_ = p.nodes.find(m => m.id === into.a), q0 = freePort(p, n, 'in', i, [A_.x, A_.y], fluid(i)); if (q0) { into.b = n.id; into.bp = q0.p; into.pts = route(p, portOf(A_, into.ap), q0); p.links.push(into); } else { const l = p.links.find(l => l.b === n.id && l.bp === 'i:' + i); if (l) { const m = insertOn(p, l, fluid(i) ? 'tee' : 'merge', l.pts[l.pts.length - 1]), f = freePort(p, m, 'in', i, [A_.x, A_.y], fluid(i)); if (f) { into.b = m.id; into.bp = f.p; into.pts = route(p, portOf(A_, into.ap), f); p.links.push(into); } } } wide(id, i); return true;
};
// Une entrée d'icône ×40 peut demander plus qu'un convoyeur : on double les lignes avant d'ajouter des machines.
const wide = (id, i) => { const l = P().links.find(l => l.b === id && l.bp === 'i:' + i), k = l ? Math.ceil(C().st[id].need[i] / capOf({ ...l, par: 1 }, E.kit()) - 1e-3) : 0; if (!(k > (l?.par || 1) && k < 1e4)) return false; l.par = k; return true; };
MAN.complete = only => { let ok = true; const lost = new Set(); for (let r = 0; r < 60; r++) {
  E.C = compute(P(), S.set); const c = C(), m = c.issues.find(x => x.t === 'miss' && (!only || x.id === only) && !lost.has(x.id + x.i)); if (!m) break; if (wide(m.id, m.i)) continue; const s = P().nodes.find(n => n.id !== m.id && c.st[n.id].left?.[m.i] > .01 && !isLogi(n)); if (s && r < 40 && join2(P(), s.id, m.id, m.i)) { E.C = compute(P(), S.set); if (!(C().st[m.id].miss?.[m.i] >= m.q - .01)) continue; }
  const was = JSON.stringify([P().nodes, P().links]); if (!MAN.chain(m.id, m.i, m.q)) { ok = false; break; } E.C = compute(P(), S.set); if ((C().st[m.id].miss[m.i] || 0) > m.q * .99) { [P().nodes, P().links] = JSON.parse(was); lost.add(m.id + m.i); ok = false; } // une chaîne qui ne comble rien est retirée, jamais empilée
} return { ok }; };

// ---- Poser en cliquant ----
// MAN.hand : objet en main, sans maintenir le bouton. { proto, id, from: { n, io, i } | null, mk } ; MAN.pend : convoyeur en main, { n, io, i } depuis un bâtiment, { n, p } depuis un branchement, { n, auto } après un carrefour.
const own2 = fl => fl ? E.kit().pipe : E.kit().belt, refMk = (fl, k) => fl ? k ? 'b:PipelineMK2' : 'b:Pipeline' : 'b:ConveyorBeltMk' + (k + 1), lay = fl => { const k = S.set[fl ? 'lp' : 'lb']; return k === undefined || k >= (fl ? PIPES : BELTS).length || App.lkc(refMk(fl, k)) ? own2(fl) : k; };
const dress = (l, fl, k = lay(fl)) => { if (l && k !== own2(fl)) l.mk = k; return l; }; // modèle choisi ; rien d'écrit quand c'est le meilleur débloqué
const carried = n => { const L = linksAt(P(), n.id).map(l => l.i).filter(i => i && i !== '*'); return L[0] || null; }, dflt = n => n.k === 'tee' ? 'Water' : 'OreIron', takes = n => Object.keys(needs(n)), gives = n => Object.keys(makes(n));
const tied = (a, b, i) => P().links.some(l => l.a === a.id && l.b === b.id && (!i || l.i === i)), room = (n, io, i) => freePorts(P(), n, io, i, fluid(i)).length > 0;
// Ce qu'on peut relier à un bâtiment : ses sorties d'abord, puis ce qui lui manque.
const parts = (n) => {
  if (isLogi(n)) { const i = carried(n) || dflt(n), known = !!carried(n), L = []; if (room(n, 'out', i)) L.push({ io: 'out', i, known }); if (room(n, 'in', i)) L.push({ io: 'in', i, known }); return L; }
  const s = C().st[n.id], busy = (io, i) => !room(n, io, i); return [...gives(n).map(i => ({ io: 'out', i, known: true, w: s.left[i] > .01 ? 0 : busy('out', i) ? 4 : 2 })), ...takes(n).map(i => ({ io: 'in', i, known: true, w: s.miss[i] ? 1 : busy('in', i) ? 5 : 3 }))].filter(q => q.io === 'out' || q.w < 5).sort((a, b) => a.w - b.w);
}
MAN.part = {}; const partOf = n => { const L = parts(n), k = MAN.part[n.id]; return L.find(q => q.io + q.i === k) || L[0] || null; };
// Liaison directe possible entre deux nœuds ? { a, b, i }. want : pièce et sens déjà choisis.
const joint = (A, B, want) => {
  if (!A || !B || A === B) return null; const all = joints(A, B), w = want?.io && all.find(j => j.i === want.i && j.a === (want.io === 'out' ? A.id : B.id)); if (want?.io) return w || null; if (!isLogi(A)) return all[0] || null;
  const inn = cnt(A, 'b') > 0, L = A.k === 'tee' ? all : inn ? all.filter(j => j.a === A.id) : [...all.filter(j => j.b === A.id), ...all.filter(j => j.a === A.id)]; return L[0] || all[0] || null;
}
const joints = (A, B) => {
  const la = isLogi(A), lb = isLogi(B), one = (x, y) => { // x vers y
    if (la && lb) { const i = carried(x) || carried(y) || dflt(x); if (carried(x) && carried(y) && carried(x) !== carried(y) || (x.k === 'tee') !== (y.k === 'tee') || tied(x, y) || tied(y, x) || x.k !== 'tee' && cnt(y, 'b') && cnt(x, 'a')) return []; return room(x, 'out', i) && room(y, 'in', i) ? [i] : []; }
    const lx = isLogi(x), ly = isLogi(y), cx = lx && carried(x), cy = ly && carried(y), I = lx ? takes(y).filter(i => !cx || i === cx) : ly ? gives(x).filter(i => !cy || i === cy) : gives(x).filter(i => takes(y).includes(i));
    return I.filter(i => !tied(x, y, i) && (lx ? room(x, 'out', i) : true) && (ly ? room(y, 'in', i) : room(y, 'in', i) || C().st[y.id].miss[i]) && (!ly || room(x, 'out', i))).sort((i, j) => !!(C().st[y.id]?.miss?.[j]) - !!(C().st[y.id]?.miss?.[i]));
  };
  return [...one(A, B).map(i => ({ a: A.id, b: B.id, i })), ...one(B, A).map(i => ({ a: B.id, b: A.id, i }))];
}
// ---- Essai : tout se calcule sur une copie ; le même code sert ensuite pour de vrai ----
const copy = () => ({ ...P(), nodes: [...P().nodes], links: P().links.map(l => ({ ...l })) });
const sure = () => { if (!S.set.wired) { S.set.wired = true; App.local(); } };
// Place libre pour un carré de côté z : ni machine ni convoyeur dessous. m : marge autour.
const clearAt = (p, x, y, z, m = 0) => !p.nodes.some(n => { const s = sizeOf(n); return x < n.x + s + m - .01 && n.x < x + z + m - .01 && y < n.y + s + m - .01 && n.y < y + z + m - .01; }) && !p.links.some(l => l.pts.some((v, j) => { const u = l.pts[j - 1], g = m - .15; return u && Math.max(u[0], v[0]) > x - g && Math.min(u[0], v[0]) < x + z + g && Math.max(u[1], v[1]) > y - g && Math.min(u[1], v[1]) < y + z + g; }));
// Pose l'objet en main autour de (wx, wy). Rend { N, l, bad } ; bad : pourquoi c'est impossible.
const setDown = (p, h, wx, wy) => {
  const k = h.proto.k, lg = k in LOGI, N = { ...h.proto, id: h.id }, z = sizeOf(N), F = h.from, A_ = F && p.nodes.find(n => n.id === F.n), i = F?.i, no = _`Pas de place ici.`, wire = M => { const l = F.io === 'out' ? join2(p, A_.id, M.id, i) : join2(p, M.id, A_.id, i); if (l) dress(l, fluid(i)); return l; };
  if (lg) { // sur un convoyeur : il s'y insère
    let on = null, d0 = Math.max(.42, 9 / (CELL * V.s)); for (const l of p.links) if (!!l.fluid === (k === 'tee')) for (let j = 1; j < l.pts.length; j++) { const u = l.pts[j - 1], v = l.pts[j], d = Math.hypot(Math.max(Math.min(u[0], v[0]) - wx, 0, wx - Math.max(u[0], v[0])), Math.max(Math.min(u[1], v[1]) - wy, 0, wy - Math.max(u[1], v[1]))); if (d < d0) { d0 = d; on = l; } }
    if (on) { const mine = A_ && (on.a === A_.id || on.b === A_.id), M = insertOn(p, on, k, [wx, wy], h.id); if (!A_ || mine) return { N: M }; const l = wire(M); return { N: M, l, bad: l ? '' : k === 'split' ? _`Un séparateur n’a qu’une entrée. Prenez un groupeur.` : _`Aucun branchement libre et compatible sur cette machine.` }; }
  }
  const cx = A_ ? A_.x + sizeOf(A_) / 2 : 0, cy = A_ ? A_.y + sizeOf(A_) / 2 : 0;
  if (!lg) { const s = !A_ ? p.h ? 0 : 1 : Math.abs(wx - cx) >= Math.abs(wy - cy) ? wx > cx ? 0 : 2 : wy > cy ? 1 : 3; N.rot = h.rot ?? (A_ && F.io === 'in' ? (s + 2) % 4 : s); }
  N.x = half(wx - z / 2); N.y = half(wy - z / 2);
  if (A_) { // dans l'axe d'un branchement : une seule ligne droite
    let b = .85; const x0 = wx - z / 2, y0 = wy - z / 2, free0 = freePorts(p, A_, F.io, i, fluid(i)), at0 = ports({ ...N, x: 0, y: 0 }).filter(q => lg || q.i === i && q.io === (F.io === 'out' ? 'in' : 'out'));
    for (const a of free0) for (const q of at0) if (a.dx === -q.dx && a.dy === -q.dy) { const v = a.dx ? a.y - q.y - y0 : a.x - q.x - x0, far = a.dx ? (x0 + q.x - a.x) * a.dx : (y0 + q.y - a.y) * a.dy; if (far > .3 && Math.abs(v) < b) { b = Math.abs(v); N.x = a.dx ? half(x0) : r2(a.x - q.x); N.y = a.dx ? r2(a.y - q.y) : half(y0); if (Math.abs(a.dx ? N.x + q.x - a.x : N.y + q.y - a.y) < .5) b = .85; } }
  }
  const lost = !clearAt(p, N.x, N.y, z);
  p.nodes.push(N); if (lost) return { N, bad: no }; if (!A_) return { N }; const l = wire(N); return { N, l, bad: l && len(l.pts[0], l.pts[l.pts.length - 1]) > .3 ? '' : no };
}
// Convoyeur en main, amené sur (wx, wy) ou sur le bâtiment o. Rend { l, N, bad }.
const bring = (p, w, wx, wy, o) => {
  const A_ = node(w.n), q = w.auto ? null : w; if (o) { const j = joint(A_, o, q); if (!j) return { bad: _`Aucun branchement libre et compatible sur cette machine.` }; return { l: dress(join2(p, j.a, j.b, j.i), fluid(j.i)), to: o.id }; }
  if (w.auto) return {}; const fl = fluid(w.i), b = beltAt(wx * CELL * V.s + V.x, wy * CELL * V.s + V.y, 16, fl);
  if (b && b.a !== w.n && b.b !== w.n) return setDown(p, { proto: { k: fl ? 'tee' : w.io === 'out' ? 'merge' : 'split' }, id: MAN.nid ||= uid(), from: w }, wx, wy);
  const e = { x: half(wx), y: half(wy), dx: 0, dy: 0 }, F = freePorts(p, A_, w.io, w.i, fl).sort((a, b) => bend(a, e) - bend(b, e))[0]; if (!F) return { bad: _`Tous les branchements sont occupés.` };
  for (const v of ['x', 'y']) if (Math.abs(e[v] - F[v]) < .6 && !F['d' + v]) e[v] = F[v]; const l = { id: uid(), a: null, b: null, pts: w.io === 'out' ? route(p, F, e) : route(p, e, F) }; if (w.io === 'out') { l.a = w.n; l.ap = F.p; } else { l.b = w.n; l.bp = F.p; } p.links.push(dress(l, fl)); return { l };
}
const pic1 = n => isLogi(n) ? MAN.icon(LN[n.k]) : mach(n.via ? stopOf(n) : n.k === 'r' ? RATE[n.r].m : n.k === 'sink' ? 'ResourceSink' : n.k === 'out' ? 'StorageContainerMk1' : extractor(n, E.kit().mk)?.m || inlet(n.item));
const held = () => { let e = $('#hold'); if (!e) { e = document.createElement('div'); e.id = 'hold'; $('#world').append(e); } return e; }, wipe = () => { const e = $('#hold'); if (e?.firstChild) e.textContent = ''; $('#field').classList.remove('ho'); };
// Dessine l'essai : l'objet fantôme et son convoyeur, rouges si la place ne convient pas.
const sketch = () => {
  const p = copy(), m = MAN.at2 && toWorld(...MAN.at2).map(v => v / CELL), h = MAN.hand; let r = null;
  if (h) { const at = m || h.at; if (!at) return wipe(); if (m) h.at = m; r = setDown(p, h, ...at); h.bad = r.bad; }
  else if (MAN.pend.p) return wipe(); else { if (!m || matchMedia('(hover:none)').matches) return wipe(); const o = under(...m); if (o?.id === MAN.pend.n || MAN.pend.auto && !o) return wipe(); r = bring(p, MAN.pend, ...m, o); if (r.bad && MAN.pend.auto) return wipe(); }
  const was = new Map(P().links.map(l => [l.id, l])), old = new Set(P().nodes), nw = p.nodes.filter(n => !old.has(n)), ln = p.links.filter(l => !was.has(l.id) || l.pts.length !== was.get(l.id).pts.length || l.pts.some((q, k) => q[0] !== was.get(l.id).pts[k][0] || q[1] !== was.get(l.id).pts[k][1])), bad = !!r.bad;
  held().innerHTML = `<svg>${ln.map(l => { const d = pathOf(l.pts), it = h?.from?.i || MAN.pend?.i, i = l.fluid || it && fluid(it) ? it && fluid(it) ? it : 'vide' : '*'; return `<path d="${d}" stroke="#fff" stroke-width="21"/>` + (bad ? `<path d="${d}" stroke="${INK}" stroke-width="13"/><path d="${d}" stroke="#d63a2f" stroke-width="8"/>` : E.lineSvg(d, i, 13, false)); }).join('')}</svg>` + nw.map(n => `<div class="node ${isLogi(n) ? 'lg' : n.k}${bad ? ' no' : ' yes'}" style="left:${n.x * CELL}px;top:${n.y * CELL}px"><div class="sp">${pic1(n)}</div>${isLogi(n) ? '' : `<div class="it">${icon(n.k === 'r' && RATE[n.r].gen ? 'Power' : mainOut(n))}</div>`}</div>`).join(''); $('#field').classList.toggle('ho', !!h);
}
// ---- Prendre, poser, relier ----
MAN.take = (proto, from) => { MAN.hand = { proto, id: uid(), from: from || null }; MAN.pend = null; MAN.at2 = null; MAN.nid = null; MAN.hand.at = first(MAN.hand); E.sel = null; MAN.selL = null; render(); const h = MAN.hand; if (!h) return; const a = zone(), s = Math.max(.42, Math.min(V.s, (a.r - a.l) / (CELL * 11))); if (s < V.s) { V.x += h.at[0] * CELL * (V.s - s); V.y += h.at[1] * CELL * (V.s - s); V.s = s; E.view(); } seeAt(h.at); }; // petit écran : on recule pour voir où poser
// Première place proposée : tout droit depuis le branchement, ou au milieu de l'écran.
const first = h => {
  const z = h.proto.k in LOGI ? 1 : W, F = h.from, A_ = F && node(F.n), ok = (x, y) => !setDown(copy(), h, x, y).bad; if (A_) { const L = freePorts(P(), A_, F.io, F.i, fluid(F.i)), c = isLogi(A_) && linksAt(P(), A_.id)[0], s = c && +(c.a === A_.id ? c.ap : c.bp)[1], S_ = L.length ? L.sort((a, b) => (s === undefined ? 0 : (+a.p[1] !== (s + 2) % 4) - (+b.p[1] !== (s + 2) % 4))) : ports(A_).filter(q => q.i === F.i); for (const a of S_) for (let d = 2; d < 9; d += .5) { const x = a.x + a.dx * (d + z / 2), y = a.y + a.dy * (d + z / 2); if (ok(x, y)) return [x, y]; } }
  const a = zone(), [x, y] = A_ ? [A_.x + 5, A_.y + 5] : toWorld((a.l + a.r) / 2, (a.t + a.b) / 2).map(v => v / CELL), u = half(x - z / 2), v = half(y - z / 2); for (const m of [1, .3, 0]) for (let r = 0; r < 14; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && clearAt(P(), u + i, v + j, z, m)) return [u + i + z / 2, v + j + z / 2]; return [u + z / 2, v + z / 2];
}
const seeAt = ([x, y]) => { const a = zone(), px = x * CELL * V.s + V.x, py = y * CELL * V.s + V.y, m = 70, dx = px < a.l + m ? a.l + m - px : px > a.r - m ? a.r - m - px : 0, dy = py < 120 ? 120 - py : py > a.b - 110 ? a.b - 110 - py : 0; if (dx || dy) { V.x += dx; V.y += dy; E.view(); } };
const drop = (s) => { // un clic : l'objet est posé, avec son convoyeur
  const h = MAN.hand; if (!h) return; const at = s ? toWorld(...s).map(v => v / CELL) : h.at; h.at = at; MAN.at2 = s || null; const t = setDown(copy(), h, ...at); if (t.bad) { sketch(); return toast(t.bad); }
  MAN.hand = null; act(() => { E.fresh.add(h.id); setDown(P(), h, ...at); }, true); if (t.l) sure(); choose(h.id); E.buzz();
}
// Convoyeur en main : vers un bâtiment, un convoyeur ou le sol. Rend vrai si quelque chose a été relié.
const reach = (x, y, o) => {
  const w = MAN.pend, [wx, wy] = toWorld(x, y).map(v => v / CELL); if (w.auto && !(o && joint(node(w.n), o))) return false; const t = bring(copy(), w, wx, wy, o); if (t.bad) { toast(t.bad); return false; }
  let r; const id = w.n; MAN.pend = null; act(() => { r = bring(P(), w, wx, wy, o); }, true); MAN.nid = null; if (!r.l) return false; sure(); E.buzz(); if (w.auto) choose(id); else if (r.N) choose(r.N.id); else if (r.to) choose(r.to); else MAN.pick(link(r.l.id)); return true;
}
// Choisit un bâtiment. Un carrefour est aussitôt prêt à relier ; sinon, la barre propose de relier le précédent à celui-ci.
const choose = (id) => {
  const was = E.sel && node(E.sel), n = id && node(id); MAN.hand = null; MAN.pend = n && isLogi(n) && parts(n).length ? { n: id, auto: true } : null; MAN.more = false; const J = n && was && was !== n && !isLogi(was) ? joints(was, n) : []; MAN.offer = J.length ? { to: id, J, k: 0 } : null; select(id || null);
}
const down = () => { const h = MAN.hand, w = MAN.pend; MAN.hand = MAN.pend = null; MAN.at2 = null; $('#field').style.cursor = ''; const id = h?.from?.n || w?.n; if (w?.auto || !id || !node(id) || w?.p) { MAN.offer = null; select(null); } else select(id); }; // on repose ce qu'on tient
const who = n => esc(isLogi(n) ? lname(n) : n.k === 'r' && RATE[n.r].gen ? mname(RATE[n.r].m) : n.via ? mname(stopOf(n)) : n.k === 'sink' ? mname('ResourceSink') : name(mainOut(n)));
const mks = (a, fl, cur) => (fl ? PIPES : BELTS).map((v, k) => `<button data-act="${a}" data-v="${k}" class="${k === cur ? 'on' : App.lkc(refMk(fl, k))}"${App.lka(refMk(fl, k))}>Mk.${k + 1}<small>${v}</small></button>`).join('');
// Bloc « Relier » en tête de la fiche d'un bâtiment.
MAN.relier = (el, n) => {
  const L = parts(n), q = partOf(n), same = o => o.io + o.i === q.io + q.i; let h = `<div class="rt0"><h3>${_`Relier`}</h3>${isLogi(n) && !MAN.more ? `<button class="mor" data-act="m-more">${_`Détail`}</button>` : ''}</div>`; if (!q) h += `<p class="nt">${_`Tous les branchements sont occupés.`}</p>`; else {
    const fl = fluid(q.i), b = (v, p, t) => `<button data-act="m-take" data-v="${v}">${p}<span${/\S{12}/.test(t) ? ' class="lo"' : ''}>${t}</span></button>`, solid = q.known && !fl, inf = n.k === 'out' && !n.rate, two = isLogi(n) ? L.length > 1 && n.k !== 'split' : L.length > 1;
    h += (two ? `<div class="rp">${L.map(o => `<button data-act="m-part" data-v="${o.io + o.i}" class="${same(o) ? 'on' : ''}" title="${o.known ? esc(name(o.i)) : ''}" aria-pressed="${same(o)}">${o.known ? icon(o.i) : ''}<span>${o.io === 'out' ? _`Sortie` : _`Entrée`}</span></button>`).join('')}</div>` : '') +
      `<div class="rg">${b('belt', lineIc(fl), fl ? _`Tuyau` : _`Convoyeur`)}${fl ? b('tee', mach('PipeJunction'), esc(mname('PipeJunction'))) : b('split', mach('Splitter'), esc(mname('Splitter'))) + b('merge', mach('Merger'), esc(mname('Merger')))}${q.known && !(inf && q.io === 'in') ? b('mach', mach('ConstructorMk1'), _`Une machine…`) : ''}${q.known && q.io === 'out' ? b('out', mach('StorageContainerMk1'), _`Conteneur`) + (solid && ITEMS[q.i][2] ? b('sink', mach('ResourceSink'), esc(mname('ResourceSink'))) : '') : ''}</div><div class="seg">${mks('m-mk', fl, lay(fl))}</div>`;
  }
  el.querySelector('.hd')?.insertAdjacentHTML('afterend', `<div class="rel">${h}</div>`); el.classList.toggle('arm', !!(isLogi(n) && MAN.pend && !MAN.more));
};
// ---- Barre d'étape et proposition près du bâtiment ----
const bars = () => {
  let e = $('#stepb'), o = $('#lkb'); if (!e) { $('#field').insertAdjacentHTML('afterend', '<div id="stepb" role="status" hidden></div><div id="lkb" hidden></div>'); e = $('#stepb'); o = $('#lkb'); }
  const h = MAN.hand, w = MAN.pend, q = w?.p && endOf(w.n, w.p).p, f = MAN.offer; document.body.classList.toggle('hand', !!h); document.body.classList.toggle('step', !!(h || w));
  const t = h ? _`Choisissez où poser : ${isLogi(h.proto) ? esc(mname(LN[h.proto.k])) : who(h.proto)}` : w ? w.auto ? _`Choisissez le bâtiment à relier` : _`Choisissez l’arrivée : bâtiment, convoyeur ou sol` : ''; e.hidden = !t;
  const H = t && `<span>${t}</span>${q?.i ? `<button class="bt" data-act="${q.io}" data-n="${w.n}" data-i="${q.i}">${_`Autres choix`}</button>` : ''}${h ? `<button class="bt go" data-act="m-put">${_`Poser`}</button>` : ''}<button class="bt" data-act="m-end">${_`Terminer`}</button>`; if (t && e.dataset.h !== H) { e.dataset.h = H; e.innerHTML = H; }
  const on = f && !h && !w?.p && E.sel === f.to && node(f.to) && f.J.every(j => node(j.a) && node(j.b)); if (f && !on) MAN.offer = null; o.hidden = !on; if (on) { const j = f.J[f.k], fl = fluid(j.i); o.innerHTML = `<p>${_`Relier ${who(node(j.a))} à ${who(node(j.b))}`}</p>${f.J.length > 1 ? `<div class="rp">${f.J.map((x, k) => `<button data-act="m-of" data-v="${k}" class="${k === f.k ? 'on' : ''}">${icon(x.i)}<span>${esc(name(x.i))}</span></button>`).join('')}</div>` : ''}<div class="seg">${mks('m-join', fl, lay(fl))}</div>`; }
  MAN.onView();
}
// Autre usine, ou retour en automatique : on ne tient plus rien.
MAN.clear = () => { if (!MAN.hand && !MAN.pend && !MAN.offer) return; MAN.hand = MAN.pend = MAN.offer = MAN.at2 = null; wipe(); bars(); };
let seat = 0; MAN.onView = () => { seat ||= requestAnimationFrame(setBars); }; // une fois par image, quand la fiche a fini de s'ouvrir ou de se fermer
const setBars = () => {
  seat = 0;
  const e = $('#stepb'), o = $('#lkb'); if (!e || e.hidden && o.hidden) return; if (S.view !== 'build') return; const a = zone(), z = App.z(), u = $('#side').getBoundingClientRect(); if (!e.hidden) { const r = a.b - 90 > u.bottom && !$('#insp').offsetWidth ? innerWidth : a.r; e.style.left = (a.l + r) / 2 / z + 'px'; e.style.maxWidth = (r - a.l - 12) / z + 'px'; e.style.bottom = (innerHeight - a.b + 12) / z + 'px'; }
  const n = !o.hidden && node(MAN.offer?.to); if (n) { o.style.maxWidth = Math.min(400, (a.r - a.l - 10) / z) + 'px'; const w = o.offsetWidth * z, h = o.offsetHeight * z, s = CELL * V.s, x = (n.x + W / 2) * s + V.x, y0 = n.y * s + V.y, y1 = y0 + sizeOf(n) * s, up = y0 - h - 26; o.style.left = Math.max(a.l + 6, Math.min(a.r - w - 6, x - w / 2)) / z + 'px'; o.style.top = Math.max(56, y1 + 26 + h < a.b ? y1 + 26 : up > 56 ? up : a.b - h - 6) / z + 'px'; }
};
// Un rechargement garde ce qu'on tient.
MAN.keep = () => MAN.hand ? { h: { ...MAN.hand } } : MAN.pend ? { w: MAN.pend } : null; MAN.back = s => { if (s?.h && (!s.h.from || node(s.h.from.n))) { MAN.hand = s.h; E.sel = null; render(); } else if (s?.w && node(s.w.n)) { MAN.pend = s.w; render(); } };
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && MAN.hand && !isLogi(MAN.hand.proto) && !e.target.matches('input,textarea')) { const h = MAN.hand, N = setDown(copy(), h, ...h.at).N; h.rot = ((h.rot ?? N.rot) + 1) % 4; sketch(); } });
// Barre de pièces : un clic prend l'objet en main, relié au bâtiment choisi s'ils vont ensemble.
MAN.tile = (t, id) => {
  if (t === 'l' && STOPS[id]) { // une gare : sens et pièce d'abord ; en automatique, app.js la pose sans quitter ce mode
    const none = !P().nodes.length && !P().links.length, n = E.sel && node(E.sel); if (!P().man && !(none && S.set.man !== false)) return false;
    App.askStop(id, o => { if (none) { P().man = true; P().x = false; } const f = n && parts(n).find(q => q.known && q.i === o.item && q.io === (o.k === 'out' ? 'out' : 'in')), m = f && C().st[n.id].miss?.[o.item]; if (o.k === 'src' && m > .01) o.rate = m; MAN.take(o, f && { n: n.id, io: f.io, i: f.i }); }); return true;
  }
  if (!P().man) { if (t === 'l') { S.set.man = true; act(MAN.convert); toast(_`Mode manuel : chaque convoyeur est à vous.`); } else if (!P().nodes.length && !P().links.length && S.set.man !== false) { P().man = true; P().x = false; } else return false; }
  const n = E.sel && node(E.sel), go = N => { const L = n ? parts(n) : [], f = N.k in LOGI ? [n && partOf(n)].find(q => q && fluid(q.i) === (N.k === 'tee')) : L.find(q => q.known && (q.io === 'out' ? takes(N) : gives(N)).includes(q.i)); MAN.take(N, f && { n: n.id, io: f.io, i: f.i }); };
  if (t === 'l' && id in LOGI) go({ k: id }); else if (t === 'l') App.pickItem(id === 'out' ? _`Que livre ce conteneur ?` : _`Que recevra le broyeur ?`, Object.keys(META).filter(i => i !== 'PortableMiner' && i !== 'Power' && !(id === 'sink' && (fluid(i) || !ITEMS[i][2]))), i => { App.shut(); go({ k: id, item: i, rate: 0 }); });
  else { const r = t === 'r' ? RATE[id] : !(id in RAW) && !NATURE.includes(id) && App.recipesFor(id)[0]; go(r ? newRecipe(r.id, 1, 0, 0) : { k: 'src', item: id, rate: fluid(id) ? 120 : 60 }); } return true;
};
// Un carrefour ne produit rien : on compte ce qui attend en amont, ou ce qui manque en aval.
const stock = (n, q) => { const [a, b] = q.io === 'out' ? ['a', 'b'] : ['b', 'a'], seen = new Set(), k = q.io === 'out' ? 'left' : 'miss'; let t = 0; const go = id => { if (seen.has(id)) return; seen.add(id); if (id !== n.id && !isLogi(node(id))) { t += C().st[id][k][q.i] || 0; return; } P().links.forEach(l => l[b] === id && l[a] && go(l[a])); }; go(n.id); const s = C().st[n.id]; t ||= 60; if (q.io === 'out') { s.left = { [q.i]: t }; s.make = { [q.i]: t }; } else { s.miss = { [q.i]: t }; s.need = { [q.i]: t }; } };
const size = (n, q) => isLogi(n) ? Math.min(1, q) : q, use0 = A.use, mk0 = A.mk, strip = ({ id, x, y, ...n }) => n;
Object.assign(A, {
  'm-take': d => { const n = node(E.sel), q = n && partOf(n); if (!q) return; const f = { n: n.id, io: q.io, i: q.i }; if (d.v === 'belt') { MAN.pend = f; MAN.offer = null; MAN.at2 = null; E.sel = null; return render(); } if (d.v === 'mach') { if (isLogi(n)) stock(n, q); return A[q.io === 'out' ? 'out' : 'in']({ n: n.id, i: q.i }); } MAN.take(d.v in LOGI ? { k: d.v } : { k: d.v, item: q.i, rate: 0 }, f); },
  'm-part': d => { MAN.part[E.sel] = d.v; render(); }, 'm-mk': d => { const q = partOf(node(E.sel)); S.set[fluid(q.i) ? 'lp' : 'lb'] = +d.v; App.local(); render(); }, 'm-more': () => { MAN.more = true; render(); },
  'm-of': d => { MAN.offer.k = +d.v; bars(); }, 'm-join': d => { const f = MAN.offer, j = f.J[f.k], fl = fluid(j.i); S.set[fl ? 'lp' : 'lb'] = +d.v; App.local(); let l; MAN.offer = null; act(() => { l = dress(join2(P(), j.a, j.b, j.i), fl); }, true); if (l) sure(); else toast(_`Aucun branchement libre et compatible sur cette machine.`); },
  'm-put': () => drop(null), 'm-end': down,
  // la recette, le conteneur ou la source choisis dans une fenêtre se prennent aussi en main
  use: d => { if (!P().man || !C().st[d.n]) return use0(d); App.shut(); const s = C().st[d.n], q = s.left[d.i] || s.make[d.i]; MAN.take(d.v === 'out' || d.v === 'sink' ? { k: d.v, item: d.i, rate: 0 } : strip(newRecipe(d.v, size(node(d.n), q / RATE[d.v].netIn[d.i]), 0, 0)), { n: d.n, io: 'out', i: d.i }); },
  mk: d => { if (!P().man || d.v === 'all' || !C().st[d.n]) return mk0(d); App.shut(); const s = C().st[d.n], q = s.miss[d.i] || s.need[d.i]; MAN.take(d.v === 'src' ? { k: 'src', item: d.i, rate: q } : strip(newRecipe(d.v, size(node(d.n), q / RATE[d.v].netOut[d.i]), 0, 0)), { n: d.n, io: 'in', i: d.i }); },
});
}
