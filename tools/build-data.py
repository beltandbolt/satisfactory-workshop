#!/usr/bin/env python3
"""Génère js/data.js à partir du data1.0.json de greeny/SatisfactoryTools (code MIT, données du jeu).
Usage : python3 tools/build-data.py chemin/vers/data1.0.json > js/data.js"""
import json, re, sys
d = json.load(open(sys.argv[1]))
key = lambda s: re.sub(r'^(BP_ItemDescriptor|BP_EquipmentDescriptor|Desc_|Recipe_)|_C$', '', s)
amt = lambda l: {key(x['item']): x['amount'] for x in l}
FIX = {'Screw': 'Screws', 'Steel Screw': 'Steel Screws', 'Cast Screw': 'Cast Screws', 'Leached Iron ingot': 'Leached Iron Ingot'}  # noms de la version actuelle
num = lambda v: int(v) if v == int(v) else v
clean = lambda o: {k: num(v) for k, v in o.items()}

# Marquées « alternatives » dans les données, mais débloquées par la recherche M.A.M. et non par disque dur.
MAM = {'Alternate_Turbofuel', 'Alternate_EnrichedCoal'}
mach = [r for r in d['recipes'].values() if r['inMachine']]
recipes = {}
for r in mach:
    m = key(r['producedIn'][0])
    p = (r['minPower'] + r['maxPower']) / 2 if r['isVariablePower'] else d['buildings'][r['producedIn'][0]]['metadata']['powerConsumption']
    recipes[key(r['className'])] = [FIX.get(r['name'].replace('Alternate: ', ''), r['name'].replace('Alternate: ', '')), m, num(r['time']), int(r['alternate'] and key(r['className']) not in MAM), num(p), clean(amt(r['ingredients'])), clean(amt(r['products']))]

costs = {}
for r in d['recipes'].values():
    if r['forBuilding'] and re.search(r'Desc_(QuantumEncoder|Converter|OilRefinery|FoundryMk1|Packager|ManufacturerMk1|AssemblerMk1|HadronCollider|Blender|ConstructorMk1|SmelterMk1|GeneratorCoal|GeneratorFuel|GeneratorNuclear|GeneratorBiomass_Automated|MinerMk\d|OilPump|WaterPump|FrackingExtractor|FrackingSmasher|ResourceSink|StorageContainerMk1)_C$', r['products'][0]['item']):
        costs[key(r['products'][0]['item'])] = clean(amt(r['ingredients']))

used = {i for r in recipes.values() for i in (*r[5], *r[6])} | {i for c in costs.values() for i in c}
items = {}
for i in d['items'].values():
    k = key(i['className'])
    if k in used:
        c = i['fluidColor']
        items[k] = [FIX.get(i['name'], i['name']), int(i['liquid']), 0 if i['liquid'] else i['sinkPoints'], num(i['energyValue']), 0 if i['liquid'] else i['stackSize']]
missing = used - set(items)
if missing: sys.exit(f'items manquants: {missing}')

# Centrales : carburant consommé = MW × 60 / énergie (MJ) ; eau = MW × ratio × 60 / 1000.
waste = {'NuclearFuelRod': ('NuclearWaste', 50), 'PlutoniumFuelRod': ('PlutoniumWaste', 10)}
gens = {}
for g in d['generators'].values():
    for f in g['fuel']:
        k = key(f); P = g['powerProduction']; e = d['items'][f]['energyValue']
        if k not in items: continue
        q = P * 60 / e
        i = {k: q}
        if g['waterToPowerRatio']: i['Water'] = P * g['waterToPowerRatio'] * 60 / 1000
        o = {'Power': P}
        if k in waste: o[waste[k][0]] = q * waste[k][1]
        gens['Gen_' + k] = [items[k][0], key(g['className']), 60, 0, 0, clean(i), clean(o)]
# Jalons du HUB et recherches M.A.M. qui débloquent une recette ou un bâtiment utile au calcul.
KIND = {'EST_Tutorial': 't', 'EST_Milestone': 'm', 'EST_MAM': 'r'}
BLD = re.compile(r'^(SmelterMk1|FoundryMk1|ConstructorMk1|AssemblerMk1|ManufacturerMk1|OilRefinery|Packager|Blender|HadronCollider|Converter|QuantumEncoder|Generator\w+|MinerMk\d|OilPump|WaterPump|FrackingExtractor|ConveyorBeltMk\d|Pipeline|PipelineMK2|TruckStation|Truck|Locomotive|DroneStation)$')
miles = []
for s in d['schematics'].values():
    if s['type'] not in KIND: continue
    rs = [d['recipes'][x] for x in s['unlock']['recipes'] if x in d['recipes']]
    rec = [key(r['className']) for r in rs if r['inMachine']]
    bld = [k for k in (key(r['products'][0]['item']) for r in rs if r['forBuilding']) if BLD.match(k)]
    if s['type'] == 'EST_MAM' and not rec and not bld: continue
    miles.append([key(s['className']).replace('Schematic_', ''), s['name'], s['tier'] if s['type'] == 'EST_Milestone' else 0, KIND[s['type']], rec, bld, {k: v for k, v in clean(amt(s['cost'])).items() if k in items}])
# Déblocages que l'export ne donne pas (recettes offertes par un jalon en plus du M.A.M., recherches préalables) : vérifiés sur la version 1.2.
import os
fix = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'miles-fix.json')))
for m in miles: m[4] += [r for r in fix['addRecipesToMILES'].get(m[0], []) if r not in m[4]]
miles += [r for r in fix['addMILESRows'] if r[0] not in {m[0] for m in miles}]
miles.sort(key=lambda m: ('tmr'.index(m[3]), m[2], m[1]))
line = lambda o: '{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in o.items()) + '\n}'
print('// Fichier généré par tools/build-data.py. Ne pas modifier à la main.')
print('// ITEMS: [nom anglais, fluide, points évier, énergie MJ, taille de pile]')
print('const ITEMS=' + line(items) + ';')
print('// RECIPES: [nom, machine, secondes, alternative, MW moyens, entrées, sorties]')
print('const RECIPES=' + line({**recipes, **gens}) + ';')
print('const COSTS=' + line(costs) + ';')
print('// MILES: [id, nom anglais, palier, t|m|r, recettes, bâtiments, coût]')
print('const MILES=[\n' + ',\n'.join(json.dumps(m, separators=(',', ':')) for m in miles) + '\n];')
