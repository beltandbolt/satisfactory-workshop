// Éditeur manuel : on tire, débranche, déplace et démolit chaque convoyeur et chaque tuyau. Le calcul est dans js/manual.js.
const MAN = { selL: null, pend: null };
{
const E = App.ed, { $, CELL, V, esc, nf, name, mname, unit, toast, act, render, select, seg, toWorld } = E, S = App.S, A = App.A;
const P = () => E.P, C = () => E.C, half = v => Math.round(v * 2) / 2, link = id => P().links.find(l => l.id === id), node = id => C().N[id], len = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
const LN = { split: 'Splitter', merge: 'Merger', tee: 'PipeJunction' }, kindOf = n => n.ov && P().links.some(l => n.k === 'split' ? l.a === n.id && l.ap === n.ov : l.b === n.id && l.bp === n.ov) ? n.k === 'split' ? 'SmartSplitter' : 'PriorityMerger' : LN[n.k], lname = n => mname(kindOf(n)); MAN.icon = k => k === 'PriorityMerger' ? `<span class="pm">${mach('Merger')}<i>1</i></span>` : mach(k); MAN.pic = n => MAN.icon(kindOf(n)); MAN.kind = kindOf;
const kind = l => l.fluid ? _`Tuyau` : _`Convoyeur`, own = l => l.fluid ? S.set.pipe : S.set.belt, tab = l => l.fluid ? PIPES : BELTS, cap = l => tab(l)[l.mk ?? own(l)] * (l.par || 1);
const midOf = (l, had) => { let b = 1; for (let i = 2; i < l.pts.length; i++) if (len(l.pts[i], l.pts[i - 1]) > len(l.pts[b], l.pts[b - 1])) b = i; const p = l.pts[b - 1], q = l.pts[b], at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (!had) return at(.5);
  const n = len(p, q), T = [.5, .36, .64, .24, .76].filter(t => t === .5 || Math.min(t, 1 - t) * n > .9), m = T.map(at).find(([x, y]) => !had.some(h => Math.abs(h[0] - x) < 1.5 && Math.abs(h[1] - y) < .75)) || at(.5); had.push(m); return m; }; // l'étiquette évite celles déjà posées

// ---- Dessin ----
let PT = []; // tous les branchements visibles, avec le lien qui les occupe
const pathOf = pts => 'M' + pts.map(p => r2(p[0] * CELL) + ' ' + r2(p[1] * CELL)).join('L');
const beltSvg = l => {
  const d = pathOf(l.pts), q = C().flow[l.id] || 0, on = MAN.selL === l.id, f = E.line(l.fluid ? 'Water' : '*'), L = l.pts, z = L[L.length - 1], y = L[L.length - 2], a = Math.atan2(z[1] - y[1], z[0] - y[0]) * 180 / Math.PI, w = l.fluid ? 15 : 13, back = !l.b ? 13 : l.bp[0] === 's' ? 10 : 18; // la flèche s'arrête avant le branchement, sinon il la cache
  return `<g data-l="${l.id}" class="${on ? 'on' : ''}">${on ? `<path d="${d}" stroke="#fa9549" stroke-width="${w + 12}"/>` : ''}<path d="${d}" stroke="${INK}" stroke-width="${w}"/><path d="${d}" stroke="${f}" stroke-width="${w - 5}"/>${l.fluid ? `<path d="${d}" stroke="#ffffff80" stroke-width="3"/>` : ''}${q > .005 ? `<path class="flow${l.rev ? ' rev' : ''}" d="${d}" stroke="${tint(f, .6)}" stroke-width="3.500"/>` : ''}${l.fluid ? '' : `<path d="M${-15 - back} -9L${-back} 0L${-15 - back} 9Z" transform="translate(${z[0] * CELL} ${z[1] * CELL}) rotate(${a})" style="fill:${f};stroke:${INK};stroke-width:3"/>`}${E.marks(L.slice(1).map((e, k) => [...L[k], ...e].map(v => v * CELL)), `Mk.${(l.mk ?? own(l)) + 1}`)}</g>`;
};
// Là où deux convoyeurs se croisent sans se toucher, le second passe sur un petit pont.
function bridges() {
  const H = [], U = []; P().links.forEach((l, k) => { for (let i = 1; i < l.pts.length; i++) { const p = l.pts[i - 1], q = l.pts[i]; Math.abs(p[1] - q[1]) < .02 ? H.push([p[1], Math.min(p[0], q[0]), Math.max(p[0], q[0]), k, l.fluid]) : U.push([p[0], Math.min(p[1], q[1]), Math.max(p[1], q[1]), k, l.fluid]); } });
  U.sort((a, b) => a[0] - b[0]); let d = '', n = 0; for (const h of H) { let lo = 0, hi = U.length; while (lo < hi) { const m = lo + hi >> 1; U[m][0] < h[1] + .2 ? lo = m + 1 : hi = m; } for (; lo < U.length && U[lo][0] < h[2] - .2; lo++) { const u = U[lo]; if (u[3] === h[3] || h[0] < u[1] + .2 || h[0] > u[2] - .2 || ++n > 900) continue; const x = u[0] * CELL, y = h[0] * CELL, top = h[3] > u[3], e = (top ? h : u)[4] ? 11 : 10; d += top ? `M${x - 14} ${y - e}h28M${x - 14} ${y + e}h28` : `M${x - e} ${y - 14}v28M${x + e} ${y - 14}v28`; } }
  return d ? `<path d="${d}" stroke="${INK}" stroke-width="7"/><path d="${d}" stroke="#e9e4d6" stroke-width="3"/>` : '';
}
const endsHtml = () => { let h = ''; for (const l of P().links) { const L = l.pts, z = L[L.length - 1]; for (const [s, e] of [['a', L[0]], ['b', z]]) if (!l[s]) h += `<i class="fe" style="left:${e[0] * CELL}px;top:${e[1] * CELL}px"></i>`; if (MAN.selL === l.id) { for (let i = 1; i < L.length; i++) if (len(L[i], L[i - 1]) > 1.2) h += `<i class="hd3${Math.abs(L[i][0] - L[i - 1][0]) < .02 ? ' v' : ''}" style="left:${(L[i][0] + L[i - 1][0]) / 2 * CELL}px;top:${(L[i][1] + L[i - 1][1]) / 2 * CELL}px"></i>`; for (const e of [L[0], z]) h += `<i class="he" style="left:${e[0] * CELL}px;top:${e[1] * CELL}px"></i>`; } } return h; };
MAN.draw = () => {
  const p = P(), c = C(); let chips = ''; const had = []; if (MAN.selL && !link(MAN.selL)) MAN.selL = null; if (MAN.pend && !node(MAN.pend.n)) MAN.pend = null;
  for (const l of p.links) {
    const q = c.flow[l.id] || 0, on = MAN.selL === l.id, L = l.pts, full = !l.fluid && q > cap(l) - 1e-3, long = Math.max(...L.slice(1).map((e, k) => len(e, L[k])));
    if (on || long > 2.6 && (q > .005 || !l.a || !l.b)) { const [x, y] = midOf(l, on || p.links.length > 900 ? null : had), I = Object.keys(l.fl || {}); chips += `<button class="chip${q < .005 ? ' dry' : full ? ' over' : ''}" data-link="${l.id}" style="left:${x * CELL}px;top:${y * CELL - (on ? 34 : 0)}px" aria-label="${kind(l)} ${nf(q)}">${I.slice(0, 3).map(icon).join('') || (l.i && l.i !== '*' ? icon(l.i) : '')}${nf(q)}${l.par > 1 ? ` · ${_`${l.par} lignes`}` : ''}</button>`; }
  }
  PT = p.nodes.flatMap(n => { const Q = ports(n), k = {}; Q.forEach(q => k[q.io] = (k[q.io] || 0) + 1); return Q.map(q => ({ ...q, n, sm: k[q.io] > 3 && !isLogi(n) })); });
  $('#belts').innerHTML = p.links.map(beltSvg).join('') + bridges() + '<path id="wire" d=""/>'; $('#chips').innerHTML = chips; drawPorts();
  const h = demo(); if (h) $('#ports').insertAdjacentHTML('beforeend', h);
};
// Première fois : un doigt montre comment tirer un convoyeur d'une sortie vers une entrée.
function demo() {
  MAN.demo = null; if (S.set.wired || S.set.tips === false || P().links.length) return ''; let b = null; for (const o of PT) if (o.io === 'out') for (const i of PT) if (i.io === 'in' && i.i === o.i && i.n !== o.n) { const d = Math.hypot(o.x - i.x, o.y - i.y), k = d < 4 ? 50 - d : d; if (!b || k < b[2]) b = [o, i, k]; } if (!b) return '';
  MAN.demo = b; const d = pathOf(route(P(), b[0], b[1])); return `<svg class="demo"><path d="${d}" stroke="#fff" stroke-width="9" stroke-dasharray="2 17"/>${matchMedia('(prefers-reduced-motion:reduce)').matches ? '' : `<g><circle r="21" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="${App.HANDSVG.match(/ d="([^"]+)/)[1]}" transform="translate(-15 -15) scale(1.25)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><animateMotion dur="2.4s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;.15;.8;1" calcMode="linear" path="${d}"/></g>`}</svg>`;
}
function drawPorts() {
  const p = P(), c = C(), busy = {}; p.links.forEach(l => { if (l.a) busy[l.a + l.ap] = l; if (l.b) busy[l.b + l.bp] = l; }); PT.forEach(q => q.l = busy[q.n.id + q.p]);
  const F = MAN.from || MAN.pend && endOf(MAN.pend.n, MAN.pend.p); $('#ports').classList.toggle('pull', !!F);
  $('#ports').innerHTML = `<div class="ends">${endsHtml()}</div><div class="pts">${PT.map(q => { const s = c.st[q.n.id], miss = q.io === 'in' && s.miss[q.i], left = q.io === 'out' && s.left[q.i], ok = F && F.p && !q.l && !pair(F, q, F.l).err, me = F?.p && F.n === q.n && F.p.p === q.p; return `<i class="prt ${q.io} ${q.dx < 0 ? 'l' : q.dx > 0 ? 'r' : q.dy < 0 ? 't' : 'b'}${q.sm ? ' sm' : ''}${q.l ? ' on' : ''}${miss ? ' miss' : ''}${q.fl ? ' fl' : ''}${ok ? ' ok' : ''}${me ? ' me' : ''}" style="left:${q.x * CELL}px;top:${q.y * CELL}px" data-q="${q.n.id}">${q.i ? icon(q.i) : ''}${miss ? `<b>−${nf(miss)}</b>` : left ? `<b>+${nf(left)}</b>` : ''}</i>`; }).join('')}</div>`;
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
  const r = pair(e1, e2, old); if (r.err) { toast(r.err); return null; } const l = { id: old?.id || uid(), a: r.a.n?.id || null, ap: r.a.p?.p, b: r.b.n?.id || null, bp: r.b.p?.p, pts: route(P(), spot(r.a), spot(r.b), old) }; if (old) { if (old.mk !== undefined) l.mk = old.mk; if (old.par) l.par = old.par; P().links.splice(P().links.indexOf(old), 1); } if (!l.a) delete l.ap; if (!l.b) delete l.bp; P().links.push(l); return l;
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
  }, true); if (r) { MAN.pend = null; if (old) MAN.selL = r.id; else if (r.a && r.b && !S.set.wired) { S.set.wired = true; App.local(); } render(); }
}
// Un bout libre posé contre un branchement compatible s'y raccroche.
function snapEnds() { const p = P(), N = Object.fromEntries(p.nodes.map(n => [n.id, n])); for (const l of p.links) for (const s of ['a', 'b']) if (!l[s]) { const e = s === 'a' ? l.pts[0] : l.pts[l.pts.length - 1], o = s === 'a' ? 'b' : 'a', io = s === 'a' ? 'out' : 'in'; for (const n of p.nodes) { if (n.id === l[o]) continue; const q = ports(n).find(q => (q.io === 'any' || q.io === io) && Math.hypot(q.x - e[0], q.y - e[1]) < .4 && !!q.fl === !!l.fluid && (!q.i || !l.i || l.i === '*' || q.i === l.i) && !portBusy(p, n.id, q.p)); if (!q || isLogi(n) && n.k !== 'tee' && p.links.filter(m => m[s] === n.id).length >= LOGI[n.k][s === 'a' ? 'out' : 'in']) continue; l[s] = n.id; l[s + 'p'] = q.p; l.pts = fixEnd(l.pts, q, s === 'a'); break; } } }
// Déplacer ou tourner : les convoyeurs restent où ils sont (réglage de base) ou suivent.
function moved(n, fn) { fn(); for (const l of linksAt(P(), n.id)) for (const s of ['a', 'b']) if (l[s] === n.id) { if (S.set.fol) { const A_ = l.a && portOf(P().nodes.find(m => m.id === l.a), l.ap), B_ = l.b && portOf(P().nodes.find(m => m.id === l.b), l.bp), z = l.pts; l.pts = route(P(), A_ || { x: z[0][0], y: z[0][1] }, B_ || { x: z[z.length - 1][0], y: z[z.length - 1][1] }, l); } else { l[s] = null; delete l[s + 'p']; } } snapEnds(); }
const free = (n, x, y) => !P().nodes.some(m => { if (m === n) return false; const a = sizeOf(n), b = sizeOf(m); return x < m.x + b - .01 && m.x < x + a - .01 && y < m.y + b - .01 && m.y < y + a - .01; });
const near = (n, x, y) => { x = half(x); y = half(y); for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (const j of Math.abs(i) === r ? Array.from({ length: 2 * r + 1 }, (_x, k) => k - r) : [-r, r]) if (free(n, x + i / 2, y + j / 2)) return [x + i / 2, y + j / 2]; return [x, y]; };
MAN.near = near;
MAN.place = (k, x, y) => { const [cx, cy] = MAN.pos || [x + W / 2, y + W / 2]; let n; MAN.pos = null; act(() => { const l = beltAt(cx * CELL * V.s + V.x, cy * CELL * V.s + V.y, 30 * V.s, k === 'tee'); if (l) n = insertOn(P(), l, k, [cx, cy]); else { n = { id: uid(), k, x: 0, y: 0 }; [n.x, n.y] = near(n, cx - .5, cy - .5); P().nodes.push(n); } E.fresh.add(n.id); }, true); select(n.id); };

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
  if (g.m === 'pan') { E.calm(); V.x += x - g.px; V.y += y - g.py; E.view(); }
  g.px = x; g.py = y; if (g.m !== 'pan' && g.m !== 'wait' && !g.raf) g.raf = requestAnimationFrame(step);
};
// Un dessin par image, pas par mouvement. Près d'un bord, le terrain défile.
function step() {
  if (!g) return; g.raf = 0; const x = g.px, y = g.py;
  if (g.m !== 'seg' && Math.hypot(x - g.x, y - g.y) > 40) { const a = g.zone ||= zone(), k = (v, o, lo, hi) => { lo = Math.min(lo + 34, o - 12); hi = Math.max(hi - 34, o + 12); return v < lo ? Math.min(12, (lo - v) / 3) : v > hi ? -Math.min(12, (v - hi) / 3) : 0; }, dx = k(x, g.x, a.l, a.r), dy = g.m === 'node' && y > a.b - 90 ? 0 : k(y, g.y, a.t, a.b); if (dx || dy) { V.x += dx; V.y += dy; E.view(); g.raf = requestAnimationFrame(step); } }
  const [wx, wy] = toWorld(x, y).map(v => v / CELL);
  if (g.m === 'wire' || g.m === 'end') wireTo(g.from, target(x, y, g.from, g.l), g.l);
  if (g.m === 'seg') slide(wx, wy);
  if (g.m === 'node') { const n = g.n, hot = E.inTrash(x, y); g.to = [n.x + wx - g.w[0], n.y + wy - g.w[1]]; g.el.style.left = g.to[0] * CELL + 'px'; g.el.style.top = g.to[1] * CELL + 'px'; $('#trash').classList.toggle('hot', hot); const l = !hot && isLogi(n) && !linksAt(P(), n.id).length && beltAt(x, y, 26 * V.s, n.k === 'tee'); mark(l ? { belt: l } : null); if (hot) uncell(); else cell(...near(n, ...g.to), sizeOf(n)); }
}
const zone = () => { const v = e => { const r = $(e).getBoundingClientRect(); return r.width && r.height ? r : null; }, wide = innerWidth > innerHeight, d = v('#dock'), i = v('#insp'), n = v('#nav'), u = v('#side'), col = u && u.height > u.width ? u.left : 1e9; return wide ? { l: Math.max(n?.right || 0, d?.right || 0), r: Math.min(i?.left || innerWidth, col), t: 0, b: innerHeight } : { l: 0, r: Math.min(innerWidth, col), t: 0, b: Math.min(i?.top || 1e9, d?.top || 1e9, n?.top || innerHeight) }; };
// Déplace un tronçon ; ses voisins s'allongent, les deux bouts ne bougent pas.
function slide(wx, wy) {
  const P0 = g.pts[g.i - 1], P1 = g.pts[g.i], H = Math.abs(P0[1] - P1[1]) < .02, d = half(H ? P0[1] + wy - g.w[1] : P0[0] + wx - g.w[0]) - (H ? P0[1] : P0[0]), n = g.pts.length, v = p => H ? [p[0], p[1] + d] : [p[0] + d, p[1]], st = (p, q) => { const k = Math.min(.5, len(p, q) / 3); return H ? [p[0] + Math.sign(q[0] - p[0]) * k, p[1]] : [p[0], p[1] + Math.sign(q[1] - p[1]) * k]; };
  g.l.pts = Math.abs(d) < .02 ? g.pts : tidyPts([...(g.i === 1 ? [P0, st(P0, P1), v(st(P0, P1))] : [...g.pts.slice(0, g.i - 1), v(P0)]), ...(g.i === n - 1 ? [v(st(P1, P0)), st(P1, P0), P1] : [v(P1), ...g.pts.slice(g.i + 1)])]); g.moved = Math.abs(d) >= .02;
  const el = document.querySelector(`[data-l="${g.l.id}"]`); if (el) el.outerHTML = beltSvg(g.l); $('#ports .ends').innerHTML = endsHtml(); const c = document.querySelector(`.chip[data-link="${g.l.id}"]`); if (c) { const [a, b] = midOf(g.l); c.style.left = a * CELL + 'px'; c.style.top = b * CELL - 34 + 'px'; }
}
const clear = () => { clearTimeout(hold); uncell(); mark(); $('#wire')?.setAttribute('d', ''); $('#trash').hidden = true; $('#trash').classList.remove('hot'); document.body.classList.remove('lifting'); MAN.from = null; };
MAN.busy = () => g && g.m !== 'wait' && g.m !== 'pan';
MAN.cancel = () => { if (!g) return; const k = g; g = null; cancelAnimationFrame(k.raf); clear(); if (k.m === 'seg') k.l.pts = k.pts; if (k.m !== 'wait' && k.m !== 'pan') render(); };
MAN.up = (e, off) => {
  if (g?.raf) { cancelAnimationFrame(g.raf); g.px = e.clientX; g.py = e.clientY; if (!off) step(); if (g.raf) cancelAnimationFrame(g.raf); } const k = g; g = null; if (!k) return clear(); const x = e.clientX, y = e.clientY, dead = k.m === 'node' && E.inTrash(x, y); if (off) { g = k; return MAN.cancel(); }
  if (k.m === 'wire' || k.m === 'end') { const t = target(x, y, k.from, k.l); clear(); return finishWire(k.from, t, k.l); } clear();
  if (k.m === 'seg') { const now = k.l.pts; k.l.pts = k.pts; if (k.moved) act(() => { k.l.pts = now; }, true); else render(); return; }
  if (k.m === 'node') {
    if (dead) { E.sel = k.n.id; return A.del(); } if (!k.to || Math.hypot(x - k.x, y - k.y) < 8) { if (!k.mouse) return select(k.n.id); return render(); }
    return act(() => { const n = k.n, cx = k.to[0] + .5, cy = k.to[1] + .5; if (isLogi(n) && !linksAt(P(), n.id).length) { const s = [cx * CELL * V.s + V.x, cy * CELL * V.s + V.y], l = beltAt(...s, 26 * V.s, n.k === 'tee'); if (l) { P().nodes = P().nodes.filter(m => m !== n); insertOn(P(), l, n.k, [cx, cy]); return; } } moved(n, () => { [n.x, n.y] = near(n, ...k.to); }); }, true);
  }
  if (k.m !== 'wait') return; const h = k.tap;
  if (MAN.pend) { const from = endOf(MAN.pend.n, MAN.pend.p); if (h?.t === 'port' && h.q.n === from.n) { if (h.q.p === from.p.p) return unpend(); if (!h.q.l) return pendTo(h.q); } return finishWire(from, target(x, y, from)); }
  if (h?.t === 'port') return h.q.l ? MAN.pick(h.q.l) : pendTo(h.q); if (h?.t === 'node') return select(E.sel === h.n.id ? null : h.n.id); if (h && h.l) return MAN.pick(h.l, [x, y]); select(null);
};
const pendTo = q => { MAN.pend = { n: q.n.id, p: q.p }; select(null); }, unpend = () => { MAN.pend = null; render(); };
MAN.pick = (l, at) => { E.sel = null; MAN.pend = null; MAN.selL = l.id; MAN.at = at ? toWorld(...at).map(v => v / CELL) : null; render(); show(l, MAN.at || midOf(l)); };
// Garde visible ce qu'on vient de choisir quand le panneau s'ouvre dessus.
const show = (l, [x, y]) => { const a = zone(), T = 104, m = 34, s = CELL * V.s, B = [0, 1].map(k => [Math.min(...l.pts.map(p => p[k])) * s, Math.max(...l.pts.map(p => p[k])) * s]), go = (lo, hi, c, v, e) => { if (hi - lo > e - v - 2 * m) lo = hi = c; return lo < v + m ? v + m - lo : hi > e - m ? e - m - hi : 0; }, dx = go(B[0][0] + V.x, B[0][1] + V.x, x * s + V.x, a.l, a.r), dy = go(B[1][0] + V.y, B[1][1] + V.y, y * s + V.y, T, a.b); if (dx || dy) { V.x += dx; V.y += dy; E.view(); } };
MAN.menu = (x, y) => { const h = pick(x, y, false); if (h?.l) MAN.pick(h.l, [x, y]); else if (h?.t === 'port' && h.q.l && isLogi(h.q.n) === false) MAN.pick(h.q.l); else if (h) select((h.n || h.q.n).id); };
MAN.over = (k, x, y) => { const [wx, wy] = MAN.pos = toWorld(x, y).map(v => v / CELL), l = beltAt(x, y, 30 * V.s, k === 'tee'); if (l) { mark({ belt: l }); cell(wx - .5, wy - .5, 1); } else { mark(); cell(...near({ k }, wx - .5, wy - .5), 1); } };
MAN.out = off => { if (off) MAN.pos = null; mark(); uncell(); };
MAN.hover = e => { const h = pick(e.clientX, e.clientY, false), id = h?.l?.id || h?.q?.l?.id; $('#field').style.cursor = !h ? '' : h.t === 'port' ? 'crosshair' : h.t === 'seg' ? 'move' : h.t === 'end' ? 'grab' : 'pointer'; if (MAN.hov !== id) { document.querySelector(`[data-l="${MAN.hov}"]`)?.classList.remove('hov'); MAN.hov = id; if (id) document.querySelector(`[data-l="${id}"]`)?.classList.add('hov'); } };

