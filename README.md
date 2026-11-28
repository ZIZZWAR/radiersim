# Radier Géotech — Phase 3

Application locale multipage de calcul préliminaire des tassements immédiats d’un radier rectangulaire. **Dimensions, axes, surfaces tributaires et chargements sont désormais personnalisables.** L’identité Glass 02 (ivoire, anthracite, terracotta) et les méthodes analytiques existantes sont conservées.

## Lancer et tester localement

Node.js **22 ou ultérieur**. Aucune dépendance d’exécution, compilation ou clé d’API nécessaire :

```sh
git clone https://github.com/saoud3803/radier-geotech.git
cd radier-geotech
npm start
```

Ouvrir **http://localhost:3000** sur la machine qui exécute le serveur. Autre port : `PORT=3100 npm start`. Le serveur écoute sur `0.0.0.0`, résout les URL directes et désactive le cache des fichiers. Ne pas ouvrir l’HTML en `file://`. Un serveur statique alternatif doit renvoyer `index.html` pour les routes de l’application.

Dans Codex Cloud, utiliser l’aperçu HTTP authentifié du port 3000 s’il est configuré, ou le navigateur du bureau Cloud. Le `localhost` d’un autre ordinateur n’est pas celui du serveur Cloud. Aucun déploiement public, domaine, service payant ou accès à une base distante n’est configuré.

## Parcours utilisateur

| Page                  | URL          | Usage                                                             |
| --------------------- | ------------ | ----------------------------------------------------------------- |
| Tableau de bord       | `/`          | Nom du projet, paramètres et synthèse, accès rapides              |
| 1. Étude géotechnique | `/soil`      | RPS, sol personnalisé ou catalogue, paramètres et provenance      |
| 2. Géométrie          | `/geometry`  | B, L, d, béton, axes, retraits, espacements et coordonnées        |
| 3. Chargements        | `/loads`     | N réparti ou forces individuelles, pression et résultante         |
| 4. Calcul analytique  | `/calculate` | Vérification des entrées, liens de correction et lancement        |
| 5. Analyse            | `/results`   | Extrêmes estimés, coupes, comparaison, convergence et interfaces  |
| 6. Note de calcul     | `/report`    | Entrées, formules, résultats, références et impression / PDF      |
| Bibliothèque des sols | `/materials` | Ressource indépendante : recherche, familles, fiches et sélection |

La progression indique **À compléter**, **Complétée** ou **À vérifier**. Précédent/Suivant et le menu permettent de naviguer librement ; seules les entrées invalides empêchent le calcul. Un état numérique complet ne vaut pas validation géotechnique. Les valeurs de démonstration restent à vérifier.

![Résultats généralisés](docs/phase-3/results.jpg)

## Définir la géométrie

B est la dimension suivant **X**, L celle suivant **Y**, y compris lorsque B > L. Surface, périmètre, volume et centre sont calculés automatiquement. Épaisseur, module Eb, Poisson νb et coefficient exploratoire α restent modifiables. Les limites souple et rigide sont conservées.

Deux modes de maillage cartésien sont disponibles :

- **Régulier** : nombre d’axes X/Y et retraits aux quatre bords ; génération automatique. Un axe unique est centré.
- **Personnalisé** : coordonnées croissantes séparées par `;`, ou espacements successifs à partir du retrait gauche/bas. Utiliser le point comme séparateur décimal. Modifier un retrait déplace l’axe extrême correspondant.

Les rangées sont numérotées du haut vers le bas. Les limites des cellules sont les milieux des axes voisins et les bords du radier. Les surfaces, centroïdes et interfaces sont générés et la surface totale est contrôlée. Le volet avancé permet de déplacer chaque point **dans sa cellule** ; il ne définit pas une triangulation ou un maillage de Voronoï.

