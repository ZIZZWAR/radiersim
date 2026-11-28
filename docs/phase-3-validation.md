# Rapport de validation — Phase 3

La phase généralise la géométrie, le maillage, les chargements, les vues, la persistance et le parcours, en conservant l’identité Glass 02. Le périmètre reste le **radier rectangulaire sur sol homogène élastique**, sans déploiement public ni base distante.

## Résultat des vérifications

Exécution de `npm run check` sous Node 24 / Chromium, le 28 novembre 2026 : **34 tests unitaires et numériques, 17 parcours navigateur**, tous réussis.

Les quinze tests historiques de `tests/engine.test.js` sont conservés octet pour octet. Les catalogues de sols/RPS et le fichier HTML original sont également inchangés. Les CSS de l’identité validée (`styles.css` et `dashboard-layout.css`) sont conservés ; les nouveaux agencements utilisent leurs composants et tokens.

Les vérifications sont des tests logiciels et numériques. **Elles ne constituent pas une validation scientifique professionnelle**, une justification de portance, un dimensionnement EC2 ou une vérification sismique RPS.

## Quatre cas demandés

Paramètres communs : Es=10 MPa, νs=0,35, H=20 m, Eb=32 164 MPa, νb=0,20, α=1,5, d=0,60 m. Les cas 2–4 utilisent une pression uniforme issue de N et des retraits réguliers de 10 % de chaque dimension. Le cas 1 utilise les neuf forces du modèle A et les axes historiques pour vérifier la référence. Les parcours navigateur vérifient également N=9 000 kN uniformément réparti.

| Cas             | Dimensions | Axes  | Cellules / interfaces | N demandé | Minimum estimé (mm) | Maximum estimé (mm) | Différentiel (mm) |
| --------------- | ---------- | ----- | --------------------- | --------- | ------------------- | ------------------- | ----------------- |
| 1 · référence A | 15 × 20 m  | 3 × 3 | 9 / 12                | 9 000 kN  | 19,981              | 40,757              | 20,776            |
| 2 · uniforme    | 20 × 30 m  | 4 × 5 | 20 / 31               | 25 000 kN | 22,061              | 52,725              | 30,665            |
| 3 · uniforme    | 10 × 15 m  | 3 × 4 | 12 / 17               | 12 000 kN | 52,506              | 71,780              | 19,274            |
| 4 · uniforme    | 30 × 40 m  | 6 × 8 | 48 / 82               | 60 000 kN | 22,908              | 67,379              | 44,471            |

Extrema sur une grille 21 × 21 complétée par les points de charge et centroïdes. Ils dépendent de l’échantillonnage ; ils ne sont pas des extrema continus garantis. Les données non arrondies, axes, positions et distorsions figurent dans [numerical-cases.json](phase-3/numerical-cases.json). Les sommes de forces/surfaces sont comparées avec tolérance relative liée à l’arithmétique flottante ; l’écart brut du cas 4 est de l’ordre de 10⁻¹¹ kN.

## Couverture numérique

- Référence du moteur de phase 2 : trois modèles, limites souple/rigide et d=0,60 m, impédances, moments, rotations, quatre points de tassement et toutes les interfaces. La fixture provient du commit `ca71f1930a800a942185488ae53be7addc1e924e`.
- Conservation des surfaces, cellules sans recouvrement, force totale et pressions ; équivalence de la superposition sous pression uniforme avec un rectangle unique.
- Géométries carrée, très allongée, non uniforme, points déplacés et maillage 1 × 1 ; rejet des axes confondus, retraits/dimensions incohérents et déplacements hors cellule.
- Charges totales élevées, cinq distributions, coefficients personnalisés normalisés, zéro et charges invalides ; adaptation explicite des modèles A/B/C.
- Permutation B/L : échange des impédances de rotation, invariance de Kz/Krs et transposition des champs de tassement.
- Changement d’échelle : Kz proportionnel à la longueur, Kr proportionnel au cube, Krs invariant si d suit l’échelle, tassement proportionnel à la longueur sous pression constante et H proportionnel.
- Linéarité en charge, symétrie, limites souple et rigide ; différence de moments entre points et cellules rendue explicite.

Les expressions approchées de rocking au carré conservent leur léger écart 3 / 2,9, signalé sans correction empirique. Le cisaillement reste le proxy exploratoire hérité. Voir [les méthodes et limites](methodes.md).

## Couverture des parcours navigateur

Les parcours vérifient les huit URL directes, l’actualisation et l’historique, la navigation libre Précédent/Suivant, les liens de correction et le blocage du calcul invalide. Les quatre cas sont réalisés de la configuration à la note de calcul.

Ils vérifient aussi les axes/espacements/retraits, le volume, les points avancés, la remise à zéro explicite des forces après changement de géométrie, les distributions et coefficients, la copie/import, les paramètres incomplets restaurés, la migration réelle de schéma 1, les résultats invalidés puis recalculés, les vues, la résolution, le PNG, le plein écran, le mobile et l’impression. Le maillage 1 × 1 affiche explicitement l’absence d’interface.

La génération de l’exemple PDF a été vérifiée : **six pages A4**, avec entrées, axes, cellules, formules, résultats et références. Le rendu des huit pages n’a produit aucune erreur JavaScript ; voir [browser-validation.json](phase-3/browser-validation.json).

## Captures de chaque page

Les captures montrent un exemple 20 × 30 m, 4 × 5 axes, retraits de 2,5 m et N=25 000 kN uniforme. Les retraits diffèrent donc du jeu numérique automatisé ci-dessus. Les valeurs de sol sont des données de démonstration et ne constituent pas un rapport géotechnique.

| Page                  | Capture                                |
| --------------------- | -------------------------------------- |
| Tableau de bord       | [dashboard.jpg](phase-3/dashboard.jpg) |
| Étude géotechnique    | [soil.jpg](phase-3/soil.jpg)           |
| Géométrie             | [geometry.jpg](phase-3/geometry.jpg)   |
| Chargements           | [loads.jpg](phase-3/loads.jpg)         |
| Calcul analytique     | [calculate.jpg](phase-3/calculate.jpg) |
| Analyse des résultats | [results.jpg](phase-3/results.jpg)     |
| Bibliothèque          | [materials.jpg](phase-3/materials.jpg) |
| Note de calcul        | [report.jpg](phase-3/report.jpg)       |
| Vue mobile            | [mobile.jpg](phase-3/mobile.jpg)       |

[Note PDF d’exemple](phase-3/note-exemple.pdf).

## Limites maintenues

Géométrie rectangulaire et axes cartésiens, au plus 16 axes par direction pour le coût interactif. Les points avancés restent dans leurs cellules. Les limites numériques ne sont pas des domaines de validité physique. Les alertes sur l’allongement, la couche mince, la pression/module et le noyau central demandent une revue ; elles n’accordent aucune capacité admissible.

La sauvegarde reste locale à un navigateur et à une origine. Elle migre le schéma 1, archive l’ancien document, invalide les sorties et conserve les entrées ; elle ne synchronise pas plusieurs postes ou onglets. L’instantané numérique stocké est recalculé à la restauration, sans faire confiance à ses valeurs. Aucune base PostgreSQL/Supabase n’est intégrée.
