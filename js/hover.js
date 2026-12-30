// Souris (ordinateur) : la case survolée réagit, et dans le plan les bâtiments qui y sont connectés, avec un petit clic mat. Rien au toucher.
(() => {
  const { S } = App; let ctx, last = null, at = 0;
  // Un petit « clic » mat, façon bouton de cassette : une bouffée de bruit filtrée et un très court coup sourd. Aucune note tenue.
  const LOUD = [0, .5, 1.1]; let noise = null;
  App.tick = (c = ctx, t = c?.currentTime) => {
    const lv = LOUD[+S.set.snd] || 0; if (!lv || !c || c === ctx && c.state !== 'running') return; const k = .9 + Math.random() * .2;
    if (!noise || noise.sampleRate !== c.sampleRate) { const n = Math.round(c.sampleRate * .014); noise = c.createBuffer(1, n, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7); }
    const b = c.createBufferSource(), f = c.createBiquadFilter(), l = c.createBiquadFilter(), g = c.createGain(); b.buffer = noise; b.playbackRate.value = k; f.type = 'bandpass'; f.frequency.value = 950 * k; f.Q.value = .7; l.type = 'lowpass'; l.frequency.value = 2200; g.gain.value = .011 * lv; b.connect(f).connect(l).connect(g).connect(c.destination); b.start(t);
    const o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(210 * k, t); o.frequency.exponentialRampToValueAtTime(110, t + .016); v.gain.setValueAtTime(.005 * lv, t); v.gain.exponentialRampToValueAtTime(.00001, t + .02); o.connect(v).connect(c.destination); o.start(t); o.stop(t + .024);
  };
  // Les navigateurs n'autorisent le son qu'après un premier clic.
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !S.set.snd) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch {} }, true);
  const near = n => { document.querySelectorAll('.node.nb0').forEach(e => e.classList.remove('nb0')); if (!n) return; const P = S.plans.find(p => p.id === S.cur); for (const l of P?.links || []) { const o = l.a === n ? l.b : l.b === n ? l.a : null; if (o) document.querySelector(`.node[data-node="${o}"]`)?.classList.add('nb0'); } };
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return; const c = e.target.closest?.('.node, button, .uc, a.wk, select'); if (c === last) return; last = c; near(c?.dataset.node);
    if (c && !c.disabled && performance.now() - at > 70) { at = performance.now(); App.tick(); }
  });
})();
