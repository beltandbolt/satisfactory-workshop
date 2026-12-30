# Atelier FICSIT

Planificateur d'usines Satisfactory pour tablette (paysage d'abord), téléphone et ordinateur, en français et en anglais, façon éditeur de village : on glisse des icônes sur un terrain, les bâtiments se relient en arbre et les ratios se calculent seuls.

## Lancer
Aucune compilation. Servir le dossier (`python3 -m http.server`) et ouvrir la page. Hébergée en HTTPS, l'app s'installe sur l'écran d'accueil et marche hors ligne.

## Code
- `js/data.js` : recettes 1.0 (généré par `tools/build-data.py` à partir du `data1.0.json` de [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools), code MIT)
- `js/items.js` : noms français, catégories, choix du dessin
- `js/icons.js` : icônes et bâtiments, dessins originaux en SVG
- `js/lang-en.js`, `js/i18n.js` : langues. Le français du code sert de clé ; pour en ajouter une, copier `EN`, traduire et l'inscrire dans `LANGS`
- `js/solver.js` : calcul de l'usine optimale (programmation linéaire)
- `js/model.js` : flux, liens automatiques, ratios, disposition en arbre
- `js/progress.js` : phases, paliers débloqués, prévision de la phase suivante
- `js/transport.js` : trains, camions, tracteurs et drones selon la durée du trajet
- `js/world.js` : filons et objets (généré par `tools/build-map.py`)
- `js/terrain.js` : relief reconstruit depuis l'altitude des points, et biomes ; `js/view3d.js` : vue 3D (WebGL2)
- `js/app.js` : terrain, inspecteur, calculateur ; `js/pages.js` : modèles, phases, transport ; `js/map.js` : carte ; `js/home.js` : accueil, visite guidée, propositions, Ma base

## Tests
`node tests/solver.test.js`, `tests/model.test.js`, `tests/plan.test.js` et `tests/lang.test.js`

## Crédits
- Recettes et jalons : [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools) (code MIT)
- Positions des ressources : [rockfactory/satisfactory-logistics](https://github.com/rockfactory/satisfactory-logistics), MIT © 2024 Leonardo Ascione, issues de [Hirashi3630/satisfactory_node_heatmap](https://github.com/Hirashi3630/satisfactory_node_heatmap) (MIT)

Projet de fan, sans lien avec Coffee Stain Studios. Aucune image du jeu n'est incluse ; chacun peut importer les siennes dans les réglages.
