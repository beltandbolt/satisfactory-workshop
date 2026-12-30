// Compare les recettes de l'app à un export du wiki : node tests/wiki.test.js DocsRecipes.json (https://satisfactory.wiki.gg/wiki/Template:DocsRecipes.json?action=raw)
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/../js/' + f, 'utf8');
globalThis.localStorage = { getItem: () => null, setItem() {} };
const start = () => new Function(r('data.js') + r('wiki.js') + ';return {WIKI,RECIPES}')(), { WIKI, RECIPES } = start(), assert = require('assert');
const W = { Recipe_Plastic_C: [{ stable: true, producedIn: ['x'], duration: 6, ingredients: [{ item: 'Desc_LiquidOil_C', amount: 4 }], products: [{ item: 'Desc_Plastic_C', amount: 2 }, { item: 'Desc_HeavyOilResidue_C', amount: 1 }] }] };
assert.deepEqual(WIKI.diff(W).D.Plastic, [6, { LiquidOil: 4 }, { Plastic: 2, HeavyOilResidue: 1 }]);
W.Recipe_Plastic_C[0].ingredients[0].amount = -1; assert.equal(WIKI.diff(W).n, 0);
if (process.argv[2]) { const { D, n } = WIKI.diff(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))); console.log(n, 'recettes comparées sur', Object.keys(RECIPES).length, 'différences :', D); }
// Recettes inconnues : annoncées, sauf celles des fêtes, des feux d'artifice, des réacteurs, de la version expérimentale ou faites à la main
{ const e = { stable: true, producedIn: ['Desc_ConstructorMk1_C'], seasons: [] }, x = (n, o = {}) => [{ ...e, name: n, ...o }]; assert.deepEqual(WIKI.more({ Recipe_IronPlate_C: x('Iron Plate'), Recipe_Neuf_C: x('Pièce neuve'), Recipe_Snow_C: x('Neige', { seasons: ['ficsmas'] }), Recipe_Fireworks_01_C: x('Feu'), TempRecipe_NuclearWaste_C: x('Déchet'), Recipe_Reac_C: x('Autre déchet', { producedIn: ['Desc_GeneratorNuclear_C'] }), Recipe_Exp_C: x('Essai', { stable: false }), Recipe_Main_C: x('Main', { producedIn: [] }), Recipe_Mal_C: 'cassé' }), ['Pièce neuve']); }
if (process.argv[2]) assert.deepEqual(WIKI.more(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), [], 'recettes à ajouter');
// Corrections gardées sur l'appareil : appliquées si elles tiennent debout, ignorées sinon
let kept = ''; globalThis.localStorage = { getItem: () => kept, setItem: (_k, v) => kept = v }; const plastic = o => { kept = JSON.stringify({ use: o }); return start().RECIPES.Plastic; };
assert.equal(plastic({ Plastic: [12, { LiquidOil: 4 }, { Plastic: 2, HeavyOilResidue: 1 }] })[2], 12); for (const x of [null, 5, [], [6, null, null], [6, { Rien: 1 }, { Plastic: 2 }], [-1, { LiquidOil: 1 }, { Plastic: 1 }]]) assert.equal(plastic({ Plastic: x })[2], RECIPES.Plastic[2]); for (kept of ['', '5', 'null', '{']) start();
// Hors ligne, refus, réponse vide ou tronquée : la vérification échoue sans rien changer. En ligne : seules les vraies différences sont proposées.
(async () => {
  kept = ''; const { WIKI, RECIPES } = start(), full = {}; for (const id in RECIPES) { const [, , t, , , i, o] = RECIPES[id], L = x => Object.entries(x).map(([a, q]) => ({ item: `Desc_${a}_C`, amount: q })); full[`Recipe_${id}_C`] = [{ stable: true, producedIn: ['x'], duration: t, ingredients: L(i), products: L(o) }]; }
  const wiki = (rev, c) => async u => ({ json: async () => ({ query: { pages: [{ revisions: [{ revid: rev, ...(/content/.test(u) ? { slots: { main: { content: c } } } : {}) }] }] } }) }), was = JSON.stringify(WIKI.st);
  for (const f of [async () => { throw new TypeError('hors ligne'); }, async () => ({ json: async () => { throw new SyntaxError('html'); } }), async () => ({ json: async () => ({}) }), wiki(9, '{}'), wiki(9, JSON.stringify(full).slice(0, 5000))]) { globalThis.fetch = f; await assert.rejects(WIKI.check()); assert.equal(JSON.stringify(WIKI.st), was); }
  globalThis.fetch = wiki(9, JSON.stringify(full)); assert.deepEqual(await WIKI.check(), []); full.Recipe_Plastic_C[0].duration = 7; globalThis.fetch = wiki(10, JSON.stringify(full)); assert.deepEqual(await WIKI.check(), ['Plastic']); WIKI.apply(); assert.equal(start().RECIPES.Plastic[2], 7); console.log('OK');
})();
