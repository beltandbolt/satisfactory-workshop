// node tests/codex.test.js : chaque référence du codex mène quelque part, rien n'est en double, les recettes sont celles de js/data.js et chaque image existe.
const fs = require('fs'), path = require('path'), P = f => path.join(__dirname, '..', f), R = f => fs.readFileSync(P(f), 'utf8'), bad = [], no = (c, ...m) => { if (!c) bad.push(m.join(' ')); };
const core = new Function(['js/data.js', 'js/items.js', 'js/pics.js', 'js/progress.js', 'js/deposits.js', 'js/codex-data.js', 'js/codex-pics.js'].map(R).join('\n').replace(/^if ?\(typeof module.*$/gm, '').replace('MILES.find(m => m[0] === \'2-5\')', 'var RATE = {}, fluid = () => 0; MILES.find(m => m[0] === \'2-5\')') + ';return{ITEMS,META,MACH,RECIPES,MILES,COSTS,GAMEPICS,SPAWNS,PHASES,CODEX,CXPICS}')();
const { ITEMS, META, MACH, RECIPES, MILES, COSTS, GAMEPICS, SPAWNS, CODEX: C } = core, src = R('js/codex.js'), same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const ALIAS = new Function('return ' + src.match(/ALIAS = (\{[^}]+\})/)[1])(), NOPIC = new Function('return ' + src.match(/NOPIC = (new Set\(\[[^\]]*\]\))/)[1])();
const item = i => i in ITEMS || i in C.I, vars = Object.values(C.B).flatMap(b => (b[4] || []).map(v => v[0])), bld = new Set([...Object.keys(C.B), ...vars]), rec = r => r in RECIPES || r in C.X;
// Objets
for (const i in C.I) no(!(i in ITEMS) && !(i in META), 'objet en double', i); for (const i in ITEMS) no(i in META, 'pièce sans fiche', i);
// Recettes
for (const [r, x] of Object.entries(C.X)) { no(!(r in RECIPES), 'recette en double', r); no(!x[1] || x[1] in C.B, 'machine inconnue', r, x[1]); no(x[1] || x[3], 'recette sans machine ni main', r); no(x[2] > 0, 'durée', r); for (const i of [...Object.keys(x[4]), ...Object.keys(x[5])]) no(item(i), 'ingrédient inconnu', r, i); }
for (const [r, x] of Object.entries(RECIPES)) { no(x[1] in C.B, 'machine sans fiche', r, x[1]); for (const i of [...Object.keys(x[5]), ...Object.keys(x[6])]) no(item(i) || i === 'Power', 'pièce inconnue', r, i); }
for (const h of C.H) no(h.replace('*', '') in RECIPES, 'recette à la main inconnue', h);
no(/\[\.\.\.Object\.keys\(RECIPES\), \.\.\.Object\.keys\(C\.X\)\]/.test(src), 'le codex doit lire RECIPES directement');
// Bâtiments
const seen = new Set(); for (const [b, e] of Object.entries(C.B)) { no(!seen.has(e[1] + e[0]) || /Quarter|Conveyor Wall/.test(e[0]), 'bâtiment en double', b, e[0]); seen.add(e[1] + e[0]); no(new RegExp(`[' ]${e[1]}[' ]`).test(src.match(/BCAT = (\{[^}]+\})/)[1]), 'section sans catégorie', b, e[1]); for (const [i, q] of [e[2], ...(e[4] || []).map(v => v[2] || {})].flatMap(o => Object.entries(o))) no(item(i) && q > 0, 'coût', b, i, q); }
no(new Set(vars).size === vars.length, 'variante en double'); for (const b in COSTS) no(same(COSTS[b], C.B[b]?.[2] || {}), 'coût différent de js/data.js', b);
for (const m in MACH) no((Object.keys(ALIAS).find(a => ALIAS[a] === m) || m) in C.B, 'bâtiment de l’app sans fiche', m); for (const a in ALIAS) no(a in C.B && ALIAS[a] in MACH, 'alias', a);
// Jalons, recherches, boutique
for (const [s, e] of Object.entries(C.S)) { no(e[0] && /^[tmrszh]$/.test(e[1]), 'entrée', s); if (typeof e[3] === 'object') for (const i in e[3]) no(item(i), 'coût inconnu', s, i); for (const i in e[4].i || {}) no(item(i), 'contenu inconnu', s, i); }
for (const [id, en, tier, kind, , , cost] of MILES) { const e = C.S[id]; no(e, 'jalon absent', id); if (!e) continue; no(e[0] === en && (kind === 'r' || e[2] === tier), 'jalon différent', id, e[0]); for (const i in cost) no(e[3][i] === cost[i], 'coût du jalon', id, i); }
const once = new Set(); for (const [cond, L] of C.U) { for (const c of cond) for (const s of c) no(!s || s in C.S, 'déblocage inconnu', s, L.slice(0, 40)); for (const r of L.split(' ')) { no(!once.has(r), 'déblocage en double', r); once.add(r); no(r[0] === 'b' ? bld.has(r.slice(2)) : rec(r.slice(2)), 'référence inconnue', r); } }
for (const b of bld) no(once.has('b:' + b), 'bâtiment sans déblocage', b);
// Créatures : le compte par biome est celui des points d'apparition
for (const k in SPAWNS) no(Object.values(C.Z[k] || {}).reduce((a, b) => a + b, 0) === SPAWNS[k].length, 'biomes', k);
// Noms : jamais une clé qui n'existe pas
for (const l in C.N) for (const k in C.N[l]) { const [t, i] = [k[0], k.slice(2)]; no(t === 'i' ? i in C.I : t === 'b' ? i in C.B : t === 's' ? i in C.S : rec(i), 'nom sans fiche', l, k); }
// Images
const want = [...Object.keys(C.I), ...[...bld].filter(b => !GAMEPICS.has('m:' + (ALIAS[b] || b)))].filter(k => !NOPIC.has(k)), have = new Set(core.CXPICS.split(' ')), PICS = core.CXPICS.split(' ');
no(have.size === PICS.length, 'image en double'); no(fs.readdirSync(P('img/cx')).length === Math.ceil(have.size / 80), 'nombre de planches');
for (const k of want) no(have.has(k), 'image absente', k); const used = new Set([...want, ...bld]); for (const f of have) no(used.has(f), 'image inutile', f);
no(!/img\/cx|CODEXPICS/.test(R('sw.js')), 'les images du codex ne vont pas dans la copie hors ligne d’office');
// Conseils : chaque créature a au moins une attaque, ou une note paisible ; chaque danger, une façon de s'en protéger ; chaque lien mène à une fiche
const links = [], TIPS = new Function(src.slice(src.indexOf('// <conseils>'), src.indexOf('// </conseils>')) + ';return TIPS')()(i => (links.push(i), i), (t, ...v) => t.reduce((a, b, i) => a + v[i - 1] + b)), wild = [...Object.keys(SPAWNS), 'FlyingCrab', 'Manta'];
const peace = new Set(R('js/wild.js').match(/PEACE = \[([^\]]+)\]/)[1].match(/\w+/g).concat('Manta')), known = i => item(i) || i.startsWith('b:') && bld.has(i.slice(2)) || i.startsWith('c:') && wild.includes(i.slice(2)) || /^h:(gas|spore)$/.test(i);
for (const k of wild) { const t = TIPS['c:' + k]; no(t && (peace.has(k) ? t.calm?.length && !t.att : t.att?.length && t.tac?.length), 'créature sans attaque ni note paisible', k); if (/Alpha|Cliff|Nuclear|Elite|Big|Red|Child/.test(k)) no(t?.dif?.length, 'variante sans différence', k); }
for (const h of ['h:gas', 'h:spore']) no(TIPS[h]?.att && TIPS[h]?.tac, 'danger sans conseil', h); for (const i of [...Object.keys(TIPS), ...links]) no(known(i), 'conseil vers une fiche inconnue', i);
if (bad.length) { console.log(bad.slice(0, 40).join('\n'), '\n' + bad.length, 'erreurs'); process.exit(1); }
console.log('OK', Object.keys(ITEMS).length + Object.keys(C.I).length, 'objets,', Object.keys(C.B).length, 'bâtiments,', Object.keys(RECIPES).length + Object.keys(C.X).length, 'recettes,', Object.keys(C.S).length, 'jalons, recherches et articles,', have.size, 'images');