// ---- Panneau de droite ----
const btn = (a, t, x = '', c = '') => `<button class="bt ${c}" data-act="${a}" ${x}>${t}</button>`, X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const head = (p, t, d) => `<div class="hd"><span class="pic">${p}</span><div><h2>${t}</h2><p>${d}</p></div><button class="x" data-act="desel" aria-label="${_`Fermer`}">${X}</button></div>`;
const folB = () => `<button class="sw${S.set.fol ? ' on' : ''}" data-act="e-fol" aria-pressed="${!!S.set.fol}"><span>${_`Les convoyeurs suivent`}<small>${S.set.fol ? _`Ils sont retracés quand une machine bouge` : _`Ils restent en place : rebranchez-les où vous voulez`}</small></span></button>`;
const dir = s => [_`gauche`, _`haut`, _`droite`, _`bas`][s];
MAN.inspect = el => {
  const l = MAN.selL && link(MAN.selL), n = E.sel && node(E.sel); if (!l && !(n && isLogi(n))) return false; el.hidden = false; const c = C(); let h;
  if (l) {
    const q = c.flow[l.id] || 0, I = Object.entries(l.fl || {}), who = s => { const m = l[s] && node(l[s]); return m ? esc(isLogi(m) ? lname(m) : m.k === 'r' ? mname(RATE[m.r].m) + ' · ' + name(mainOut(m)) : name(m.item)) : `<b class="ko">${_`Débranché`}</b>`; };
    h = head(l.i && l.i !== '*' ? icon(l.i) : mach(l.fluid ? 'Pipe' : 'Belt'), `${kind(l)}${l.i && l.i !== '*' ? ' · ' + esc(name(l.i)) : ''}`, `${nf(q)} / ${nf(cap(l))}${l.fluid ? _` m³/min` : _`/min`}`) + (I.length > 1 ? `<div class="mini">${I.map(([i, v]) => `<span>${icon(i)}<span><b>${nf(v)}</b> ${esc(name(i))}</span></span>`).join('')}</div>` : '') +
      `<dl class="bfr"><dt>${l.fluid ? _`Un bout` : _`Départ`}</dt><dd>${who('a')}</dd><dt>${l.fluid ? _`L’autre bout` : _`Arrivée`}</dt><dd>${who('b')}</dd></dl>
      <div class="fld">${_`Modèle`}${seg('e-mk', tab(l).map((v, k) => [k, `Mk.${k + 1}<small>${v}</small>`]), l.mk ?? own(l))}</div>
      <div class="fld row2"><span>${_`Lignes en parallèle`}</span><span class="st"><button data-act="e-par" data-d="-1" aria-label="${_`Moins`}">−</button><output>${l.par || 1}</output><button data-act="e-par" data-d="1" aria-label="${_`Plus`}">+</button></span></div>
      <h3>${_`Ajouter dessus`}</h3><div class="bts">${l.fluid ? btn('e-ins', MAN.pic({ k: 'tee' }) + esc(mname('PipeJunction')), 'data-v="tee"') : btn('e-ins', MAN.pic({ k: 'split' }) + esc(mname('Splitter')), 'data-v="split"') + btn('e-ins', MAN.pic({ k: 'merge' }) + esc(mname('Merger')), 'data-v="merge"')}</div>
      <p class="nt">${_`Tirez un bout pour le rebrancher ailleurs, ou une poignée pour déplacer le tracé.`}</p><div class="bts">${btn('e-line', _`Redresser`)}${l.fluid ? '' : btn('e-flip', _`Inverser le sens`)}${btn('e-del', _`Démolir`, '', 'del')}</div>`;
  } else {
    const L = linksAt(P(), n.id), row = s => L.filter(m => m[s] === n.id).map(m => `<button data-act="e-see" data-v="${m.id}">${m.i && m.i !== '*' ? icon(m.i) : mach(m.fluid ? 'Pipe' : 'Belt')}<span><b>${nf(c.flow[m.id] || 0)}${m.i && m.i !== '*' ? unit(m.i) : ''}</b>${dir(+m[s + 'p'][1])}</span></button>`).join('') || `<p>${_`Aucune`}</p>`, O = L.filter(m => m.a === n.id), I = L.filter(m => m.b === n.id);
    const OV = _`Un côté « surplus » ne reçoit que ce que les autres refusent. Le jeu exige alors un séparateur intelligent.`, FI = _`L’entrée « en premier » passe avant les autres. Le jeu exige alors un groupeur prioritaire.`;
    h = head(MAN.pic(n), esc(lname(n)), kindOf(n) === 'SmartSplitter' ? OV : kindOf(n) === 'PriorityMerger' ? FI : n.k === 'split' ? _`Une entrée, trois sorties. Partage également ce qui arrive.` : n.k === 'merge' ? _`Trois entrées, une sortie. Prend à chacune à tour de rôle.` : _`Quatre côtés, sans sens imposé.`) + `<div class="io"><div><h3>${_`Entrées`}</h3>${row('b')}</div><div><h3>${_`Sorties`}</h3>${row('a')}</div></div>` +
      (n.k === 'split' && O.length > 1 ? `<div class="fld">${_`Priorité`}${seg('e-ov', [['', _`Partage égal`], ...O.map(m => [m.ap, _`Surplus : ${dir(+m.ap[1])}`])], n.ov || '')}${n.ov ? '' : `<small>${OV}</small>`}</div>` : '') +
      (n.k === 'merge' && I.length > 1 ? `<div class="fld">${_`Priorité`}${seg('e-ov', [['', _`Partage égal`], ...I.map(m => [m.bp, _`En premier : ${dir(+m.bp[1])}`])], n.ov || '')}${n.ov ? '' : `<small>${FI}</small>`}</div>` : '') +
      `<div class="bts">${btn('e-pull', n.k === 'tee' ? _`Tirer un tuyau` : _`Tirer un convoyeur`, '', 'on')}${n.k === 'tee' ? '' : btn('e-swap', n.k === 'split' ? _`Changer en groupeur` : _`Changer en séparateur`)}${btn('dup', _`Dupliquer`)}${btn('del', _`Démolir`, '', 'del')}</div>${folB()}`;
  }
  const id = l ? l.id : n.id; if (el.dataset.n !== id) el.scrollTop = 0; el.dataset.n = id; el.innerHTML = h; return true;
};
MAN.extra = n => `<div class="bts">${btn('e-rot', _`Tourner`)}${btn('e-pull', _`Tirer un convoyeur`)}</div>${folB()}`;
MAN.tip = () => {
  const q = MAN.pend, e = q && endOf(q.n, q.p); if (q) return `<span>${_`${e.p.i ? esc(name(e.p.i)) : esc(lname(e.n))} : touchez l’arrivée. Machine, convoyeur ou sol.`}</span>${e.p.i ? `<button data-act="${e.p.io}" data-n="${q.n}" data-i="${e.p.i}">${_`Autres choix`}</button>` : ''}<button data-act="e-esc">${_`Annuler`}</button>`;
  if (!S.set.tips) return ''; const f = P().links.filter(l => !l.a || !l.b).length; if (f) return `<span>${_`${f} convoyeur(s) débranché(s). Tirez le rond rouge vers une machine.`}</span><button data-act="e-clean">${_`Les démolir`}</button>`;
  if (MAN.demo && !MAN.selL) return `<span>${_`Tirez de la sortie verte vers l’entrée rouge : le convoyeur se pose tout seul.`}</span><button data-act="notips">${_`Masquer`}</button>`;
  return E.sel || MAN.selL ? '' : `<span>${!P().nodes.length ? _`Mode manuel. Posez une pièce, puis tirez les convoyeurs vous-même.` : _`Mode manuel. Tirez un convoyeur depuis un branchement rond. Touchez un convoyeur pour le modifier.`}</span><button data-act="notips">${_`Masquer`}</button>`;
};

