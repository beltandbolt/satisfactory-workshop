// Charge les fichiers de calcul de l'app, sans navigateur : require('./lib') rend leurs fonctions.
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), names = 'ITEMS RECIPES META MACH RATE RAW HAND NATURE BELTS PIPES LOGI LINES PHASES MS OPENS NODES GIVE MOST solve possible autoBy oreSwap compute autolink build complete balance scaleChain tidy fold unfold neat machines nearestFree newRecipe setAmount amount mainOut fluid uid route ports portOf sizeOf isLogi linksAt toManual toAuto insertOn join2 reseat phasePlan locks upTo gearOf whole onlyFrom keepGoals elevator haul estimate couponAt couponSum couponsFor nutOpen nutCap nutPlan absorbs powerCols cleanCols geysers geoMW mwOf SOURCES GEO mixSolve pickGeo LOT fitLines lineCap count isEnd lot drawn shrink expand putBack sig linesFor kitOf sameKit inGear relane kitUse kitGain lite lanesKey extractor'.split(' ');
let play = { belt: 5, pipe: 1, mk: 2 }; // équipement du joueur
module.exports = new Function('gear_', ['data', 'items', 'solver', 'model', 'manual', 'progress', 'transport', 'world', 'power', 'nut', 'gear'].map(f => R(`js/${f}.js`)).join('\n') + `;lineGear = gear_;return {${names.join()}}`)(() => play); module.exports.player = g => play = { ...play, ...g };
module.exports.gear = module.exports.player;
// Suite de nombres au hasard, toujours la même pour une graine donnée
const rng = s => { const x = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, n = k => Math.floor(x() * k); return Object.assign(n, { of: L => L[n(L.length)] }); };
// Pièces fabricables, dans l'ordre de l'app
const items = Object.keys(module.exports.META).filter(i => !(i in module.exports.RAW) && Object.values(module.exports.RATE).some(r => !r.gen && !module.exports.oreSwap(r) && i in r.netOut));
// Deux nœuds qui se recouvrent, ou null
const overlap = N => { const z = module.exports.sizeOf; for (let a = 0; a < N.length; a++) for (let b = 0; b < a; b++) { const p = N[a], q = N[b]; if (p.x < q.x + z(q) - .02 && q.x < p.x + z(p) - .02 && p.y < q.y + z(q) - .02 && q.y < p.y + z(p) - .02) return [p, q]; } return null; };
Object.assign(module.exports, { R, rng, items, overlap });
