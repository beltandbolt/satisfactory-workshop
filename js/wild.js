// Carte : petits gisements, créatures et dangers fixes (données : js/deposits.js). Noms, dessins et fiches ; js/map.js les affiche comme les autres objets.
{
const { S, esc, nf, name } = App, M = S.map;
// Espèces : nom anglais officiel du jeu dans toutes les langues (aucune traduction officielle vérifiable), image, couleur du disque, lettre sans image, conseil.
const HOG = '#c9a08a', FOR = '#8fc26a', RED = '#e58f86', DES = '#eab876', AQU = '#8fb8e8', STI = '#b7aeb9', HAT = '#b9a6e6', OK = '#bfe3c4';
const C = {
  Hog: ['Fluffy-Tailed Hog', HOG, 'H', () => _`Charge droit devant. Un pas de côté suffit.`], AlphaHog: ['Alpha Hog', HOG, 'A', () => _`Charge plus vite et bien plus fort. S’esquive de la même façon.`],
  CliffHog: ['Cliff Hog', HOG, 'F', () => _`Charge lourde. À éviter au bord du vide.`], NuclearHog: ['Radioactive Cliff Hog', '#dcd86a', 'R', () => _`Charge et irradie. Combinaison de protection requise.`],
  SpitterForestSmall: ['Small Forest Spitter', FOR, 'S', () => _`Crache des boules de feu à distance. Restez à couvert.`], SpitterForestAlpha: ['Alpha Forest Spitter', FOR, 'A', () => _`Boules de feu plus puissantes. Restez à couvert.`],
  SpitterForestRedSmall: ['Small Forest Spitter', RED, 'S', () => _`Crache des boules de feu à distance. Restez à couvert.`, () => _`rouge`], SpitterForestRedAlpha: ['Alpha Forest Spitter', RED, 'A', () => _`Boules de feu plus puissantes. Restez à couvert.`, () => _`rouge`],
  SpitterDesertSmall: ['Small Desert Spitter', DES, 'S', () => _`Crache des boules de feu à distance. Restez à couvert.`], SpitterDesertAlpha: ['Alpha Desert Spitter', DES, 'A', () => _`Boules de feu plus puissantes. Restez à couvert.`],
  SpitterAquaticSmall: ['Small Aquatic Spitter', AQU, 'S', () => _`Crache des boules de feu à distance. Restez à couvert.`], SpitterAquaticAlpha: ['Alpha Aquatic Spitter', AQU, 'A', () => _`Boules de feu plus puissantes. Restez à couvert.`],
  Stinger_Child: ['Small Stinger', STI, 'S', () => _`Rapide, rarement seul. Gardez le dos au mur.`], Stinger: ['Alpha Stinger', STI, 'A', () => _`Bondit de loin et frappe fort. Se combat à distance.`],
  EliteStinger: ['Gas Stinger', '#a8cf7c', 'G', () => _`Bondit dans un nuage toxique. Masque à gaz requis.`],
  CrabHatcher: ['Tropical Crab Hatcher', HAT, 'C', () => _`Libère des crabes volants à l’approche. À détruire de loin.`], BigCrabHatcher: ['Tropical Crab Hatcher', HAT, 'C', () => _`Même principe, en plus résistant. À détruire de loin.`, () => _`grand`],
  SpaceRabbit: ['Lizard Doggo', OK, 'L', () => _`Inoffensif. S’apprivoise avec une baie pâle.`], NonFlyingBird: ['Flightless Birb', OK, 'B', () => _`Inoffensif. S’enfuit à l’approche.`],
  SpaceGiraffe: ['Space Giraffe-Tick-Penguin-Whale Thing', OK, 'G', () => _`Inoffensif. Aucune explication disponible.`], Beetle: ['Beetle', OK, 'B', () => _`Paisible. Le jeu ne lui donne pas de nom officiel.`],
}, PEACE = ['SpaceRabbit', 'NonFlyingBird', 'SpaceGiraffe', 'Beetle'], H = { gas: ['#e4efc4', () => _`Pilier de gaz toxique`, () => _`Diffuse un gaz toxique en continu. Masque à gaz requis.`], spore: ['#f6e3a8', () => _`Fleur à spores toxiques`, () => _`Lâche un nuage toxique à l’approche. Masque à gaz requis.`] };
// Couleur de fond des gisements : celle des minerais de la carte
const ORE = { OreUranium: '#a9e8a0', OreIron: '#f3a593', OreCopper: '#ffc078', Stone: '#efe6cc', OreGold: '#ffe45e', RawQuartz: '#fbd3ea', '?': '#dfe3e9' };
const DEP = Object.keys(DEPOSITS).map(k => 'd:' + k), MOB = Object.keys(SPAWNS).map(k => 'c:' + k), HAZ = Object.keys(HAZARDS).map(k => 'h:' + k), ALL = [...DEP, ...MOB, ...HAZ], key = f => f.slice(2), raw = f => ({ d: DEPOSITS, c: SPAWNS, h: HAZARDS })[f[0]][key(f)];
// Rangés avec les objets à ramasser, sans être comptés avec eux ni servir au relief : [x, y, altitude du sol dessiné, vraie altitude]
for (const f of ALL) { let L; Object.defineProperty(FINDS, f, { enumerable: false, get: () => L ||= raw(f).map(([x, y, z]) => [x, y, Terrain.make().height(x, y), z]) }); }
const foe = f => f[0] === 'c' && !PEACE.includes(key(f)), picId = f => f === 'c:BigCrabHatcher' ? 'c:CrabHatcher' : f, real = f => f[0] !== 'd' && hasGame() && GAMEPICS.has(picId(f)) ? picOf(picId(f)) : '';
const label = f => f[0] === 'd' ? f === 'd:?' ? _`Contenu variable` : name(key(f)) : f[0] === 'h' ? H[key(f)][1]() : C[key(f)][0] + (C[key(f)][4] ? ` (${C[key(f)][4]()})` : '');
const tone = f => f[0] === 'd' ? ORE[key(f)] : f[0] === 'h' ? H[key(f)][0] : C[key(f)][1], note = f => f[0] === 'd' ? '' : (f[0] === 'h' ? H[key(f)][2] : C[key(f)][3])();
const WARN = '<svg viewBox="0 0 64 64"><path d="M32 8L58 54H6z" fill="none" stroke="#26282c" stroke-width="5" stroke-linejoin="round"/><path d="M32 24v14" stroke="#26282c" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="46" r="3.400" fill="#26282c"/></svg>';
// Trois formes : carré à bord tireté pour un gisement fini, disque pour une créature (bord rouge si hostile, vert sinon), hexagone jaune et noir pour un danger fixe
const EDGE_ = f => f[0] === 'd' ? '#fff' : f[0] === 'h' ? '#f2b705' : foe(f) ? '#c3342a' : '#2b8a4b';
const pic = f => `<i class="wl ${f[0]}" style="--t:${tone(f)};--e:${EDGE_(f)}">${f === 'd:?' ? '<b>?</b>' : f[0] === 'd' ? icon(key(f)) : real(f) ? `<img class="ic" src="${real(f)}" alt="" decoding="async">` : f[0] === 'h' ? WARN : `<b>${C[key(f)][2]}</b>`}</i>`;
function sprite(f, spr, done) {
  if (spr[f]) return spr[f]; const c = document.createElement('canvas'), g = c.getContext('2d'), z = 96, k = key(f); c.width = c.height = z; g.lineJoin = 'round';
  const shape = r => { g.beginPath(); if (f[0] === 'd') g.roundRect(48 - r, 48 - r, 2 * r, 2 * r, 13); else if (f[0] === 'c') g.arc(48, 48, r, 0, 7); else { for (let q = 0; q < 6; q++) g.lineTo(48 + r * 1.06 * Math.cos(q * Math.PI / 3), 48 + r * 1.06 * Math.sin(q * Math.PI / 3)); g.closePath(); } };
  shape(44); g.fillStyle = '#26282c'; g.fill(); shape(40); g.fillStyle = f[0] === 'd' ? '#26282c' : EDGE_(f); g.fill(); shape(f[0] === 'd' ? 38 : 33); g.fillStyle = tone(f); g.fill(); if (f[0] === 'd') { shape(38); g.setLineDash([15, 10]); g.lineWidth = 6; g.strokeStyle = '#26282c'; g.stroke(); }
  const t = s => { g.fillStyle = '#26282c'; g.font = '800 48px "Saira Semi Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 48, 52); }, src = f[0] === 'd' ? k !== '?' && (picOf(k) || 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${itemSvg(k)}</svg>`)) : real(f);
  if (src) { const im = new Image(), q = f[0] === 'd' ? 54 : 60; im.onload = () => { g.drawImage(im, 48 - q / 2, 48 - q / 2, q, q); done(); }; im.onerror = () => { if (f[0] !== 'd') t(f[0] === 'c' ? C[k][2] : '!'); done(); }; im.src = src; } else t(f[0] === 'h' ? '!' : k === '?' ? '?' : C[k][2]);
  return spr[f] = c;
}
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', sum = Object.values(DEPTAB).reduce((s, e) => s + e[0], 0);
// Fiche d'un point. h : ce que la carte sait déjà (nom du biome, distance à la base, état)
function card(f, i, h) {
  const q = FINDS[f][i], d = f[0] === 'd', k = key(f), t = DEPTAB[k];
  return `<div class="hd"><span class="pic">${pic(f)}</span><div><h2>${esc(label(f))}</h2><p>${d ? _`Petit gisement` : f[0] === 'h' ? _`Danger fixe` : foe(f) ? _`Créature hostile` : _`Créature paisible`} · ${h.zone ? esc(h.zone) + ' · ' : ''}${_`altitude ${nf(q[3])} m`}</p></div><button class="x" data-act="m-close" aria-label="${_`Fermer`}">${X}</button></div>
  ${d ? `${t ? `<p class="n"><b>${_`${t[1]} à ${t[2]}`}</b> ${esc(name(k))}</p>` : ''}<p class="nt">${_`Se récolte à la main. Une fois vidé, il ne revient pas. Aucune foreuse ne s’y pose.`}</p>${t ? '' : `<p class="nt">${_`Chaque partie tire son contenu au sort. Chances :`}</p><div class="odd">${Object.entries(DEPTAB).filter(e => e[1][0]).sort((a, b) => b[1][0] - a[1][0]).map(([i, [c]]) => `<span title="${esc(name(i))}">${icon(i)}<b>${nf(Math.round(c / sum * 100))} %</b></span>`).join('')}</div>`}${k === 'OreUranium' ? `<p class="wr">${_`Radioactif. Combinaison de protection requise.`}</p>` : ''}` : `<p class="${foe(f) || f[0] === 'h' ? 'wr' : 'nt'}">${note(f)}</p>${f[0] === 'c' ? `<p class="nt">${/Hatcher/.test(f) ? _`Emplacement exact, d’après les données du jeu.` : _`Point d’apparition exact, d’après les données du jeu. La créature s’en éloigne parfois.`}</p>` : ''}`}
  ${h.far ? `<p class="nt">${h.far}</p>` : ''}<div class="bts">${d ? `<button class="bt${h.ok ? ' on' : ''}" data-act="m-got">${h.ok ? _`Déjà récupéré` : _`Marquer récupéré`}</button>` : ''}<button class="bt" data-act="m-gof">${_`Voir de près`}</button></div>`;
}
// Fiche d'un biome : toute la faune relevée, puis les gisements et les dangers. Un appui montre ou retire l'espèce sur la carte.
const cnt = {}; function zone(b, at, id) {
  const T = cnt[id] ||= (() => { const o = {}; for (const f of ALL) for (const p of raw(f)) { const z = at(p[0], p[1]); if (z >= 0) (o[z] ||= {})[f] = (o[z][f] || 0) + 1; } return o; })(), n = T[b] || {}, on = f => M.finds.includes(f);
  const row = f => `<button class="fr${on(f) ? ' on' : ''}" data-act="w-see" data-v="${f}" aria-pressed="${on(f)}"><span class="pic">${pic(f)}</span><span><b>${esc(label(f))}</b><small>${note(f)}</small></span><em>${n[f]}</em></button>`;
  const part = (v, t, L) => { L = L.filter(f => n[f]); const o = (M.fauna ||= { a: 1, b: innerWidth > 900 ? 1 : 0 })[v]; return L.length ? `<div class="fna"><button class="fh" data-act="w-fold" data-v="${v}" aria-expanded="${!!o}"><i>${o ? '−' : '+'}</i><b>${t}</b><small>${L.length > 1 ? _`${L.length} espèces` : _`1 espèce`} · ${_`${nf(L.reduce((s, f) => s + n[f], 0))} points`}</small></button>${o ? L.map(row).join('') : `<div class="fp">${L.map(pic).join('')}</div>`}</div>` : ''; };
  const mini = L => `<div class="mini wm">${L.map(f => `<button class="${on(f) ? 'on' : ''}" data-act="w-see" data-v="${f}" aria-pressed="${on(f)}">${pic(f)}<span><b>${n[f]}</b> ${esc(label(f))}</span></button>`).join('')}</div>`, D = DEP.filter(f => n[f]).sort((x, y) => (x === 'd:?') - (y === 'd:?') || n[y] - n[x]), G = HAZ.filter(f => n[f]), a = part('a', _`Hostiles`, MOB.filter(foe)), c = part('b', _`Paisibles`, MOB.filter(f => !foe(f)));
  return [`<h3>${_`Faune`} ${App.inf('mobs')}</h3>${a + c || `<p class="zd">${_`Aucun point d’apparition relevé.`}</p>`}`, D.length ? `<h3>${_`Petits gisements`} ${App.inf('dep')}</h3>${mini(D)}` : '', G.length ? `<h3>${_`Dangers fixes`}</h3>${mini(G)}` : ''];
}
App.wild = { DEP, MOB, HAZ, foe, has: f => /^[dch]:/.test(f), n: f => raw(f).length, label, pic, sprite, card, zone, note, size: f => ({ d: 1, c: 1.1, h: 1.05 })[f[0]], fold: v => { M.fauna[v] = M.fauna[v] ? 0 : 1; } };
}
