# Atelier FICSIT

Planificateur d'usines Satisfactory pour téléphone, façon éditeur de village : on glisse des icônes sur un terrain, les bâtiments se relient en arbre et les ratios se calculent seuls.

## Lancer
Aucune compilation. Servir le dossier (`python3 -m http.server`) et ouvrir la page. Hébergée en HTTPS, l'app s'installe sur l'écran d'accueil et marche hors ligne.

## Code
- `js/data.js` : recettes 1.0 (généré par `tools/build-data.py` à partir du `data1.0.json` de [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools), code MIT)
- `js/items.js` : noms français, catégories, choix du dessin
- `js/icons.js` : icônes et bâtiments, dessins originaux en SVG
- `js/solver.js` : calcul de l'usine optimale (programmation linéaire)
- `js/model.js` : flux, liens automatiques, ratios, disposition en arbre
- `js/app.js` : interface tactile, sauvegarde

## Tests
`node tests/solver.test.js` et `node tests/model.test.js`

Projet de fan, sans lien avec Coffee Stain Studios. Aucune image du jeu n'est incluse ; chacun peut importer les siennes dans les réglages.
