// Sauvegarde sur l'appareil : lecture vérifiée, copie de côté de ce qui est illisible, fusion entre onglets, échec visible.
// Règle : aucune donnée n'est jetée. Ce qui ferait planter l'app est retiré du plan, et l'original est gardé dans ASIDE.
const STORE = (() => {
  const KEY = 'atelier-usine-v1', ASIDE = 'atelier-usine-cote', gkey = id => KEY + '-' + id;
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => typeof v === 'number' && isFinite(v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  let seen = null, frozen = false, lost = 0, fixed = 0, hook = {}; // seen : dernier texte lu ou écrit ; frozen : une sauvegarde illisible n'a pas pu être copiée, on n'écrase rien

  // ---- Copies de côté ----
  const asides = () => { try { const L = JSON.parse(get(ASIDE)); return Array.isArray(L) ? L : []; } catch { return []; } };
  function aside(raw) { const L = asides(); if (L.some(e => e.raw === raw)) return true; try { localStorage.setItem(ASIDE, JSON.stringify([...L, { t: Date.now(), raw }])); return true; } catch { return false; } }

  // ---- Vérification ----
  const known = i => i === 'Power' || Object.hasOwn(ITEMS, i) && Object.hasOwn(META, i);
  const okNode = n => obj(n) && n.id != null && (n.k === 'r' ? Object.hasOwn(RATE, n.r) : ['src', 'out', 'sink'].includes(n.k) ? known(n.item) : Object.hasOwn(LOGI, n.k)); // séparateurs, fusionneurs et jonctions du mode manuel
  // Rend un plan utilisable, sans toucher aux champs inconnus. null : illisible.
  function fixPlan(p) {
    if (!obj(p) || !Array.isArray(p.nodes)) return null;
    p = structuredClone(p); if (typeof p.id !== 'string' || !p.id) p.id = uid(); if (typeof p.name !== 'string') p.name = tr('Nouvelle usine'); if (!num(p.t)) p.t = +p.t || 0;
    p.nodes = p.nodes.filter(okNode); p.links = (Array.isArray(p.links) ? p.links : []).filter(l => obj(l) && (l.i == null || l.i === '*' || known(l.i)) && (l.pts == null || Array.isArray(l.pts))); if (p.rt != null && !Array.isArray(p.rt)) delete p.rt; if (p.gear && !(BELTS[p.gear.belt] && PIPES[p.gear.pipe] && [1, 2, 3].includes(p.gear.mk))) delete p.gear;
    const ren = {}; p.nodes.forEach(n => { if (n.id in {}) n.id = ren['_' + n.id] = 'x' + n.id; if (!num(n.x)) n.x = +n.x || 0; if (!num(n.y)) n.y = +n.y || 0; if (n.k === 'r') { if (!(n.n > 0)) n.n = 1; if (!(n.c > 0)) n.c = 100; } if (n.via != null || n.rt != null) fixVia(n); });
    p.links.forEach(l => { for (const s of ['a', 'b']) l[s] = ren['_' + l[s]] || l[s]; }); if (p.ph != null && !PHASES[p.ph]) delete p.ph;
    try { const q = structuredClone(p); compute(q); if (!q.eq && !q.rt && !q.man && q.links.length) tidy(q); return p; } catch { return null; }
  }
  // Les liens vers une machine absente et l'ordre des clés ne comptent pas comme une réparation.
  function fixPlans(L) { const o = []; for (const p of L) { if (p == null) continue; const q = fixPlan(p); if (!q) lost++; else if (!same(p, q) && (p.nodes.length !== q.nodes.length || Array.isArray(p.links) && p.links.length !== q.links.length)) fixed++; else { o.push(q); continue; } if (!aside(JSON.stringify(p))) frozen = true; if (q) o.push(q); } return o; }
  // Même forme que l'état de départ : une liste reste une liste, un nombre reste un nombre.
  function shape(o, d) { if (!obj(o)) return {}; const r = { ...o }; for (const k in d) if (k in r && (Array.isArray(d[k]) ? !Array.isArray(r[k]) : obj(d[k]) ? !obj(r[k]) : typeof d[k] === 'number' && !isFinite(parseFloat(r[k])))) delete r[k]; return r; }
  function fixState(o, D) {
    for (const k of ['set', 'calc', 'prog', 'tpl', 'tr', 'map', 'me', 'gone']) if (k in o) o[k] = shape(o[k], D[k]);
    const { prog, calc, tr, me } = o, item = i => known(i) && i !== 'Power';
    if (prog && 'phase' in prog && !PHASES[prog.phase]) delete prog.phase;
    if (calc) { if ('want' in calc && !known(calc.want)) delete calc.want; if (calc.have) calc.have = calc.have.filter(h => Array.isArray(h) && item(h[0])); if (calc.gen && calc.gen !== 'mix' && !Object.hasOwn(RATE, calc.gen)) calc.gen = ''; }
    if (tr && 'item' in tr && !item(tr.item)) delete tr.item;
    if (me) { for (const k of ['own', 'qty']) for (const i in me[k]) if (!item(i)) delete me[k][i]; for (const b in me.inf) if (!Object.hasOwn(MACH, b)) delete me.inf[b]; if (me.base && !(Array.isArray(me.base) && num(me.base[0]) && num(me.base[1]))) me.base = null; }
    if (o.gear && !obj(o.gear)) delete o.gear; if (o.gear?.alts && !Array.isArray(o.gear.alts)) delete o.gear.alts;
    if ('games' in o) { o.games = (Array.isArray(o.games) ? o.games : []).filter(g => obj(g) && g.id != null); if (typeof o.game !== 'string') o.game = 'a'; if (!o.games.some(g => g.id === o.game)) o.games.unshift({ id: o.game, name: '' }); }
    o.plans = fixPlans(o.plans); return o;
  }
  function read(k, D) {
    const raw = get(k); if (raw == null) return null;
    let o = null; try { o = JSON.parse(raw); } catch {} if (obj(o) && Array.isArray(o.plans)) return fixState(o, D);
    if (raw.length > 4) { lost++; if (!aside(raw)) frozen = true; } return null;
  }
  const load = D => { seen = get(KEY); return read(KEY, D); }, stash = (id, D) => { const n = lost + fixed, o = read(gkey(id), D); if (lost + fixed > n) report(); return o; };

  // ---- Deux onglets ouverts ----
  // Usines : la plus récente gagne, une suppression plus récente aussi. Réglages : la valeur changée ailleurs, sauf si on vient de la changer ici.
  const SKIP = { me: ['tour', 'step'] }, PLAIN = ['set', 'prog', 'map', 'me', 'calc', 'tpl', 'tr'];
  function plansIn(S, L) { let ch = false; for (const q of L) { const i = S.plans.findIndex(p => p.id === q.id); if (S.gone[q.id] >= q.t || i < 0 && !q.nodes.length && q.demo || i >= 0 && !(q.t > S.plans[i].t)) continue; if (i < 0) S.plans.push(q); else S.plans[i] = q; ch = true; } return ch; }
  function absorb(S, D, raw) { // vrai si quelque chose a changé
    const from = seen; seen = raw; let o = null, was = {}; try { o = JSON.parse(raw); } catch {} if (!obj(o) || !Array.isArray(o.plans)) return false; try { was = JSON.parse(from) || {}; } catch {}
    const full = structuredClone(o); o = fixState(o, D); let ch = false;
    for (const id in o.gone || {}) if (!(S.gone[id] >= o.gone[id])) { S.gone[id] = o.gone[id]; ch = true; }
    for (const g of o.games || []) { const m = S.games.find(x => x.id === g.id); if (S.gone['g:' + g.id]) continue; if (!m) { S.games.push(g); ch = true; } else if (m.name !== g.name && (was.games || []).find(x => x.id === g.id)?.name === m.name) { m.name = g.name; ch = true; } }
    const G = S.games.filter(g => g.id === S.game || !S.gone['g:' + g.id]); if (G.length !== S.games.length) { S.games = G; ch = true; }
    if (o.game !== S.game) { // l'autre onglet joue une autre partie : on la range avant d'écrire la nôtre, et on reprend ce qu'il a rangé de la nôtre
      if (!S.gone['g:' + o.game]) try { const k = { gear: Object.fromEntries(['belt', 'pipe', 'mk', 'alts'].map(j => [j, full.set?.[j]])) }; for (const j of ['plans', 'cur', ...PLAIN.slice(1)]) k[j] = full[j]; localStorage.setItem(gkey(o.game), JSON.stringify(k)); } catch { frozen = true; }
      const mine = stash(S.game, D); if (mine && plansIn(S, mine.plans)) ch = true;
    } else { if (plansIn(S, o.plans)) ch = true; for (const s of PLAIN) for (const j in o[s] || {}) if (!SKIP[s]?.includes(j) && !same(o[s][j], S[s][j]) && was.game === S.game && same(S[s][j], was[s]?.[j] ?? D[s]?.[j])) { S[s][j] = o[s][j]; ch = true; } }
    const L = S.plans.filter(p => !(S.gone[p.id] >= p.t && S.gone[p.id] > 0)); if (L.length !== S.plans.length) { S.plans = L; ch = true; }
    return ch;
  }
  // Écrit tout l'état. Faux si rien n'a pu être gardé.
  function write(S, D) {
    try { const raw = localStorage.getItem(KEY); if (raw !== seen && raw != null && absorb(S, D, raw)) hook.merged?.(); if (frozen) throw 0; const txt = JSON.stringify({ ...S, plans: S.plans.map(lite) }); localStorage.setItem(KEY, txt); seen = txt; bar('full', false); return true; }
    catch { if (!hook.cloud?.() && S.plans.some(p => p.nodes.length)) bar('full', true); return false; }
  }
  addEventListener('storage', e => { if (e.key === KEY && e.newValue && hook.state) { const { S, D } = hook.state(); if (e.newValue !== seen && absorb(S, D, e.newValue)) hook.merged?.(); } });

  // ---- Bandeau : reste affiché tant qu'on ne le ferme pas ----
  let hush = 0;
  function bar(k, on) {
    let e = document.getElementById('keepbar'); if (!on) { if (e?.dataset.k === k) e.remove(); return; } if (e?.dataset.k === k || k === 'full' && Date.now() - hush < 6e4) return;
    if (!e) { e = document.createElement('div'); e.id = 'keepbar'; e.setAttribute('role', 'alert'); document.body.append(e); } e.dataset.k = k;
    e.innerHTML = `<p>${k === 'full' ? frozen ? _`Rien n’est enregistré : une sauvegarde illisible n’a pas pu être copiée de côté, elle n’est donc pas écrasée. Libérez de l’espace, puis rouvrez l’app.` : _`Rien n’est enregistré : l’espace de cet appareil est plein ou bloqué. Copiez le code de partage avant de fermer.` : _`Une partie de la sauvegarde était illisible. L’original est gardé de côté, dans les Réglages.`}</p><div>${k === 'full' ? `<button data-act="p-share">${_`Code de partage`}</button>` : `<button data-act="st-copy">${_`Copier l’original`}</button>`}<button data-act="st-x">${_`Fermer`}</button></div>`;
  }
  const acts = toast => ({
    'st-x': () => { hush = Date.now(); document.getElementById('keepbar')?.remove(); },
    'st-copy': async () => { try { await navigator.clipboard.writeText(asides().map(e => e.raw).join('\n')); toast(_`Copié`); } catch { toast(_`Copie impossible sur cet appareil`); } },
  });
  const report = () => { if (frozen) bar('full', true); else if (lost || fixed) bar('bad', true); };
  return { load, stash, write, fixState, asides, acts, report, on: h => hook = h, fixPlan, get frozen() { return frozen; } };
})();
