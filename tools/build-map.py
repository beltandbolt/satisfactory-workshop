#!/usr/bin/env python3
"""Génère js/world.js et map.webp à partir des positions de rockfactory/satisfactory-logistics (MIT, issues de
Hirashi3630/satisfactory_node_heatmap, MIT). Le relief est un dessin original interpolé depuis l'altitude des points :
aucune image du jeu n'est utilisée.
Usage : python3 tools/build-map.py dossier/src/recipes"""
import json, sys, numpy as np
from PIL import Image, ImageFilter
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
# relief
S = 870; X0, Y0, W = -3747, -4250, 8500
pts = np.array([[(p[0] - X0) / W * S, (p[1] - Y0) / W * S, p[2]] for p in [o[2:5] for o in out] + [c for v in C.values() for c in v]], float)
pts = pts[(pts[:, 0] > 0) & (pts[:, 0] < S) & (pts[:, 1] > 0) & (pts[:, 1] < S)]
yy, xx = np.mgrid[0:S, 0:S].astype(float)
num = np.zeros((S, S)); den = np.zeros((S, S)); near = np.full((S, S), 1e9)
for x, y, z in pts:
    d2 = (xx - x) ** 2 + (yy - y) ** 2; near = np.minimum(near, d2); w = 1 / (d2 + 60) ** 1.6; num += w * z; den += w
h = num / den
blur = lambda a, r: np.array(Image.fromarray(a.astype('float32'), 'F').filter(ImageFilter.GaussianBlur(r)) if False else _blur(a, r))
def _blur(a, r):
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)); k /= k.sum()
    p = np.pad(a, 3 * r, mode='edge'); p = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, p); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, p)
h = _blur(h, 5)
land = _blur((np.sqrt(near) < 27).astype(float), 6)
gy, gx = np.gradient(h); shade = np.clip(1 + (-gx - gy) * .055, .72, 1.28)
stops = [(-60, (196, 186, 128)), (20, (150, 180, 96)), (90, (126, 164, 86)), (170, (150, 158, 98)), (260, (178, 158, 118)), (380, (206, 196, 176))]
rgb = np.stack([np.interp(h, [s[0] for s in stops], [s[1][c] for s in stops]) for c in range(3)], -1)
band = (np.floor(h / 40) % 2)[..., None]; rgb = (rgb * (1 - .035 * band)) * shade[..., None]
sea = np.array([70, 128, 158.]); shore = np.array([120, 176, 190.])
a = np.clip((land - .5) * 14 + .5, 0, 1)[..., None]; s = np.clip(land * 2.4, 0, 1)[..., None]
img = (sea * (1 - s) + shore * s) * (1 - a) + rgb * a
Image.fromarray(np.clip(img, 0, 255).astype('uint8')).save('map.webp', quality=82)
print(len(out), {k: len(v) for k, v in C.items()})
