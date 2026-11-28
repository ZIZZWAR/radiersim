# Itération visuelle 2 — verre lumineux et composition desktop

Seconde passe du 28 novembre 2026, basée sur `7972610`.

## Direction visuelle

Le vert dominant est remplacé par des neutres ivoire, gris chaud et anthracite. Le terracotta est réservé aux actions et sélections ; un vert discret reste un signal de statut ou de seuil. Un halo chaud et un reflet bleuté apportent de la profondeur derrière les surfaces vitrées. Les panneaux utilisent un dégradé blanc transparent, un flou de 36 px, une saturation de 130 %, une bordure lumineuse fine et une ombre diffuse.

Les textes secondaires sont plus contrastés. Les annotations SVG sont légèrement agrandies sans changer les données ou les coordonnées. L’en-tête, les cartes KPI, les onglets et les actions occupent moins de hauteur. Les tokens de palette, fond de carte, flou, ombre et champ sont centralisés dans `src/styles.css`.

## Mise en page

Au-dessus de 1100 px, configuration, courbe et plan sont alignés dans trois colonnes. Les deux visualisations ont la même hauteur. La configuration dispose d’un défilement interne ; les données, les sources et les critères réglementaires sont tous conservés. Le bouton Calculer reste accessible dans cette carte. Les coordonnées de coupe et les résultantes sont réunies dans une bande sous les visualisations, suivie du tableau.

Sur tablette et mobile, les panneaux se réorganisent verticalement pour préserver leur lisibilité. Le graphique mobile reste défilable horizontalement et les deux visualisations conservent leur plein écran. Aucun contrôle n’est supprimé.

## Périmètre technique

Fichiers fonctionnels inchangés : `src/app.js`, `src/dashboard.js`, `src/engine.js`, `src/loading.js`, `src/geometry.js`, `src/validation.js`, tout le catalogue et l’original HTML. Aucun scénario, formule, unité ou comportement de calcul n’est modifié. `src/charts.js` reçoit uniquement des changements de couleurs et de tailles de caractères. `index.html` réordonne une aide sous le sélecteur de site et versionne les URLs CSS.

## Validation

- `npm run check` : **15 tests numériques et 5 parcours navigateur réussis**.
- Nouveau test desktop : configuration, graphique, plan, sélecteur RPS et bouton de calcul visibles dans la première vue en 1366×768 et 1920×1080 ; graphique et plan côte à côte.
- Comparaison indépendante avec `7972610` : huit scénarios avec identité des valeurs, annotations, notes de calcul, tableaux et coordonnées des chemins SVG.
- Audit des quatre onglets : 360, 390, 768, 1024, 1366, 1440 et 1920 px, sans débordement horizontal de la page.
- Export PNG, modes graphiques, sélection de points, validation des entrées, avertissements et réinitialisation conservés.

Le rapport structuré est disponible dans `visual-v2-validation.json`. Le script de comparaison `tests/support/compare-visual-v2.mjs` utilise la version précédente sur le port 3100 et la version actuelle sur 3000 :

```sh
mkdir -p /tmp/radier-glass01
git archive 7972610 | tar -x -C /tmp/radier-glass01
# Terminal séparé :
PORT=3100 node /tmp/radier-glass01/server.mjs
# Avec le serveur courant sur 3000 :
node tests/support/compare-visual-v2.mjs
```

Captures : `visual-v2-laptop.png`, `visual-v2-desktop.png` et `visual-v2-mobile.png`. Les captures de la première refonte restent disponibles. L’application reste locale, sans déploiement public ni ajout de service.
