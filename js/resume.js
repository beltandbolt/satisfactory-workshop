// Un rechargement (nouvelle version, onglet mis en veille par l'appareil) ne doit pas se voir : on retient où en est la personne et on s'y remet.
{
const { S, $, A } = App, KEY = 'fw-ou', LIFE = 30 * 60e3, SCR = ['#models', '#progress', '#transport', '#base .bl', '#base .bp', '#codex', '#sheet .bd', '#insp', '#leg', '#mcard', '#hello .hb'];
// Fenêtres qu'on peut rouvrir en rejouant le geste qui les a ouvertes : aucune ne change une usine.
const OPENS = new Set(['calc', 'pw', 'settings', 'coup', 'plans', 'look', 'report', 'issues', 'games', 'keep', 'alts', 'inv', 'f-menu', 'sg', 't-line', 't-phase', 'g-build', 't-pw', 'swap', 'in', 'out', 'h-visit', 'p-share', 'raw', 'wipe', 'man']);
let op = null, was = '', last = '';
// Une fenêtre vient de s'ouvrir ou de changer : quel geste ?
document.addEventListener('click', e => { const b = e.target.closest?.('[data-act]'), id = App.sheetName(); if (!id) op = null; else if (b && OPENS.has(b.dataset.act) && (id !== was || !op)) op = { a: b.dataset.act, d: { ...b.dataset }, id }; was = id; });
const state = () => {
  const E = App.ed, id = App.sheetName(), sc = {}; for (const q of SCR) { const e = $(q); if (e && e.scrollTop) sc[q] = Math.round(e.scrollTop); }
  if (!id) op = null; const f = document.activeElement, inp = id ? [...document.querySelectorAll('#sheet input[id]')].filter(i => i.type !== 'file' && i.value !== i.defaultValue).map(i => [i.id, i.value]) : [];
  return { v: S.view, g: S.game, p: E.P.id, cam: [E.V.x, E.V.y, E.V.s].map(x => Math.round(x * 1e3) / 1e3), w: [innerWidth, innerHeight], sel: E.sel, l: MAN.selL, m: E.P.man ? MAN.keep() : null, op: id ? op || (id === 'calc' ? { a: 'calc', d: {}, id } : id === 'settings' ? { a: 'settings', d: {}, id } : null) : null, inp, sc, map: App.mapAt?.(), cx: App.codexAt?.(), hi: App.helloAt?.() ?? -1, f: f?.id && f.matches('input') ? f.id : '' };
};
const keep = () => { try { const s = JSON.stringify(state()); if (s !== last) { last = s; localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), s })); } else if (Date.now() - stamp > 6e4) { stamp = Date.now(); localStorage.setItem(KEY, JSON.stringify({ t: stamp, s })); } } catch {} }; let stamp = Date.now();
function back(s) {
  if (!s || s.g !== S.game) return; const E = App.ed, same = s.w?.[0] === innerWidth && s.w?.[1] === innerHeight, go = f => { try { f(); } catch {} };
  if (s.hi >= 0 && $('#hello').hidden) return go(() => App.helloAt(s.hi)); if (!$('#hello').hidden) return;
  if (s.v && s.v !== S.view && App.show[s.v]) go(() => App.go(s.v)); if (s.map) go(() => App.mapAt(s.map));
  if (s.p === E.P.id) go(() => { if (s.sel && E.C.N[s.sel]) App.pickNode(s.sel); else if (s.l && E.P.man) { const l = E.P.links.find(l => l.id === s.l); if (l) MAN.pick(l); } if (s.m && E.P.man) MAN.back(s.m); if (same && s.cam) { [E.V.x, E.V.y, E.V.s] = s.cam; E.view(); App.held = true; } });
  if (s.op && s.p === E.P.id && (s.op.a !== 'man' || E.P.man) && $('#tour').hidden) go(() => { s.op.id === 'calc' ? App.setCalc({}) : A[s.op.a](s.op.d, document.createElement('button')); /* le calculateur garde ses réglages : rejouer le modèle qui l'a ouvert les effacerait */ op = s.op; was = App.sheetName(); if (s.op.id !== 'calc') for (const [id, v] of s.inp || []) { const i = document.getElementById(id); if (i && i.value !== v) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } } });
  if (s.cx && $('#tour').hidden) go(() => App.codexAt(s.cx));
  const put = () => { for (const q in s.sc || {}) { const e = $(q); if (e) e.scrollTop = s.sc[q]; } }; put(); setTimeout(put, 250); if (s.f) document.getElementById(s.f)?.focus({ preventScroll: true });
}
App.resume = () => {
  let r = null; try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Date.now() - o.t < LIFE) r = JSON.parse(o.s); } catch {}
  const h = window.claude?.hot; let done = false; const once = d => { if (done) return; done = true; back(r || d?.ou); setInterval(keep, 1500); }; h?.snapshot?.(() => ({ ou: state() }));
  if (r || !h?.ready) once(h?.data); else { h.ready(once); setTimeout(once, 1500); }
  for (const e of ['pagehide', 'beforeunload', 'blur']) addEventListener(e, keep); document.addEventListener('visibilitychange', keep);
};
}
