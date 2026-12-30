// Langues. Le français du code sert de clé ; les fichiers js/lang-xx.js donnent les autres, avec aussi les noms du jeu (clés anglaises).
// Pour ajouter une langue : un fichier de plus et une entrée ici. Une phrase absente s'affiche en anglais.
const LANGS = {
  fr: { label: 'Français', loc: 'fr-CA', dict: FR }, en: { label: 'English', loc: 'en-US', dict: EN }, es: { label: 'Español', loc: 'es', dict: ES }, pt: { label: 'Português', loc: 'pt-BR', dict: PT },
  de: { label: 'Deutsch', loc: 'de-DE', dict: DE }, ru: { label: 'Русский', loc: 'ru-RU', dict: RU }, zh: { label: '简体中文', loc: 'zh-CN', dict: ZH },
};
let LANG = 'fr';
const look = k => { const d = LANGS[LANG].dict; return k in d ? d[k] : LANG !== 'fr' && k in EN ? EN[k] : k; };
const _ = (s, ...v) => { let n = 0; return look(s.join('{}')).replace(/\{(\d*)\}/g, (m, k) => v[k === '' ? n++ : +k]); };
const tr = s => look(s);
const local2 = (en, fr) => LANG === 'fr' ? fr : LANG === 'en' ? en : LANGS[LANG].dict[en] ?? en; // nom du jeu
const myLang = () => { for (const l of navigator.languages || [navigator.language]) { const k = String(l).slice(0, 2).toLowerCase(); if (LANGS[k]) return k; } return 'en'; };
const langOpts = () => Object.entries(LANGS).map(([k, l]) => `<option value="${k}"${k === LANG ? ' selected' : ''}>${l.label}</option>`).join('');
