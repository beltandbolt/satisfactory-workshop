#!/usr/bin/env python3
"""Images du codex, une par une (96 px), à partir des icônes du jeu publiées par des projets de fans, dans l'ordre de préférence.
Usage : python3 -I tools/build-codex-pics.py <SatisfactoryMapRenderer/gamedata/icons> <ErpForFactoryGames/.assets/icons/items> <SatisFacts/assets/icons> <dossier de sortie>, puis tools/build-codex-sheets.py
Les objets qui ont déjà une image dans img/ ne sont pas repris. Les absents sont listés : le codex les montre dans une case neutre."""
import json, os, re, subprocess, sys
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = sys.argv.pop(); os.makedirs(out, exist_ok=True)
D = json.loads(subprocess.run(['node', '-e', 'const C=require(process.argv[1]);console.log(JSON.stringify({I:Object.keys(C.I),B:Object.entries(C.B).flatMap(([k,e])=>[k,...(e[4]||[]).map(v=>v[0])])}))', os.path.join(root, 'js/codex-data.js')], capture_output=True, text=True, check=True).stdout)
have = set(json.loads('[' + re.search(r'GAMEPICS = new Set\(\[(.*?)\]\)', open(os.path.join(root, 'js/pics.js'), encoding='utf-8').read()).group(1) + ']'))
ALIAS = {'Trinket_AirFreshener': 'Trinket_AirFrechener', 'Skin_Buildgun_Camo': 'Skin_Buildgun_Cammo', 'CandyCaneBasher': 'EquipmentDescriptorCandyCane', 'PortableMiner': 'ItemDescriptorPortableMiner'} # orthographe des fichiers du jeu
low = lambda d: {f.rsplit('.', 1)[0].lower(): os.path.join(d, f) for f in os.listdir(d)}
DIRS = [low(d) for d in sys.argv[1:]]; no = []
def find(k):
    a = ALIAS.get(k, k)
    for d in DIRS:
        for p in ('item-desc_%s_c', 'item-bp_%s_c', 'desc_%s_c', 'bp_%s_c', 'bp_equipmentdescriptor%s_c', 'bp_eqdesc%s_c', 'build_%s_c', 'build_%s_2_c', 'char_%s_c', '%s_c'):
            f = d.get((p % a).lower())
            if f and Image.open(f).width > 16: return f # une texture de 8 px est une image vide du jeu
for k in sorted(set(D['I'] + D['B'])):
    if k in have or 'm:' + k in have: continue
    f = find(k)
    if not f: no.append(k); continue
    im = Image.open(f).convert('RGBA'); im.thumbnail((96, 96), Image.LANCZOS); im.save(os.path.join(out, k + '.webp'), quality=70, method=6)
print('sans image :', no)