Modifier les dimensions ou les axes réinitialise les déplacements avancés des points. Les forces individuelles sont remises à zéro et un message l’indique. En saisie totale, N est conservé et redistribué ; les coefficients personnalisés sont remis à 1, avec un message. Les points de coupe hors du nouveau domaine sont ramenés à ses limites et signalés.

Les données initiales 15 × 20 m, axes 3 × 3 et modèle A sont uniquement un **exemple**. Le moteur n’utilise plus ces dimensions comme constantes de calcul.

## Définir les charges

**Saisie totale** : entrer N en kN, puis choisir uniforme, symétrique, dissymétrique, excentré ou coefficients personnalisés. La normalisation `Pi=N wi/Σwi` conserve le total ; les coefficients doivent être positifs ou nuls, avec une somme non nulle. Les répartitions prédéfinies sont des scénarios clairement décrits dans [les méthodes](docs/methodes.md).

**Saisie individuelle** : entrer chaque force. Le total est sa somme, sans plafond à 9 000 kN. Pression uniforme, indices liés par miroir, charge par axe et forces libres sont disponibles. Le tableau s’adapte au nombre d’axes. Les boutons de copie, collage/import et remise à zéro facilitent les modifications. Le format de transfert est une ligne `identifiant;charge_kN` par point, sans doublon ni identifiant manquant.

Les exemples A/B/C restent inchangés sur la géométrie initiale. Sur une autre géométrie, une règle annoncée interpole bilinéairement leurs coefficients sur les indices normalisés, puis conserve le total de l’exemple. Les anciennes excentricités ne sont jamais reprises : elles sont recalculées.

**Poids propre non ajouté automatiquement.** Les forces sont nettes et les combinaisons sont à définir par l’utilisateur. Un commentaire accompagne cette convention dans la note. La portance et les tassements admissibles ne sont pas vérifiés.

Le plan affiche cellules, pressions à légende dynamique, flèches proportionnelles, valeurs et résultante. En mode uniforme, les forces équivalentes sont placées aux centroïdes. Les moments des forces ponctuelles, ceux des pressions après étalement et leurs écarts sont affichés séparément.

## Analyser et imprimer

La page Résultats conserve coupe à trois points, comparaison des épaisseurs, zoom, vues de cisaillement/convergence, plein écran/Échap et export PNG. Les tableaux contiennent toutes les interfaces générées. Les grands graphiques de cisaillement sont défilables et l’export respecte leur largeur.

Les extrema sont estimés sur une grille **11 × 11, 21 × 21 ou 41 × 41**, complétée par les points de charge et les centroïdes. La page précise résolution, pas, nombre d’évaluations et positions du minimum/maximum. Elle affiche aussi différentiel et distorsion maximale entre interfaces. Ces valeurs sont échantillonnées, pas des optima continus garantis.

La note rassemble dimensions, axes, surfaces, points, charges, provenance, hypothèses, formules, résultats, références et limites. **Imprimer / enregistrer en PDF** utilise une feuille dédiée. Les résultats périmés ne sont pas imprimés. Les [captures de toutes les pages et le rapport de tests](docs/phase-3-validation.md) permettent d’examiner la phase.

## Sauvegarde et migration

Le store partagé sauvegarde automatiquement sous `radier-geotech.project`, **schéma 2** :

- `inputs.geometry` : dimensions, mode, axes, retraits et déplacements des points ;
- `inputs.raft`, `concrete`, `soil`, `origins`, `siteClass` : matériaux et provenance ;
- `inputs.loading` : mode, N, coefficients, forces, pression et convention de poids propre ;
- `view` : points de coupe, graphiques, résolution, zoom et options ;
- `calculation` : signature des entrées, version du moteur, date et instantané des résultats ;
- nom, révision, date et préférence du menu.

Une ancienne sauvegarde de schéma 1 est migrée automatiquement vers la géométrie initiale, en conservant entrées, charges, matériaux, références et points ; ses anciens résultats sont invalidés. Le document original est archivé avant écriture. Les entrées incomplètes restent des brouillons. Une sauvegarde corrompue est archivée avant remplacement ; une version inconnue suspend l’écrasement automatique. Le défaut de stockage est signalé et permet l’édition en mémoire.

