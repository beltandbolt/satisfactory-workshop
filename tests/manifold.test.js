// node tests/manifold.test.js [i/n] : chaque lien est tracé, à angle droit, sans traverser de machine ni se superposer à un autre produit.
const fs = require('fs'), path = require('path'), assert = require('assert');
const M = new Function('module', ['data', 'items', 'solver', 'model', 'manual'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n') + ';return {RATE,RAW,META,solve,build,tidy,unfold,machines,oreSwap,neat}')({});
const [a, n] = (process.argv[2] || '0/1').split('/').map(Number), items = Object.keys(M.META).filter(i => !(i in M.RAW) && Object.values(M.RATE).some(r => !r.gen && !M.oreSwap(r) && i in r.netOut)); let ok = 0, over = 0, segs = 0, slow = 0;
items.forEach((i, k) => {
  if (k % n !== a) return; for (const [alts, q, h, x] of [[null, 20, true, true], [null, 20, false, true], ['all', 60, true, true], [null, 60, true, false], ['all', 30, false, false]]) {
    const s = M.solve({ goals: { [i]: q }, alts }); if (!s.ok) continue; const p = { nodes: [], links: [], h, x }; M.build(p, s, { [i]: q }); if (x && M.machines(p, 2) > 220) continue; if (x) M.unfold(p, 2);
    const t = Date.now(); M.tidy(p, p.nodes, 3, 5); slow = Math.max(slow, Date.now() - t); const id = `${i} ${alts} ${q} ${h} ${x}`; assert(M.neat(p), id + ' lien sans tracé');
    const all = p.rt.flatMap((r, w) => [...r.seg.map(v => [...v, w]), ...r.drop.map(d => [d[1], d[2], d[3], d[4], w])]);
    for (const [x1, y1, x2, y2] of all) { assert(Math.abs(x1 - x2) < .02 || Math.abs(y1 - y2) < .02, id + ' diagonale'); const lx = Math.min(x1, x2), hx = Math.max(x1, x2), ly = Math.min(y1, y2), hy = Math.max(y1, y2); for (const m of p.nodes) assert(!(hx > m.x + .05 && lx < m.x + 2.95 && hy > m.y + .05 && ly < m.y + 2.95), id + ' traverse une machine ' + [x1, y1, x2, y2, m.x, m.y]); }
    segs += all.length; for (let u = 0; u < all.length; u++) for (let v = 0; v < u; v++) { const A = all[u], B = all[v]; if (p.rt[A[4]].i === p.rt[B[4]].i) continue; for (const o of [0, 1]) { const e = 1 - o; if (Math.abs(A[o] - A[o + 2]) < .02 && Math.abs(B[o] - B[o + 2]) < .02 && Math.abs(A[o] - B[o]) < .1) { const l = Math.min(Math.max(A[e], A[e + 2]), Math.max(B[e], B[e + 2])) - Math.max(Math.min(A[e], A[e + 2]), Math.min(B[e], B[e + 2])); if (l > .3) over++; } } }
    ok++;
  }
});
console.log('OK', ok, 'usines,', segs, 'segments, superpositions', over, ', plus lent', slow, 'ms'); assert(over <= segs * .002, 'trop de superpositions');
