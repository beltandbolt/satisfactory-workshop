// Souris (ordinateur) : la case survolée réagit, et dans le plan les bâtiments qui y sont connectés, avec un petit son de verre trempé (sound.js). Rien au toucher.
(() => {
  const { S } = App; let ctx, last = null, at = 0;
  const LOUD = [0, .5, 1.1]; // réglage du joueur : aucun, très léger, léger. Les sons eux-mêmes sont dans sound.js.
  App.tick = (c = ctx, size) => { const lv = LOUD[+S.set.snd] || 0; if (lv && c && (c !== ctx || c.state === 'running')) SOUND.play(c, SOUND.use, lv, size); };
  // Les navigateurs n'autorisent le son qu'après un premier clic.
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !S.set.snd) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch {} }, true);
  const near = n => { document.querySelectorAll('.node.nb0').forEach(e => e.classList.remove('nb0')); if (!n) return; const P = S.plans.find(p => p.id === S.cur); for (const l of P?.links || []) { const o = l.a === n ? l.b : l.b === n ? l.a : null; if (o) document.querySelector(`.node[data-node="${o}"]`)?.classList.add('nb0'); } };
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return; const c = e.target.closest?.('.node, button, .uc, a.wk, select'); if (c === last) return; last = c; near(c?.dataset.node);
    if (c && !c.disabled && performance.now() - at > 70) { at = performance.now(); const r = c.getBoundingClientRect(); App.tick(ctx, r.width * r.height); }
  });
})();
