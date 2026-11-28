# Phase 2 — Architecture multipage

## Périmètre

Sept URL indépendantes avec accès direct et actualisation : `/`, `/soil`, `/geometry`, `/loads`, `/results`, `/materials`, `/report`. Navigation History API, menu actif et rétractable, menu mobile, header et thème Glass 02 communs. Aucun déploiement public et aucune base de données distante.

L’architecture conserve JavaScript natif et le serveur Node existant. Les paramètres sont répartis entre pages ; le plan et le panneau d’observation sont déplacés entre leurs emplacements plutôt que dupliqués. Les visualisations réutilisent les mêmes fonctions et les mêmes instances DOM.

## Données

Un store central fournit les entrées au contrôleur scientifique et au rendu des pages. Le dépôt local est isolé derrière `LocalProjectRepository`. Sauvegarde structurée, schéma 1, provenance et révision sont conservés dans le navigateur. Une signature des entrées et une version du moteur contrôlent la validité du dernier calcul. Les sorties numériques sont recalculées à la restauration, jamais relues comme des valeurs fiables depuis le stockage.

Les entrées vides/invalides sont conservées. Toute modification invalide les résultats. Les préférences, points d’observation et nom de l’étude n’invalident pas les paramètres physiques. Une sauvegarde corrompue est archivée ; une version inconnue bloque l’écrasement automatique. Le défaut de stockage est signalé et laisse l’édition en mémoire possible.

## Fonctionnalités

La bibliothèque exploite les quatorze fiches JSON existantes : recherche sans accents, filtre par famille, détails des onze paramètres, intervalles et références. Appliquer une fiche ne reclassifie pas le site RPS ; une incompatibilité possible est signalée.

La note imprimable regroupe entrées et provenance, hypothèses, formules héritées, étapes, résultats du moteur, interfaces, points sélectionnés, références et limites. Les résultats périmés sont omis. Les dimensions fixes de 15 × 20 m et le maillage à neuf cellules sont affichés en lecture seule.

## Vérification

- Quinze tests numériques préexistants conservés intégralement.
- Six tests unitaires ajoutés pour la persistance, la validité, les schémas, la corruption et les erreurs de stockage.
- Sept parcours Playwright couvrant les URL directes et leur actualisation, l’historique, l’état partagé, les saisies invalides, les points et préférences restaurés, la bibliothèque, les cinq classes, les huit modes de chargement, les vues scientifiques, le PNG, le plein écran, le mobile et l’impression.
- Comparaison navigateur avec `345681e` sur huit scénarios : textes et chemins des graphiques, douze interfaces, résultantes et synthèse de calcul identiques. Détail dans `phase-2-regression.json`.
- Les fichiers du moteur, de géométrie, de chargement, de validation, des graphiques, des catalogues et du test numérique sont identiques à `345681e`. L’original est conservé.

Les tests vérifient la fidélité du logiciel et sa cohérence interne ; les limites physiques des méthodes de phase 1 restent inchangées et documentées dans `methodes.md`.

Résultat de `npm run check` : **21 tests unitaires et 7 parcours navigateur réussis** (28 novembre 2026). La génération PDF A4 a également été vérifiée : quatre pages, texte des entrées et résultats présent. Les deux vues plein écran occupent le viewport avec une marge de 22 px.

![Tableau de bord](phase-2-dashboard.png)

![Calcul et résultats](phase-2-results.png)
