// node tests/miners.test.js : la réserve des foreuses. Jamais plus d'extracteurs qu'il n'en faut, jamais plus d'emprunts que de réserve, et un prêteur disparu rend une vraie foreuse.
const fs = require('fs'), path = require('path'), assert = require('assert'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const M = require('./lib'), near = (a, b) => Math.abs(a - b) < .05;
const make = () => {
  const S = { plans: [], set: { mk: 2 }, calc: { kind: 'part', mode: 'rate', want: 'IronPlate' } }, A = {}, T = [], id = x => x, App = { S, A, nf: x => +x.toFixed(2) + '', name: id, mname: id, esc: id, icon: id, unit: () => '/min', pcs: x => x + '%', low: id, keep() {}, ed: { P: null, cnt: (n, p) => M.count(n, (p?.gear || S.set).mk), toast: m => T.push(m), touch() {} } };
  new Function('App', '_', 'extractor', 'RAW', 'count', 'uid', R('js/miners.js'))(App, (s, ...v) => s.reduce((t, x, i) => t + (i ? v[i - 1] : '') + x, ''), M.extractor, M.RAW, M.count, (k => () => 'u' + k++)(1)); return { S, A, T, App, mine: App.digs };
};
const src = (item, rate, o = {}) => ({ id: item + rate, k: 'src', item, rate, x: 0, y: 0, ...o });
{ // l'exemple d'origine : moteur modulaire, 109,5 de fer et 18 de charbon par minute
  const { S, App, mine, T } = make(), a = { id: 'a', name: 'A', saved: true, nodes: [src('OreIron', 109.5), src('Coal', 18), src('Water', 30)] }; S.plans = [a]; App.ed.P = a;
  const p = mine.pool().a; assert(near(p.OreIron, 10.5) && near(p.Coal, 102) && !('Water' in p));
  let o = mine.share('Coal', 100); assert(o.m === 0 && o.L.length === 1 && near(o.L[0].q, 100), 'tout vient de la réserve');
  o = mine.share('Coal', 103); assert(o.m === 1 && !o.L.length, 'emprunter ne sert à rien si la foreuse reste nécessaire');
  o = mine.share('OreIron', 130); assert(o.m === 1 && near(o.own, 120) && near(o.L[0].q, 10), 'la nouvelle foreuse tourne à plein, le reste est emprunté');
  S.set.mine = false; assert(!mine.share('Coal', 20).L.length); S.set.mine = true;
  const add = [src('OreIron', 130), src('Coal', 100)]; mine.split(null)(add); assert.deepStrictEqual(add.map(n => [n.item, n.rate, !!n.sh]), [['OreIron', 120, false], ['OreIron', 10, true], ['Coal', 100, true]]);
  S.plans.unshift({ id: 'b', name: 'B', saved: true, nodes: add }); assert(near(mine.pool().a.Coal, 2)); mine.check(); assert(add.filter(n => n.sh).length === 2, 'un emprunt valable reste');
  assert(mine.share('Coal', 20).m === 1, 'la réserve prêtée ne se prête pas deux fois');
  a.nodes[1].rate = 60; mine.check(); assert(!add[2].sh && add[1].sh && T.length === 1, 'prêteur qui consomme plus : vraie foreuse'); S.plans.pop(); mine.check(); assert(!add.some(n => n.sh || n.from), 'prêteur supprimé');
}
{ // au hasard : on ne prête jamais plus que la réserve, et le total des foreuses ne dépasse jamais celui de chaque usine seule
  const r = M.rng(41); for (let k = 0; k < 60; k++) { const { S, App, mine } = make(); let alone = 0, got = 0, q = 0; S.set.mk = 1 + r(3); const per = M.extractor({ item: 'OreIron', rate: 1 }, S.set.mk).per; for (let j = 0; j < 8; j++) { const v = 1 + r(400) + r(10) / 10, add = [src('OreIron', v)]; mine.split(null)(add); q += v; alone += Math.ceil(v / per - 1e-3); assert(near(add.reduce((t, n) => t + n.rate, 0), v), 'débit perdu'); got += add.filter(n => !n.sh).reduce((t, n) => t + Math.ceil(n.rate / per - 1e-3), 0); const p = { id: 'p' + j, name: 'P' + j, saved: true, nodes: add }; S.plans.unshift(p); App.ed.P = p; for (const f of Object.values(mine.pool())) assert((f.OreIron || 0) > -.05, 'réserve négative'); } assert(got <= alone && got >= Math.ceil(q / per - .01), `foreuses ${got}, seules ${alone}`); }
}
{ // filons marqués sur la carte : à la main, puis reliés à une usine
  const { S, App, mine, T } = make(); let N = []; App.nodes = () => N; App.nodeName = h => 'filon ' + h; S.plans = []; App.ed.P = null;
  N = [{ h: 5, id: 'node_5', item: 'Stone', cap: 120, q: undefined, p: '', name: 'filon 5' }]; assert(!mine.pool().node_5 && !mine.taken().Stone, 'marqué sans débit : rien n’en est déduit');
  N[0].q = 10; assert(near(mine.pool().node_5.Stone, 110) && mine.taken().Stone === 10); const o = mine.share('Stone', 60); assert(o.m === 0 && o.L[0].id === 'node_5' && o.L[0].name === 'filon 5');
  const add = [src('Stone', 60)]; mine.split(null)(add); const b = { id: 'b', name: 'B', saved: true, nodes: add }; S.plans.unshift(b); App.ed.P = b; assert(near(mine.pool().node_5.Stone, 50)); assert(near(mine.takers('node_5')[0][1], 60));
  N[0].q = 100; mine.check(); assert(!add[0].sh && T.length === 1, 'filon trop pris : vraie foreuse'); N = [];
  const a = { id: 'a', name: 'A', saved: true, nodes: [src('OreIron', 40)] }; S.plans.push(a); assert.strictEqual(mine.guess('OreIron'), 'a'); N = [{ h: 7, id: 'node_7', item: 'OreIron', cap: 240, p: 'a', name: 'filon 7' }];
  assert(near(mine.pool().a.OreIron, 200) && !mine.pool().node_7, 'relié : la vraie foreuse remplace la foreuse supposée, sans compter double'); assert.strictEqual(mine.guess('OreIron'), '', 'une foreuse, un filon'); assert(!mine.taken().OreIron);
  S.plans.pop(); assert(!mine.pool().node_7, 'usine disparue : le filon redevient neutre');
}
console.log('OK réserve des foreuses, 60 parties au hasard');
