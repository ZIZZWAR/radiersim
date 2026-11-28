# Radier Géotech — Dimensionnement & Note de calcul (RPS 2000)

Application web locale multipage de calcul préliminaire des tassements immédiats d’un radier rectangulaire, adaptée aux besoins du bureau d’études marocain. Fonctionnement **100 % hors-ligne** sans dépendance d’exécution ni service distant.

## Lancer et tester localement

Prérequis : **Node.js 22 ou ultérieur** (vérifié sous Node.js v24).

```sh
git clone https://github.com/ZIZZWAR/radier-geotech.git
cd radier-geotech
npm start
```

Ouvrir **http://localhost:3000** dans le navigateur (port personnalisable via `PORT=3100 npm start`).  
Ne pas ouvrir `index.html` directement en `file://`.

## Fonctionnalités principales

### 1. Catalogue géotechnique Maroc & RPS 2000 (v2011)
- **114 fiches de sols** (`data/soils.json`), dont **100 sols marocains** (`ma-001` à `ma-100`) classés selon les sites `S1` à `S5` du **RPS 2000 (v2011)** (`S1`: 16, `S2`: 24, `S3`: 26, `S4`: 16, `S5`: 18).
- Tableau classeur sourcé disponible dans [docs/sols-maroc-100-rps2000.xlsx](docs/sols-maroc-100-rps2000.xlsx).
- Filtrage automatique des sols sur `/soil` selon la classe de site sélectionnée (`S1`..`S5`), tout en conservant le mode personnalisé et la bibliothèque complète `/materials`.

### 2. Parcours utilisateur épuré
| Page | URL | Usage |
| :--- | :--- | :--- |
| Accueil | `/` | Nom du projet et accès rapides aux 6 étapes |
| 1. Étude géotechnique | `/soil` | Classe de site RPS (`S1`..`S5`), choix du sol filtré ou personnalisé |
| 2. Géométrie | `/geometry` | Dimensions `B × L`, maillage à mailles égales (`n_x × n_y`), épaisseur `d`, détails avancés |
| 3. Chargements | `/loads` | Plan agrandi avec **saisie directe sur chaque maille** (passage automatique avec `Entrée`), pression et résultante |
| 4. Calcul analytique | `/calculate` | Vérification des entrées et lancement du calcul |
| 5. Résultats | `/results` | Tassements min/max/différentiel, coupes, cisaillement, courbes de convergence (4 épaisseurs + seuil 90 %) et export PNG |
| 6. Note de calcul | `/report` | Note académique noir & blanc style LaTeX et export PDF |
| Bibliothèque des sols | `/materials` | Recherche, filtrage par famille et sélection directe |

Un bouton de réinitialisation rapide en haut à droite permet de restaurer le projet par défaut (`3 × 3` à mailles égales).

### 3. Note de calcul LaTeX & Export PDF (`/report`)
- Mise en page académique noir, blanc et gris (`@media print` A4).
- Équations en **MathML** numérotées `(1)` à `(15)` (Steinbrenner–Newmark, Gazetas, rigidité relative).
- Applications numériques, résultats encadrés, tableaux à grille complète (`Tableau 1` à `Tableau 7`) et figures SVG monochromes (`Figure 1` à `Figure 2`).
- Export PDF via l’impression navigateur avec **nom de fichier personnalisé**.

## Architecture

JavaScript natif en modules ES, routeur History API et serveur HTTP Node sans dépendance externe :

| Module | Responsabilité |
| :--- | :--- |
| `src/geometry.js` | Génération des axes, cellules, centroïdes et interfaces |
| `src/loading.js` | Répartitions, normalisation, exemples et résultantes |
| `src/engine.js` | Steinbrenner–Newmark, Gazetas, rigidité relative, interfaces et échantillonnage |
| `src/validation.js` | Domaine numérique et alertes physiques |
| `src/configuration.js` | Maillage régulier à mailles égales, formulaires dynamiques de géométrie et charges |
| `src/app.js` | Orchestration, filtrage RPS, éditeur de charge en ligne, calcul et interactions |
| `src/project-store.js` | État, signature, version et migration locale (`radier-geotech.project`, schéma v2) |
| `src/charts.js` | Plan SVG, courbes de tassement/cisaillement/convergence et export PNG |
| `src/pages.js`, `src/router.js` | Navigation, synthèses, catalogue et gestion du nom PDF |
| `src/report.js` | Génération de la note de calcul LaTeX (MathML, tableaux, figures SVG) |
| `src/styles.css`, `src/dashboard-layout.css`, `src/pages.css` | Thème, mise en page, plein écran et styles d’impression `@media print` |
| `data/` | Catalogue de 114 sols (`soils.json`) et classes RPS (`rps.json`) |
| `original/` | HTML d’origine conservé octet pour octet |

## Tests

Exécuter la suite de tests unitaires et d’intégration Node.js (**34 tests**) :

```sh
npm test
```

Vérifier la syntaxe des modules :

```sh
node --check src/app.js src/charts.js src/configuration.js src/pages.js src/project-store.js src/report.js src/router.js
```
