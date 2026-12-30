// Compare les recettes de l'app à un export du wiki : node tests/wiki.test.js DocsRecipes.json (https://satisfactory.wiki.gg/wiki/Template:DocsRecipes.json?action=raw)
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/../js/' + f, 'utf8');
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { WIKI, RECIPES } = new Function(r('data.js') + r('wiki.js') + ';return {WIKI,RECIPES}')(), assert = require('assert');
const W = { Recipe_Plastic_C: [{ stable: true, producedIn: ['x'], duration: 6, ingredients: [{ item: 'Desc_LiquidOil_C', amount: 4 }], products: [{ item: 'Desc_Plastic_C', amount: 2 }, { item: 'Desc_HeavyOilResidue_C', amount: 1 }] }] };
assert.deepEqual(WIKI.diff(W).D.Plastic, [6, { LiquidOil: 4 }, { Plastic: 2, HeavyOilResidue: 1 }]);
W.Recipe_Plastic_C[0].ingredients[0].amount = -1; assert.equal(WIKI.diff(W).n, 0);
if (process.argv[2]) { const { D, n } = WIKI.diff(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))); console.log(n, 'recettes comparées sur', Object.keys(RECIPES).length, 'différences :', D); }
console.log('OK');
