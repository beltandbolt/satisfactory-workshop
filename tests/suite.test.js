// node tests/suite.test.js [graine] [suites] [actions] : longues suites d'actions au hasard sur le modèle, dans les deux modes. Après chacune : plan valide, débits bornés, rien ne se recouvre, rien ne se perd.
const M = require('./lib'), assert = require('assert'), [s0 = 1, runs = 16, len = 30] = process.argv.slice(2).map(Number); let steps = 0, slow = 0;
const near = (a, b, e) => Math.abs(a - b) <= e, total = p => { const o = {}; for (const n of p.nodes) if (n.k === 'r') o[n.r] = (o[n.r] || 0) + M.amount(n); return o; };
for (let seed = s0; seed < s0 + runs; seed++) {
  const R = M.rng(seed * 7919), set = { mk: 1 + R(3), belt: R(6), pipe: R(2) }, p = { nodes: [], links: [], h: !!R(2), x: !!R(2), eq: !R(4), man: false }, log = [];
  const ok = (v, m) => assert(v, `graine ${seed} : ${m}\n${log.slice(-8).join(' → ')}`), keep = () => JSON.stringify([p.nodes, p.links, p.rt || []]), back = s => [p.nodes, p.links, p.rt] = JSON.parse(s);
  const fold = id => p.nodes.some(n => n.g) ? M.fold(p)[id] || id : id, at = id => p.nodes.find(n => n.id === id), lack = () => M.compute(p, set).issues.filter(e => e.t === 'miss' && e.q > .05);
  // comme l'app après chaque geste : on redéploie, et on replie tout au-delà de 300 machines
  const spread = () => { if (p.x && M.machines(p, set.mk) > 300) { M.fold(p); M.tidy(p); p.x = false; p.nodes.forEach(n => { delete n.ps; delete n.x1; }); } else if (M.unfold(p, set.mk) === 'tidy') M.tidy(p); };
  function valid() {
    const c = M.compute(p, set); for (const n of p.nodes) { ok([n.x, n.y].every(Number.isFinite), 'position'); ok(n.k !== 'r' || n.n >= 1 && n.c > 0 && n.c < 250.01, 'machines'); const s = c.st[n.id]; for (const i in s.got) ok(s.got[i] <= (s.need[i] ?? 0) * 1.0001 + .02, 'reçoit trop'); for (const i in s.used) ok(s.used[i] <= (s.make[i] ?? 0) * 1.0001 + .02, 'donne trop'); }
    const o = M.overlap(p.nodes); ok(!o, 'recouvrement ' + JSON.stringify(o)); if (!p.man) return ok(p.links.every(l => c.N[l.a] && c.N[l.b]), 'lien orphelin');
    const used = new Set(); for (const l of p.links) for (const [s, e] of [['a', l.pts[0]], ['b', l.pts.at(-1)]]) if (l[s]) { const q = M.portOf(c.N[l[s]], l[s + 'p']); ok(q && near(q.x, e[0], .03) && near(q.y, e[1], .03), 'bout décollé'); ok(!used.has(l[s] + q.p), 'branchement double'); used.add(l[s] + q.p); }
  }
  const DO = {
    add: () => { const i = R.of(M.items), goals = { [i]: R.of([1, 5, 10, 60, 200]) }, s = M.solve({ goals, alts: R.of([null, 'all']) }); if (!s.ok || p.nodes.length > 200 || Object.values(s.recipes).reduce((a, b) => a + b, 0) > 120) return; const T = { nodes: [], links: [], h: p.h, eq: !p.man && p.eq, x: p.man || p.x, wide: p.man }; M.build(T, s, goals); if (T.x) M.unfold(T, set.mk); M.tidy(T, T.nodes, Math.ceil(Math.max(0, ...p.nodes.map(n => n.x + 6))), 0); if (p.man) M.toManual(T, set); p.nodes.push(...T.nodes); p.links.push(...T.links); p.rt = p.man ? [] : [...(p.rt || []), ...(T.rt || [])]; },
    set: x => { if (M.isLogi(x)) return; const n = at(p.man ? x.id : fold(x.id)), f = R.of([.1, .5, 1.37, 2, 3]), a = n.k === 'r' ? M.amount(n) : n.rate; if (!a) return; n.k === 'r' ? M.setAmount(n, a * f) : n.rate *= f; if (R(2)) M.scaleChain(p, n.id, f); M.autolink(p, new Set([n.id])); },
    del: x => { p.nodes = p.nodes.filter(n => n !== x); if (!p.man) p.links = p.links.filter(l => l.a !== x.id && l.b !== x.id); else for (const l of p.links) for (const s of ['a', 'b']) if (l[s] === x.id) { l[s] = null; delete l[s + 'p']; } },
    machine: () => { const n = M.newRecipe(R.of(Object.keys(M.RATE)), 1 + R(3), Math.ceil(Math.max(...p.nodes.map(n => n.x))) + 6, R(20)); if (p.man) n.rot = R(4); p.nodes.push(n); M.autolink(p, new Set([n.id])); },
    swap: x => { if (x.k !== 'r') return; const n = at(p.man ? x.id : fold(x.id)), i = M.mainOut(n), L = Object.values(M.RATE).filter(r => !r.gen && i in r.netOut), q = M.compute(p, set).st[n.id].make[i]; if (!L.length || !(q > 0)) return; n.r = R.of(L).id; n.c = 100; M.setAmount(n, q / M.RATE[n.r].netOut[i]); if (p.man) M.reseat(p, n); M.autolink(p, new Set([n.id])); },
    move: x => { if (p.man) return; p.nodes.splice(p.nodes.indexOf(x), 1); [x.x, x.y] = M.nearestFree(p, x.x + R(9) - 4, x.y + R(9) - 4); p.nodes.push(x); },
    burst: () => { if (p.man) return; if (p.x || p.nodes.some(n => n.g)) { M.fold(p); p.x = false; p.nodes.forEach(n => { delete n.x1; delete n.ps; }); M.tidy(p); } else p.x = true; },
    tidy: () => { if (p.man) return; R(2) ? p.h = !p.h : p.eq = !p.eq; M.tidy(p); },
    balance: () => { if (p.man) return; fold(); const s = keep(); if (!M.balance(p)) back(s); },
    complete: () => { if (p.man) return; fold(); const s = keep(); if (!M.complete(p, null, { alts: 'all' }).ok) return back(s); M.tidy(p); ok(!lack().length, 'un manque reste après « compléter »'); },
    man: () => { if (p.man || M.machines(p, set.mk) > 220) return; const a = total(p); if (!p.nodes.some(n => n.g)) { p.x = true; M.unfold(p, set.mk); } p.eq = false; p.wide = true; M.tidy(p); delete p.wide; M.toManual(p, set); const b = total(p); for (const r in a) ok(near(a[r], b[r], .001 + a[r] * 1e-3), 'machines perdues en manuel'); },
    auto: () => { if (!p.man) return; const a = total(p); M.toAuto(p, !!R(2), set.mk); const b = total(p); for (const r in a) ok(near(a[r], b[r], .001 + a[r] * 1e-3), 'machines perdues au retour'); },
  };
  for (let k = 0; k < len; k++) { const o = p.nodes.length ? R.of(Object.keys(DO)) : 'add', t = Date.now(), tidy0 = !p.man && p.nodes.length > 1 && M.neat(p); log.push(o); DO[o](R.of(p.nodes)); if (!p.man) { spread(); if (tidy0 && o !== 'move' && !p.eq && !M.neat(p)) M.tidy(p); } slow = Math.max(slow, Date.now() - t); valid(); steps++; }
}
console.log('OK', steps, 'actions, la plus lente', slow, 'ms');
