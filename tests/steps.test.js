// node tests/steps.test.js : le montage. Chaque bâtiment figure dans une étape et une seule, et rien n'est demandé avant ce qui l'alimente (sauf boucle de recettes).
const M = require('./lib'), assert = require('assert'), buildSteps = new Function('isLogi', M.R('js/steps.js') + ';return buildSteps')(M.isLogi), set = { mk: 2, belt: 4, pipe: 1 }; M.gear(set);
let n = 0, max = 0, slow = 0; const seen = { auto: 0, man: 0, bal: 0 };
const check = (p, tag) => {
  const C = M.compute(p, set), t = Date.now(), L = buildSteps(p, C); slow = Math.max(slow, Date.now() - t); const all = L.flatMap(u => u.nodes.map(x => x.id)), want = p.nodes.filter(x => !M.isLogi(x)); assert.strictEqual(new Set(all).size, all.length, tag + ' : bâtiment en double'); assert.strictEqual(all.length, want.length, tag + ' : bâtiment oublié');
  const pos = new Map(L.map((u, k) => [u.k, k])), edge = L.map(u => [...new Set(Object.values(u.in).flatMap(e => [...e.from]))]); let back = 0; edge.forEach((F, k) => F.forEach(f => { assert(pos.has(f), tag + ' : source inconnue'); if (pos.get(f) > k) { const q = [f], s = new Set(q); while (q.length) for (const x of edge[pos.get(q.pop())]) if (!s.has(x)) { s.add(x); q.push(x); } assert(s.has(L[k].k), `${tag} : étape ${k + 1} avant ce qui la nourrit`); back++; } })); // permis seulement dans une boucle
  if (L.length) assert(['src', 'r'].includes(L[0].nodes[0].k), tag + ' : on commence par une source'); n++; max = Math.max(max, L.length); return L;
};
for (const i of M.items) for (const q of [1, 60]) {
  const goals = { [i]: q }, s = M.solve({ goals }); if (!s.ok || Object.values(s.recipes).reduce((a, b) => a + b, 0) > 150) continue; const p = { nodes: [], links: [], h: true, x: true }; M.build(p, s, goals); M.unfold(p, 2); M.tidy(p); const a = check(p, i + ' ' + q); seen.auto++;
  if (seen.auto % 3 === 0) { const e = structuredClone(p); e.eq = true; M.tidy(e); check(e, i + ' équilibrée'); seen.bal++; }
  if (seen.auto % 2 === 0 && p.nodes.length < 160) { const m = structuredClone(p); M.toManual(m, set); const b = check(m, i + ' à la main'); assert(b.length >= new Set(a.map(u => u.base)).size * .5, i + ' : montage à la main'); seen.man++; }
}
console.log(`OK ${n} montages (${seen.auto} automatiques, ${seen.bal} équilibrés, ${seen.man} à la main), jusqu’à ${max} étapes ; plus lent ${slow} ms`);
