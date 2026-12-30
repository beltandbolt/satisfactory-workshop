// node tests/ends.test.js [i/n] (un quart des usines sans argument, 0/1 pour toutes) : un broyeur ou un conteneur n'avale qu'un convoyeur. Toutes les pièces, plusieurs débits, tous les convoyeurs et tuyaux :
// le bon nombre de bâtiments au bout, aucune ligne au-dessus du convoyeur du joueur, mêmes totaux groupé ou éclaté, rien ne se chevauche, sauvegarde identique.
const fs = require('fs'), path = require('path'), assert = require('assert');
const M = new Function('module', ['data', 'items', 'solver', 'model', 'manual', 'progress'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n') + `;return {RATE,RAW,META,ITEMS,BELTS,PIPES,LOT,PHASES,MS,solve,build,compute,machines,count,oreSwap,neat,shrink,expand,unfold,fold,tidy,covers,fitLines,lineCap,lanesKey,toManual,toAuto,fluid,isEnd,amount,gearOf,needs,makes,gear:g=>lineGear=()=>g}`)({});
const [a, n] = (process.argv[2] || '0/4').split('/').map(Number), L = Object.keys(M.META).filter(i => !(i in M.RAW) && Object.values(M.RATE).some(r => !r.gen && !M.oreSwap(r) && i in r.netOut)); let ok = 0, top = 0, most = 0, slow = 0, one = 0;
const near = (x, y, m) => assert(Math.abs(x - y) <= 1e-3 * (1 + Math.abs(y)), `${m} : ${x} au lieu de ${y}`), pos = p => p.nodes.map(n => [n.id, n.x, n.y, !!n.done]);
// Tous les contrôles d'une usine automatique bâtie pour `goals`, avec l'équipement `set`
function check(goals, set, h, eq, id, half) {
  M.gear(set); const s = M.solve({ goals }); if (!s.ok || s.t < .999) return; const p = { nodes: [], links: [], h, eq }; M.build(p, s, goals);
  if (half) for (const o of p.nodes.filter(n => n.k === 'out' && !M.fluid(n.item) && M.ITEMS[n.item][2])) { const q = o.rate; o.rate = q * .4; const k = { id: 'moitie' + o.id, k: 'sink', item: o.item, rate: 0, x: 0, y: 0 }; p.nodes.push(k); p.links.filter(l => l.b === o.id).forEach((l, j) => p.links.push({ ...l, id: 'm' + j + o.id, b: k.id })); }
  M.fitLines(p); const c0 = M.compute(p, set), want = {}; if (c0.issues.some(e => e.t === 'miss')) return;
  for (const e of p.nodes.filter(M.isEnd)) { const q = e.rate || c0.st[e.id].got[e.item] || 0; want[e.id] = Math.max(1, Math.ceil(q / M.lineCap(e.item) - 1e-3)); assert.equal(M.count(e), want[e.id], id + ' groupé'); if (e.k === 'sink') near(c0.st[e.id].mw, 30 * want[e.id], id + ' MW'); most = Math.max(most, want[e.id]); if (want[e.id] === 1) one++; }
  for (const r of p.nodes) if (r.k === 'r') for (const o of [M.needs(r), M.makes(r)]) for (const i in o) assert(o[i] / r.n <= M.lineCap(i) * 1.002, `${id} ${r.r} : une machine dépasse son convoyeur en ${i}`);
  const m = M.machines(p, set.mk); if (m > 6000) return; p.x = true; const t = Date.now(); if (m > M.LOT) M.expand(p, set.mk); else { M.unfold(p, set.mk); M.tidy(p); } slow = Math.max(slow, Date.now() - t); top = Math.max(top, m); assert.equal(p.nodes.length, m, id + ' dessins');
  const c = M.compute(p, set); for (const w of ['use', 'gen', 'points', 'machines']) near(c.tot[w], c0.tot[w], `${id} total ${w}`); for (const w of ['raw', 'make']) for (const i in c0.tot[w]) near(c.tot[w][i], c0.tot[w][i], `${id} ${w} ${i}`);
  assert(!c.issues.some(e => e.t === 'miss' && e.q > .05), id + ' manque'); for (const e in want) assert.equal(p.nodes.filter(x => (x.g || x.id) === e).length, want[e], id + ' éclaté');
  for (const l of p.links) assert(c.flow[l.id] <= M.lineCap(l.i) * 1.002, `${id} lien ${l.i} ${c.flow[l.id]}`);
  if (!eq) { // les réseaux dessinés, et ce qui arrive dans chaque rangée
    assert(M.neat(p), id + ' lien sans tracé'); const by = {}; p.rt.forEach(r => (by[r.i] ||= []).push(Object.assign(r, { q: 0 }))); for (const l of p.links) by[l.i].find(r => M.covers(r, l)).q += c.flow[l.id]; for (const r of p.rt) { assert(r.q <= M.lineCap(r.i) * 1.002, `${id} réseau ${r.i} ${r.q}`); delete r.q; }
  }
  const cell = new Set(); for (const x of p.nodes) for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { const z = (x.x + u) + ',' + (x.y + v); assert(!cell.has(z), id + ' chevauchement'); cell.add(z); }
  if (m > M.LOT) { p.nodes[p.nodes.length - 1].done = true; const r = M.expand({ h, eq, x: true, rt: [], ...JSON.parse(JSON.stringify(M.shrink(p))) }, set.mk); assert.deepEqual(pos(r), pos(p), id + ' rechargé'); }
  else { const r = JSON.parse(JSON.stringify(p)); M.compute(r, set); assert.equal(M.lanesKey(r), r.ln || '', id + ' coupes'); assert.equal(M.unfold(r, set.mk), false, id + ' rechargé'); M.fold(r); const w = M.compute(r, set); near(w.tot.use, c0.tot.use, id + ' repli'); for (const e in want) assert.equal(M.count(r.nodes.find(x => x.id === e)), want[e], id + ' repli'); }
  ok++; return p;
}
let k = 0; const mine = () => k++ % n === a;
for (const [j, i] of L.entries()) for (const [z, q] of [45, 900, 5000, 27000].entries()) { if (!mine()) continue; const b = (j + z) % 6; check({ [i]: q }, { belt: b, pipe: j % 2, mk: 1 + (j + z) % 3 }, j % 2 > 0, j % 5 === 0, `${i} ${q} Mk.${b + 1}`, j % 3 === 0); }
for (let b = 0; b < 6; b++) for (const q of [30, 60, 61, 120, 1200, 2700, 27000]) if (mine()) for (const [i, half] of [['IronPlate', 0], ['IronPlate', 1], ['IronScrew', 0], ['Fuel', 0], ['Plastic', 1]]) i in M.META && check({ [i]: q }, { belt: b, pipe: b > 2 ? 1 : 0, mk: 1 + (b >> 1) }, true, false, `${i} ${q} Mk.${b + 1} ${half}`, half);
// L'équipement suit la progression : phase 1, phase 3, créatif
const upTo = t => new Set(Object.values(M.MS).filter(m => m.tier <= t && m.kind !== 'r').map(m => m.id));
if (mine()) {
  const P1 = M.gearOf(new Set()), P3 = M.gearOf(upTo(Math.max(...M.PHASES[2].tiers))), C = M.gearOf(upTo(99)); assert.equal(P1.belt, 0, 'phase 1 : Mk.1'); assert(P3.belt > 0 && P3.belt < 5, 'phase 3 : ' + P3.belt); assert.equal(C.belt, 5, 'créatif : Mk.6');
  for (const [g, w] of [[P1, 'phase 1'], [P3, 'phase 3'], [C, 'créatif']]) { const p = check({ IronPlate: 480 }, g, true, false, w); assert.equal(p.nodes.filter(n => n.k === 'out').length, Math.ceil(480 / M.BELTS[g.belt] - 1e-3), w); }
}
console.log('OK', ok, 'usines, jusqu’à', top, 'machines et', most, 'bâtiments au bout,', one, 'bouts simples, plus lent', slow, 'ms');
