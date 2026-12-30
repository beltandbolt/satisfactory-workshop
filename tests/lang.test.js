// node tests/lang.test.js : chaque phrase de l'interface existe en anglais, avec les mêmes valeurs.
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), K = new Set();
for (const f of fs.readdirSync(path.join(__dirname, '../js')).filter(f => !/^(lang|data|items|world|start)/.test(f)).map(f => f.replace('.js', ''))) {
  const s = R(`js/${f}.js`);
  const scan = i => { let k = ''; while (s[i] !== '`') { if (s[i] === '$' && s[i + 1] === '{') { i += 2; let d = 1; while (d) { if (s[i] === '`') { i = scan(i + 1)[1]; continue; } if (s[i] === '{') d++; if (s[i] === '}') d--; i++; } k += '{}'; } else k += s[i++]; } return [k, i + 1]; };
  for (const m of s.matchAll(/(?<![\w$])_`/g)) K.add(scan(m.index + 2)[0]);
  for (const m of s.matchAll(/\btr\('([^']+)'\)/g)) K.add(m[1]);
}
for (const m of R('index.html').matchAll(/data-ta?="([^"]+)"/g)) K.add(m[1]);
const { EN, FR, CATS, MILES } = new Function(R('js/data.js') + R('js/items.js') + R('js/lang-en.js') + ';return{EN,FR,CATS,MILES}')();
Object.values(CATS).forEach(c => K.add(c));
const no = [...K].filter(k => !(k in EN)), n = s => (s.match(/\{\d*\}/g) || []).length, bad = [...K].filter(k => k in EN && n(k) !== n(EN[k])), ms = MILES.filter(m => (m[4].length || m[5].length) && !FR[m[1]]).map(m => m[1]);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(no, null, 1));
if (no.length || bad.length || ms.length) { console.log('SANS ANGLAIS', no, 'VALEURS', bad, 'JALONS SANS FRANÇAIS', ms); process.exit(1); }
// Autres langues : mêmes valeurs, tous les noms du jeu, et rien d'utile laissé en anglais.
const { ITEMS, META, MACH } = new Function(R('js/data.js') + R('js/items.js') + ';return{ITEMS,META,MACH}')(), G = [...Object.keys(META).map(i => ITEMS[i][0]), ...Object.values(MACH).map(m => m[1])];
for (const l of ['es', 'pt', 'de', 'ru', 'zh']) { const D = new Function(R(`js/lang-${l}.js`) + ';return ' + l.toUpperCase())(), m = [...K].filter(k => !(k in D)), v = Object.keys(D).filter(k => (k in EN) && n(k) !== n(D[k])), g = G.filter(x => !(x in D)); if (m.length || v.length || g.length) { console.log(l, 'MANQUE', m, 'VALEURS', v, 'NOMS', g); process.exitCode = 1; } }
console.log('OK', K.size, 'phrases');