// ---- Passer d'un mode à l'autre ----
MAN.convert = () => { const p = P(); if (p.man) return; if (p.nodes.length) { if (!p.nodes.some(n => n.g) && machines(p, S.set.mk) <= E.MAXX) { p.nodes.forEach(n => delete n.x0); p.x = true; unfold(p, S.set.mk); } p.eq = false; p.wide = true; tidy(p); delete p.wide; toManual(p, S.set); } else { p.man = true; p.x = false; p.rt = []; p.links = []; } };
const lacks = () => C().issues.filter(i => i.t === 'miss').length;
Object.assign(A, {
  man: () => { if (!P().man) { const had = P().nodes.length; S.set.man = true; act(MAN.convert); E.setCat('logi'); render(); if (had) E.fit(); const k = had ? lacks() : 0; toast(k ? _`Mode manuel. ${k} branchement(s) à ajuster : ils sont en rouge.` : _`Mode manuel : chaque convoyeur est à vous.`); return; } if (!P().nodes.length) return A['man-off'](); App.open(_`Revenir en automatique ?`, `<p>${_`L’app refera elle-même tous les branchements et rangera les machines. Vos convoyeurs tracés à la main seront remplacés. Annuler reste possible.`}</p>`, `<button class="bt" data-act="shut">${_`Garder le mode manuel`}</button><button class="cta" data-act="man-off">${_`Passer en automatique`}</button>`, 'man'); },
  'man-off': () => { App.shut(); MAN.selL = MAN.pend = null; act(() => { if (P().nodes.length) toAuto(P(), S.set.x, S.set.mk); else P().man = false; }); S.set.man = false; App.local(); E.setCat('brut'); render(); E.fit(); toast(_`Mode automatique : l’app relie et range tout.`); },
  wipe: () => { if (!P().nodes.length && !P().links.length) return toast(_`Il n’y a rien à démolir.`); App.open(_`Tout démolir ?`, `<p>${_`${P().nodes.length} éléments et tous leurs convoyeurs seront retirés de « ${esc(P().name)} ». Annuler les ramène.`}</p>`, `<button class="bt" data-act="shut">${_`Garder l’usine`}</button><button class="cta bad" data-act="wipe-go">${_`Tout démolir`}</button>`, 'wipe'); },
  'wipe-go': () => { App.shut(); MAN.selL = MAN.pend = null; E.sel = null; act(() => { const p = P(); p.nodes = []; p.links = []; p.rt = []; }, true); toast(_`Terrain dégagé. Touchez Annuler pour tout ravoir.`); },
  'e-del': () => { const id = MAN.selL; MAN.selL = null; act(() => { P().links = P().links.filter(l => l.id !== id); }, true); }, 'e-clean': () => act(() => { P().links = P().links.filter(l => l.a && l.b); }, true),
  'e-mk': d => act(() => { link(MAN.selL).mk = +d.v; }, true), 'e-par': d => act(() => { const l = link(MAN.selL), k = Math.max(1, (l.par || 1) + +d.d); if (k > 1) l.par = k; else delete l.par; }, true),
  'e-ins': d => { const l = link(MAN.selL); let n; act(() => { n = insertOn(P(), l, d.v, MAN.at || midOf(l)); E.fresh.add(n.id); }, true); MAN.selL = null; select(n.id); },
  'e-line': () => act(() => { const l = link(MAN.selL), z = l.pts, a = l.a && portOf(node(l.a), l.ap), b = l.b && portOf(node(l.b), l.bp); l.pts = route(P(), a || { x: z[0][0], y: z[0][1] }, b || { x: z[z.length - 1][0], y: z[z.length - 1][1] }, l); }, true),
  'e-flip': () => { const l = link(MAN.selL), e = s => l[s] ? endOf(l[s], l[s + 'p']) : { x: 0, y: 0 }, a = e('a'), b = e('b'); if (roleOf(a) === 'out' || roleOf(b) === 'in' || !canGive(b, l) || !canTake(a, l)) return toast(_`Impossible : une sortie de machine ne peut pas devenir une entrée.`); act(() => { [l.a, l.b, l.ap, l.bp] = [l.b, l.a, l.bp, l.ap]; l.pts = [...l.pts].reverse(); }, true); },
  'e-see': d => MAN.pick(link(d.v)), 'e-fol': () => { S.set.fol = !S.set.fol; App.local(); render(); }, 'e-esc': unpend,
  'e-ov': d => act(() => { const n = node(E.sel); if (d.v) n.ov = d.v; else delete n.ov; }, true), 'e-rot': () => act(() => { const n = P().nodes.find(n => n.id === E.sel); moved(n, () => { n.rot = ((n.rot || 0) + 1) % 4; }); }, true),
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
  const p = P(), n = p.nodes.find(n => n.id === id); let s; for (const o of App.buildQ()) if ((s = solve({ goals: { [i]: q }, ...o })).ok && s.t > .999) break; if (!s.ok || s.t < .999) return false; const T = { nodes: [], links: [], h: p.h, x: true, wide: true }; build(T, s, { [i]: q }); if (machines(T, S.set.mk) <= E.MAXX) unfold(T, S.set.mk); tidy(T); toManual(T, S.set);
  const o = T.nodes.find(m => m.k === 'out' && m.item === i), ax = p.h ? 'x' : 'y', cr = p.h ? 'y' : 'x', K = T.nodes.filter(m => m !== o), end = m => m[ax] + sizeOf(m), hi = Math.max(...K.map(end)), lo = Math.min(...K.map(m => m[ax])), c0 = Math.min(...K.map(m => m[cr])), c1 = Math.max(...K.map(m => m[cr] + sizeOf(m)));
  // juste en amont de la machine, à la première hauteur libre ; sinon tout au bout
  const a = half(n[ax] - 3 - hi), mid = half(n[cr] + W / 2 - (c0 + c1) / 2), hit = v => p.nodes.some(m => m[ax] < hi + a + 1.5 && end(m) > lo + a - 1.5 && m[cr] < c1 + v + 1.5 && m[cr] + sizeOf(m) > c0 + v - 1.5); let c = null; for (let k = 0; k < 400 && c === null; k++) { const v = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / 2; if (!hit(v)) c = v; }
  const u = c === null ? half(Math.min(...p.nodes.map(m => m[ax])) - 3 - hi) : a, dx = p.h ? u : c ?? mid, dy = p.h ? c ?? mid : u;
  T.nodes.forEach(m => { m.x = r2(m.x + dx); m.y = r2(m.y + dy); if (m !== o) E.fresh.add(m.id); }); T.links.forEach(l => l.pts = l.pts.map(([x, y]) => [r2(x + dx), r2(y + dy)])); const into = T.links.find(l => l.b === o.id); p.nodes.push(...T.nodes.filter(m => m !== o)); p.links.push(...T.links.filter(l => l !== into)); if (!into) return true;
  const A_ = p.nodes.find(m => m.id === into.a), q0 = freePort(p, n, 'in', i, [A_.x, A_.y], fluid(i)); if (q0) { into.b = n.id; into.bp = q0.p; into.pts = route(p, portOf(A_, into.ap), q0); p.links.push(into); } else { const l = p.links.find(l => l.b === n.id && l.bp === 'i:' + i); if (l) { const m = insertOn(p, l, fluid(i) ? 'tee' : 'merge', l.pts[l.pts.length - 1]), f = freePort(p, m, 'in', i, [A_.x, A_.y], fluid(i)); if (f) { into.b = m.id; into.bp = f.p; into.pts = route(p, portOf(A_, into.ap), f); p.links.push(into); } } } return true;
};
MAN.finish = only => { let ok = true, k0 = P().nodes.length; act(() => { for (let r = 0; r < 60; r++) { E.C = compute(P(), S.set); const c = C(), m = c.issues.find(x => x.t === 'miss' && (!only || x.id === only)); if (!m) break; const s = P().nodes.find(n => n.id !== m.id && c.st[n.id].left?.[m.i] > .01 && !isLogi(n)); if (s && r < 40 && join2(P(), s.id, m.id, m.i)) { E.C = compute(P(), S.set); if (!(C().st[m.id].miss?.[m.i] >= m.q - .01)) continue; } if (!MAN.chain(m.id, m.i, m.q)) { ok = false; break; } } }, true); toast(!ok ? _`Impossible avec tes recettes débloquées. Touche une bulle rouge pour choisir une alternative.` : P().nodes.length > k0 ? _`${P().nodes.length - k0} blocs ajoutés, ratios ajustés` : _`Tout est relié`); E.fit(); };
}
