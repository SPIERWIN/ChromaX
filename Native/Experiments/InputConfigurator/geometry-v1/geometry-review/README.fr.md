# CX-016 — générateur hors installation, géométrie de RELECTURE

Expérience originale isolée. Aucun accès à Synapse, au matériel, à l'installateur, aux profils ou aux ressources constructeur. Réutilise les dépendances originales déjà présentes dans le dossier parent du commit PR2 b07cf1d9af45c5cac0c7520788288c1a43a8e731, sans copie supplémentaire. Le validateur fixture-only refuse ce nouveau schéma. Rien dans l'installation active n'est modifié.

## Chemin utilisateur, local, stdout uniquement

```sh
node collect-review.mjs template > mesures-a-completer.json
node collect-review.mjs plan
# Compléter par des mesures originales et des déclarations sincères, conformément au contrat de mesures PR2.
node collect-review.mjs review mesures-a-completer.json > geometrie-relecture.json
```

La commande `template` donne les 105 identifiants neutres du gabarit ISO complet conventionnel (pas une carte Ornata mesurée), `plan` compte les positions planifiées. `review` refuse le gabarit vide, 104 lignes ou moins, identifiant étranger, doublon, ligne malformée, rectangle chevauchant/hors-cadre, erreur de provenance ou scope synthétique. Le champ `coverage:partial` du **document de mesures existant** reste obligatoire : il indique que la vérification physique reste incomplète. Le nouveau contrôle exige séparément que la totalité des 105 lignes attendues soit soumise. Une collection partielle n'est jamais promue en carte complète.

La sortie est `iso105-geometry-review-v1`, `scope:original-declared-review-only`, dimensions normalisées en unités de touche : 105 IDs neutres dans l'ordre stable du plan, rectangles, méthode déclarée et attestations déclarées. Aucune légende libre du contributeur, donnée d'identité, code HID, LED, mapping, donnée de profil, propriété de modèle, image constructeur ni `fr.json` généré. La déclaration originale est **nécessaire mais insuffisante** : les champs de vérification physique/provenance externe sont toujours `not-verified`. `installEligible`, `manifestEligible`, `mappingEligible` restent `false`. Cette sortie est incompatible avec le validateur `geometry-v1` d'origine et n'est pas un format d'installation.

**Limite importante** : le format historique de mesures accepte uniquement des rectangles. Une touche non rectangulaire (Entrée ISO notamment) ne doit jamais être approximée ou déformée pour obtenir 105 lignes. Dans ce cas le relevé reste incomplet/non admissible ; il faut une extension de mesure de formes originale et revue au préalable. Aucun exemple de données fabriqué pour faire semblant d'avoir relevé le vrai 542 n'est fourni.

`node collect-review.mjs install ...` est un garde explicite qui refuse avant toute lecture de fichier et ne lance aucun installateur. Cette expérience ne modifie pas le comportement de l'installateur existant ; elle n'offre simplement aucun chemin pour lui fournir cette sortie. L'installation réelle et le mapping sont hors scope et nécessiteraient leurs propres preuves indépendantes et une voie autorisée. Aucune option ne rend ces booléens vrais.

Le CLI lit un fichier JSON local régulier d'au plus 256 KiB (lien final refusé, pas de FIFO ni accès réseau), vérifie qu'il n'a pas changé durant la lecture, puis écrit exclusivement sur stdout après validation. Les messages d'erreur n'affichent pas les chemins ou données saisies. Le module est destiné à des documents locaux fournis volontairement, pas à une isolation contre des mutations du même processus ni des Proxy arbitraires. Choisir un chemin et une destination sûrs ; ne jamais rediriger la sortie vers un fichier actif.

## Vérification

```sh
node --test test_review.mjs
shasum -a 256 -c SHA256SUMS
```

10/10 tests synthétiques PASS. Tous les rectangles de test sont inventés en mémoire. Les déclarations de type contribution originale sont simulées uniquement pour exercer le chemin de validation de la revue, pas pour établir leur vérité. Les fichiers d'entrée de test temporaires sont supprimés. Tests CLI réels : template/plan, refus blank/partial/synthetic, succès sur document inventé complet **avec sortie non installable**, déterminisme, refus lien/oversize/malformed, et `install` refusé même sur entrée complète. Aucune mesure indépendante du véritable clavier, preuve de provenance externe, rendu Synapse ou installation n'a pu être vérifiée : il n'existe pas de jeu de mesures indépendant fourni pour ce test.
