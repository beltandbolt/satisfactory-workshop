// node tests/load.test.js : chaque fichier de index.html existe, est chargé une seule fois, figure dans la copie hors ligne, et aucun nom global n'est déclaré deux fois.
const fs = require('fs'), path = require('path'), vm = require('vm'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), L = [...R('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), sw = R('sw.js'), bad = [];
L.forEach((f, i) => { if (L.indexOf(f) !== i) bad.push('chargé deux fois : ' + f); if (!sw.includes(`'${f}'`)) bad.push('absent de sw.js : ' + f); });
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) if (!L.includes('js/' + f)) bad.push('jamais chargé : js/' + f);
const c = vm.createContext({}); for (const f of L) try { new vm.Script(R(f), { filename: f }).runInContext(c); } catch (e) { if (/already been declared|SyntaxError/.test(String(e))) bad.push(f + ' : ' + e.message); }
// L'app compare son numéro à celui de sw.js pour savoir si elle est à jour.
{ const a = /const BUILD = (\d+)/.exec(R('js/app.js'))?.[1], b = /atelier-(\d+)/.exec(sw)?.[1]; if (!a || a !== b) bad.push(`numéros de version différents : app.js ${a}, sw.js ${b}`); }
// Une seule image absente ferait échouer toute la copie hors ligne.
const pics = new Function(R('js/pics.js') + ';return GAMEPICS')(); for (const k of pics) if (!fs.existsSync(path.join(__dirname, '../img', k.replace(':', '_') + '.webp'))) bad.push('image absente : ' + k);
// Le travailleur hors ligne ne touche ni au wiki, ni aux copies des autres apps du même site.
{ const on = {}, gone = [], self = { addEventListener: (k, f) => on[k] = f, skipWaiting() {} }, caches = { keys: async () => ['atelier-1', 'autre-app'], delete: async k => gone.push(k), open: async () => ({ addAll() {}, put() {} }), match: async () => 0 };
  new Function('self', 'caches', 'clients', 'location', 'importScripts', 'GAMEPICS', 'fetch', 'setTimeout', sw)(self, caches, { claim() {} }, { origin: 'https://a.b' }, () => {}, pics, async () => ({ ok: true, status: 200, clone() {} }), () => {});
  const seen = u => { let n = 0; on.fetch({ request: { url: u, method: 'GET', mode: 'cors' }, respondWith: p => { n++; p.catch?.(() => {}); }, waitUntil() {} }); return n; };
  if (seen('https://satisfactory.wiki.gg/api.php?x')) bad.push('sw.js garde les réponses du wiki'); if (!seen('https://a.b/js/app.js')) bad.push('sw.js ignore les fichiers de l’app'); let p; on.activate({ waitUntil: x => p = x }); p.then(() => { if (gone.join() !== 'atelier-1') { console.log('sw.js supprime les copies d’une autre app :', gone); process.exit(1); } }); }
// Un chiffre mis en forme (virgule, espace) ne se relit pas : jamais dans une donnée de bouton.
for (const f of L) if (/data-[a-z]+="\$\{(plain|nf)\(/.test(R(f))) bad.push('nombre mis en forme dans une donnée de bouton : ' + f);
// Une fonction écrite dans un bloc { } déborde quand même sur la page : du même nom qu'une fonction globale d'un autre fichier, elle la remplace sans rien dire.
{ const F = {}; for (const f of L) { const src = R(f), block = /^(\{|if \(.*\) \{)\s*$/m.exec(src)?.index ?? 1e9; for (const m of src.matchAll(/^(?:async )?function (\w+)/gm)) (F[m[1]] ||= []).push([f, m.index < block]); }
  for (const k in F) if (new Set(F[k].map(e => e[0])).size > 1 && F[k].some(e => e[1])) bad.push(`fonction ${k} : ${F[k].map(e => e[0]).join(', ')}`); }
if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('OK', L.length, 'fichiers');
