// La police attend son tour : lente ou absente, elle ne retarde plus l'ouverture.
document.getElementById('webfont')?.setAttribute('media', 'all');
// Clavier et lecteurs d'écran : une fenêtre ouverte garde le focus, le rend en se fermant, et un bouton redessiné le retrouve.
(() => {
  const $ = s => document.querySelector(s), sheet = $('#sheet'), hello = $('#hello'), back = [...document.querySelectorAll('#build, .page, #nav, #glob')];
  sheet.tabIndex = hello.tabIndex = -1; sheet.setAttribute('aria-label', ''); let last = null, from = null, was = false;
  // Repère d'un bouton : ce qu'il fait, pas l'élément lui-même, puisque les écrans se redessinent.
  const ref = e => e && e !== document.body && e.matches?.('button, [role=button], select, a, [tabindex="0"]') ? { e, tag: e.tagName, id: e.id, d: JSON.stringify({ ...e.dataset }) } : null;
  const find = (r, root) => !r ? null : r.e.isConnected && root.contains(r.e) ? r.e : r.id ? root.querySelector('#' + CSS.escape(r.id)) : [...root.querySelectorAll(r.tag)].find(e => JSON.stringify({ ...e.dataset }) === r.d);
  const go = e => { if (!e || !e.getClientRects().length) return false; e.focus({ preventScroll: true }); return document.activeElement === e; };
  const root = () => !sheet.hidden ? sheet : !hello.hidden ? hello : document.body;
  const away = () => { const a = document.activeElement; return !a || a === document.body || !a.getClientRects().length || !root().contains(a); };
  // À chaque changement : le fond est hors d'atteinte tant qu'une fenêtre est ouverte, puis le focus est remis à sa place.
  function sync() {
    const on = !sheet.hidden, up = on || !hello.hidden; back.forEach(e => { if (e.inert !== up) e.inert = up; });
    if (on) { const h = sheet.querySelector('h2')?.textContent || ''; if (sheet.getAttribute('aria-label') !== h) sheet.setAttribute('aria-label', h); }
    if (on && !was) from = last && !sheet.contains(last.e) ? last : from; const closed = was && !on; was = on;
    if (!$('#tour').hidden || !away()) return; const r = root();
    if (closed) { if (go(find(from, r))) { from = null; return; } from = null; } if (last && (r !== document.body || !last.e.isConnected) && go(find(last, r))) return; if (r !== document.body) go(r);
  }
  document.addEventListener('focusin', e => { const r = ref(e.target); if (r) last = r; });
  new MutationObserver(sync).observe(sheet, { attributes: true, attributeFilter: ['hidden'], childList: true }); new MutationObserver(sync).observe(hello, { attributes: true, attributeFilter: ['hidden'], childList: true });
  for (const t of ['click', 'change', 'keydown']) document.addEventListener(t, () => setTimeout(() => { if (away()) sync(); }));
  // Clavier de l'écran ouvert : la page rétrécit, le champ qu'on remplit reste visible.
  let tall = innerHeight; addEventListener('resize', () => { const a = document.activeElement, less = innerHeight < tall - 100; tall = innerHeight; if (less && a?.matches('input:not([type=range]), textarea')) requestAnimationFrame(() => a.scrollIntoView({ block: 'center' })); });
  sync();
})();
