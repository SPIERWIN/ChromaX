# CX-025 / ERW1-50 — Collecte originale des contours ISO

**WIP privé isolé. Aucune géométrie réelle acquise.** Modèle original `iso105-contour-draft-v1`, indépendant de geometry-v1 fixture-only et du brouillon rectangulaire antérieur. Les 105 IDs neutres ont été comparés à l'outil original ISO105 local : correspondance exacte 105/105 dans le même ordre. Ce n'est pas une carte mesurée d'Ornata 542 ; aucune correspondance HID/LED, carte native, modèle/compte, moteur ou installation. Pas de remplacement de fr.json.

## Saisie

```sh
node collect.mjs template > mon-contour-brouillon.json
node collect.mjs validate < mon-contour-brouillon.json > mon-contour-revu.json
node collect.mjs coverage < mon-contour-revu.json
```

Le gabarit énumère 105 positions sans valeurs : repère et pas à mesurer, canvas et chaque légende/catégorie/vertices à null, déclarations fausses par défaut. Supprimer de la copie soumise les lignes non mesurées, jamais estimer pour compléter 105. Mesurer un clavier dont on est autorisé à relever les cotes, à l'aide d'une règle, d'un pied à coulisse ou de sa propre photo de dessus mise à l'échelle par mesure réelle. Pas d'image, plan ou données du constructeur. Utiliser une zone de référence commune, origine haut gauche, x vers droite, y vers bas. Saisir des entiers en 0,01 mm (100 = 1 mm) ; précision de saisie n'est pas précision instrumentale. `referencePitch` est le pas réellement mesuré ; pas une valeur nominale inventée. Contextualiser le relevé de modèle/édition/disposition via revue humaine séparée sans numéro de série.

Chaque contour possède une suite de 4 à 32 sommets distincts (nombre pair), sans répéter le premier sommet à la fin. Tracer son enveloppe visible orthogonale dans le sens horaire (coordonnées y vers le bas). Toute arête horizontale/verticale doit avoir longueur positive, les angles consécutifs alternent. Une touche non rectangulaire comme Entrée ISO peut être décrite par plus de quatre sommets si réellement orthogonale. L'outil refuse les formes obliques/arrondies non représentables : ne pas les approximer comme mesures réelles ; conserver inconnues jusqu'à futur format. Les étiquettes sont les légendes réellement lues, pas les usages HID.

Choisir méthode `direct-ruler`, `direct-caliper` ou `owned-overhead-photo` et compléter les quatre attestations seulement si elles sont vraies : mesures originales, mesure autorisée, aucune donnée fournisseur, aucun identifiant privé. Les déclarations sont contrôlées structurellement, pas attestées vraies par le programme. Une future revue humaine doit valider provenance, contexte et fidélité ainsi que les droits d'usage/redistribution séparément (CX-022). Le statut reste `not-verified` et `partial`, même avec 105 lignes. Aucun chargement de ce brouillon dans le configurateur existant ; `installationEnabled:false` fixe.

## Contrôle mathématique

Schéma fermé, unicité IDs de la liste neutre, sommets uniques, entier borné 0–500 000 unités (max 5 m), canvas positif, labels structurés et catégories autorisées, refus des champs supplémentaires. Polygone simple sans intersection ou contact d'arêtes non adjacentes, sens horaire et aire signée positive via somme exacte en entiers. Le premier sommet est canonisé en choisissant le minimum (y,x). L'ordre des lignes est le même que le plan ISO105. Pour détecter les chevauchements, on décompose chaque polygone orthogonal en bandes horizontales entre niveaux y distincts ; les intervalles intérieurs x de chaque bande sont obtenus par coupes des arêtes verticales au milieu exact de la bande. Deux clés se chevauchent si et seulement si des bandes et intervalles ont intersection de longueur strictement positive ; partager un bord ou un coin est admis. Cette règle distingue un rectangle dans un creux concave d'un vrai recouvrement et n'utilise pas approximations flottantes. La validation ne certifie pas la précision ou forme visible réelle de la touche.

CLI source-only : validation ou couverture lisent exclusivement stdin, borné à 1 Mio, décodage UTF-8 strict, syntaxe JSON et profondeur bornée, clés JSON dupliquées (même après décodage des escapes) refusées. Aucune lecture de chemin, réseau, matériel, aucun fichier écrit par l'outil ; stdout seulement, refus générique sans fuite de contenu. Les redirections sont des choix explicites de l'utilisateur. Module JS interne prévu pour objets JSON de confiance ; pas de garantie contre Proxy malicieux en mémoire. Les valeurs personnelles cachées dans une légende ne sont pas détectables en général : la revue humaine doit les exclure.

## Essais

```sh
node test_contours.mjs
shasum -a 256 -c SHA256SUMS
```

24/24 réussis sur fixtures exclusivement inventées : contour concave en L, rectangle dans son creux, contact bord/coin toléré, contour à plusieurs intervalles, recouvrement positif même minime, auto-intersection/contacts non adjacents, sommets dupliqués, diagonales, retour, orientation, bornes, unicité, provenance, contrôles JSON, cas 105 rectangles fictifs qui reste non vérifié, déterminisme et CLI. `fixture.json` contient deux formes fictives aux dimensions arbitraires, **pas** des mesures ISO Enter réelles. Un chemin de déclarations manuelles est testé uniquement avec données fictives en mémoire. Aucune nouvelle capacité matérielle.
