# Validation de la phase 1

Vérifications réalisées le 28 novembre 2026 avec Node 24 et Chromium système. Commande reproductible : `npm run check`.

## Résultats

- 15 tests numériques réussis, 0 échec.
- 3 parcours Playwright réussis, 0 échec : calcul paramétrique/graphes/plein écran/PNG ; cinq classes/quatorze fiches/huit modes ; validations/limites/zéro/points/mobile.
- Absence d’erreur JavaScript observée sur le parcours de calcul et export.
- Affichage vérifié à 1 440 px et à 390 px ; absence de débordement horizontal global au viewport mobile testé.
- HTML original comparé par `cmp` : strictement identique au fichier joint. SHA-256 : `c99f60c31b0d84896e09ef76832cad97811868cce1ffbe4c14e640a95f13516c`.

## Cas initial : conséquences des corrections

Point de comparaison G = (7,5 ; 10) m, Es = 10 MPa, νs = 0,35, H = 20 m, Eb = 32 164 MPa, νb = 0,20, α = 1,5. La colonne intermédiaire correspond à d = 0,60 m. Les valeurs anciennes sont exécutées directement depuis la copie originale pour la comparaison.

| Modèle | Souple original (mm) | Souple corrigé (mm) | Rigide original (mm) | Rigide recalculé (mm) | d=0,60 original (mm) | d=0,60 corrigé (mm) |
|---|---:|---:|---:|---:|---:|---:|
| Modèle A | 42.73090 | 41.15354 | 27.07000 | 40.06589 | 37.01745 | 40.75674 |
| Modèle B | 33.52970 | 31.78717 | 27.07000 | 40.06589 | 31.17305 | 34.80743 |
| Modèle C | 31.04066 | 28.98585 | 29.12000 | 43.09309 | 30.33996 | 34.13249 |

Les écarts du souple viennent de la correction de A0. Les écarts rigides viennent de l’abandon des s0 et rotations prédéfinis et des impédances non justifiées du prototype. Ils sont intentionnels et ne constituent pas une régression à corriger par calibration arbitraire. Les nouveaux chiffres restent des résultats du modèle, pas des observations de terrain.

Pour le cas initial, G=3 703,70370 kPa, Kz=224 630,00242 kN/m, Krx=17 847 810,42815 kN·m/rad, Kry=11 036 019,16243 kN·m/rad. Le prototype fixait Kz=332 452 et Kry=11 850 000. Le modèle C donne Mx=−20 250 et My=−33 100 kN·m, ex=−3,41942 m et ey=2,09194 m ; il sort du noyau central et déclenche un avertissement de contact.

## Contrôles mathématiques

La superposition des neuf surfaces sous q uniforme coïncide avec un seul rectangle entier, y compris aux coins et sur une interface. La limite de Steinbrenner H→∞ est comparée à l’intégrale de Boussinesq et H→0 donne zéro. Une vérification de valeurs tabulées arrondies M=1,N=0,2 complète ces invariants ; ce n’est pas une validation exhaustive de couche finie.

Doubler Es divise les tassements souples et rigides par deux et double les impédances. ν et H modifient la solution souple ; un accroissement de H de 5 à 20 puis 40 m augmente le tassement central testé. H ne modifie pas les impédances de demi-espace. La linéarité des charges est vérifiée aux limites et pour plusieurs épaisseurs. Les moments des scénarios sont recalculés indépendamment et vérifiés contre les rotations et la position de résultante. Le ratio Krs varie avec d³ et l’interpolation reste entre ses deux limites ponctuelles.

## Réserves pour l’examen géotechnique

Cette validation démontre le fonctionnement logiciel et la cohérence des calculs implémentés. Elle ne valide pas universellement α, le mélange couche finie/demi-espace ou le proxy de cisaillement. Une solution de plaque sur continuum avec contact unilatéral et une validation par cas publiés/essais sont nécessaires avant utilisation en dimensionnement. Les situations S5, hors noyau, couche mince, consolidation, stratification et comportement non linéaire sont explicitement signalées ou exclues. Aucun coefficient empirique supplémentaire n’a été inventé.

Les valeurs manquantes du catalogue sont laissées vides. Les milieux d’intervalles ne sont pas des valeurs typiques sourcées. Aucune propriété mécanique n’est attribuée au RPS lorsque celui-ci ne la définit pas.

## Recette proposée

Ouvrir le cas initial, doubler Es, choisir une autre épaisseur et recalculer ; sélectionner S4/argile molle et compléter H ; charger un cas personnalisé ; vérifier les neuf pressions et les moments ; essayer S5 puis le modèle C ; placer trois points et exporter le graphe PNG. Ne pas passer à la phase suivante avant examen du présent résultat.

## Vérification après redesign frontend

Le redesign glassmorphism du 28 novembre 2026 conserve le moteur de la phase 1. La suite passe avec 15 tests numériques et 4 parcours navigateur. Une comparaison supplémentaire avec le commit `50802d1` vérifie l’identité des résultats numériques, des annotations et des chemins SVG sur huit scénarios. Les quatre onglets ont été contrôlés à 360, 390, 768, 1024, 1440 et 1920 px sans débordement horizontal de la page. Voir [la note de redesign](redesign.md).

## Seconde itération visuelle

Le 28 novembre 2026, la seconde passe visuelle passe les 15 tests numériques et 5 parcours navigateur. Le nouveau parcours vérifie que le plan, le graphique, le sélecteur principal et le bouton de calcul tiennent dans la première vue à 1366×768 et 1920×1080. Une comparaison contre `7972610` confirme les mêmes valeurs, annotations et chemins SVG sur huit scénarios. Le rapport est dans `visual-v2-validation.json` et la direction visuelle dans [visual-v2.md](visual-v2.md).
