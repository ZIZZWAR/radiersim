# Méthodes analytiques, unités et limites — Phase 3

Les fondements de Steinbrenner–Newmark, Gazetas et du ratio de Horikoshi & Randolph sont conservés. Cette phase généralise leurs données géométriques. La compatibilité avec le moteur de `ca71f19` est vérifiée par des valeurs de référence conservées dans `tests/fixtures/phase-2-engine.json`, en plus des quinze tests historiques inchangés.

## 1. Géométrie et partition

Le domaine rectangulaire est `0 ≤ X ≤ B`, `0 ≤ Y ≤ L`, centre `(B/2,L/2)`. **B désigne toujours la dimension physique suivant X et L celle suivant Y**, même lorsque B > L. Les axes sont strictement ordonnés, X et Y croissants ; les rangées sont numérotées du haut vers le bas.

Les frontières des cellules sont les milieux de deux axes voisins et les bords extérieurs. Le produit des intervalles X et Y forme une partition rectangulaire du domaine : les cellules ont une aire positive, ne se recouvrent pas et couvrent B×L. La somme des aires est contrôlée à une tolérance relative de 10⁻⁹ ; les tests contrôlent aussi chaque paire de cellules.

Un maillage nx×ny produit nx×ny cellules et `(nx−1)ny + (ny−1)nx` interfaces. Les coordonnées d’application sont celles des axes, sauf déplacement avancé explicitement défini **à l’intérieur de la cellule assignée**. Ce déplacement ne transforme pas la partition en maillage de Voronoï : la pression uniforme sur cette cellule reste une approximation annoncée. Deux points voisins confondus sont refusés.

Les modes proposés sont un maillage régulier avec retraits et un maillage cartésien personnalisé par coordonnées ou espacements. Les retraits personnalisés déplacent les axes extrêmes. Pour un seul axe régulier, celui-ci est centré. Le volume est `B L d`, le périmètre `2(B+L)`, les moments d’aire `Ix=B L³/12`, `Iy=L B³/12`. La limite théorique rigide n’a pas de volume concret défini.

La démonstration conserve exactement les axes X = 2,5 ; 7,5 ; 12,5 et Y = 2,5 ; 10 ; 17,5 m, les limites 6,25 / 13,75 m et les surfaces du prototype. Ces valeurs sont des données de démonstration, pas des constantes du moteur généralisé.

## 2. Forces, pressions et conventions

P est positif vers le bas, Z vers le haut. Les charges sont **nettes, déjà combinées par l’utilisateur** : le poids propre du radier n’est jamais ajouté automatiquement. Le champ de commentaire permet d’indiquer son inclusion et les combinaisons utilisées. Les tractions ne sont pas traitées.

```text
N = Σ Pi ; q_moy = N/(B L) ; qi = Pi/Si
Mx = −Σ Pi (Yi−L/2) ; My = Σ Pi (Xi−B/2)
ex = My/N ; ey = −Mx/N
XR = B/2+ex ; YR = L/2+ey
```

Pour N=0, la position de la résultante est indéterminée ; la fonction utilitaire renvoie le centre par convention interne et l’interface annonce cette indétermination.

En saisie totale : `Pi = N wi / Σwi`, avec wi≥0 et Σwi>0. Uniforme utilise wi=Si et représente une **pression répartie**, dont les forces équivalentes agissent aux centroïdes. Le mode symétrique renforce le centre ; le dissymétrique applique un gradient linéaire en X ; l’excentré utilise un gradient exponentiel positif `Si exp(k(2x/B−1))`, −10≤k≤10. Les coefficients personnalisés sont normalisés de la même façon. Ce sont des scénarios de répartition, pas des combinaisons réglementaires ni un solveur d’excentricité imposée.

En saisie individuelle, la somme de toutes les forces définit N. Les charges symétriques sont liées par indices miroirs et requièrent une géométrie compatible. Les modes excentré/personnalisé permettent la saisie libre de chaque force. Le mode par axe lie les rangées d’un même axe.

Le moteur souple répartit Pi sur Si : les moments de ces pressions sont calculés aux centroïdes, tandis que le plan rigide utilise les moments des points en mode individuel. **La force est conservée, les moments peuvent différer dans les deux directions.** Les moments après étalement et leurs écarts sont affichés ; aucune ancienne résultante n’est réutilisée. Pour une pression uniforme, les deux représentations utilisent les centroïdes et les moments concordent.

