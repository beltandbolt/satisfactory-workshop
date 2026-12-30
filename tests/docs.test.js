// Recettes comparées au fichier de données du jeu : node tests/docs.test.js <Satisfactory>/CommunityResources/Docs/en-US.json
const fs = require('fs'), { R } = require('./lib'), file = process.argv[2];
if (!file) { console.log('OK (rien à comparer : donner le fichier Docs du jeu)'); process.exit(0); }
const b = fs.readFileSync(file), J = JSON.parse((b[0] === 0xff ? b.toString('utf16le') : b.toString('utf8')).replace(/^\uFEFF/, '')), A = {}, G = {};
for (const g of J) for (const c of g.Classes) A[c.ClassName] = { ...c, N: g.NativeClass };
const { RECIPES } = new Function(['data', 'items'].map(f => R(`js/${f}.js`)).join('\n').replace(/if\s*\(typeof module[^\n]*/g, '') + ';return { RECIPES }')();
const key = s => s.replace(/^(BP_ItemDescriptor|BP_EquipmentDescriptor|BP_EqDesc|Desc_|Recipe_)|_C$/g, ''), flat = o => JSON.stringify(Object.entries(o).sort());
const amounts = s => Object.fromEntries([...String(s).matchAll(/\.([\w-]+_C)\\?'?\\?"?,Amount=(\d+)/g)].map(m => [key(m[1]), +m[2] / (/LIQUID|GAS/.test(A[m[1]]?.mForm) ? 1000 : 1)])); // les fluides y sont en litres
for (const c in A) if (/FGRecipe'/.test(A[c].N)) G[key(c)] = A[c];
const bad = [], seen = new Set();
for (const id in RECIPES) {
  if (id.startsWith('Gen_')) continue; const [, m, t, , , i, o] = RECIPES[id], g = G[id]; if (!g) { bad.push(id + ' : absente du jeu'); continue; } seen.add(id);
  if (Math.abs(+g.mManufactoringDuration - t) > 1e-6) bad.push(`${id} : durée ${t}, jeu ${+g.mManufactoringDuration}`);
  for (const [n, a, x] of [['ingrédients', i, amounts(g.mIngredients)], ['produits', o, amounts(g.mProduct)]]) if (flat(a) !== flat(x)) bad.push(`${id} : ${n} ${JSON.stringify(a)}, jeu ${JSON.stringify(x)}`);
  if (!g.mProducedIn.includes(`Build_${m}_C`)) bad.push(`${id} : machine ${m}, jeu ${g.mProducedIn}`);
}
// Les recettes de Noël ne servent que pendant l'événement : elles restent hors du calcul.
const xmas = g => /FICSMAS|Snowball|Candy Cane|Fireworks/.test(g.mDisplayName), left = Object.entries(G).filter(([k, g]) => !seen.has(k) && !xmas(g) && /Build_(Smelter|Foundry|Constructor|Assembler|Manufacturer|OilRefinery|Packager|Blender|HadronCollider|Converter|QuantumEncoder)/.test(g.mProducedIn));
for (const [k, g] of left) bad.push(`${k} : « ${g.mDisplayName} » manque dans l'app`);
if (bad.length) { console.log(bad.join('\n')); console.log(bad.length, 'écarts'); process.exit(1); }
console.log('OK', seen.size, 'recettes identiques au jeu');
