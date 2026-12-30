// Dessins originaux (aucune image du jeu). Chaque forme est paramétrée par une ou deux couleurs.
const INK = '#26282c';
const tint = (h, a) => { const n = parseInt(h.slice(1), 16), t = a < 0 ? 0 : 255, k = Math.abs(a); return '#' + [16, 8, 0].map(s => { const v = n >> s & 255; return Math.round(v + (t - v) * k).toString(16).padStart(2, '0'); }).join(''); };
const S2 = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${S2} ${x}/>`;
const L = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = (d, c) => `<path d="${d}" fill="${c}"/>`;
const C = (x, y, r, f, st = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${st ? S2 : ''}/>`;
const EL = (x, y, a, b, f, st = 1) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${st ? S2 : ''}/>`;
// boîte isométrique : (x,y) = coin avant bas ; w vers la droite, d vers la gauche, h vers le haut
const box = (x, y, w, d, h, c) => { const a = w * .87, b = w * .45, e = d * .87, g = d * .45;
  return P(`M${x} ${y}l${-e} ${-g}v${-h}l${e} ${g}z`, tint(c, -.18)) + P(`M${x} ${y}l${a} ${-b}v${-h}l${-a} ${b}z`, tint(c, -.36)) + P(`M${x} ${y - h}l${a} ${-b}l${-e} ${-g}l${-a} ${b}z`, tint(c, .22)); };
const cyl = (x, y, a, b, h, c, top) => P(`M${x - a} ${y}v${-h}h${2 * a}v${h}a${a} ${b} 0 0 1 ${-2 * a} 0z`, c) + F(`M${x + a * .35} ${y - h + 1}h${a * .55}v${h - 1 + b * .35}q${-a * .2} ${b * .4} ${-a * .55} ${b * .5}z`, tint(c, -.22)) + EL(x, y - h, a, b, top || tint(c, .3));

const SHAPE = {
  ore: (c, d) => P('M8 46l5-14 13-4 9 8 1 13-12 6z', d) + F('M13 32l13-4 2 11-12 4z', tint(d, .3)) + P('M28 48l3-15 14-6 11 9 1 13-13 7z', c) + F('M31 33l14-6 1 12-12 4z', tint(c, .35)) + P('M20 30l4-14 13-5 9 7 0 11-12 7z', tint(c, .1)) + F('M24 16l13-5 1 11-13 5z', tint(c, .5)) + F('M38 22l8-4v11l-7 4z', tint(c, -.2)),
  ingot: c => [[0, 0], [-3, -12]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + P('M10 42l24 13 0-9-19-12z', tint(c, -.15)) + P('M34 55l22-12-5-9-17 12z', tint(c, -.35)) + P('M15 34l19 12 17-12-19-10z', tint(c, .32)) + L('M22 34l12 7 10-7', tint(c, .65)) + '</g>').join(''),
  plate: c => [0, -8, -16].map(y => box(32, 56 + y, 28, 28, 4, c)).join('') + L('M18 29l14 7', tint(c, .75)),
  rplate: (c, d) => box(32, 57, 29, 29, 7, c) + P('M32 50l7-3.5-25-13-7 3.5z', d) + P('M32 24.500l-7 3.5 25 13 7-3.500z', d) + [[32, 46], [14, 37], [50, 37], [32, 28]].map(p => C(p[0], p[1], 2.5, '#eee')).join(''),
  sheet: c => box(32, 55, 29, 29, 3, tint(c, -.1)) + P('M7 34q12-16 25-8t25 6l-25 14z', c) + L('M14 33q8-9 17-4', tint(c, .7)),
  rod: c => [[0, 6], [9, 10], [-9, 1]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + P('M14 40l28-28 6 6-28 28z', c) + L('M18 40l26-25', tint(c, .6)) + EL(17, 43, 4, 4.500, tint(c, -.3)) + '</g>').join(''),
  screw: c => [[-9, 4], [9, 8]].map(([x, y], i) => `<g transform="translate(${x} ${y})">` + P('M28 22h9v22l-4.500 8-4.500-8z', c) + L('M28 29l9-3M28 35l9-3M28 41l9-3', INK) + P('M21 14l4-5h15l4 5-4 8h-15z', tint(c, .3)) + L('M28 15h9', INK) + '</g>').join(''),
  pipe: c => [[0, 0], [14, 4], [6, 13]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + P('M10 32l22-22 11 9-22 23z', c) + L('M15 31l20-20', tint(c, .5)) + EL(16, 37, 7.500, 7, tint(c, .2)) + EL(16, 37, 3.500, 3.200, INK, 0) + '</g>').join(''),
  beam: c => P('M24 24L46 10h12L36 24zM36 24l22-14v8L36 32z', tint(c, .25)) + P('M30 50l0-18 22-14v18z', tint(c, -.35)) + P('M36 50l22-14v8L36 58z', tint(c, -.3)) + P('M8 24h28v8h-9v18h9v8H8v-8h9V32H8z', c) + L('M12 28h18', tint(c, .6)),
  ebeam: (c, d) => box(32, 58, 30, 26, 16, c) + P('M20 35l12 6 12-6-12-6z', d) + F('M27 35l5 2.500 5-2.500-5-2.500z', INK) + L('M14 43v7M19 46v7', tint(c, -.4)),
  frame: (c, d) => { const e = d || tint(c, -.35), q = 'M32 58V34M32 58L9 46M32 58l23-12M9 46V22M55 46V22M9 22l23 12 23-12-23-12zM9 46l23-12 23 12M32 10v24', cut = 'M9 46l23-12 23 12M32 10v24', f = 'M32 58V34M32 58L9 46M32 58l23-12M9 46V22M55 46V22M9 22l23 12 23-12-23-12z';
    return L(cut, INK, 8) + L(cut, e, 4) + L(f, INK, 10) + L(f, c, 6) + L('M9 22l23-12 23 12', tint(c, .45), 3) + [[32, 58], [32, 34], [9, 46], [55, 46], [9, 22], [55, 22], [32, 10]].map(p => C(p[0], p[1], 4, d || tint(c, .3))).join(''); },
  gear: (c, d) => `<g>${[0, 60, 120].map(a => `<rect x="26" y="6" width="12" height="52" rx="4" fill="${c}" ${S2} transform="rotate(${a} 32 32)"/>`).join('')}</g>` + C(32, 32, 17, tint(c, .2)) + C(32, 32, 10, d) + C(32, 32, 4, tint(c, -.4)) + L('M20 25q4-7 11-8', tint(c, .7)),
  stator: (c, d) => C(32, 32, 25, c) + [0, 60, 120, 180, 240, 300].map(a => `<rect x="26" y="11" width="12" height="11" rx="3" fill="${d}" ${S2} transform="rotate(${a} 32 32)"/>`).join('') + C(32, 32, 10, tint(c, -.55)) + L('M12 24q4-10 13-14', tint(c, .6)),
  motor: (c, d) => P('M12 50h34l4 6H8z', d) + P('M12 20h30a16 16 0 0 1 0 32H12z', c) + F('M12 43h40q-4 8-10 8H13z', tint(c, -.25)) + L('M22 21v30M29 21v30M36 21v30', INK) + EL(12, 36, 6, 16, tint(c, .25)) + C(12, 36, 3, d) + P('M56 33h5v6h-5z', '#c7ccd2') + P('M24 12h14v8H24z', d),
  bag: (c, d) => P('M10 24q-3 16 2 30 20 5 40 0 5-14 2-30-4-6-2-13-20-5-40 0 2 7-2 13z', c) + F('M44 11l8 0q-2 7 2 13 3 16-2 30l-9 1q6-20 1-44z', tint(c, -.18)) + P('M17 29h30v16H17z', d) + L('M22 41l6-8 5 6 4-4 5 6', INK) + L('M14 16h36', INK),
  coil: c => cyl(32, 54, 23, 7, 6, '#6b5a48') + cyl(32, 47, 17, 5, 26, c) + [0, 5, 10, 15, 20].map(y => L(`M15 ${27 + y}a17 5 0 0 0 34 0`, tint(c, -.4), 1.600)).join('') + cyl(32, 21, 23, 7, 5, '#8a745c') + EL(32, 16, 7, 2.500, INK, 0),
  cable: (c, d) => L('M14 46C2 20 30 4 44 16s2 34-14 28 0-28 16-10', INK, 11) + L('M14 46C2 20 30 4 44 16s2 34-14 28 0-28 16-10', c, 7) + L('M13 40C6 22 28 9 40 17', tint(c, .35), 2) + P('M10 43l9-1 2 13-9 1z', d) + P('M42 31l9 2-2 11-8-2z', d),
  board: c => P('M6 34l26-15 26 15-26 15z', c) + P('M6 34l26 15v5L6 39z', tint(c, -.3)) + P('M32 49l26-15v5L32 54z', tint(c, -.45)) + P('M22 32l10-6 10 6-10 6z', '#33353b') + P('M22 32v-4l10-6 10 6v4', '#4a4f58') + L('M14 34l7 4M44 40l6-4M36 24l5 2', '#f0c545', 2.500) + C(20, 39, 2, '#eee') + C(47, 32, 2, '#f0c545'),
  plug: (c, d) => P('M20 8h24v22H20z', d) + L('M27 9v20M32 9v20M37 9v20', INK) + P('M14 28h36v18l-6 6H20l-6-6z', c) + F('M18 32h28v4H18z', tint(c, .35)) + P('M26 52h12v7H26z', tint(c, .2)),
  pc: (c, d) => P('M8 12h48v34H8z', c) + P('M13 17h38v24H13z', d) + L('M18 24h14M18 30h22M18 36h9', '#fff') + P('M24 46h16l3 9H21z', tint(c, -.2)) + F('M50 13h5v32h-5z', tint(c, -.15)),
  server: (c, d) => `<g transform="translate(0 1)">` + box(34, 60, 22, 26, 36, c) + [0, 10, 20].map(y => P(`M15 ${26 + y}l15 8v5l-15-8z`, tint(c, -.5)) + L(`M18 ${30 + y}l3 1.600`, d, 3) + L(`M24 ${33 + y}l3 1.600`, d, 3)).join('') + L('M40 29v23M46 26v23', d, 2.500) + '</g>',
  crystal: (c, d) => P('M14 50l-5-18 7-11 8 9 1 20z', d) + P('M40 52l2-24 8-8 7 13-6 18z', d) + P('M22 56l-3-32L31 6l12 17-3 33z', c) + F('M31 6l12 17-3 33-9 0z', tint(c, -.18)) + L('M19 24l12 3 12-4M31 27v29', INK, 1.500) + L('M24 23l6-10', tint(c, .8), 2.500),
  gem: c => P('M8 26l12-14h24l12 14-24 30z', c) + F('M22 26h20L32 56z', tint(c, .35)) + F('M42 26h14L32 56z', tint(c, -.18)) + L('M8 26h48M20 12l2 14 10 30 10-30 2-14M22 26l10-14 10 14', INK, 1.600),
  trigon: c => P('M32 8l26 44H6z', c) + P('M32 24l12 20H20z', tint(c, -.5)) + F('M32 8l26 44H48L32 24z', tint(c, -.2)) + L('M14 46l16-29', tint(c, .7)),
  pile: c => P('M5 50q4-10 12-14 4-14 15-18 10 4 14 17 9 4 13 15-27 8-54 0z', c) + F('M32 18q10 4 14 17 9 4 13 15-12 4-22 4 6-18-5-36z', tint(c, -.2)) + [[22, 40], [30, 30], [38, 43], [27, 47], [15, 46], [47, 46]].map(p => C(p[0], p[1], 2.400, tint(c, .4), 0)).join('') + C(10, 53, 3, c) + C(54, 54, 2.500, c),
  drop: c => P('M32 5Q52 30 52 41a20 19 0 0 1-40 0Q12 30 32 5z', c) + F('M32 5Q52 30 52 41a20 19 0 0 1-20 19q13-12 9-29-2-10-9-26z', tint(c, -.2)) + L('M19 41q0 8 7 12', tint(c, .7), 4),
  cloud: c => P('M16 50a11 11 0 0 1-2-22 14 14 0 0 1 26-7 12 12 0 0 1 12 12 9 9 0 0 1-2 17z', c) + F('M40 21a12 12 0 0 1 12 12 9 9 0 0 1-2 17H30q18-6 10-29z', tint(c, -.16)) + L('M20 30q2-7 9-8', tint(c, .75), 3.500) + C(12, 13, 4, c) + C(52, 12, 5, c),
  can: (c, d) => P('M16 18l6-8h20l8 8v36q0 4-4 4H20q-4 0-4-4z', c) + F('M40 11l3-1 7 8v36q0 4-4 4h-6z', tint(c, -.22)) + P('M22 10h12v7H22z', d) + P('M20 27h26v18H20z', d) + L('M24 40l18-9', tint(d, -.35), 3) + P('M40 6h7v6h-7z', INK),
  tank: (c, d) => P('M18 22a14 12 0 0 1 28 0v32q0 4-4 4H22q-4 0-4-4z', c) + F('M38 12q8 3 8 10v32q0 4-4 4h-6z', tint(c, -.22)) + P('M18 32h28v10H18z', d) + P('M27 4h10v7H27z', '#77828f') + L('M23 23q1-5 5-7', tint(c, .75), 3),
  tire: c => EL(32, 45, 24, 12, c) + P('M8 34v11a24 12 0 0 0 48 0V34z', c) + EL(32, 33, 24, 12, tint(c, .22)) + EL(32, 33, 11, 5.500, INK) + L('M12 44l3 5M21 49l2 5M32 51v6M43 49l-2 5M52 44l-3 5', tint(c, .4)),
  cube: (c, d) => box(32, 58, 28, 28, 26, c) + P('M32 45l-7 5-6-11 7-4z', d) + P('M32 45l7 5 6-11-7-4z', tint(d, -.2)) + P('M22 20l10-5 10 5-10 5z', d),
  fabric: c => P('M8 22q12-10 24-2t24-2v28q-12 8-24 1T8 50z', c) + F('M44 20q6 1 12-2v28q-6 4-12 4z', tint(c, -.2)) + L('M8 32q12-9 24-2t24-1M8 41q12-9 24-2t24-1M20 17v29M32 20v27M44 21v29', tint(c, .4), 1.600),
  casing: c => box(32, 58, 27, 27, 24, c) + P('M20 23l12-6 12 6-12 6z', tint(c, -.55)) + C(16, 42, 2.500, INK) + C(26, 47, 2.500, INK) + L('M40 47l9-4.500', INK),
  fins: (c, d) => P('M8 46l24 12 24-12v-6L32 28 8 40z', d) + [0, 1, 2, 3, 4].map(i => P(`M${10 + i * 7} ${40 + i * 3}V${18 + i * 3}l16-8v22z`, tint(c, i % 2 ? .1 : -.08))).join(''),
  fan: (c, d) => box(32, 60, 28, 28, 28, d) + EL(32, 20, 16, 8, tint(d, -.4)) + F('M32 20q-10-8-13-1 4 5 13 1 9 6 13 1-4-7-13-1z', c) + F('M32 20q4-8-2-7-8 1 2 7-4 8 2 7 8-1-2-7z', c) + L('M14 38v10M20 41v10M44 41v10M50 38v10', c, 3),
  osc: (c, d) => box(32, 60, 26, 26, 8, d) + P('M20 44l2-26 10-10 10 10 2 26-12 5z', c) + F('M32 8l10 10 2 26-12 5z', tint(c, -.18)) + L('M16 40q16 9 32 0M17 30q15 8 30 0', INK, 5) + L('M16 40q16 9 32 0M17 30q15 8 30 0', '#f0c545', 2.500),
  radio: (c, d) => box(30, 58, 26, 22, 20, c) + L('M44 26V8', INK, 5) + L('M44 26V8', d, 2) + C(44, 7, 3.500, d) + L('M52 4q4 5 0 10M36 4q-4 5 0 10', d, 2.500) + P('M15 38l9 4.500v6l-9-4.500z', '#4a4f58') + L('M35 50l12-6M35 44l12-6', d, 2.500),
  battery: (c, d) => cyl(32, 52, 17, 6, 34, c) + P('M15 25a17 6 0 0 0 34 0v7a17 6 0 0 1-34 0z', d) + cyl(32, 17, 6, 2.500, 6, '#c7ccd2') + P('M34 36l-9 10h6l-2 8 9-11h-6z', '#fff'),
  fuelrod: (c, d) => [[-13, 3], [0, 0], [13, 3]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + P('M27 10h10v44H27z', c) + F('M33 11h3v42h-3z', tint(c, -.25)) + L('M29.500 15v30', tint(c, .65), 1.800) + '</g>').join('') + P('M9 8h46v9H9zM9 46h46v11H9z', d) + L('M14 51h36', tint(d, .4)),
  cell: (c, d) => cyl(32, 56, 16, 5, 9, d) + cyl(32, 45, 13, 4, 28, c) + L('M24 25v18', tint(c, .75), 4) + cyl(32, 18, 16, 5, 8, d),
  barrel: (c, d) => cyl(32, 55, 19, 6, 40, c, d) + L('M13 28a19 6 0 0 0 38 0M13 44a19 6 0 0 0 38 0', INK) + C(32, 41, 8, INK) + F('M32 41l-4-6h8zM32 41l6 1-3 6zM32 41l-6 1 3 6z', c),
  orb: (c, d) => C(32, 32, 21, c) + F('M40 13a21 21 0 0 1-14 39 24 24 0 0 0 14-39z', tint(c, -.25)) + C(32, 32, 8, d) + `<ellipse cx="32" cy="32" rx="29" ry="9" fill="none" stroke="${INK}" stroke-width="6" transform="rotate(-24 32 32)"/><ellipse cx="32" cy="32" rx="29" ry="9" fill="none" stroke="${d}" stroke-width="3" transform="rotate(-24 32 32)"/>` + L('M18 24q3-6 8-8', tint(c, .6), 3),
  rocket: (c, d) => P('M22 40l-10 12 12-2zM42 40l10 12-12-2z', d) + P('M32 4q14 14 10 44H22Q18 18 32 4z', c) + F('M32 4q14 14 10 44h-8Q40 24 32 4z', tint(c, -.18)) + C(32, 26, 5.500, d) + P('M26 48h12l-6 13z', '#f59331'),
  bomb: c => C(32, 37, 21, '#4a4f58') + P('M12 31h40v12H12z', c) + P('M26 9h12v9H26z', '#77828f') + C(32, 37, 5, '#fff') + L('M19 26q4-6 10-7', '#a9b0ba', 3),
  ammo: c => [[-14, 4], [0, 0], [14, 4]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + P('M26 28q0-14 6-20 6 6 6 20z', c) + P('M26 28h12v26H26z', '#d9b25a') + L('M29 32v16', '#f7e5b0') + '</g>').join(''),
  filter: (c, d) => cyl(32, 54, 21, 7, 30, c) + P('M11 36a21 7 0 0 0 42 0v9a21 7 0 0 1-42 0z', d) + EL(32, 24, 13, 4, INK) + L('M24 24h16M27 21.500h10M27 26.500h10', '#a9b0ba', 1.500),
  drill: (c, d) => P('M22 32h20l-10 27z', '#a9b0ba') + L('M25 39l13-3M27 46l9-3', INK) + P('M16 12h32v20H16z', c) + F('M40 13h7v18h-7z', tint(c, -.25)) + P('M8 16h8v10H8zM48 16h8v10h-8z', d) + P('M26 5h12v7H26z', d),
  log: c => P('M14 20l28-10 10 16-28 14z', c) + F('M20 30l28-12 4 8-28 14z', tint(c, -.25)) + EL(19, 30, 8, 10.500, tint(c, .5)) + EL(19, 30, 4, 5.500, tint(c, .2), 0) + P('M24 44l24-9 8 12-24 11z', c) + EL(28, 51, 6, 7.500, tint(c, .5)),
  leaf: c => P('M10 54Q6 14 54 10 54 52 16 50z', c) + F('M54 10Q54 52 16 50z', tint(c, -.2)) + L('M10 56L44 20M24 41V28M32 33V22M24 41h14M32 33h12', tint(c, -.5)),
  bone: c => P('M16 40a8 8 0 1 0 6 8l24-22a8 8 0 1 0-2-10 8 8 0 0 0-4 4z', tint(c, .4)) + C(42, 44, 10, c) + C(39, 42, 2, INK, 0) + C(46, 42, 2, INK, 0),
  slug: c => P('M6 50q0-10 12-11 4-19 18-19t16 15q8 3 6 15z', c) + F('M36 20q14 0 16 15 8 3 6 15H42q6-16-6-30z', tint(c, -.2)) + L('M14 40l-5-10M20 38l-2-11', INK) + [[28, 30], [38, 28], [44, 38], [33, 40]].map(p => C(p[0], p[1], 3, tint(c, .65), 0)).join(''),
  power: () => P('M36 4L12 36h15l-5 24 28-35H33z', '#ffd23f') + F('M36 4l-3 21h17L22 60l9-29H18z', '#f5a524') + P('M36 4L12 36h15l-5 24 28-35H33z'),
};
const itemSvg = id => { const m = id === 'Power' ? [0, 0, 'power'] : META[id]; return SHAPE[m[2]](m[3], m[4] || m[3] && tint(m[3], -.25)); };

// ---- Bâtiments (repère 96 × 96) ----
const OR = '#f59331', GR = '#5d6470', LG = '#c9cdd1', DK = '#3a3d44';
const slot = (x, y) => P(`M${x} ${y}l11 5.700v11l-11-5.700z`, DK); // trappe sur la face gauche
const stack = (x, y, h, c = LG) => cyl(x, y, 6, 2.500, h, c) + L(`M${x - 6} ${y - h + 6}a6 2.500 0 0 0 12 0`, OR, 3);
const DRAW = {
  SmelterMk1: () => stack(66, 40, 26) + box(48, 88, 36, 36, 34, OR) + P('M24 60l14 7v13l-14-7z', DK) + F('M26.500 66l9 4.500v6l-9-4.500z', '#ffd23f') + box(48, 47, 20, 20, 8, GR) + L('M56 74l18-9M56 66l18-9', DK, 3),
  FoundryMk1: () => stack(74, 40, 24) + stack(60, 34, 24) + box(48, 90, 42, 42, 28, GR) + cyl(34, 50, 13, 6, 18, OR, '#ffd23f') + cyl(60, 54, 13, 6, 18, OR, '#ffb02e') + slot(18, 66) + slot(32, 73),
  ConstructorMk1: () => box(48, 90, 40, 40, 14, GR) + box(62, 70, 14, 34, 32, OR) + box(48, 74, 22, 30, 10, LG) + P('M26 34h9v24h-9z', LG) + P('M21 56h19v7H21z', DK) + box(56, 44, 22, 38, 10, OR) + slot(20, 72),
  AssemblerMk1: () => box(48, 90, 42, 42, 13, GR) + box(74, 66, 10, 14, 24, OR) + box(48, 74, 28, 28, 6, LG) + L('M70 38L52 28 44 50', INK, 11) + L('M70 38L52 28 44 50', OR, 7) + C(52, 28, 5, LG) + P('M39 49h10l-2 9h-6z', DK) + box(26, 62, 9, 12, 26, OR) + L('M24 34l12-8 2 18', INK, 9) + L('M24 34l12-8 2 18', LG, 5) + slot(16, 71) + slot(32, 79),
  ManufacturerMk1: () => box(48, 92, 44, 44, 18, GR) + box(52, 74, 34, 34, 26, OR) + box(52, 48, 24, 24, 12, LG) + P('M58 66l18-9v-9l-18 9z', '#7fd6f0') + [0, 9, 18, 27].map(i => P(`M${13 + i} ${64 + i * .5}l6 3v10l-6-3z`, DK)).join('') + stack(78, 40, 16) + L('M30 54l14 7', DK, 4),
  OilRefinery: () => box(48, 92, 42, 42, 9, GR) + cyl(66, 76, 12, 5, 58, LG) + L('M54 40a12 5 0 0 0 24 0M54 56a12 5 0 0 0 24 0', OR, 4) + cyl(33, 80, 16, 7, 28, OR) + L('M33 52V34q0-6 6-6h16', INK, 9) + L('M33 52V34q0-6 6-6h16', LG, 5) + stack(48, 88, 20, GR) + F('M66 12q-5-6 0-10 1 4 4 5 2 5-4 5z', '#ff8a24'),
  Packager: () => box(48, 90, 40, 40, 12, GR) + box(58, 72, 26, 32, 28, OR) + P('M34 42l16 8v20l-16-8z', '#7fd6f0') + `<g transform="translate(6 46) scale(.42)">${SHAPE.can('#f08a24', '#33353b')}</g>` + `<g transform="translate(26 56) scale(.42)">${SHAPE.can('#5fb4ea', '#fff')}</g>`,
  Blender: () => box(48, 92, 44, 44, 9, GR) + cyl(48, 78, 27, 12, 30, OR, '#6db9e8') + P('M34 47q14-9 28 0-14 7-28 0z', '#a9dcf5') + L('M48 46V20', INK, 8) + L('M48 46V20', LG, 4) + box(48, 24, 14, 14, 8, GR) + L('M75 60h10v18', INK, 8) + L('M75 60h10v18', LG, 4) + L('M22 66a27 12 0 0 0 52 0', LG, 3),
  HadronCollider: () => box(48, 94, 44, 44, 6, GR) + EL(48, 58, 42, 24, OR) + EL(48, 54, 42, 24, tint(OR, .25)) + EL(48, 54, 26, 13, DK) + EL(48, 56, 20, 9, '#8d5cf0', 0) + EL(48, 56, 10, 4, '#e9d9ff', 0) + [[10, 50], [86, 50], [48, 76], [48, 30]].map(([x, y]) => box(x, y + 10, 10, 10, 14, LG)).join(''),
  Converter: () => box(48, 92, 42, 42, 12, GR) + L('M22 72Q18 34 44 20M74 72Q80 34 52 20', INK, 11) + L('M22 72Q18 34 44 20M74 72Q80 34 52 20', OR, 7) + C(48, 50, 17, '#7a3fc0') + C(48, 50, 9, '#e58cf5', 0) + L('M36 44q3-6 9-8', '#d9b8ff', 3) + box(48, 26, 10, 10, 10, LG),
  QuantumEncoder: () => box(48, 92, 44, 44, 14, DK) + box(48, 76, 30, 30, 8, LG) + `<ellipse cx="48" cy="42" rx="32" ry="30" fill="none" stroke="${INK}" stroke-width="13"/><ellipse cx="48" cy="42" rx="32" ry="30" fill="none" stroke="${OR}" stroke-width="9"/>` + EL(48, 42, 21, 20, '#1f3440') + C(48, 42, 10, '#7df0e4', 0) + L('M34 42q14-14 28 0-14 14-28 0', '#d8fffa', 2),
  GeneratorCoal: () => stack(62, 44, 38) + stack(76, 48, 38) + box(48, 90, 42, 42, 30, GR) + box(36, 54, 18, 18, 14, OR) + P('M20 62l16 8v11l-16-8z', DK) + F('M23 68l10 5v5l-10-5z', '#ff8a24') + L('M56 78l22-11M56 70l22-11', OR, 3),
  GeneratorFuel: () => box(48, 92, 44, 44, 10, GR) + P('M20 50h42a17 17 0 0 1 0 34H20z', OR) + EL(20, 67, 8, 17, LG) + C(20, 67, 5, DK) + L('M34 51v32M44 51v32M54 51v32', INK) + stack(62, 52, 34) + stack(44, 50, 24) + P('M74 60h12v14H74z', DK),
  GeneratorNuclear: () => box(48, 93, 44, 44, 7, GR) + P('M36 84Q46 50 38 14h40Q70 50 82 84q-22 9-46 0z', LG) + F('M66 14h12Q70 50 82 84q-8 4-16 5 6-40 0-75z', tint(LG, -.2)) + EL(58, 14, 20, 6, DK) + P('M10 82V62a14 14 0 0 1 28 0v20q-14 6-28 0z', OR) + C(24, 68, 7, '#ffd23f') + F('M24 68l-3-5h6zM24 68l5 1-2 5zM24 68l-5 1 2 5z', INK) + F('M46 8q10-10 22-3 6 3 0 5-12 3-22-2z', '#fff'),
  GeneratorBiomass_Automated: () => stack(62, 46, 28) + box(48, 88, 36, 36, 32, OR) + P('M22 58l18 9v14l-18-9z', DK) + F('M26 66l5-5 3 9 4-4v10l-12-6z', '#ffb02e') + `<g transform="translate(54 50) scale(.45)">${SHAPE.leaf('#6aa84a')}</g>`,
  MinerMk1: () => box(48, 92, 42, 42, 8, GR) + L('M22 78L44 12M74 78L52 12M32 48h32', INK, 9) + L('M22 78L44 12M74 78L52 12M32 48h32', OR, 5) + box(48, 48, 14, 14, 16, LG) + P('M41 50h14l-7 30z', '#a9b0ba') + L('M43 58l9-3M45 66l6-2', INK) + box(48, 16, 9, 9, 8, GR),
  OilPump: () => box(48, 92, 44, 42, 8, GR) + L('M38 82L50 36 64 82', INK, 10) + L('M38 82L50 36 64 82', LG, 6) + L('M22 34L78 26', INK, 13) + L('M22 34L78 26', OR, 9) + P('M12 26q14-6 16 6 0 10-6 16-12-4-10-22z', OR) + L('M19 46v32', INK, 5) + L('M19 46v32', LG, 2) + C(76, 36, 11, DK) + C(76, 36, 4, OR) + C(50, 32, 5, LG),
  WaterPump: () => F('M4 76q22-14 44-2t44-2v14q-22 12-44 4T4 88z', '#5fb4ea') + box(48, 82, 38, 38, 8, GR) + cyl(48, 66, 18, 8, 26, OR) + box(48, 42, 16, 16, 14, LG) + L('M66 54h14v20', INK, 9) + L('M66 54h14v20', LG, 5) + L('M8 84q8-5 16 0M70 88q8-5 16 0', '#d5f0ff', 3),
  FrackingExtractor: () => box(48, 92, 40, 40, 8, GR) + cyl(48, 74, 20, 9, 24, OR) + cyl(48, 52, 11, 5, 26, LG) + L('M37 40a11 5 0 0 0 22 0', OR, 4) + F('M48 22q-14-6-8-14 8 2 8-4 10 2 9 10 2 6-9 8z', '#e4ebf1'),
  ResourceSink: () => box(48, 92, 40, 40, 44, OR) + P('M20 48l20 10v18L20 66z', DK) + L('M24 54l12 6M24 60l12 6', '#e05ad0', 4) + P('M54 66l22-11v-12l-22 11z', '#fff') + L('M59 60l4 1 9-8', '#4a9a3c', 4) + box(48, 48, 22, 22, 10, GR) + EL(48, 28, 13, 6, INK),
  StorageContainerMk1: () => box(48, 88, 42, 42, 40, LG) + L('M20 38v38M29 43v38M38 47v38M58 80V44M67 76V40M76 71V35', tint(LG, -.4), 3) + P('M48 60l37-19v8L48 68zM48 60L11.500 41v8L48 68z', OR),
  Belt: () => P('M6 52L62 24l28 14-56 28z', LG) + P('M6 52v12l28 14V66zM34 66v12l56-28V38z', DK) + F('M20 52l8-4 14 7-8 4zM42 41l8-4 14 7-8 4zM62 31l6-3 14 7-6 3z', OR),
  train: () => P('M10 28h34v40H10z', OR) + P('M44 34h14v34H44z', tint(OR, -.2)) + P('M18 34h16v14H18z', '#7fd6f0') + P('M62 40h28v28H62z', LG) + L('M69 46v16M76 46v16M83 46v16', DK, 3) + P('M6 68h84v6H6z', DK) + [20, 38, 70, 84].map(x => C(x, 78, 6, DK)).join('') + L('M4 86h88', DK, 3),
  truck: () => DRAW.Truck(),
  tractor: () => P('M34 34h50v28H34z', OR) + P('M12 44h26v22H12z', tint(OR, -.15)) + P('M34 20h22v26H34z', '#7fd6f0') + P('M10 62h76v7H10z', DK) + C(24, 74, 10, DK) + C(24, 74, 4, LG) + C(68, 72, 13, DK) + C(68, 72, 5, LG),
  drone: () => L('M22 30L74 30', DK, 5) + EL(22, 27, 17, 5, LG) + EL(74, 27, 17, 5, LG) + P('M34 26h28l6 14-8 12H36l-8-12z', OR) + C(48, 38, 6, '#7fd6f0') + L('M38 52v8M58 52v8', DK, 3) + P('M32 60h32v18H32z', LG) + F('M32 66h32v5H32z', OR),
  Truck: () => P('M8 30h50v40H8z', OR) + F('M44 31h13v38H44z', tint(OR, -.2)) + P('M58 42h18l12 14v14H58z', LG) + P('M64 47h11l8 10H64z', '#7fd6f0') + P('M6 68h84v7H6z', DK) + C(24, 78, 9, DK) + C(24, 78, 4, LG) + C(74, 78, 9, DK) + C(74, 78, 4, LG) + L('M18 40h24M18 50h24', '#fff', 4),
};
DRAW.MinerMk2 = DRAW.MinerMk3 = DRAW.MinerMk1; DRAW.FrackingSmasher = DRAW.FrackingExtractor;

// Images personnelles importées par le joueur (IndexedDB) : elles remplacent les dessins.
const PICS = {};
const icon = id => PICS[id] ? `<img class="ic" src="${PICS[id]}" alt="">` : `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const mach = id => PICS['m:' + id] ? `<img class="ic" src="${PICS['m:' + id]}" alt="">` : `<svg class="ic" viewBox="0 0 96 96" aria-hidden="true"><use href="#m-${id}"/></svg>`;
const symbols = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${[...Object.keys(META), 'Power'].map(i => `<symbol id="i-${i}" viewBox="0 0 64 64">${itemSvg(i)}</symbol>`).join('')}${Object.keys(DRAW).map(i => `<symbol id="m-${i}" viewBox="0 0 96 96">${DRAW[i]()}</symbol>`).join('')}</svg>`;
