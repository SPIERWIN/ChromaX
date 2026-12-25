# Atelier clean-room — planification hors ligne, fixture uniquement

**Ce livrable n’est pas le configurateur de Razer Synapse.** C’est une interface originale de planification de démonstration ; aucune intégration native, aucune personnalisation effective. `Appliquer au clavier` est désactivé et la fonction de modèle `nativeApply()` refuse toujours. Le 403 du configurateur 542 n’est ni contourné ni corrigé par ce projet.

## Aperçu et limites

`Configurator-fixture.html` est un fichier HTML autonome qui peut être ouvert manuellement dans un navigateur ordinaire si l'utilisateur souhaite inspecter la maquette. Il n’est jamais ouvert par le build ou les tests. Il ne communique pas avec Synapse, le helper RGB ou les périphériques.

1. Sélectionner l'une des deux positions fictives candidates (Demo A ou Demo B) dans les rectangles ou les boutons accessibles.
2. Choisir l’usage fictif de destination, proposer l'association.
3. Examiner la liste, valider la simulation, annuler la dernière proposition ou tout annuler.
4. Après validation, afficher le JSON déclaratif `draft-v1` dans la page. Aucun fichier système n’est écrit, aucun téléchargement ou import de profil natif n’est déclenché. La sélection/copie manuelle du texte relève de l'utilisateur.

Les quatre positions de la géométrie sont **fictives**, et non un dessin de l’Ornata 105 touches. La géométrie `geometry-v1/fixture.json` et son validateur propre sont séparés de la table des deux usages de démonstration `bindings.fixture.json` (USB HID page 0x07, usages lettre 0x04 et 0x05). Il n'y a pas d'inférence légende→usage, ni géométrie vendor, ni association matérielle réelle. Les deux positions autres que `primary` sont désactivées. Futurs dessins complets : mesures indépendantes documentées, pas de réutilisation de `fr.json` ou de ressources propriétaires sans droits établis.

## Sources originales

- `planner.mjs` : logique pure, fixture, capacités bloquées, proposition bornée, validation stricte, révision, annulation et export.
- `bindings.fixture.json` : association explicite et purement fictive de deux IDs de géométrie vers des constantes d'usage. Ni données personnelles ni code constructeur.
- `interface.js`, `template.html`, `style.css` : UI originale en français, boutons et sélecteur natifs, texte via `textContent`, aucun écouteur de frappe, aucune API matérielle, aucune requête réseau ni persistance.
- `build.mjs` : lit uniquement les fichiers fixes du projet pour produire un HTML autonome avec CSP fermée (`default-src 'none'`, `connect-src 'none'`, seules les empreintes exactes du script et du style sont autorisées). Aucune ouverture automatique.
- `test_planner.mjs` et `test_artifact.mjs` : tests source-only, y compris faux DOM en mémoire (clics synthétiques, pas de navigateur).

La référence de conception est [Clean-room-configurator.fr.md](../Clean-room-configurator.fr.md). Les constantes d'usage sont définies publiquement dans [USB-IF HID Usage Tables 1.7](https://www.usb.org/document-library/hid-usage-tables-17), sans preuve de capacité d'affectation sur le 542.

## Reproduction et recette exclusivement synthétique

Depuis ce sous-répertoire :

```sh
node build.mjs
node test_planner.mjs
node test_artifact.mjs
```

**Dernière vérification, 24/12/2026 :** 20/20 cas de logique PASS, et test d'artefact déterministe / interaction faux DOM PASS. Les contrôles incluent le refus des données privées/inattendues, du profil non fictif, d'une révision périmée, des doublons, des modifiers et capacités non prouvées, ainsi que l'absence de voies réseau/natives. Le jeu de géométrie comporte 4 positions fictives et 2 associations candidates ; aucune couverture des 105 touches physiques ni réaffectation matérielle n'est démontrée. Aucun navigateur, Synapse, clavier ou compte n'est consulté pendant les tests.

Le futur adaptateur nécessiterait une intégration autorisée, documentée pour le 542 Mac, et des preuves de lecture, modification, restauration et isolation réelles. En l'état, il n'existe pas dans ce dossier. Le livrable ne fait pas partie de l'installation active ni de l'installateur RC RGB.
