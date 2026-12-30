# Satisfactory Workshop

[English](README.md) · **Français**

Un planificateur d'usines gratuit et non officiel pour Satisfactory, façon éditeur de village. Choisissez une pièce : l'usine entière est calculée, posée et reliée pour vous. Marche sur ordinateur, tablette et téléphone, debout ou couché, en mode clair ou sombre.

[![Ouvrir l'app](docs/ouvrir.svg)](https://beltandbolt.github.io/satisfactory-workshop/)

Gratuit, sans compte, rien à installer. S'ouvre dans n'importe quel navigateur, puis marche hors ligne. Sur téléphone ou tablette, « Ajouter à l'écran d'accueil » la garde comme une app.

**1. Dites ce que vous voulez.** Une pièce et un débit, une centrale ou une phase complète : machines, minerais et courant se calculent à mesure.

![La fenêtre « Nouvelle usine » : 20 ordinateurs par minute](docs/calculator.webp)

**2. L'usine se bâtit seule.** Les mêmes 20 ordinateurs par minute : 123 bâtiments posés et reliés, convoyeurs en gris, et chaque tuyau à la couleur de son fluide, comme dans le jeu.

![Une usine d'ordinateurs, bâtie automatiquement](docs/factory.webp)

**3. Suivez votre partie.** Progression, base, carte et codex.

| | |
|---|---|
| ![Progression de la noix d'or](docs/progress.webp) | ![Ma base](docs/base.webp) |
| ![Carte](docs/map.webp) | ![Codex](docs/codex.webp) |

## Qui a fait ça
Je suis un joueur de Satisfactory, pas une entreprise ni un programmeur. Les idées, la direction et les essais viennent de moi ; le code a été écrit par une IA, Claude, d'Anthropic. Je voulais un planificateur simple et agréable à utiliser, et c'est comme ça que j'ai pu lui donner vie.

C'est gratuit et sans pub. Si quelque chose est faux ou pourrait être plus clair, dites-le-moi dans les [Issues](https://github.com/beltandbolt/satisfactory-workshop/issues).

## Ce que ça fait

**Bâtir**
- **L'usine se bâtit seule** : choisissez une pièce, une centrale électrique ou une phase complète. Entrez un débit et le minerai suit, ou entrez le minerai et le débit suit, jusqu'à 100 % de la carte.
- **Une logistique réaliste** : convoyeurs, tuyaux et foreuses sont toujours les meilleurs que vous avez débloqués. Une ligne trop grosse pour un convoyeur en reçoit plusieurs, jusqu'au nombre de broyeurs et de conteneurs.
- **Éclatée ou groupée** : chaque machine dessinée, même dans une usine de plusieurs milliers, ou une icône par étape avec son nombre.
- **Mode manuel** : cliquez un bâtiment, prenez un séparateur, cliquez où le poser. Les convoyeurs suivent quand on déplace un bâtiment. Une usine automatique se convertit d'un geste.
- **Centrales hybrides** : charbon, carburant, nucléaire et géothermie dans un même plan, dosés selon ce que la carte a encore.
- **Recettes** : celles de base d'office, les alternatives au choix, usine par usine. Ce qui ne s'automatise pas apparaît comme un conteneur rempli à la main.

**Votre partie**
- **Suit votre progression** : cochez phase, jalons et recherches. Les propositions viennent dans un ordre logique, et ce qui est verrouillé reste foncé. Un mode créatif débloque tout.
- **Cinq buts**, de finir la phase en cours jusqu'à la noix d'or : un plan équilibré qui fait toutes les pièces et exploite la planète entière, préparé étape par étape dès la phase 1.
- **Ma base** : toutes vos usines sur un plan, leur état, leurs coupons A.W.E.S.O.M.E. et la part de la planète exploitée. Plusieurs parties, chacune avec ses déblocages et son équipement.
- **Les anciennes usines restent vraies** : quand un meilleur convoyeur, tuyau ou une meilleure foreuse se débloque, une usine terminée garde l'équipement avec lequel elle est bâtie, et son calcul aussi, jusqu'à ce que vous choisissiez de la moderniser.
- **Sauvegarde complète** : toutes vos parties dans un seul fichier lisible, à restaurer ou à transférer sur un autre appareil.

**Le monde**
- **Carte** : filons, petits gisements, points d'apparition des créatures, dangers, objets et carcasses, sur la carte du jeu ou une carte dessinée, avec une vue 3D au choix. Chaque biome a sa fiche.
- **Codex** : environ 1 000 fiches, pour chaque pièce, bâtiment, équipement, créature, jalon, recherche et article de la boutique, avec images, recettes et usages.
- **Transport** : combien de wagons, de camions ou de drones pour un trajet.

**Et aussi** : un tutoriel d'environ 3 minutes sur les vrais boutons, un mode sombre, l'usage hors ligne et 7 langues (anglais, français, espagnol, portugais, allemand, russe, chinois simplifié). L'app s'ouvre en anglais ; la langue se change d'un geste.

## Lancer
Aucune compilation. Servir le dossier (`python3 -m http.server`) et ouvrir la page. Hébergée en HTTPS, l'app s'installe sur l'écran d'accueil et marche hors ligne.

## Code
| Fichiers | Rôle |
|---|---|
| `js/data.js`, `js/items.js`, `js/wiki.js` | Recettes (générées par `tools/build-data.py`), noms et catégories, comparaison avec le wiki |
| `js/solver.js`, `js/power.js` | Meilleure usine par programmation linéaire ; centrales et dosages |
| `js/model.js`, `js/big.js` | Flux, liens automatiques, disposition ; dessin des très grandes usines |
| `js/manual.js`, `js/edit.js` | Mode manuel : branchements, tracés, séparateurs, réseaux de tuyaux, et son éditeur |
| `js/kinds.js`, `js/recipes.js`, `js/alts.js` | Fenêtre « Nouvelle usine », choix des recettes, provenance des alternatives |
| `js/progress.js`, `js/nut.js`, `js/transport.js` | Phases et déblocages, plan de la noix d'or et coupons, trains, camions et drones |
| `js/world.js`, `js/deposits.js`, `js/crash.js`, `js/wild.js` | Filons, gisements et points d'apparition, carcasses, créatures |
| `js/terrain.js`, `js/view3d.js`, `js/map.js` | Relief reconstruit, vue WebGL2, page de la carte |
| `js/codex.js`, `js/codex-data.js`, `js/codex-pics.js` | Codex et ses données (générées par les scripts `tools/build-codex*`) |
| `js/icons.js`, `js/pics.js` | Dessins originaux en SVG, liste des images du jeu |
| `js/i18n.js`, `js/lang-*.js` | Langues. Le français du code sert de clé ; pour en ajouter une, traduire un de ces fichiers et l'inscrire dans `LANGS` |
| `js/app.js`, `js/pages.js`, `js/home.js` | Éditeur et calculateur ; modèles et progression ; accueil, tutoriel et Ma base |
| `js/gear.js`, `js/backup.js` | Équipement de chaque usine, sauvegarde complète et restauration |
| `js/store.js`, `js/resume.js` | Stockage sûr, et écran retrouvé après un rechargement |

## Tests
`for t in tests/*.test.js; do node $t; done` prend environ une minute : solveur, chaque pièce de la demande au plan, convoyeurs et bouts de ligne, mode manuel, très grandes usines, suites d'actions au hasard, courant, noix d'or, codex, langues et fichiers. `node tests/ui.js 1 5` joue des sessions au hasard dans un vrai navigateur (demande Playwright).

Pour comparer toutes les recettes au fichier de données du jeu, lancer `node tests/docs.test.js <dossier du jeu>/CommunityResources/Docs/en-US.json` : les 276 sont identiques à Satisfactory 1.2. Pour comparer les recettes au wiki à la main, télécharger [Template:DocsRecipes.json](https://satisfactory.wiki.gg/wiki/Template:DocsRecipes.json?action=raw) et lancer `node tests/wiki.test.js DocsRecipes.json`.

## Android (Play Store)
`android/` emballe la page dans une app hors ligne, en portrait et en paysage. Elle garde les dessins originaux à la place des images du jeu.

1. Avec Java 17+, Gradle 8.13+ et le SDK Android 36, `cd android && gradle assembleDebug` crée un APK d'essai dans `app/build/outputs/apk/debug/`.
2. Pour le Play Store, créer sa clé et la garder en lieu sûr, hors du dépôt : `keytool -genkeypair -v -keystore cle.jks -alias atelier -keyalg RSA -keysize 4096 -validity 10000`.
3. Créer `android/key.properties` (ignoré par git) avec `storeFile`, `storePassword`, `keyAlias` et `keyPassword`.
4. `gradle bundleRelease` crée `app/build/outputs/bundle/release/app-release.aab`, à déposer dans la Play Console. Augmenter `versionCode` à chaque envoi.

## Images
Pièces, bâtiments, créatures et lieux sont montrés avec de **vraies images de Satisfactory**, © Coffee Stain Studios. Aucune licence de ce projet ne les couvre : elles servent seulement à un outil de fans gratuit.

| Images | Provenance |
|---|---|
| Pièces et bâtiments (`img/`) | [satisfactory.wiki.gg](https://satisfactory.wiki.gg) |
| Créatures, geyser, génératrice géothermique, groupeur prioritaire, statue de la noix d'or | Icônes du jeu, par [Tunefish92/SatisfactoryMapRenderer](https://github.com/Tunefish92/SatisfactoryMapRenderer) |
| Scarabée, pilier de gaz, fleur à spores | Vues des vrais modèles 3D du jeu, même source |
| Logo S rond et icône de l'app | Icône de [satisfactorygame.com](https://www.satisfactorygame.com), dans une app qui se dit toujours non officielle |
| Manta | Capture officielle de la page Steam du jeu |
| Codex (`img/cx/`) | Icônes du jeu, par SatisfactoryMapRenderer, [ErpForFactoryGames](https://github.com/erp-for-factory-games/ErpForFactoryGames) et [SatisFacts](https://github.com/PhysoxNB/SatisFacts) |
| Carte et zones de départ | Carte du jeu et captures officielles, par [Albis0/ficsit_planner](https://github.com/Albis0/ficsit_planner) et [Michaelangel007/satisfactory_cheat_sheet](https://github.com/Michaelangel007/satisfactory_cheat_sheet) |

Encore sans image : le crabe volant et une fenêtre en acier, qui montrent leurs initiales. Dans les Réglages, on peut remplacer les images du jeu par les dessins de l'app. Sans `img/` et `js/pics.js`, elle prend ces dessins d'elle-même.

## Données et crédits
- **Recettes et jalons** : [greeny/SatisfactoryTools](https://github.com/greeny/SatisfactoryTools) (code MIT), vérifiés avec [satisfactory.wiki.gg](https://satisfactory.wiki.gg) (contenu CC BY-NC-SA 4.0). Les carcasses ont été vérifiées avec le même wiki.
- **Positions des ressources** : [rockfactory/satisfactory-logistics](https://github.com/rockfactory/satisfactory-logistics), MIT © 2024 Leonardo Ascione, issues de [Hirashi3630/satisfactory_node_heatmap](https://github.com/Hirashi3630/satisfactory_node_heatmap) (MIT).
- **Petits gisements, points d'apparition et dangers** : lus dans les niveaux du jeu par SatisfactoryMapRenderer (code MIT ; les données sont © Coffee Stain Studios). Les points d'apparition concordent avec Albis0/ficsit_planner. Le contenu des gisements et la place des nids de crabes viennent de sauvegardes publiques (`tools/build-deposits.py`).
- **Codex** : fichier Docs du jeu (Satisfactory 1.2, © Coffee Stain Studios), copie publiée par [satisfactory-factories/application](https://github.com/satisfactory-factories/application). Noms allemands officiels par SatisFacts ; noms chinois de l'équipement par [factoriolab](https://github.com/factoriolab/factoriolab) (MIT). Les autres noms restent en anglais tant que le fichier Docs de la langue n'est pas donné à `tools/build-codex.js` (dans le dossier du jeu : `CommunityResources/Docs`).
- **Attaques et points faibles des créatures** : rédigés pour ce projet, d'après les notes de version officielles, le fichier Docs du jeu et ce sur quoi les joueurs s'accordent. Aucun chiffre de vie ni de dégâts, car les sources se contredisent.
- **Police Android** : Saira Semi Condensed (SIL OFL).

Projet de fan, sans lien avec Coffee Stain Studios. Satisfactory et ses marques leur appartiennent.
