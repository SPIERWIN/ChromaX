# PORTAGE — banc source-only portable

Ce lot est une entrée de tests autonome des modules attribués à ChromaX. Il ne
distribue pas la vitrine historique. Le DOM et la remise des réponses WebKit
sont doublés ; le processus Node et le stockage temporaire sont réels.

## Reproduire

Prérequis : macOS/POSIX, Node **26+**, Python **3.9+**, bibliothèques standard.
Pas de npm ni de téléchargement à l'exécution. Sur macOS, `swiftc -typecheck`
est exécuté si la toolchain est disponible ; aucun binaire ni GUI n'est lancé.
Le protocole de stockage existant utilise `/tmp` ; ce lot n'annonce pas Windows.

Depuis ce dossier, y compris une simple copie sans `.git` :

```sh
python3 -I -B audit.py
python3 -I -B test_packaging.py
python3 -I -B recipe.py
```

La recette vérifie les 32 sources, crée un assemblage temporaire neuf, lance les
tests Node, contrôle la fermeture des enfants, la purge des moteurs et
l'immuabilité de l'assemblage, puis retire ses seuls temporaires. Les dépôts
fictifs sont inspectés et retirés avec leur marque de possession. Une erreur
interrompt la recette ; elle ne devient pas une qualification positive.

`INVENTAIRE.txt` est la liste exhaustive du lot, y compris lui-même et
`FILES.sha256`. Ce dernier épingle tous les fichiers sauf lui-même ; son hash
doit être confirmé indépendamment lors de la revue. `SOURCES.json` associe
chaque source à son chemin d'origine et à son SHA-256. Aucune résolution Git
n'est nécessaire pour construire ou tester.

## Base publique et futur diff

Base exacte : `aa496fd58cbe53f4a24a4b1193d15c7cc512927a` de
`https://github.com/SPIERWIN/ChromaX.git`. Le futur diff contient uniquement les
ajouts de `Native/Experiments/InputConfigurator/PORTAGE/`. Aucun fichier public
préexistant n'est modifié. L'historique privé de travail ne doit pas être poussé.

Après revue, appliquer le patch de contenu fourni sur une copie propre de cette
base publique, vérifier `git diff --check`, puis rejouer les trois commandes.
Le patch ne contient ni commit privé ni métadonnées de compte. Cette recette et
ces fichiers ne constituent pas une autorisation de push, PR ou merge.

## Dépendances supprimées et limites

| Ancienne dépendance | Traitement portable |
|---|---|
| CX089 : extraction Git de tout InputConfigurator | Sélection fermée de sources nécessaires ; aucun export global. |
| CX088 : neuf modules lus depuis un objet Git et catalogue de provenance privé | Modules locaux épinglés ; nouveau manifeste **synthetic-package.v1** sans historique privé. L'ancien paquet et son ancien pin ne sont pas revendiqués identiques. |
| Recettes de backend/front/fermeture : objets Git privés chaînés | Assemblage local, ancres strictes et empreintes ; pas de recette historique copiée. |
| Géométrie sérialisée, FR4, coordonnées/alias et positions historiques | Ressources exclues. Grille arithmétique de 105 cellules et sept associations arbitraires au vocabulaire du domaine, aucune correspondance physique. |
| Page HTML générée, image constructeur et modèles propriétaires | Exclus ; aucun HTML livré ni généré. Composition JavaScript destinée au DOM doublé. |
| Hôte Swift et correction de fermeture | Sources conservées et assemblées à l'empreinte corrigée ; barrière statique et typecheck si disponible. Aucun WKWebView exécuté. |

La fixture et son validateur emploient `synthetic-arbitrary-association`.
Les sept associations au vocabulaire du domaine sont arbitraires ; les 98 autres
cellules n'ont pas d'association dans cette fixture. Aucun relevé physique,
aucune correspondance avec une touche réelle ou preuve historique n'est fourni.
Les libellés d'observation et de présentation disent la même chose.

Les adaptations portent sur l'assemblage, les métadonnées de preuve et de
provenance, le checksum isolé, l'environnement des enfants et le delta éphémère
existant (`fsync` incompatible avec le mode permission Node). Le vocabulaire
des usages, les opérations métier, le stockage durable et les refus natifs
restent identiques. Le statut synthétique est reconnu strictement par le
validateur, sans accepter les anciennes prétentions historiques.
Le bundle de test ne prétend pas reproduire octet pour octet la page figée.

## Qualification du lot

- 16 tests Node : initialisation, refus des actions réelles, adversaires de
  contexte/capacités/profils, reprise par nouveau processus, purge, délai et
  réponse tardive, sentinelles fictives non héritées. Le test DOM sélectionne
  une cellule, désélectionne le double puis le rouvre ; il vérifie les libellés
  et les infobulles des 105 cellules. Les deux tests originaux
  de remise `CLOSED` sont rejoués.
- 10 tests de packaging : sources exactes, fichier supplémentaire, corruption,
  lien, manque, racine liée, environnement minimal, descendants réels,
  mutations de fermeture Swift et typecheck. L'audit contrôle l'ensemble du lot.
- Hôte Swift assemblé :
  `e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f`.
  Cette identité relie la source corrigée ; elle ne prouve pas son exécution.

Le timeout WKWebView antérieur n'est pas un succès. L'ancienne preuve native
n'est pas transférée à ce lot. Fidélité visuelle, application native, mapping,
admission Synapse et Goals natifs restent hors qualification. Ce banc autonome
ne remplace ni la preuve matérielle ni une revue indépendante de provenance.

## Licences et revue de provenance

L'ensemble original PORTAGE est distribué sous **GPL-3.0-or-later**, selon la
décision explicite du titulaire du projet du 25 décembre 2026.
[La notice finale](NOTICE-LICENCE.fr.md) couvre nominativement les cinq fichiers
originaux auparavant sans licence explicite, sans changer leurs octets ni leurs
empreintes. `SOURCES.json` distingue cette couverture par notice des licences
déjà présentes dans les en-têtes.

Les fichiers GPL-2.0-or-later gardent leur licence individuelle ; ceux marqués
GPL-3.0-or-later conservent la leur. Toutes les attributions et tous les textes
de licence existants restent conservés. La décision est limitée à ce lot :
aucun changement de licence globale du dépôt, aucun droit accordé sur Razer ou
des tiers. Tout conflit tiers établi doit être signalé et l'élément exclu,
sans relicenciement. L'accord de licence ne vaut pas accord de publication,
push, PR ou merge ; le nouveau lot reste soumis à contre-revue indépendante.

`SOURCES.json` donne les empreintes présentes, les changements et l'empreinte
du fichier dans le précédent lot exact lorsqu'il a changé. « Copie exacte »
désigne une égalité d'octets, pas une certification de droits. Les autres
fichiers sont le packaging, les fixtures synthétiques, les tests, la documentation
et les textes GPL. Aucune dépendance npm n'est incluse. Node, Python et la
toolchain Apple restent externes, non redistribués.
