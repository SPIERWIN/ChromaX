# Collecte manuelle originale (source-only)

Un contributeur peut remplir un gabarit pour décrire les positions de touches qu'il a réellement mesurées. **La déclaration du contributeur est vérifiée en structure, pas en vérité physique ni en droit de redistribution.** Le résultat reste un brouillon non vérifié, sans modèle de clavier, HID, LED, série, compte, profil, code ni image constructeur. Le programme ne contacte ni Razer ni le réseau, ne lit pas le matériel, écrit exclusivement sur la sortie standard et n’active ni le Bridge, ni Synapse. 

Le format `geometry-v1-measurement-draft` est volontairement distinct : les brouillons normalisés ne sont pas chargés par le validateur `geometry-v1` actuel ni par le mini-configurateur fixture-only. Le passage vers des mesures admises nécessitera une revue de provenance, une nouvelle version explicite du format et des vérifications séparées. Toute carte réellement exploitable en matériel est hors périmètre. Aucun changement de pins ou d'installation active.

## Saisie guidée

Dans ce dossier, avec Node :

```sh
node collect.mjs template 12 > mon-brouillon.json
```

Remplacez 12 par le nombre de touches que vous allez mesurer (1–256). Le gabarit obtenu ne contient aucune valeur de mesure ; les IDs `local-key-001...` sont uniquement des identifiants locaux inventés. Éditez le fichier avec un éditeur texte. Un JSON partiel ou sans déclaration ne passera pas le contrôle.

1. Choisissez un clavier qui vous appartient ou dont vous avez l'autorisation de mesurer ; ne mesurez que ses positions physiques visibles. Créez vos propres mesures : ni catalogue, ni SVG, ni manifeste, ni image constructeur. N'attachez aucune photo, nom, numéro de série ou donnée de votre compte. Le fichier ne doit pas contenir un identifiant privé même dans une légende.
2. Relevez toutes les distances en millimètres depuis le même repère : coin supérieur gauche de votre zone de touches. `x` vers la droite, `y` vers le bas. Mesurez `referencePitchMm`, la distance horizontale de centre à centre entre deux touches adjacentes de taille standard réellement observées ; ne supposez pas une valeur nominale. `canvas.width`/`canvas.height` = dimensions de la zone mesurée. Précision autorisée : 0,01 mm. Les mesures doivent rester réalistes ; l'outil ne remplace ni votre méthode de mesure ni votre contrôle de la photo.
3. Dans `provenance.method`, choisissez `direct-ruler` (règle), `direct-caliper` (pied à coulisse), ou `owned-overhead-photo` (propre photo mise à l'échelle par mesure réelle). Les quatre attestations sont initialement `false` ; passez chacune à `true` uniquement si elle est exacte : mesures originales, autorisation de mesurer le périphérique, aucune donnée constructeur, aucun identifiant privé. Aucune valeur par défaut ne certifie ces points.
4. Pour chaque ligne `keys`, remplissez `label` avec la légende visible (NFC, sans contrôles, longueur 1–60), `category` parmi `primary`, `function`, `modifier`, `navigation`, `numpad`, et `rect` : `x,y,width,height` de sa surface rectangulaire. Renommez l'ID local si utile, sans y mettre d'identifiant privé ; commencez par `local-key-`. Gardez `source:"manual-observation-unverified"`. Supprimez les lignes non mesurées plutôt que d'inventer une valeur. Les formes non rectangulaires (p. ex. Entrée ISO) nécessiteront une future version de représentation : omettez-les pour ce brouillon. Gardez `coverage:"partial"` même si vous pensez avoir terminé ; cet outil ne vérifie pas le nombre de touches réelles.
5. Vérifiez le fichier sans l'envoyer nulle part :

```sh
node collect.mjs validate mon-brouillon.json > mon-brouillon-canonique.json
node collect.mjs normalize mon-brouillon.json > mon-brouillon-unites.json
```

L'export normalisé divise les positions par votre pas réellement mesuré et arrondit les extrémités à 0,001 unité de touche pour préserver les bords adjacents. Un contrôle refuse les rectangles chevauchants, hors zone, ou trop petits après normalisation. Les sorties conservent le statut **brouillon** et la provenance déclarative ; elles ne sont ni `fr.json` ni une carte HID/LED, ni un jeu de données natif Synapse.

Ne joignez un fichier à une future contribution qu'après avoir relu ses mesures et ses déclarations, supprimé les détails privés, puis obtenu la clarification des droits de publication. Les valeurs jamais mesurées restent absentes. Aucune conversion automatique ni intégration matérielle n'est fournie.

## Essais (fixture synthétique exclusivement)

```sh
node --test test_measurements.mjs
node collect.mjs validate fixture-measurement.json
node collect.mjs normalize fixture-measurement.json
```

`fixture-measurement.json` contient 3 rectangles inventés pour les tests ; son scope est `synthetic-fixture`, sa méthode `synthetic-demo` et ses attestations de mesure/autorisation réelles sont fausses. Un chemin de déclaration manuelle est testé **uniquement en mémoire** avec des nombres simulés, sans produire de document présenté comme réel. L'outil ne lit aucune ressource fournisseur et ne change aucun fichier de l'installation.