Les exemples A/B/C conservent leurs neuf valeurs sur la géométrie de référence. Sur une autre géométrie, leur adaptation est explicitement annoncée : interpolation bilinéaire des neuf coefficients sur les indices normalisés des axes, puis normalisation à N=9 000 kN pour A/B ou N=9 680 kN pour C. Ce transfert ne conserve pas les excentricités historiques et n’est pas une analyse sismique. Les résultats sont systématiquement recalculés. Changer la géométrie efface les forces individuelles ; en mode total, N est conservé mais les coefficients personnalisés sont remis à 1, avec un message de vérification.

## 3. Steinbrenner et Newmark

Pour un coin de rectangle de côtés b,l et une épaisseur compressible H, m=l/b, n=H/b, R=√(m²+1), T=√(m²+n²+1) :

```text
A0 = m ln[(1+R) √(m²+n²) / (m(1+T))]
A1 = ln[(m+R) √(1+n²) / (m+T)]
F1 = (A0+A1)/π
F2 = n/(2π) atan[m/(nT)]
s_coin/q = b(1−νs²)/Es × [F1 + (1−2νs)/(1−νs) F2]
```

Es est converti de MPa en kPa, dimensions en m, pressions en kPa ; la sortie en m est convertie en mm. Les quatre coins signés sont combinés par inclusion/exclusion pour chaque rectangle ; **toutes les cellules générées** sont superposées. Côtés nuls : zéro. H=0 est défini pour les tests ; l’application requiert H>0.

Les tests vérifient l’équivalence d’une partition sous pression uniforme avec un rectangle unique et la limite indépendante de Boussinesq :

```text
s_coin/q = (1−νs²)/(πEs) [b asinh(l/b) + l asinh(b/l)]
```

Références : Steinbrenner (1934), _Tafeln zur Setzungsberechnung_ ; Bowles (1996), _Foundation Analysis and Design_, chapitre 5 ; superposition de Newmark. Cette solution élastique de couche finie n’est ni un profil multicouche ni une solution exacte de toutes les conditions d’appui au substratum. Modules drainés/non drainés et niveaux de déformation sont à justifier ; aucune conversion automatique de Vs vers Es statique.

## 4. Gazetas et permutation des axes

Fondation de surface sur demi-espace homogène isotrope, contact intégral. Les formules sont évaluées dans le repère principal long/court : `b=min(B,L)/2`, `l=max(B,L)/2`, G=1000 Es/[2(1+νs)] en kPa.

```text
Kz = 2Gl/(1−νs) [0,73+1,54(b/l)^0,75]
Clong = 3(l/b)^0,15
Cshort = (l/b)^0,25 [2,4+0,5 b/l]
Si L ≥ B : Krx = G/(1−νs) Ix^0,75 Clong
           Kry = G/(1−νs) Iy^0,75 Cshort
Si B > L : permuter Clong et Cshort dans Krx et Kry
s0 = 1000 N/Kz (mm)
pente_X = My/Kry ; pente_Y = −Mx/Krx
s(X,Y) = s0 + 1000[pente_X(X−B/2)+pente_Y(Y−L/2)] (mm)
```

Kz en kN/m, Krx/Kry en kN·m/rad. Les noms historiques thetaY/thetaX correspondent aux pentes en X/Y, pas à deux rotations physiques indépendantes signées dans un repère Z ascendant.

Cette permutation est testée en transposant dimensions, points et charges : Kz reste identique, Krx et Kry s’échangent, les champs souple et rigide se transposent. Pour le carré, les expressions approchées donnent 3 et 2,9. Cet écart est conservé et signalé, sans introduire une moyenne ou une correction empirique. Il ne prouve pas une anisotropie du sol. La quasi-égalité des dimensions peut donc faire varier légèrement la réponse en rotation selon l’orientation de l’approximation.

