# Matrice de qualification de fiabilité RGB

Cette grille est un modèle de recette, pas un résultat de test. Elle complète le [compte rendu de réactivation](14-reactivation-rgb.md) et le [registre historique](../VALIDATION.md) sans modifier les conclusions de ces documents. Elle s'applique à une version candidate identifiée et à un périmètre annoncé, non à tous les périphériques Razer.

## Comment renseigner la grille

- **PASS** : preuve correspondant au critère, à la version et au périmètre exacts de l'essai.
- **ÉCHEC** : observation incompatible avec le critère, y compris une échéance dépassée.
- **BLOQUÉ** : prérequis, autorisation ou moyen de vérification indisponible.
- **NON TESTÉ** : aucune preuve suffisante. Ce statut ne vaut jamais PASS.
- **Hors périmètre** : fonctionnalité volontairement exclue de la version annoncée ; justifier l'exclusion, sans lui attribuer de preuve.

Pour chaque ligne, consigner le statut, le nombre d'essais et d'échecs, la catégorie de preuve (isolée, native ou physique), ainsi qu'un résumé anonyme. Ne pas publier de journal brut ou d'informations identifiant une machine ou un utilisateur. Une observation historique ne devient pas automatiquement un PASS pour une nouvelle version.

## Critères d'acceptation

| ID | Critère | Preuve minimale | Statut candidat |
|---|---|---|---|
| R01 | Correspondance de version | Identité du lot testé et du lot proposé, provenance des sources originales établie | NON TESTÉ |
| R02 | Précontrôles et garde-fous | Contrôles d'identité et d'intégrité conservés ; essais isolés de refus réussis | NON TESTÉ |
| R03 | Cycle d'initialisation | Transfert terminé normalement dans les limites déclarées ; pas d'instance concurrente non maîtrisée | NON TESTÉ |
| R04 | Disponibilité matérielle | État prêt et communication constatés sur le périphérique physique, distincts du transfert | NON TESTÉ |
| R05 | Admission dans Studio officiel | Clavier complet visible dans le véritable Studio, distinct d'une vue de simulation ou d'une carte produit | NON TESTÉ |
| R06 | Interaction lumineuse physique | Correspondance observable d'un changement lumineux dans l'interface et sur le clavier réel | NON TESTÉ |
| R07 | Répétabilité | Plusieurs cycles indépendants, comptés avec leurs échecs et leurs refus | NON TESTÉ |
| R08 | Reprise après fermeture normale | Nouveau cycle atteignant R04 à R06 après arrêt et relance complets | NON TESTÉ |
| R09 | Redémarrage de la machine | Nouveau cycle atteignant R04 à R06 après redémarrage intégral | NON TESTÉ |
| R10 | Périphérique absent ou retiré | Absence de faux état prêt ; comportement sûr et explicite, distinct d'une preuve de reconnexion | NON TESTÉ |
| R11 | Annulation et échec | Sortie contrôlée, aucune commande matérielle injustifiée, résultat d'échec correctement signalé | NON TESTÉ |
| R12 | Mise à niveau et retour arrière | Préservation vérifiée des versions, des protections et de l'état précédent dans un essai autorisé | NON TESTÉ |
| R13 | Démarrage automatique annoncé | Fonctionnement du lot réellement installé et de sa reprise automatique si revendiquée | NON TESTÉ |
| R14 | Validation indépendante | Nouvelle machine ou autre environnement de référence ; mêmes critères, version et limites explicités | NON TESTÉ |

Les critères R01 à R06 séparent l'identité du logiciel, son cycle de vie, la disponibilité matérielle et la preuve fonctionnelle. Ils ne sont pas interchangeables. Les lignes R07 à R14 évaluent la robustesse, l'installation et la portée des affirmations. Les objectifs de répétition et la règle de sortie d'une version doivent être annoncés avant la recette ; conserver aussi les résultats négatifs.

## Règles d'interprétation

| Affirmation | Conditions minimales |
|---|---|
| Fonctionnement RGB observé | R04 à R06 prouvés pour le même cycle ; nature expérimentale précisée. |
| Version reproductible sur le périmètre testé | R01 à R08 et R10 à R11 prouvés pour le lot proposé ; aucune extrapolation au redémarrage intégral. |
| Installation persistante validée | Critères précédents et R09, R12, R13 prouvés pour ce lot ; aucun succès ponctuel substitué à une recette de version. |
| Portée indépendante établie | R14 prouvé en plus des critères correspondant à la revendication ; limité aux environnements effectivement testés. |

Les fonctions suivantes suivent des recettes séparées : la visibilité dans Jeux associés, la configuration native des touches et les affectations Macro, les événements Chroma SDK de jeux, la synchronisation effective des profils. Ni un succès RGB ni une présence dans une liste ne les valident. Sans preuve propre, elles restent non validées.

Un essai bloqué ou échoué ne peut pas être remplacé par une simulation. La grille ne donne pas d'autorisation d'intervenir sur une session fonctionnelle.
