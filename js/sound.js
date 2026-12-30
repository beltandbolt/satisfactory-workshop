// Son au survol. Chaque matière est calculée une fois, en cinq tirages un peu différents, puis rejouée très bas.
// Un corps dur (partiels d'une petite plaque, jamais justes entre eux) + un grain très fin + un choc sourd.
const SOUND = (() => {
  // f : note du corps ; a : montée (s) ; c : coupure (s) ; m : partiels [rapport, force, durée s] ; g : grain [force, durée s, grains/s, graves coupés Hz, aigus coupés Hz] ; k : choc [force, Hz, durée s]
  // Verre trempé : dur comme un éclat, un peu de givre, et il s'arrête net, sans résonance. Pour essayer une autre matière, ajouter une ligne ici et dans GAIN, puis changer « use ».
  const MIX = {
    trempe: { f: 3450, a: .0013, c: .022, m: [[1, .3, .0062], [1.0045, .1, .007], [1.93, .17, .005], [2.71, .1, .0036]], g: [.4, .012, 6200, 5000, 11000], k: [.2, 420, .0032] },
  };
  const synth = (sr, o) => {
    const n = Math.round(sr * .16), d = new Float32Array(n), T = 6.283185307 / sr, v = () => .93 + Math.random() * .14, f = o.f * v();
    for (const [q, a, t] of o.m) { const w = f * q * (.99 + Math.random() * .02) * T, p = Math.random() * 6.28, amp = a * v(), z = t * v() * sr; if (w > 2.9) continue; for (let i = 0; i < n; i++) d[i] += amp * Math.sin(w * i + p) * Math.exp(-i / z); }
    const [ga, gt, gd, hp, lp] = o.g, r = new Float32Array(n), len = gt * v() * sr; for (let i = 0; i < n; i++) if (Math.random() < gd / sr) r[i] = (Math.random() * 2 - 1) * (.25 + Math.random() ** 3); // des grains épars, pas un souffle
    let l1 = 0, l2 = 0, h1 = 0; const a1 = 1 - Math.exp(-lp * T), a2 = 1 - Math.exp(-hp * T); for (let i = 0; i < n; i++) { l1 += a1 * (r[i] - l1); l2 += a1 * (l1 - l2); h1 += a2 * (l2 - h1); d[i] += ga * 3 * (l2 - h1) * Math.min(1, i / (sr * .003)) * Math.exp(-i / len * 1.6); }
    const [ka, kf, kt] = o.k; for (let i = 0; i < n; i++) d[i] += ka * Math.sin(kf * T * i) * Math.exp(-i / (kt * sr));
    const up = sr * (o.a || .0007), dn = sr * (o.c ? .008 : .03), end = o.c ? Math.min(n, o.c * sr) : n; for (let i = 0; i < n; i++) d[i] *= i >= end ? 0 : Math.min(1, i / up) ** 1.5 * Math.min(1, (end - i) / dn); return d; // jamais de claquement au début ni à la fin
  };
  const bank = new Map(), GAIN = { trempe: 0.0036 };
  // size : surface de la case en pixels. Petite, elle tinte plus haut ; grande, plus bas, comme des morceaux de verre de tailles différentes.
  const play = (c, kind, lv, size = 5000, t = c.currentTime) => {
    if (kind === 'cassette') return felt(c, lv, t);
    const key = kind + c.sampleRate; if (!bank.has(key)) bank.set(key, Array.from({ length: 5 }, () => { const d = synth(c.sampleRate, MIX[kind]), b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d); return b; }));
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = bank.get(key)[Math.floor(Math.random() * 5)]; s.playbackRate.value = Math.max(.8, Math.min(1.24, 1 - .055 * Math.log2(Math.max(200, size) / 5000))) * (.985 + Math.random() * .03); g.gain.value = GAIN[kind] * lv; s.connect(g).connect(c.destination); s.start(t);
  };
  // Le son d'avant, gardé de côté : un petit clic mat, façon bouton de cassette.
  let noise = null; const felt = (c, lv, t) => {
    const k = .9 + Math.random() * .2;
    if (!noise || noise.sampleRate !== c.sampleRate) { const n = Math.round(c.sampleRate * .014); noise = c.createBuffer(1, n, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7); }
    const b = c.createBufferSource(), f = c.createBiquadFilter(), l = c.createBiquadFilter(), g = c.createGain(); b.buffer = noise; b.playbackRate.value = k; f.type = 'bandpass'; f.frequency.value = 950 * k; f.Q.value = .7; l.type = 'lowpass'; l.frequency.value = 2200; g.gain.value = .011 * lv; b.connect(f).connect(l).connect(g).connect(c.destination); b.start(t);
    const o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(210 * k, t); o.frequency.exponentialRampToValueAtTime(110, t + .016); v.gain.setValueAtTime(.005 * lv, t); v.gain.exponentialRampToValueAtTime(.00001, t + .02); o.connect(v).connect(c.destination); o.start(t); o.stop(t + .024);
  };
  return { MIX, GAIN, synth, play, use: 'trempe' };
})();
