// node tests/deposits.test.js : gisements, créatures et dangers dans le carré de la carte, sans doublon, avec des pièces, des noms et des images qui existent.
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), bad = [];
const { DEPTAB, DEPOSITS, SPAWNS, HAZARDS } = require('../js/deposits.js'), { ITEMS, PICS_ } = new Function('module', R('js/data.js') + R('js/items.js') + R('js/pics.js') + ';return{ITEMS,PICS_:GAMEPICS}')({}), w = R('js/wild.js'), n = {};
for (const [t, T] of [['d', DEPOSITS], ['c', SPAWNS], ['h', HAZARDS]]) for (const k in T) {
  const s = new Set(); n[t] = (n[t] || 0) + T[k].length;
  for (const p of T[k]) { if (p.length !== 3 || !p.every(Number.isInteger)) bad.push(k + ' : point illisible ' + p); if (p[0] < -3247 || p[0] > 4253 || p[1] < -3750 || p[1] > 3750 || p[2] < -400 || p[2] > 700) bad.push(k + ' : hors du carré ' + p); if (s.has(p + '')) bad.push(k + ' : doublon ' + p); s.add(p + ''); }
  if (t === 'd' && k !== '?' && !(k in ITEMS && k in DEPTAB)) bad.push('pièce inconnue ' + k); if (t !== 'd' && !w.includes(`${k}: [`)) bad.push('sans nom ' + k);
  if (t === 'c' && !['Beetle', 'BigCrabHatcher'].includes(k) && !(PICS_.has('c:' + k) && fs.existsSync(path.join(__dirname, `../img/c_${k}.webp`)))) bad.push('sans image ' + k);
}
for (const i in DEPTAB) if (!(i in ITEMS) || DEPTAB[i][1] > DEPTAB[i][2]) bad.push('table ' + i);
if (n.d !== 2661 || n.c !== 2825 || n.h !== 1707) bad.push('nombres changés ' + JSON.stringify(n));
if (bad.length) { console.log(bad.slice(0, 20).join('\n')); process.exit(1); } console.log('OK', n.d, 'gisements,', n.c, 'apparitions,', n.h, 'dangers');