Source : [Gazetas (1991)](<https://doi.org/10.1061/(ASCE)0733-9410(1991)117:9(1363)>), repris dans [NIST GCR 12-917-21](https://www.nist.gov/publications/soil-structure-interaction-building-structures), tableau 2-2a, expressions Gazetas/Mylonakis et al. **H n’agit pas sur ces impédances de demi-espace.** Couche mince, substratum, encastrement, stratification et décollement nécessitent d’autres modèles.

## 5. Rigidité relative et interpolation

```text
Bcourt = min(B,L) ; Llong = max(B,L)
Krs = 5,57 Eb(1−νs²)/[Es(1−νb²)] √(Bcourt/Llong) (d/Llong)³
η = 1/(1+αKrs)
s = s_rigide + η(s_souple−s_rigide)
```

Eb et Es utilisent la même unité. La convention court/long garantit l’invariance de Krs lors d’une permutation des axes. Le ratio reprend Horikoshi & Randolph (1997), expression reproduite dans [Agaiby & Mayne, GDOT 2016](https://rosap.ntl.bts.gov/view/dot/31389/dot_31389_DS1.pdf), §3.6, équation 3.14.

α=1,5 reste le coefficient exploratoire du prototype ; il n’est pas attribué à Horikoshi & Randolph. Le mélange demi-espace/couche finie n’est pas une solution générale validée. d=0 impose le souple ; la limite rigide utilise Infinity dans le moteur et la sentinelle 999 uniquement dans l’adaptateur des vues. La convergence est une moyenne d’erreurs relatives aux points de charge (dénominateur minimal 1 mm), pas une certification de diaphragme.

## 6. Différentiels et cisaillement indicatif

Les interfaces générées relient des cellules voisines ; la portée est la distance réelle entre leurs points d’application. Le différentiel total est `|s1−s2|`, la distorsion `β=|s1−s2|/(1000 portée)` et le différentiel de courbure la différence des écarts au plan rigide.

```text
EIeff = 0,5 Eb × 1000 × d³/[12(1−νb²)]
Vproxy = 12 EIeff Δs_courbure/(1000 portée³)
```

Le repère EN 1992-1-1 §6.2.2 conserve fck=25 MPa, ρl=0,005, d utile=0,9d, CRd,c=0,12, σcp=0. **Ce proxy n’est pas un calcul d’équilibre de plaque, ni une vérification complète EC2.** Il ne dimensionne pas les armatures, le poinçonnement ou les combinaisons. Aux limites souple et rigide, le cisaillement est annoncé non applicable. Le maillage 1×1 n’a pas d’interface.

## 7. Extrêmes estimés et graphiques

Les minima/maxima du domaine sont évalués sur une grille de 11×11, 21×21 ou 41×41 points, complétée par les points d’application et les centroïdes. La résolution, les pas, le nombre d’évaluations et les positions des extrema sont affichés. Les extrema sont **échantillonnés**, sans garantie d’optimum continu ; changer la résolution peut les modifier. Le différentiel est max−min ; β maximal provient des interfaces, pas de toutes les paires du domaine.

La coupe entre les trois points d’observation utilise 121 positions. Son abscisse est la longueur curviligne ℓ, pas nécessairement X. Elle conserve les comparaisons souple / 0,40 / 0,60 / 0,80 m / épaisseur active / rigide. Plan, flèches, pression, résultante, axes et cotations utilisent la géométrie du projet ; les flèches uniformes sont placées aux centroïdes. Les échelles et exports s’adaptent au nombre d’interfaces.

## 8. Domaine de calcul et alertes

Le modèle suppose élasticité linéaire, homogénéité, isotropie et petites déformations ; il ne calcule pas consolidation, fluage, portance, liquéfaction ou contact partiel. Hors noyau central `6|ex|/B+6|ey|/L>1`, le contact intégral est incertain. Les résultats rigides sont alors des extrapolations linéaires.

Les alertes pour rapport long/court >5, H inférieur à la petite dimension et q_moy/Es >1 % sont des **signaux de revue**, pas des seuils de validation publiés ni des limites admissibles. Un grand chargement peut être calculable sans être physiquement acceptable. Une expertise géotechnique reste requise pour tout projet réel.

Bornes de protection numérique de l’application : B/L de 0,1 à 1 000 m ; 1 à 16 axes par direction (256 cellules) pour maîtriser le coût interactif ; d de 0 à 10 m ou limite rigide ; Es/Eb/H de 0,001 à 10⁶ dans leurs unités ; forces ou total jusqu’à 10¹² kN ; 0≤ν<0,5. Ces bornes ne définissent pas un domaine scientifique de validité. Les tests couvrent notamment les quatre cas demandés, une géométrie carrée et un radier très allongé.

## 9. Sols et RPS

Le catalogue et les critères RPS de phase 1 restent inchangés. RPS 2000 version 2011 : §9.1 tableau 9.1 p. 76 ; §5.2.3.2 tableau 5.2 p. 42. Les plages N60/Su/Vs ne classent pas automatiquement un profil. S5 nécessite une étude spécifique.

Les intervalles Es/ν proviennent de [NASEM (2024)](https://www.nationalacademies.org/read/27863/chapter/4), tableau 2.2.5 reprenant AASHTO 2020 ; 1 ksi = 6,894757293 MPa. Les milieux de plages sont des scénarios, jamais des valeurs typiques certifiées. Les données absentes restent à renseigner. Les paramètres complémentaires documentent le terrain et ne sont pas utilisés par le moteur de tassement immédiat.
