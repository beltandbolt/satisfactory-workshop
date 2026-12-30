// node tests/model.test.js : une usine générée doit être complète, sans manque ni blocage
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data', 'items', 'solver', 'model', 'manual'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const M = new Function('module', src + ';return {solve,build,compute,tidy,complete,balance,scaleChain,newRecipe,setAmount,amount,RATE,RAW,freeAt}')({});
let made = 0, slow = 0;
for (const alts of [null, 'all']) for (const g of new Set(Object.values(M.RATE).flatMap(r => Object.keys(r.out)))) {
  if (g in M.RAW) continue;
  const goals = { [g]: g === 'Power' ? 1000 : 10 }, s = M.solve({ goals, alts }); if (!s.ok) continue;
  const t = Date.now(), p = { nodes: [], links: [] }; M.build(p, s, goals); M.tidy(p); const C = M.compute(p); slow = Math.max(slow, Date.now() - t);
  const miss = C.issues.filter(i => i.t === 'miss' && i.q > .05); assert(!miss.length, g + ' ' + JSON.stringify(miss));
  for (const n of p.nodes) { assert(M.freeAt(p, n.x, n.y, n), g + ' chevauchement'); assert(isFinite(n.x + n.y)); }
  // doubler via le cadenas garde l'équilibre
  const r = p.nodes.find(n => n.k === 'r'); if (!r) { console.log('sans recette :', g); continue; } M.setAmount(r, M.amount(r) * 2); M.scaleChain(p, r.id, 2);
  assert(!M.compute(p).issues.filter(i => i.t === 'miss' && i.q > .1).length, g + ' échelle'); made++;
}
// une seule machine posée → compléter → équilibrer
for (const r of Object.values(M.RATE)) {
  if (r.gen && r.m.includes('Biomass')) continue;
  const p = { nodes: [M.newRecipe(r.id, 3, 0, 0)], links: [] }, c = M.complete(p, 'all'); if (!c.ok) { console.log('non complétable :', r.id); continue; }
  const miss = M.compute(p).issues.filter(i => i.t === 'miss' && i.q > .05); assert(!miss.length, r.id + JSON.stringify(miss));
  const up = p.nodes.find(n => n.k === 'r' && n !== p.nodes[0]); if (up) { M.setAmount(up, M.amount(up) * 3); if (!M.balance(p)) console.log('équilibrage impossible :', r.id); else assert(!M.compute(p).issues.filter(i => i.t === 'miss' && i.q > .05).length, r.id + ' équilibrage'); }
}
console.log('OK', made, 'usines, plus lent', slow, 'ms');
