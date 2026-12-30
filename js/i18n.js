// Langues. Le français du code sert de clé ; js/lang-en.js donne l'anglais. Pour ajouter une langue : un fichier de plus et une entrée ici.
const LANGS = { fr: { label: 'Français', short: 'FR', loc: 'fr-CA', dict: FR }, en: { label: 'English', short: 'EN', loc: 'en-US', dict: EN } };
let LANG = 'fr';
const look = k => { const d = LANGS[LANG].dict; return d && k in d ? d[k] : k; };
const _ = (s, ...v) => { let n = 0; return look(s.join('{}')).replace(/\{(\d*)\}/g, (m, k) => v[k === '' ? n++ : +k]); };
const tr = s => look(s);
