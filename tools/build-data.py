#!/usr/bin/env python3
"""Génère js/data.js à partir du data1.0.json de greeny/SatisfactoryTools (code MIT, données du jeu).
Usage : python3 tools/build-data.py chemin/vers/data1.0.json > js/data.js"""
import json, re, sys
d = json.load(open(sys.argv[1]))
key = lambda s: re.sub(r'^(BP_ItemDescriptor|BP_EquipmentDescriptor|Desc_|Recipe_)|_C$', '', s)
amt = lambda l: {key(x['item']): x['amount'] for x in l}
num = lambda v: int(v) if v == int(v) else v
clean = lambda o: {k: num(v) for k, v in o.items()}

# Marquées « alternatives » dans les données, mais débloquées par la recherche M.A.M. et non par disque dur.
MAM = {'Alternate_Turbofuel', 'Alternate_EnrichedCoal'}
mach = [r for r in d['recipes'].values() if r['inMachine']]
recipes = {}
for r in mach:
    m = key(r['producedIn'][0])
    p = (r['minPower'] + r['maxPower']) / 2 if r['isVariablePower'] else d['buildings'][r['producedIn'][0]]['metadata']['powerConsumption']
    recipes[key(r['className'])] = [r['name'].replace('Alternate: ', ''), m, num(r['time']), int(r['alternate'] and key(r['className']) not in MAM), num(p), clean(amt(r['ingredients'])), clean(amt(r['products']))]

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
        items[k] = [i['name'], int(i['liquid']), 0 if i['liquid'] else i['sinkPoints'], num(i['energyValue'])] + (['#%02x%02x%02x' % (c['r'], c['g'], c['b'])] if i['liquid'] else [])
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
line = lambda o: '{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in o.items()) + '\n}'
print('// Fichier généré par tools/build-data.py. Ne pas modifier à la main.')
print('// ITEMS: [nom anglais, fluide, points évier, énergie MJ, couleur]')
print('const ITEMS=' + line(items) + ';')
print('// RECIPES: [nom, machine, secondes, alternative, MW moyens, entrées, sorties]')
print('const RECIPES=' + line({**recipes, **gens}) + ';')
print('const COSTS=' + line(costs) + ';')
