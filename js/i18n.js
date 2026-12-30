// Langues. Le français du code sert de clé ; les fichiers js/lang-xx.js donnent les autres, avec aussi les noms du jeu (clés anglaises).
// Pour ajouter une langue : un fichier de plus et une entrée ici. Une phrase absente s'affiche en anglais.
const LANGS = {
  fr: { label: 'Français', loc: 'fr-CA', dict: FR }, en: { label: 'English', loc: 'en-US', dict: EN }, es: { label: 'Español', loc: 'es', dict: ES }, pt: { label: 'Português', loc: 'pt-BR', dict: PT },
  de: { label: 'Deutsch', loc: 'de-DE', dict: DE }, ru: { label: 'Русский', loc: 'ru-RU', dict: RU }, zh: { label: '简体中文', loc: 'zh-CN', dict: ZH },
};
let LANG = 'fr';
const look = k => { const d = LANGS[LANG].dict; return k in d ? d[k] : LANG !== 'fr' && k in EN ? EN[k] : k; };
// À la souris, on clique : les phrases sont écrites pour le doigt, le français et l'anglais font la nuance.
const MOUSE = typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches;
const clic = (s, re, end) => s.replace(re, (_m, t, e) => (t === 'T' ? 'C' : 'c') + 'liqu' + e + end);
const byHand_ = s => !MOUSE || !/[Tt](ap|ouch)/.test(s) ? s : LANG === 'en' ? s.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click') : LANG === 'fr' ? clic(clic(clic(s.replace('Touchez-en une', 'Cliquez sur l’une d’elles').replace('Touchez-la', 'Cliquez dessus'),
  /([Tt])ouch(ez) maintenant(?= l’)/g, ' maintenant sur'), /([Tt])ouch(ez|er)(?= (?:une? |la |le |les |l’|ce |«|[A-Z]))/g, ' sur'), /([Tt])ouch(ez|er)\b/g, '') : s;
const _ = (s, ...v) => { let n = 0; return byHand_(look(s.join('{}'))).replace(/\{(\d*)\}/g, (m, k) => v[k === '' ? n++ : +k]); };
const tr = s => look(s);
const local2 = (en, fr) => LANG === 'fr' ? fr : LANG === 'en' ? en : LANGS[LANG].dict[en] ?? en; // nom du jeu
const myLang = () => 'en'; // première ouverture : anglais pour tout le monde ; la langue se change ensuite d’un toucher
const langOpts = () => Object.entries(LANGS).map(([k, l]) => `<option value="${k}"${k === LANG ? ' selected' : ''}>${l.label}</option>`).join('');
