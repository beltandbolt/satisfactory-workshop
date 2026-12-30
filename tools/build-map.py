#!/usr/bin/env python3
"""Génère js/world.js à partir des positions de rockfactory/satisfactory-logistics (MIT, issues de
Hirashi3630/satisfactory_node_heatmap, MIT).
Le relief 3D est calculé dans le navigateur par js/terrain.js : aucune image du jeu n'est utilisée.
Usage : python3 tools/build-map.py dossier/src/recipes"""
import json, sys
src = sys.argv[1]
nodes = json.load(open(src + '/WorldResourceNodes.json')); col = json.load(open(src + '/WorldCollectibles.json'))
key = lambda s: s[5:-2]
m = lambda v: round(v / 100)
P = {'impure': 0, 'normal': 1, 'pure': 2}
cores = [n for n in nodes if n['nodeType'] == 'frackingCore']
out = []
for n in nodes:
    t = n['nodeType']
    if t in ('deposit', 'frackingCore'): continue
    w = -1
    if t == 'frackingSatellite': w = min(range(len(cores)), key=lambda i: (cores[i]['resource'] != n['resource'], (cores[i]['x'] - n['x']) ** 2 + (cores[i]['y'] - n['y']) ** 2))
    out.append([key(n['resource']) if t != 'geyser' else 'Geyser', P[n['purity']], m(n['x']), m(n['y']), m(n['z']), w])
T = ['slugMk1', 'slugMk2', 'slugMk3', 'somersloop', 'mercerSphere', 'hardDrive']
C = {t: [[m(c['x']), m(c['y']), m(c['z'])] for c in col if c['type'] == t] for t in T}
with open('js/world.js', 'w') as f:
    f.write('// Fichier généré par tools/build-map.py. Positions en mètres : [ressource, pureté 0-2, x, y, altitude, puits]\n')
    f.write('const NODES=[\n' + ',\n'.join(json.dumps(o, separators=(',', ':')) for o in out) + '\n];\n')
    f.write('const FINDS=' + json.dumps(C, separators=(',', ':')).replace('],"', '],\n"') + ';\n')
