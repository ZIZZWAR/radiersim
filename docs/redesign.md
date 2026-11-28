# Redesign glassmorphism — 28 novembre 2026

## Design livré

Un dashboard sauge et ivoire remplace la disposition verticale initiale : en-tête de produit, rail de navigation, quatre cartes de synthèse, configuration en onglets et zone d’analyse. Les surfaces vitrées combinent fond blanc translucide, flou de 26 px, bordure blanche fine et ombres douces. Les courbes reprennent une palette teal/sauge/bronze, avec conservation des traits distinctifs et des annotations.

La configuration regroupe Site, Sol, Charges et Radier. Les huit paramètres complémentaires sont rangés dans un volet dépliable ; leurs champs et sources restent disponibles. Le récapitulatif avant calcul, les erreurs de saisie, les avertissements, les détails des impédances et les références scientifiques sont conservés. Les avertissements S5, hors noyau et couche mince restent visibles lorsqu’ils s’appliquent.

Les indicateurs sont dérivés des valeurs déjà présentes dans l’interface et ne recalculent aucune grandeur scientifique. La navigation des onglets est accessible au clavier : flèches gauche/droite, Début et Fin. Les transitions sont désactivées avec la préférence de réduction des animations. Les tableaux défilent à l’intérieur de leur conteneur sur petit écran.

## Séparation des responsabilités

- `index.html` : composition et icônes SVG locales.
- `src/styles.css` : tokens, cartes, contrôles, tableaux et composants.
- `src/dashboard-layout.css` : mise en page et points de rupture.
- `src/dashboard.js` : interactions de présentation, synthèse et regroupement des champs complémentaires.
- `src/charts.js` : adaptation de la palette et de la typographie, sans modification des coordonnées ou calculs.

`src/app.js`, `src/engine.js`, `src/geometry.js`, `src/loading.js`, `src/validation.js`, le catalogue JSON et la copie HTML originale sont inchangés par rapport au commit `50802d1`.

## Validation

`npm run check` : **15 tests numériques et 4 parcours Playwright réussis**. Le parcours ajouté couvre les onglets au clavier, les indicateurs, l’invalidation des résultats, les avertissements S5 et la réinitialisation.

Une comparaison côte à côte a aussi été exécutée contre la version précédente, servie indépendamment sur le port 3100 : cas initial, modèles B/C, mode uniforme à 45 kPa, charge personnalisée, puis Es=25 MPa / ν=0,25 / H=10 m aux limites souple et rigide et pour d=0,80 m. Les valeurs de résultantes, la note de calcul, les tableaux, les annotations et les chemins SVG sont identiques. Le rapport structuré est disponible dans `redesign-validation.json`.

Pour reproduire cette comparaison ponctuelle depuis la racine du dépôt :

```sh
mkdir -p /tmp/radier-before
git archive 50802d1 | tar -x -C /tmp/radier-before
# Dans un terminal séparé :
PORT=3100 node /tmp/radier-before/server.mjs
# Serveur actuel sur 3000, puis :
node tests/support/compare-redesign.mjs
```

L’audit responsive vérifie chacun des quatre onglets aux largeurs 360, 390, 768, 1024, 1440 et 1920 px : aucun débordement horizontal de la page observé. Le plein écran, les trois modes graphiques, les menus, les coordonnées des points et le téléchargement PNG passent les parcours existants.

Captures : `redesign-overview.png`, `redesign-desktop.png`, `redesign-mobile.png`. Les captures précédentes sont conservées dans le dépôt à titre de comparaison historique. L’application reste locale et aucun déploiement public n’est configuré.
