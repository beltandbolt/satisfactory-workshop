#!/usr/bin/env python3
"""Regroupe les images du codex en planches (img/cx/0.webp, 1.webp…), 10 x 8 cases de 96 px, dans l'ordre de CXPICS (js/codex-pics.js).
Usage : python3 -I tools/build-codex-sheets.py <dossier des images une par une>   (produit par tools/build-codex-pics.py)"""
import json, os, re, sys
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = sys.argv[1]; out = os.path.join(root, 'img/cx'); os.makedirs(out, exist_ok=True)
L = re.search(r"const CXPICS = '([^']*)'", open(os.path.join(root, 'js/codex-pics.js'), encoding='utf-8').read()).group(1).split(' ')
for f in os.listdir(out): os.remove(os.path.join(out, f))
for n in range(0, len(L), 80):
    S = Image.new('RGBA', (960, 768))
    for k, name in enumerate(L[n:n + 80]):
        im = Image.open(os.path.join(src, name + '.webp')).convert('RGBA')
        if im.width < 92: im = im.resize((92, 92), Image.LANCZOS)
        else: im.thumbnail((94, 94), Image.LANCZOS)  # un pixel libre tout autour : rien ne déborde sur la case voisine
        S.paste(im, (k % 10 * 96 + (96 - im.width) // 2, k // 10 * 96 + (96 - im.height) // 2))
    S.save(os.path.join(out, '%d.webp' % (n // 80)), quality=74, method=6, alpha_quality=80)
print(len(L), 'images')