Les résultats sauvegardés sont un instantané : au rechargement, ils sont **recalculés avec le moteur actuel** seulement si signature et version concordent. Toute modification d’entrée les invalide. Une modification d’affichage, des points de coupe ou du nom ne modifie pas les entrées physiques. Réinitialiser restaure le cas de démonstration ; relancer le calcul si nécessaire.

Le stockage appartient au navigateur et à l’origine (hôte/protocole/port). Pas de synchronisation entre machines ni de gestion concurrente entre onglets. `LocalProjectRepository`, les identifiants et le schéma préparent un futur adaptateur PostgreSQL/Supabase ; aucun service distant n’est intégré.

## Architecture

JavaScript natif en modules ES, routeur History API et serveur Node. Les composants scientifiques sont réutilisés, sans dupliquer les formulaires ou le moteur.

| Module                                            | Responsabilité                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| `geometry.js`                                     | Génération des axes, cellules, centroïdes et interfaces                         |
| `loading.js`                                      | Répartitions, normalisation, exemples et résultantes                            |
| `engine.js`                                       | Steinbrenner–Newmark, Gazetas, rigidité relative, interfaces et échantillonnage |
| `validation.js`                                   | Domaine numérique et alertes physiques                                          |
| `configuration.js`                                | Formulaires dynamiques de géométrie et charges                                  |
| `app.js`                                          | Orchestration, validation, calcul et interactions                               |
| `project-store.js`                                | État, signature, version et migration locale                                    |
| `charts.js`                                       | Plan, graphiques SVG et export PNG                                              |
| `pages.js`, `router.js`, `report.js`              | Navigation, synthèses, catalogue et note                                        |
| `styles.css`, `dashboard-layout.css`, `pages.css` | Thème validé, composants, composition et impression                             |
| `data/`                                           | Catalogue JSON et références RPS inchangés                                      |
| `original/`                                       | HTML fourni conservé octet pour octet                                           |

Les fonctions du moteur acceptent la géométrie générée via `params.geometry`. L’absence de cette propriété conserve l’exemple historique pour les anciens appels/tests. L’interface transmet toujours la géométrie du projet. Les exports historiques de géométrie sont des alias de démonstration, pas les données du projet actif.

## Tests et domaine de validité

```sh
npm ci
npx playwright install chromium
npm run check
# séparément
npm test
npm run test:ui
```

Chromium système est utilisé à `/usr/bin/chromium` s’il existe. Les quinze tests numériques historiques sont conservés intégralement ; s’y ajoutent les quatre cas demandés, permutation B/L, changements d’échelle, symétrie, linéarité, forces/surfaces, limites, migrations et parcours d’interface.

Bornes numériques interactives : B/L 0,1–1 000 m ; 1–16 axes par direction (256 cellules) ; forces jusqu’à 10¹² kN ; d 0–10 m ou limite rigide. **Ces bornes ne sont pas des limites admissibles géotechniques.**

Les hypothèses restent élastiques, homogènes et isotropes. Gazetas utilise un demi-espace ; H n’agit pas sur ses impédances. Le mélange souple/rigide et le proxy de cisaillement restent exploratoires. Carré, fort allongement, couche mince, forte pression relative au module et résultante hors noyau sont explicitement discutés ou signalés. Aucun calcul numérique ne certifie une capacité portante, une vérification RPS ou un dimensionnement EC2 complet.

Les tests constituent une vérification logicielle et numérique, distincte d’une **validation scientifique professionnelle**. Voir [méthodes, formules et références](docs/methodes.md), [validation de phase 3](docs/phase-3-validation.md), [audit initial](docs/analyse-original.md) et [règlement fourni](docs/REGLEMENT-DE-CONSTRUCTION-PARASISMIQUE.pdf). Aucun déploiement public n’est effectué.
