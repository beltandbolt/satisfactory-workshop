# Factory Workshop

[English](README.md) · **Français**

Planificateur d'usines Satisfactory pour tablette (paysage d'abord), téléphone et ordinateur, en 7 langues, façon éditeur de village : on glisse des icônes sur un terrain, les bâtiments se relient en arbre et les ratios se calculent seuls.

## Lancer
Aucune compilation. Servir le dossier (`python3 -m http.server`) et ouvrir la page. Hébergée en HTTPS, l'app s'installe sur l'écran d'accueil et marche hors ligne.

## Code
- `js/data.js` : recettes (généré par `tools/build-data.py` à partir du `data1.0.json` de [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools), code MIT)
- `js/items.js` : noms français, catégories, choix du dessin
- `js/icons.js` : icônes et bâtiments, dessins originaux en SVG
- `js/lang-*.js`, `js/i18n.js` : langues (français, anglais, espagnol, portugais, allemand, russe, chinois simplifié). Le français du code sert de clé ; pour en ajouter une, traduire un de ces fichiers et l'inscrire dans `LANGS`. La langue suit l'appareil, sinon l'anglais
- `js/hover.js` : effet et son au survol de la souris
- `js/solver.js` : calcul de l'usine optimale (programmation linéaire)
- `js/model.js` : flux, liens automatiques, ratios, disposition en arbre
- `js/manual.js`, `js/edit.js` : mode manuel (branchements, tracés, séparateurs, réseaux de tuyaux) et son éditeur
- `js/recipes.js`, `js/alts.js`, `js/crash.js` : choix des recettes, provenance des alternatives, carcasses
- `js/progress.js` : phases, paliers débloqués, prévision de la phase suivante
- `js/transport.js` : trains, camions, tracteurs et drones selon la durée du trajet
- `js/world.js` : filons et objets (généré par `tools/build-map.py`)
- `js/terrain.js` : relief reconstruit depuis l'altitude des points, et biomes ; `js/view3d.js` : vue 3D (WebGL2)
- La carte est vue du dessus par défaut ; le relief en 3D (estimé) est une option de la légende
- `js/app.js` : terrain, inspecteur, calculateur ; `js/pages.js` : modèles, phases, transport ; `js/map.js` : carte ; `js/home.js` : accueil, visite guidée, propositions, Ma base
- `js/codex.js`, `js/codex-data.js` : codex et ses données (générées par `tools/build-codex.js` ; images de `img/cx/` par `tools/build-codex-pics.py`)

## Tests
`for t in tests/*.test.js; do node $t; done` prend une demi-minute environ : solveur, chaque pièce de la demande au plan (`usines`), mode manuel, suites d’actions au hasard (`suite`), phases, codex, langues, fichiers et wiki. `node tests/ui.js 1 5` joue des sessions au hasard dans un vrai navigateur (demande Playwright).

## Crédits
- Recettes et jalons : [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools) (code MIT)
- Positions des ressources : [rockfactory/satisfactory-logistics](https://github.com/rockfactory/satisfactory-logistics), MIT © 2024 Leonardo Ascione, issues de [Hirashi3630/satisfactory_node_heatmap](https://github.com/Hirashi3630/satisfactory_node_heatmap) (MIT)
- Gisements finis, points d'apparition des créatures et dangers : lus dans les niveaux du jeu par [Tunefish92/SatisfactoryMapRenderer](https://github.com/Tunefish92/SatisfactoryMapRenderer) (code MIT ; les données sont © Coffee Stain Studios). Les points d'apparition concordent avec [Albis0/ficsit_planner](https://github.com/Albis0/ficsit_planner). Le contenu des gisements et la place des nids de crabes viennent de sauvegardes publiques (`tools/build-deposits.py`)
- Codex : fichier Docs du jeu (Satisfactory 1.2, © Coffee Stain Studios), copie publiée par [satisfactory-factories/application](https://github.com/satisfactory-factories/application). Noms allemands officiels par [SatisFacts](https://github.com/PhysoxNB/SatisFacts) ; noms chinois de l'équipement par [factoriolab](https://github.com/factoriolab/factoriolab) (MIT). Nombre de baies, noix et champignons : SatisfactoryMapRenderer. Les autres noms restent en anglais tant que le fichier Docs de la langue n'est pas donné à `tools/build-codex.js` (dans le jeu : `CommunityResources/Docs`)

Projet de fan, sans lien avec Coffee Stain Studios. 

Les fichiers de `img/` sont des images de Satisfactory, © Coffee Stain Studios : pièces et bâtiments tirés du wiki, carte du jeu (`map.webp`, `map-2k.webp`) et photos officielles des quatre biomes de départ, la manta (captures de la page Steam du jeu), et, par les deux projets ci-dessus, icônes du jeu pour les créatures (`c_*.webp`), le geyser, la génératrice géothermique, le groupeur prioritaire et la noix d'or. Le scarabée, le pilier de gaz et la fleur à spores n'ont pas d'icône dans le jeu : leurs images sont des vues du vrai modèle 3D du jeu, avec sa texture. `img/cx/` contient les icônes du jeu pour le codex, tirées de SatisfactoryMapRenderer, d'[ErpForFactoryGames](https://github.com/erp-for-factory-games/ErpForFactoryGames) et de SatisFacts. Aucune licence de ce projet ne les couvre. Elles servent seulement à un outil de fans gratuit. Sans `img/` et `js/pics.js`, l'app reprend ses propres dessins, comme la version Android.

## Recettes et wiki

`js/wiki.js` compare les recettes à `Template:DocsRecipes.json` de satisfactory.wiki.gg (contenu CC BY-NC-SA 4.0) et propose les différences. Vérification manuelle : `node tests/wiki.test.js DocsRecipes.json`.

## Android (Play Store)

Le dossier `android/` emballe la page dans une app (hors ligne, portrait et paysage, téléphones, tablettes, Chromebooks).

1. Avec Java 17+, Gradle 8.13+ et le SDK Android 36 : `cd android && gradle assembleDebug` donne un APK d'essai dans `app/build/outputs/apk/debug/`.
2. Pour le Play Store, crée ta clé et garde-la en lieu sûr, hors du dépôt : `keytool -genkeypair -v -keystore cle.jks -alias atelier -keyalg RSA -keysize 4096 -validity 10000`.
3. Crée `android/key.properties` (ignoré par git) : `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.
4. `gradle bundleRelease` donne `app/build/outputs/bundle/release/app-release.aab`, à déposer dans la Play Console. Augmente `versionCode` à chaque envoi.
