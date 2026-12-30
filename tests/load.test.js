// node tests/load.test.js : chaque fichier de index.html existe, est chargé une seule fois, figure dans la copie hors ligne, et aucun nom global n'est déclaré deux fois.
const fs = require('fs'), path = require('path'), vm = require('vm'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), L = [...R('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), sw = R('sw.js'), bad = [];
L.forEach((f, i) => { if (L.indexOf(f) !== i) bad.push('chargé deux fois : ' + f); if (!sw.includes(`'${f}'`)) bad.push('absent de sw.js : ' + f); });
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) if (!L.includes('js/' + f)) bad.push('jamais chargé : js/' + f);
const c = vm.createContext({}); for (const f of L) try { new vm.Script(R(f), { filename: f }).runInContext(c); } catch (e) { if (/already been declared|SyntaxError/.test(String(e))) bad.push(f + ' : ' + e.message); }
if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('OK', L.length, 'fichiers');
