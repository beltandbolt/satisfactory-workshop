// Clic droit (souris) : un petit menu là où pointe le curseur, avec ce qu'on peut faire de l'élément visé. L'élément est entouré tant que le menu est ouvert.
// Un clic droit pendant qu'on tient une pièce ou une ligne la repose, comme dans le jeu.
(() => {
  const E = App.ed, { $, CELL, V, esc, name, mname, toast, act, toWorld } = E, A = App.A, box = document.createElement('div'); box.id = 'ctx'; box.hidden = true; box.setAttribute('role', 'menu'); document.body.append(box); let run = [], mark = null;
  const D = { see: 'M4 7h9M19 7h1M4 17h2M12 17h8M16 4v6M9 14v6', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', dup: 'M8 8h12v12H8zM4 16V4h12', rot: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500', ok: 'M5 12.500l5 5L19 7', wire: 'M4 6h6v12h10M17 15l3 3-3 3', swap: 'M4 8h14l-4-4M20 16H6l4 4', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16.500 16.500L21 21', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', cut: 'M5 5l14 14M19 5L5 19' };
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const shut = App.ctxShut = () => { if (box.hidden) return false; box.hidden = true; run = []; mark?.(); mark = null; return true; };
  const ring = n => { const e = document.querySelector(`.node[data-node="${CSS.escape(n.id)}"]`); e?.classList.add('ctxon'); mark = () => e?.classList.remove('ctxon'); };
  const glow = pts => { const s = $('#belts'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M' + pts.map(q => q[0] * CELL + ' ' + q[1] * CELL).join('L')); p.setAttribute('class', 'ctxl'); s.append(p); mark = () => p.remove(); };
  // items : [dessin, texte, action, { key, sub, bad }] ou null pour un trait
  const show = (x, y, pic, title, items) => {
    run = items.filter(Boolean); let k = 0; box.innerHTML = `<h3>${pic}<b>${esc(title)}</b></h3>${items.map(i => i ? `<button role="menuitem" data-ctx="${k++}" class="${i[3]?.bad ? 'bad' : ''}">${i[0][0] === '<' ? i[0] : svg(i[0])}<span>${esc(i[1])}${i[3]?.sub ? `<small>${esc(i[3].sub)}</small>` : ''}</span>${i[3]?.key ? `<kbd>${i[3].key}</kbd>` : ''}</button>` : '<hr>').join('')}`;
    box.hidden = false; const z = App.z?.() || 1, w = box.offsetWidth * z, h = box.offsetHeight * z, r = x + w + 8 > innerWidth, u = y + h + 8 > innerHeight; box.style.left = Math.max(6, r ? x - w : x) / z + 'px'; box.style.top = Math.max(6, u ? Math.max(6, y - h) : y) / z + 'px'; box.style.transformOrigin = `${r ? 'right' : 'left'} ${u ? 'bottom' : 'top'}`; box.querySelector('button')?.focus({ preventScroll: true });
  };
  const gone = f => () => { f(); toast(_`Démoli.`, ['undo', _`Annuler`]); };
  const on = (id, a, d = {}) => () => { E.sel = id; MAN.selL = null; A[a](d); };
  function ofNode(x, y, n) {
    const man = E.P.man, L = E.P.links.filter(l => l.a === n.id || l.b === n.id), logi = isLogi(n), del = [D.del, _`Démolir`, gone(on(n.id, 'del')), { bad: 1, key: _`Suppr`, sub: logi && L.length === 2 ? _`Les deux bouts se rejoignent` : '' }], see = [D.see, _`Régler`, () => E.select(n.id)], dup = [D.dup, _`Dupliquer`, on(n.id, 'dup')];
    if (logi) show(x, y, MAN.pic(n), MAN.nameOf(n), [see, n.k !== 'tee' && [D.swap, n.k === 'split' ? _`Changer en groupeur` : _`Changer en séparateur`, on(n.id, 'e-swap')], dup, null, del].filter(i => i !== false));
    else {
      const done = [D.ok, n.done ? _`Pas encore construit` : _`Marquer construit`, () => { on(n.id, 'done')(); E.select(null); }], k = n.g ? 2 : E.cnt(n), part = man && MAN.partOf(n), i = part?.i, title = n.via ? mname(stopOf(n)) : n.k === 'r' ? mname(RATE[n.r].m) : n.k === 'sink' ? mname('ResourceSink') : name(n.item);
      show(x, y, MAN.pic1(n), title, [see, part && [D.wire, fluid(i) ? _`Tirer un tuyau` : _`Tirer un convoyeur`, on(n.id, 'm-take', { v: 'belt' })], man && [D.rot, _`Tourner`, () => { const s = E.sel; on(n.id, 'e-rot')(); E.sel = s; E.render(); mark?.(); ring(n); }, { key: 'R', stay: 1 }], !man && k > 1 && [D.grid, n.g ? _`Regrouper` : _`Éclater`, on(n.id, 'burst1')], done, dup, null, del].filter(i => i !== false && i !== undefined));
    }
    ring(n);
  }
  function ofBelt(x, y, l) {
    const f = l.fluid || l.i && l.i !== '*' && fluid(l.i), at = toWorld(x, y).map(v => v / CELL), put = v => () => { MAN.selL = l.id; MAN.at = at; A['e-ins']({ v }); }, t = l.i && l.i !== '*' ? name(l.i) : f ? _`Tuyau` : _`Convoyeur`, ins = k => [MAN.icon(MAN.LN[k]), _`Insérer ici : ${mname(MAN.LN[k])}`, put(k)];
    show(x, y, l.i && l.i !== '*' ? icon(l.i) : svg(D.wire), t, [[D.see, _`Régler`, () => MAN.pick(l, [x, y])], ...(f ? [ins('tee')] : [ins('split'), ins('merge')]), null, [D.del, _`Démolir`, gone(() => { MAN.selL = l.id; A['e-del'](); }), { bad: 1, key: _`Suppr` }]]); glow(l.pts);
  }
  function ofGround(x, y) {
    const at = toWorld(x, y).map(v => v / CELL), put = k => [MAN.icon(MAN.LN[k]), mname(MAN.LN[k]), () => { MAN.pos = at; MAN.place(k, ...at); }];
    show(x, y, '', E.P.man ? _`Poser ici` : _`Terrain`, [...(E.P.man ? [put('split'), put('merge'), put('tee'), null] : []), [D.find, _`Chercher une pièce`, () => A.find()], [D.fit, _`Tout voir`, () => E.fit()]]);
  }
  MAN.menu = (x, y) => { shut(); if (MAN.hand || MAN.pend && !MAN.pend.auto) return MAN.drop(); const h = MAN.hit(x, y), l = h?.l || h?.t === 'port' && !isLogi(h.q.n) && h.q.l, n = !l && (h?.n || h?.q?.n); if (l) ofBelt(x, y, l); else if (n) ofNode(x, y, n); else ofGround(x, y); };
  App.ctx = (x, y, id, l) => { shut(); const n = id && E.P.nodes.find(n => n.id === id); if (n) return ofNode(x, y, n); if (l) { const r = E.P.rt?.find(r => r.seg?.length && l.id && covers(r, l)); show(x, y, icon(l.i), name(l.i), [[D.see, _`Régler`, () => App.linkSheet(l.id)], null, [D.cut, _`Couper ce lien`, gone(() => A.unlink({ v: l.id })), { bad: 1 }]]); if (r) { const s = $('#belts'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', r.seg.map(q => `M${q[0] * CELL} ${q[1] * CELL}L${q[2] * CELL} ${q[3] * CELL}`).join('')); p.setAttribute('class', 'ctxl'); s.append(p); mark = () => p.remove(); } return; } ofGround(x, y); };
  const go = i => { if (!i) return; if (!i[3]?.stay) shut(); i[2](); }; // stay : l'action se répète (deux quarts de tour), le menu reste ouvert
  box.addEventListener('click', e => { const b = e.target.closest('[data-ctx]'); if (!b) return; go(run[b.dataset.ctx]); }); box.addEventListener('contextmenu', e => e.preventDefault());
  box.addEventListener('keydown', e => { const B = [...box.querySelectorAll('button')], i = B.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); B[(i + (e.key === 'ArrowDown' ? 1 : -1) + B.length) % B.length].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); shut(); } else if (!e.ctrlKey && !e.metaKey && /^(r|delete|backspace)$/i.test(e.key)) { e.preventDefault(); go(run.find(i => e.key.length < 2 ? i[3]?.key === 'R' : i[3]?.bad)); } e.stopPropagation(); });
  addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target)) { shut(); if (e.button === 0 && e.target.closest?.('#field')) e.stopPropagation(); } }, true); for (const t of ['wheel', 'resize', 'blur']) addEventListener(t, e => { if (t !== 'blur' || e.target === window) shut(); }, { passive: true, capture: true });
})();
