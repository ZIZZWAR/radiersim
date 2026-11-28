# Analyse intégrale du fichier de départ

L’original contient 100 807 octets : thème CSS académique clair bronze/anthracite, interface HTML, plan SVG, trois modèles, moteur analytique, sélection de points, trois modes graphiques, tableau de cisaillement et export PNG. L’ensemble des styles, du HTML et des 1 557 lignes de JavaScript extraites a été lu avant restructuration. Aucun script externe de calcul n’est nécessaire ; seules les polices dépendaient de Google Fonts. La version modulaire fonctionne sans ressource distante.

## Calculs

- Es = 10 000 kPa, νs = 0,35, H = 20 m, Eb = 32 164 000 kPa et νb = 0,20 sont globaux. Kz = 332 452 kN/m et Kry = 11,85×10⁶ kN·m/rad sont constants. Aucun Krx n’est recalculé.
- Les modèles contiennent des charges mais aussi s0, thetaX et thetaY fixés à l’avance. Le modèle C affiche des tractions C2/C3 qui ne sont pas utilisées dans les tassements. Ses charges positives totalisent 9 680 kN.
- Steinbrenner utilise dans A0 √(m²+n²+1) à la place de √(m²+n²). Cela laisse une compliance résiduelle non nulle quand H tend vers zéro. Le terme a été corrigé ; les quatre coins signés et la superposition sont conservés.
- Les cellules couvrent 300 m². Leurs centroïdes Y ne coïncident pas exactement avec les points extrêmes (17,5 et 2,5 m). Étalement de charges et moments ponctuels ne sont donc pas strictement équivalents pour une répartition dissymétrique en Y.
- Le ratio Krs contient bien le facteur 5,57. En revanche, aucun document joint ne justifie α = 1,5 comme « calage exact » généralisable. L’interpolation est conservée avec cette limite explicite.
- Le cisaillement provient d’un proxy de bandes utilisant 12 EI Δs / portée³, avec EI réduit à 50 %, et non d’une solution d’équilibre de plaque. Une différence de tassements entre deux points ne détermine pas seule un effort tranchant de plaque. Les mentions catégoriques « rupture »/« OK » ont été remplacées.

## Interface et tracés

Le plan, les trois points, le réticule, les couleurs des pressions, les interfaces, les coupes, les comparaisons d’épaisseurs, le zoom, le plein écran et l’export sont conservés et séparés dans des modules. Les polices système avec repli Georgia préservent l’identité visuelle sans réseau.

Un défaut d’annotation attribuait parfois au point sélectionné le maximum d’une courbe de comparaison. Ce remplacement de valeur a été supprimé. Les ordonnées négatives sont prises en charge. Le tracé de convergence inclut désormais le chargement actuel, ne marque plus une intersection à 90 % inexistante dans l’intervalle et n’assimile pas ce repère numérique à un diaphragme réglementaire.

La copie originale reste inchangée pour comparaison ; ses affirmations historiques ne sont pas celles du moteur corrigé.
