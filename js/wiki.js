// Recettes suivies sur satisfactory.wiki.gg (API publique). Les corrections acceptées sont gardées ici et appliquées avant tout calcul.
// Dans le lien Claude, les sites externes sont bloqués : la vérification échoue sans rien changer.
const WIKI = (() => {
  const KEY = 'atelier-wiki', API = 'https://satisfactory.wiki.gg/api.php?format=json&formatversion=2&origin=*&action=query&prop=revisions&titles=Template:DocsRecipes.json';
  const strip = s => s.replace(/^(BP_ItemDescriptor|BP_EquipmentDescriptor|Desc_|Recipe_)|_C$/g, ''), side = l => Object.fromEntries((l || []).map(e => [strip(e.item), e.amount]));
  const ok = o => Object.keys(o).length && Object.entries(o).every(([i, q]) => ITEMS[i] && q > 0 && q < 1e5), same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(i => Math.abs(a[i] - b[i]) < 1e-6);
  // Ne retient que des changements plausibles sur des recettes connues : le wiki est modifiable par tous.
  const diff = W => { const D = {}; let n = 0; for (const c in W) { const id = strip(c), m = RECIPES[id], x = Array.isArray(W[c]) && (W[c].find(e => e.stable) || W[c][0]); if (!m || !x || !x.producedIn?.length) continue; const i = side(x.ingredients), o = side(x.products), t = +x.duration; if (!ok(i) || !ok(o) || !(t > 0 && t < 2000)) continue; n++; if (t !== m[2] || !same(i, m[5]) || !same(o, m[6])) D[id] = [t, i, o]; } return { D, n }; };
  // Recettes de machine que l'app ne connaît pas : le jeu a grandi. Celles des fêtes, des feux d'artifice et des réacteurs (déchets) sont laissées de côté exprès.
  const more = W => Object.keys(W).filter(c => !RECIPES[strip(c)] && !/^(TempRecipe_|Recipe_Fireworks_)/.test(c)).map(c => Array.isArray(W[c]) && W[c].find(e => e.stable)).filter(x => x && typeof x.name === 'string' && x.producedIn?.length && !x.producedIn.some(m => /Generator/.test(m)) && !x.seasons?.length).map(x => x.name.slice(0, 40)).sort();
  let st = {}; try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') st = o; } catch {}
  for (const id in st.use || {}) { const [t, i, o] = Array.isArray(st.use[id]) ? st.use[id] : []; if (RECIPES[id] && t > 0 && i && o && ok(i) && ok(o)) { RECIPES[id][2] = t; RECIPES[id][5] = i; RECIPES[id][6] = o; } }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const page = async rv => (await (await fetch(API + '&rvprop=' + rv, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout?.(2e4) })).json()).query.pages[0].revisions[0];
  async function check() { const { revid } = await page('ids'); if (revid !== st.rev || !Array.isArray(st.more)) { const r = await page('ids|content&rvslots=main'), W = JSON.parse(r.slots.main.content), { D, n } = diff(W); if (n < 200) throw new Error('wiki'); st.new = D; st.more = more(W); st.n = n; st.rev = r.revid; } st.at = Date.now(); save(); return Object.keys(st.new || {}); }
  const apply = () => { st.use = { ...st.use, ...st.new }; st.new = {}; save(); };
  const fresh = () => { const k = (st.more || []).join(), is = !!k && k !== st.told; st.told = k; save(); return is; }; // une nouveauté ne s'annonce qu'une fois
  return { diff, more, check, apply, fresh, get st() { return st; }, url: n => 'https://satisfactory.wiki.gg/wiki/' + encodeURIComponent(n.replace(/ /g, '_')) };
})();
