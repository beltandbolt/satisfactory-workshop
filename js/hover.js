// Souris (ordinateur) : la case survolée réagit, ses voisines et ses connexions aussi, avec un léger tintement. Rien au toucher.
(() => {
  const { S } = App; let ctx, last = null, at = 0;
  // Trois partiels inharmoniques très courts : un petit « ting » de métal, à peine audible.
  App.tick = () => {
    if (!S.set.snd || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime, k = .96 + Math.random() * .08;
    for (const [f, g, d] of [[2150, .010, .07], [3480, .006, .05], [5630, .003, .03]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = f * k; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .002); v.gain.exponentialRampToValueAtTime(.00001, t + d); o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + d + .01); }
  };
  // Les navigateurs n'autorisent le son qu'après un premier clic.
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !S.set.snd) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch {} }, true);
  const near = n => { document.querySelectorAll('.node.nb0').forEach(e => e.classList.remove('nb0')); if (!n) return; const P = S.plans.find(p => p.id === S.cur); for (const l of P?.links || []) { const o = l.a === n ? l.b : l.b === n ? l.a : null; if (o) document.querySelector(`.node[data-node="${o}"]`)?.classList.add('nb0'); } };
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return; const c = e.target.closest?.('.node, button, .uc, a.wk, select'); if (c === last) return; last = c; near(c?.dataset.node);
    if (c && !c.disabled && performance.now() - at > 45) { at = performance.now(); App.tick(); }
  });
})();
