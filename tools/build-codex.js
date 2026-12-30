#!/usr/bin/env node
/* Génère js/codex-data.js à partir du fichier Docs du jeu (Satisfactory/CommunityResources/Docs/en-US.json).
Usage : node tools/build-codex.js en-US.json [de=noms-allemands.json] [fr=fr.json …] > js/codex-data.js
Un argument langue=fichier donne les noms officiels d'une langue : soit le fichier Docs de cette langue, soit un simple {classe: nom}.
Images : tools/build-codex-pics.py. Aucun nom ni chiffre n'est écrit à la main, sauf les tables ci-dessous. */
const fs = require('fs'), path = require('path'), J = f => { const b = fs.readFileSync(f); return JSON.parse((b[0] === 0xff ? b.toString('utf16le') : b.toString('utf8')).replace(/^\uFEFF/, '')); };
const R = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), app = new Function(['data.js', 'items.js', 'world.js', 'deposits.js', 'terrain.js'].map(R).join('\n').replace(/if\s*\(typeof module[^\n]*/g, '') + ';return{ITEMS,META,MACH,RECIPES,MILES,SPAWNS,Terrain,BIOMES}')();
const [, , docs, ...langs] = process.argv, A = {}; for (const g of J(docs)) for (const c of g.Classes) A[c.ClassName] = { ...c, N: g.NativeClass.split('.').pop().replace("'", '') };
const key = s => s === 'BP_EquipmentDescriptorCandyCane_C' ? 'CandyCaneBasher' : s.replace(/^(BP_ItemDescriptor|BP_EquipmentDescriptor|BP_EqDesc|Desc_|Recipe_|Schematic_)|_C$/g, ''), nm = s => (s || '').replace(/\u202f|\u00a0/g, ' ').replace(/^Alternate: /, '').trim(), num = v => Math.round(parseFloat(v) * 1e4) / 1e4;
const cls = s => [...String(s).matchAll(/\.([\w-]+_C)\b(?=\\?['"])/g)].map(m => m[1]), amt = s => Object.fromEntries([...String(s).matchAll(/\.([\w-]+_C)\\?'?\\?"?,Amount=(\d+)/g)].map(m => { const f = A[m[1]]?.mForm; return [key(m[1]), +m[2] / (/LIQUID|GAS/.test(f) ? 1000 : 1)]; }));
const FIXN = { Screw: 'Screws' };
// ---- Objets absents de js/data.js : catégorie du codex, choisie à la main ----
const CAT = { ammo: /^(Rebar_|SpikedRebar|Cartridge|Nobelisk(?!Detonator)|SnowballProjectile|Fireworks)/, weap: /^(ShockShank|StunSpear|RebarGun|Rifle|NobeliskDetonator)/, use: /^(Berry|Nut|Medkit|Shroom|Parachute)$/, find: /^(WAT1|WAT2|HardDrive|ResourceSinkCoupon)$/, xmas: /^(Xmas|Gift|Snow$|CandyCane)/ };
const I = {}, catOf = (k, c) => /Christmas|XMAS|FICSMAS/i.test(c.mPersistentBigIcon + c.mDisplayName) ? 'xmas' : Object.keys(CAT).find(x => CAT[x].test(k)) || 'gear';
const EQ = { RebarGunProjectile: 'RebarGun_Projectile', Rifle: 'Rifle', Gasmask: 'GasMask', HazmatSuit: 'HazmatSuit', HoverPack: 'HoverPack', JumpingStilts: 'JumpingStilts', ObjectScanner: 'ObjectScanner', ShockShank: 'ShockShank', StunSpear: 'StunSpear', CandyCaneBasher: 'CandyCaneBasher', NobeliskDetonator: 'NobeliskDetonator' };
const F = {}, fact = (k, c) => { const f = {}, e = A['Equip_' + EQ[k] + '_C'] || {}; if (+c.mHealthGain) f.hp = num(c.mHealthGain); if (+c.mRadioactiveDecay) f.rad = 1; if (/InstantHit/.test(c.N)) { f.mag = +c.mMagazineSize; f.range = num(c.mMaxAmmoEffectiveRange / 100); } if (e.mReloadTime) f.reload = num(e.mReloadTime); if (e.mAttackDistance) f.range = num(e.mAttackDistance / 100); if (e.mFilterDuration) f.filter = num(e.mFilterDuration / 60); if (e.mSprintSpeedFactor) { f.run = num(e.mSprintSpeedFactor); f.jump = num(e.mJumpSpeedFactor); } if (k === 'HoverPack') f.mw = num(e.mPowerConsumption); if (k === 'ObjectScanner') f.range = num(e.mDetectionRange / 100); if (+c.mExtraPotential) f.clock = num(c.mExtraPotential * 100); if (+c.mExtraProductionBoost) f.boost = num(c.mExtraProductionBoost * 100); return f; };
for (const [id, c] of Object.entries(A)) {
  if (!/^(FGItemDescriptor|FGResourceDescriptor|FGEquipmentDescriptor|FGConsumableDescriptor|FGAmmoType|FGPowerShard)/.test(c.N)) continue; const k = key(id), f = fact(k, c); if (k in app.ITEMS) { if (Object.keys(f).length) F[k] = f; continue; }
  I[k] = [nm(c.mDisplayName), catOf(k, c), +c.mCachedStackSize || 0, +c.mResourceSinkPoints || 0, num(c.mEnergyValue || 0), f];
}
// ---- Bâtiments : section du menu de construction, variantes de matériau réunies sous un même nom ----
const SEC = { SC_Manufacturers: 'make', SC_Smelters: 'make', SC_Miners: 'mine', SC_OilProduction: 'mine', SC_Generators: 'gen', SC_PowerPoles: 'wire', SC_WallPoles: 'wire', SC_ConveyorBelts: 'belt', SC_ConveyLift: 'belt', SC_ConveyorAttachments: 'split', SC_Monitoring: 'split', SC_Pipes: 'pipe', SC_ConverPole: 'supp', SC_PipeSupport: 'supp', SC_Vehicles: 'road', SC_VehiclePaths: 'road', SC_Trains: 'rail', SC_HyperTubes: 'move', SC_Elevators: 'move', SC_Portal: 'move', SC_JumpPads: 'move', SC_Storage: 'stock', SC_Workstations: 'site', SC_Progression: 'site', SC_AWESOME: 'site', SC_BlueprintDesigners: 'site', SC_Utility: 'site', SC_Towers: 'site', SC_Lights: 'light', SC_Signs: 'sign', SC_Floors: 'floor', SC_Ramps: 'ramp', SC_Inverted: 'inv', SC_QuatPipes: 'quart', SC_Walls: 'wall', SC_AngularWalls: 'wall', SC_DiagonalWalls: 'wall', SC_UpperDiagonalWalls: 'wall', SC_ConveyorConnections: 'wall', SC_Doors: 'door', SC_Windows: 'win', SC_WindowFrames: 'win', SC_Beams: 'beam', SC_Pillars: 'beam', SC_Frames: 'beam', SC_Roofs: 'roof', SC_Walkways: 'walk', SC_Catwalks: 'walk', SC_Attach: 'rail2', SC_Event: 'xdeco' };
const TWIN = new Set(['floor', 'ramp', 'inv', 'quart', 'wall', 'door', 'win', 'roof']), mat = (k, s) => s === 'roof' ? /Orange/.test(k) ? 'ficsit' : /Tar/.test(k) ? 'tar' : /Window/.test(k) ? 'glass' : 'metal' : /Asphalt/.test(k) ? 'asphalt' : /Polished/.test(k) ? 'coated' : /Concrete/.test(k) ? 'concrete' : /Steel|^Wall_8x4_02$/.test(k) ? 'steel' : /Metal|Grip/.test(k) ? 'grip' : 'ficsit';
const RX = {}, made = {}; for (const [id, c] of Object.entries(A)) if (c.N === 'FGRecipe') { const r = RX[key(id)] = { id: key(id), n: nm(c.mDisplayName), by: [...new Set([...String(c.mProducedIn).matchAll(/\.(\w+)_C/g)].map(m => m[1]))], t: num(c.mManufactoringDuration), in: amt(c.mIngredients), out: amt(c.mProduct), ev: c.mRelevantEvents, raw: cls(c.mProduct) }; if (r.by.includes('BP_BuildGun') || !r.by.length) for (const o of r.raw) (made[o] ||= []).push(r); }
const facts = (k, b, d) => {
  const f = {}, n = x => num(b[x] || 0); if (n('mPowerConsumption') > .1) f.mw = n('mPowerConsumption'); if (n('mEstimatedMaximumPowerConsumption')) f.mw2 = [n('mEstimatedMininumPowerConsumption'), n('mEstimatedMaximumPowerConsumption')]; if (n('mPowerProduction') || n('mBasePowerProduction')) f.gen = n('mPowerProduction') || n('mBasePowerProduction');
  if (n('mBaseBoostPercentage')) f.grid = num(b.mBaseBoostPercentage * 100); const s = n('mInventorySizeX') * n('mInventorySizeY') || n('mStorageInventorySize') || n('mStorageSizeX') * n('mStorageSizeY') || +(d.mInventorySize || 0); if (s > 1 && b.N !== 'FGBuildableTradingPost') f.slots = s; if (n('mStorageCapacity')) f.m3 = n('mStorageCapacity');
  if (/^ConveyorBelt|^ConveyorLift/.test(k)) f.belt = n('mSpeed') / 2; if (k === 'Elevator') f.lift = n('mSpeed') / 100; if (n('mFlowLimit')) f.flow = n('mFlowLimit') * 60; if (n('mDesignPressure')) f.head = n('mDesignPressure'); if (b.N === 'FGBuildableWire') f.len = n('mMaxLength') / 100; if (n('mPowerStoreCapacity')) f.mwh = n('mPowerStoreCapacity'); if (n('mRevealRadius')) f.reveal = n('mRevealRadius') / 100;
  if (/^FGBuildable(Resource|Water|Fracking)Extr|WaterPump/.test(b.N) && n('mItemsPerCycle')) f.out = num(n('mItemsPerCycle') / (n('mItemsPerCycle') >= 100 ? 1000 : 1) * 60 / n('mExtractCycleTime')); return f;
};
const B = {}, twins = {};
const OLD = /^(PillarTop|SteelWall_8x4|JumpPad|JumpPadTilted)$/; // restes d'anciennes versions, qu'aucun déblocage ne donne
for (const [id, c] of Object.entries(A)) {
  if (OLD.test(key(id)) || !/^FG(Building|Vehicle)Descriptor$/.test(c.N)) continue; const k = key(id), sc = c.mSubCategories.match(/\.(SC_\w+)_C/)?.[1], s = SEC[sc]; if (!s) { console.error('sans section', k, sc); continue; }
  const r = made[id]?.[0], b = A[id.replace('Desc_', 'Build_')] || Object.values(A).find(x => x.ClassName.toLowerCase() === id.replace('Desc_', 'Build_').toLowerCase()) || {}, n = nm(b.mDisplayName) || nm(c.mDisplayName) || r?.n; if (!n) { console.error('sans nom', k); continue; }
  const e = [n, s, r?.in || {}, facts(k, b, c)], t = TWIN.has(s) && twins[s + sc + n]; if (!TWIN.has(s)) { B[k] = e; continue; }
  (twins[s + sc + n] ||= []).push([k, mat(k, s), e]);
}
for (const L of Object.values(twins)) { L.sort((a, b) => (b[1] === 'ficsit') - (a[1] === 'ficsit')); const [k, m, e] = L[0]; e.push(L.map(([k2, m2, e2]) => JSON.stringify(e2[2]) === JSON.stringify(e[2]) ? [k2, m2] : [k2, m2, e2[2]])); if (L.length < 2) e.pop(); B[k] = e; }
// ---- Recettes : celles de js/data.js restent là-bas ; ici, ce qui se fait à la main seulement, et les pièces de l'événement ----
const X = {}, H = []; for (const r of Object.values(RX)) { if (r.by.includes('BP_BuildGun') || !r.by.length) continue; const auto = r.by.find(b => /^Build_(?!Automated)/.test(b)), hand = r.by.includes('BP_WorkshopComponent') ? 'w' : r.by.includes('BP_WorkBenchComponent') ? 'b' : ''; if (r.id in app.RECIPES) { if (hand) H.push(r.id + (hand === 'w' ? '*' : '')); continue; } X[r.id] = [r.n, auto ? key(auto.replace('Build_', '')) : '', r.t, hand, r.in, r.out]; }
// ---- Jalons, recherches, boutique, déblocages cachés ----
const KIND = { EST_Tutorial: 't', EST_Milestone: 'm', EST_MAM: 'r', EST_ResourceSink: 's', EST_Custom: 'h', EST_Alternate: 'a' }, Sc = {}, sk = id => key(id);
const parts = u => { const g = { r: [], b: [], i: {}, x: {}, u: [] }; for (const e of Array.isArray(u) ? u : []) { if (e.Class === 'BP_UnlockRecipe_C') for (const c of cls(e.mRecipes)) { const r = RX[key(c)]; if (!r) continue; if (r.by.includes('BP_BuildGun') || !r.by.length) g.b.push(...r.raw.map(key)); else g.r.push(r.id); } if (e.Class === 'BP_UnlockGiveItem_C') Object.assign(g.i, amt(e.mItemsToGive)); if (e.Class === 'BP_UnlockSchematic_C') g.u.push(...cls(e.mSchematics).map(sk)); for (const q in e) if (/^mNum/.test(q)) g.x[/Arm/.test(q) ? 'arm' : /Inventory/.test(q) ? 'inv' : q] = +e[q]; } return g; };
for (const [id, c] of Object.entries(A)) { if (c.N !== 'FGSchematic' || !KIND[c.mType]) continue; const k = sk(id), n = nm(c.mDisplayName); if (/^Discontinued/.test(n) || (!n && KIND[c.mType] !== 'h') || KIND[c.mType] === 'a') continue; const deps = (Array.isArray(c.mSchematicDependencies) ? c.mSchematicDependencies : []).filter(d => /Purchased/.test(d.Class)).flatMap(d => cls(d.mSchematics).map(sk)); Sc[k] = { n, k: KIND[c.mType], t: c.mType === 'EST_Milestone' ? +c.mTechTier : 0, c: amt(c.mCost), ...parts(c.mUnlocks), d: deps, tape: /Tape$|Greatest Hits/.test(n) }; }
// Une entrée cachée se donne avec son parent ; si ses conditions recoupent ses parents (matériau + forme), il les faut tous.
const by = {}; for (const k in Sc) for (const u of Sc[k].u) (by[u] ||= []).push(k);
const via = (k, seen = []) => { const s = Sc[k]; if (!s || seen.includes(k)) return []; if (s.k !== 'h') return [[k]]; if (k === 'StartingRecipes' || k === 'SaveCompatibility') return [['']]; const P = (by[k] || []).flatMap(p => via(p, [...seen, k])); const B_ = by[k] || [], all = !s.d.length ? [] : !B_.length || s.d.every(d => B_.includes(d)) ? s.d : !s.d.some(d => B_.includes(d)) ? [] : B_.length > 1 ? B_ : s.d; if (all.length) return all.reduce((L, d) => { const v = via(d, [...seen, k]); return v.length ? v.flatMap(x => L.map(y => [...new Set([...y, ...x])])) : L; }, [[]]).slice(0, 2); return P; };
const WHO = new Set(Object.entries(B).flatMap(([k, e]) => [k, ...(e[4] || []).map(v => v[0])])), U = {}, S = {}; for (const k in Sc) { const s = Sc[k], w = via(k); for (const [t, L] of [['b:', s.b], ['r:', s.r]]) for (const x of L) { if (t === 'b:' ? !WHO.has(x) : !(x in X || x in app.RECIPES)) continue; const e = U[t + x] ||= []; for (const v of w) if (!e.some(y => y.join() === v.join())) e.push(v); } if (s.k === 'h' && !(s.tape || /^Ficsmas_/.test(k))) continue; S[k] = [s.n, s.tape && s.k === 'h' ? 'z' : s.k, s.t, 'ResourceSinkCoupon' in s.c ? s.c.ResourceSinkCoupon : s.c, Object.fromEntries(Object.entries({ i: s.i, x: s.x }).filter(([, v]) => Object.keys(v).length)), s.tape ? 1 : 0]; }
for (const k in U) if (U[k].some(v => v[0] === '')) U[k] = [['']];
const G = new Map(); for (const k in U) { const c = JSON.stringify(U[k]); G.set(c, (G.get(c) || new Set()).add(k)); }
// Un objet donné par la boutique sans être une pièce : statues, tasses, disque dur… Son nom est celui de l'article.
const seen = new Set([...Object.keys(app.ITEMS), ...Object.keys(I)]); for (const k in S) for (const i in S[k][4].i || {}) if (!seen.has(i)) { seen.add(i); I[i] = [S[k][0], /HardDrive/.test(i) ? 'find' : 'look', 0, 0, 0, {}]; }
for (const [id, c] of Object.entries(A)) if (c.mType === 'EST_Customization' && c.mDisplayName) { const k = sk(id).replace(/^Trinket_/, 'T_'); I[sk(id)] = [nm(c.mDisplayName), 'look', 0, 0, 0, {}]; }
I.ResourceSinkCoupon ||= ['FICSIT Coupon', 'find', 0, 0, 0, {}];
for (const k in B) if (!U['b:' + k]) console.error('sans déblocage', k, B[k][0]);
// ---- Créatures par biome ----
const T = app.Terrain.make(), Z = {}; for (const k in app.SPAWNS) for (const [x, y] of app.SPAWNS[k]) { const z = T.biome(x, y); (Z[k] ||= {})[z] = (Z[k][z] || 0) + 1; }
// ---- Noms officiels des autres langues, seulement ceux que l'app n'a pas déjà ----
const N = {}; for (const a of langs) { const [l, f] = a.split('='), d = J(f), D = {}; if (Array.isArray(d)) for (const g of d) for (const c of g.Classes) D[c.ClassName] = c.mDisplayName; else Object.assign(D, d); const o = N[l] = {}, dict = fs.existsSync(path.join(__dirname, `../js/lang-${l}.js`)) ? new Function(R(`lang-${l}.js`) + ';return ' + l.toUpperCase())() : {}, put = (id, en, L) => { if (en in dict) return; for (const c of L) { const v = nm(D[c]).replace(/^[^:]{4,14}: (?=\S)/, x => id[0] === 'r' ? '' : x); if (v && v !== 'N/A') { if (v !== en) o[id] = v; return; } } };
  for (const [c] of Object.entries(A)) { const k = key(c); if (k in I && /^(Desc_|BP_)/.test(c)) put('i:' + k, I[k][0], [c]); if (k in B && c.startsWith('Desc_')) put('b:' + k, B[k][0], [Object.keys(A).find(x => x.toLowerCase() === ('Build_' + k + '_C').toLowerCase()), c, 'Recipe_' + k + '_C'].filter(Boolean)); if (k in S && A[c].N === 'FGSchematic') put('s:' + k, S[k][0], [c]); if (k in X && c.startsWith('Recipe_')) put('r:' + k, X[k][0], [c]); if (k in app.RECIPES && c.startsWith('Recipe_') && app.RECIPES[k][3]) put('r:' + k, app.RECIPES[k][0], [c]); } }
const zip = o => '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}';
process.stdout.write(`// Fichier généré par tools/build-codex.js. Ne pas modifier à la main. Données du jeu (Docs, Satisfactory 1.2), © Coffee Stain Studios.
// I : objets absents de js/data.js [nom, catégorie, pile, points du broyeur, énergie MJ, faits]. F : faits des autres objets.
// B : bâtiments et véhicules [nom, section, coût, faits, variantes [id, matériau, coût s'il diffère]].
// X : recettes absentes de js/data.js [nom, machine, secondes, à la main (b établi, w atelier), entrées, sorties]. H : recettes de js/data.js aussi faisables à la main (* : à l'atelier).
// S : jalons (t, m), recherches (r), boutique (s), cassettes et événement (z, h) [nom, genre, palier, coût (un nombre = des coupons), ce que ça donne en plus, cassette]. U : [suites de conditions, ce qu'elles débloquent] ; une suite = tout ce qu'il faut ensemble, '' = dès le départ. b: bâtiment, r: recette.
// Z : créatures → biome → points d'apparition. N : noms officiels par langue.
const CODEX = {
I:${zip(I)},
F:${JSON.stringify(F)},
B:${zip(B)},
X:${zip(X)},
H:${JSON.stringify(H)},
S:${zip(S)},
U:[
${[...G].map(([c, L]) => `[${c},"${[...L].join(' ')}"]`).join(',\n')}
],
Z:${JSON.stringify(Z)},
N:{${Object.entries(N).map(([l, o]) => l + ':' + zip(o)).join(',\n')}}
};
if (typeof module !== 'undefined') module.exports = CODEX;
`);
