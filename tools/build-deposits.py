"""Produit js/deposits.js. Usage : python3 tools/build-deposits.py gamedata.json etats/ > js/deposits.js

gamedata.json : gamedata/gamedata.json de https://github.com/Tunefish92/SatisfactoryMapRenderer (acteurs des niveaux du jeu).
etats/ : un fichier JSON par sauvegarde (version 1.0 ou plus), lu avec @etothepii/satisfactory-file-parser :
  {"o": {nom de l'acteur BP_ResourceDeposit: mResourceDepositTableIndex}, "h": {nom de l'acteur Char_(Big)CrabHatcher: [0 ou 1 si grand, x, y, z en cm]}}

Le niveau ne dit pas ce que contient un gisement. Chaque partie note l'index tiré dans mResourceDepositTable (Config/DefaultGame.ini).
Un gisement fixe donne le même index dans presque tous les mondes ; un gisement tiré au sort suit les chances de la table. Les deux groupes sont nettement séparés :
part de l'index majoritaire de 74 à 100 % pour les fixes, 46 % au plus pour les autres (50 mondes, au moins 20 lectures par gisement).
"""
import collections, glob, json, sys

TABLE = [('Stone', 15, 45, 60), ('OreIron', 10, 20, 30), ('OreCopper', 8, 20, 30), ('Coal', 7, 40, 100), ('OreGold', 17, 15, 30), ('Sulfur', 13, 15, 30), ('RawQuartz', 20, 10, 20), ('OreBauxite', 6, 20, 75), ('OreUranium', 0, 50, 60)]
actors, states = json.load(open(sys.argv[1]))['Actors'], [json.load(open(f)) for f in sorted(glob.glob(sys.argv[2] + '/*.json'))]

# Deux sauvegardes d'un même monde comptent pour une : leurs index sont presque tous égaux, contre un tiers entre deux mondes.
worlds = []
for o in sorted((s['o'] for s in states), key=len, reverse=True):
    same = lambda w: [o[k] == w[k] for k in o if k in w]
    if len(o) >= 100 and not any(len(e) >= 30 and sum(e) / len(e) > .6 for e in map(same, worlds)): worlds.append(o)
seen = collections.defaultdict(list)
for w in worlds:
    for k, i in w.items():
        if 0 <= i < len(TABLE): seen[k].append(i)
def item(k):
    i, n = collections.Counter(seen[k]).most_common(1)[0]
    return TABLE[i][0] if len(seen[k]) >= 20 and n / len(seen[k]) >= .65 else '?'

at = lambda *q: tuple(round(v / 100) for v in q)
D, C, H = (collections.defaultdict(set) for _ in range(3))
for a in actors:
    p, c = at(a['X'], a['Y'], a['Z']), a['Class']
    if c == 'BP_ResourceDeposit_C': D[item(a['Name'])].add(p)
    elif c == 'BP_CreatureSpawner_C': C[a['Props']['creature'].split('.')[-1][5:-2]].add(p)
    elif c.startswith('BP_GasPillar'): H['gas'].add(p)
    elif c == 'BP_SporeFlower_C': H['spore'].add(p)
for s in states:
    for big, *q in s.get('h', {}).values(): C['BigCrabHatcher' if big else 'CrabHatcher'].add(at(*q))
out = lambda T, order: '{' + ','.join(json.dumps(k) + ':' + json.dumps(sorted(T[k]), separators=(',', ':')) for k in order) + '}'
HEAD = open('js/deposits.js', encoding='utf8').read().split('const DEPTAB')[0]
print(HEAD + 'const DEPTAB={' + ','.join('%s:[%d,%d,%d]' % t for t in TABLE) + '};')
print('const DEPOSITS=' + out(D, ['OreUranium', 'OreIron', 'OreCopper', 'Stone', 'OreGold', 'RawQuartz', '?']) + ';')
print('const SPAWNS=' + out(C, ['Hog', 'AlphaHog', 'CliffHog', 'NuclearHog', 'SpitterForestSmall', 'SpitterForestAlpha', 'SpitterForestRedSmall', 'SpitterForestRedAlpha', 'SpitterDesertSmall', 'SpitterDesertAlpha', 'SpitterAquaticSmall', 'SpitterAquaticAlpha', 'Stinger_Child', 'Stinger', 'EliteStinger', 'CrabHatcher', 'BigCrabHatcher', 'SpaceRabbit', 'NonFlyingBird', 'SpaceGiraffe', 'Beetle']) + ';')
print('const HAZARDS=' + out(H, ['gas', 'spore']) + ";\nif(typeof module!=='undefined')module.exports={DEPTAB,DEPOSITS,SPAWNS,HAZARDS};")
