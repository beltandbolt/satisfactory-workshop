// node tests/lang.test.js : chaque phrase de l'interface existe en anglais, avec les mêmes valeurs.
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), K = new Set();
for (const f of ['app', 'pages', 'map', 'home']) {
  const s = R(`js/${f}.js`);
  const scan = i => { let k = ''; while (s[i] !== '`') { if (s[i] === '$' && s[i + 1] === '{') { i += 2; let d = 1; while (d) { if (s[i] === '`') { i = scan(i + 1)[1]; continue; } if (s[i] === '{') d++; if (s[i] === '}') d--; i++; } k += '{}'; } else k += s[i++]; } return [k, i + 1]; };
  for (const m of s.matchAll(/(?<![\w$])_`/g)) K.add(scan(m.index + 2)[0]);
  for (const m of s.matchAll(/\btr\('([^']+)'\)/g)) K.add(m[1]);
}
for (const m of R('index.html').matchAll(/data-ta?="([^"]+)"/g)) K.add(m[1]);
const { EN, FR, CATS, MILES } = new Function(R('js/data.js') + R('js/items.js') + R('js/lang-en.js') + ';return{EN,FR,CATS,MILES}')();
Object.values(CATS).forEach(c => K.add(c));
const no = [...K].filter(k => !(k in EN)), n = s => (s.match(/\{\d*\}/g) || []).length, bad = [...K].filter(k => k in EN && n(k) !== n(EN[k])), ms = MILES.filter(m => (m[4].length || m[5].length) && !FR[m[1]]).map(m => m[1]);
if (no.length || bad.length || ms.length) { console.log('SANS ANGLAIS', no, 'VALEURS', bad, 'JALONS SANS FRANÇAIS', ms); process.exit(1); }
console.log('OK', K.size, 'phrases');
