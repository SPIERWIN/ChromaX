# Hôte communautaire ChromaX — contrat UI/backend v1

**Proposition pour acceptation · CX-018 · 24/12/2026**

Ouvrir une fenêtre locale intitulée « ChromaX communautaire — simulation ». Elle affiche une illustration ISO105 et permet, dans un scénario explicite, de préparer des propositions en mémoire. L’ouverture est une action de l’utilisateur, indépendante du lancement de Synapse. Le dernier essai de la page produit Mac 542 a reçu HTTP 403. La reconnaissance du produit et les effets RGB ont leurs propres preuves. La lecture individuelle des affectations reste à établir. [Validation du projet](../../../VALIDATION.md)

## Décision et réemploi

| Composant original | Décision pour l’hôte |
|---|---|
| `geometry-v1` et relevé manuel | Conserver la validation de provenance pour leurs formats respectifs. Le petit panneau de `geometry-v1` et ses rectangles ne décrivent pas la forme ISO mesurée. La v1 utilise exclusivement le jeu illustratif identifié ci-dessous. Le relevé physique a son propre chantier. |
| `clean-room/planner.mjs` | Garder comme témoin de brouillon hors ligne. Ses deux usages fictifs appartiennent à son propre jeu de quatre positions. L’hôte ISO105 utilise directement des identifiants de positions pour ses propositions. |
| `clean-room-host-witness` et `clean-room-render-gates-variant/host` | Retenir la variante qui sait ouvrir la vue sans profil. Réutiliser `makeFixture`, l’éligibilité et les règles de `createHost`. L’adaptateur traduit ses résultats en états v1. |
| `clean-room-render-gates-variant/chronology` | Employer les préconditions de rendu et de proposition comme oracles de tests. Une observation visuelle exige une fenêtre effectivement vue. |
| `clean-room-adapter-fixture`, `clean-room-adapter-profile-boundaries` et `clean-room-adapter-single-trial` | Références de tests pour la révocation, la concurrence et la restauration vérifiée par relecture. Le backend de vitrine n’a besoin que du brouillon de l’hôte. |

Les variantes et adaptateurs cités sont ceux de la souche originale transmise pour CX-003. Pour le prototype, reprendre seulement les sources originales revues nécessaires. La référence de comportement est la variante ISO105, y compris si le checkout ne contient que le planificateur à quatre positions.

## Frontière et choix des API publiques

Pour le prototype, un document HTML autonome embarque la vue et l’adaptateur de simulation. Le constructeur de l’hôte crée un `MessageChannel` privé et remet directement un port à chacun. Le backend détient l’état, valide les demandes et renvoie des instantanés. La vue ne reçoit aucune fonction d’exécution. Ce transport asynchrone local permet de tester le protocole dans un navigateur ordinaire sans ouvrir de service. Les deux modules partagent la confiance accordée au code embarqué. Aucun message global de fenêtre ne peut ouvrir une session. [WHATWG, canaux et ports de messages](https://html.spec.whatwg.org/multipage/web-messaging.html#message-channels)

Conserver la CSP de l’artefact avec scripts et styles épinglés, `default-src 'none'` et `connect-src 'none'`. Les légendes sont insérées comme texte. Le paquet contient uniquement les ressources originales nécessaires. Ni écoute de frappes, ni stockage de profil, ni lecture de fichiers choisis par la vue. L’hôte utilise sa propre présentation et n’adresse aucune requête à la route officielle.

Une enveloppe macOS ultérieure pourrait charger le seul HTML embarqué avec un accès WebKit limité à ce fichier. Si un backend autorisé exige un processus séparé, réserver l’IPC à un service XPC embarqué avec interface typée fermée, exigences de signature réciproques vérifiées avant activation et invalidation à la déconnexion. Vérifier la disponibilité des méthodes sur les versions macOS ciblées avant d’admettre ce transport. La sélection du service et les exigences de signature appartiennent à l’hôte. [Chargement WebKit](https://developer.apple.com/documentation/webkit/wkwebview/loadfileurl(_:allowingreadaccessto:)) · [Vérification du service](https://developer.apple.com/documentation/foundation/nsxpcconnection/setcodesigningrequirement(_:)) · [Vérification du client](https://developer.apple.com/documentation/foundation/nsxpclistener/setconnectioncodesigningrequirement(_:))

Le SDK Chroma documente des effets de couleur, y compris par touche. Parmi les API examinées, aucune ne documente la lecture et la restauration des affectations Synapse du 542 sur Mac. La v1 garde donc l’application matérielle indisponible. Une future intégration demandera un nouveau contrat et une autorisation spécifique. [Razer, questions techniques sur Chroma RGB, p. 2](https://developer.razer.com/wp-content/uploads/2021/10/Razer-DevCon-QnA-FAQ-RazerChromaRGB.pdf#page=2)

## Contrat fermé du canal

Une session correspond à une paire de ports et à un scénario synthétique choisi à l’ouverture. Le backend construit le scénario depuis trois constantes locales. Changer de scénario ferme les deux ports, abandonne le brouillon et crée une nouvelle session. Une requête en vol au maximum. Chaque message est une chaîne JSON UTF-8 d’au plus 16 Kio, objets à champs exacts, sans clés dupliquées. Refuser les types implicites, champs inconnus, identifiants libres de périphérique et objets transférés. Seule la version entière 1 est admise.

Premier échange, dans le scénario initial sans profil :

```json
{"v":1,"id":1,"op":"view","args":{}}
```

```json
{"v":1,"id":1,"state":{"identity":"chromax-community-fixture","geometry":"host-fixture-iso105-v1","profile":null,"canPropose":false,"canApply":false,"revision":0,"draft":[]}}
```

- **Identité et géométrie.** Les deux chaînes ci-dessus sont constantes. La vue résout la référence de géométrie dans son jeu original embarqué, jamais par URL. Exiger 105 identifiants uniques et le jeu exact partagé avec le backend. Conserver les légendes, formes et coordonnées illustratives propres au jeu. Aucune correspondance position → HID/LED déduite. Si le jeu manque ou diverge, afficher une erreur de géométrie et fermer le canal.
- **Profil et capacités.** Les couples permis pour `(profile, canPropose)` sont `(null,false)`, `("fixture-profile",false)` et `("fixture-profile",true)`. Le backend les dérive du scénario. `canApply` vaut toujours `false`. Les sélecteurs et « Proposer » exigent le troisième scénario. « Annuler » exige en plus un brouillon non vide. « Appliquer au clavier » reste visible et grisé dans tous les cas.
- **Opérations.** `view` accepte seulement `{}`. `propose` prend exactement `{revision,from,to}` et ajoute la paire au tableau ordonné `draft`. Les deux IDs sont distincts et éligibles dans le jeu partagé, chaque source figure au plus une fois. `undo` prend exactement `{revision}` et retire la dernière paire. Chaque entrée du tableau contient seulement `from` et `to`. La réponse de succès contient l’état complet. Aucun verbe d’écriture native.
- **Ordre.** Les ID sont des entiers sûrs consécutifs à partir de 1 par canal. Le backend traite chaque demande une fois, dans cet ordre. Il exige la révision courante pour toute mutation, vérifie capacité et arguments avant mutation, puis incrémente la révision de 1 par changement. Une annulation sur une liste vide avec capacité accordée laisse la révision intacte.
- **Refus.** Pour une enveloppe valide à ID attendu, consommer l’ID et répondre avec les seuls champs `v,id,error`. Valeurs de `error` : `unsupported_op`, `invalid_args`, `unavailable`, `stale_revision`. Le brouillon et la révision sont préservés. Après conflit, relire avec `view`. Enveloppe illisible, version inconnue, ID hors séquence, réponse incohérente, expiration de la requête (2 s) ou fermeture de fenêtre terminent la session. Purger l’état local et désactiver les actions. Une réponse tardive de l’ancien port est ignorée. La reprise démarre à vide sur un nouveau canal.

## Recette d’acceptation proposée pour ERW1-44

| Contrôle | Manipulation et observation attendue |
|---|---|
| Rendu indépendant | Ouvrir le fichier local dans une fenêtre visible. Relever titre, mention de simulation, 105 positions dans la structure accessible et illustration effectivement visible. Joindre capture expurgée et état des boutons. Le comptage DOM seul vérifie la structure. |
| Trois scénarios | Sans profil, puis avec profil sans capacité, l’illustration reste visible et toutes les commandes de proposition sont grisées. Avec capacité fictive, proposer deux positions éligibles distinctes, vérifier la paire et la révision 1, puis annuler et vérifier tableau vide et révision 2. |
| Contrôle côté backend | Envoyer directement une proposition sans capacité, un ID de touche inconnu, une source répétée et une révision périmée dans les scénarios correspondants. Vérifier les refus et relire le même brouillon. Une demande `apply` reçoit `unsupported_op` dans les trois scénarios. |
| Isolation et reprise | Changer de scénario avec une proposition en cours, rejouer une réponse de l’ancien canal, essayer une version inconnue et simuler une expiration. Contrôler la fermeture ou l’ignorance selon le cas et un nouveau brouillon vide. Vérifier en test que les messages globaux sont sans effet. |
| Périmètre | Contrôler CSP, absence de requête réseau à l’ouverture et aux clics, absence d’appel matériel, de permission d’entrée et de persistance. Le bilan conserve séparément résultat automatique, observation visuelle et état du mapping (« non démontré »). |

Le passage à un **mapping effectif** nécessiterait une voie documentée autorisant lecture, écriture et restauration pour la cible individuelle, la lecture initiale du profil et un accord humain distinct. Sur un futur banc autorisé, il faudrait relire la modification, observer volontairement son effet sur la seule touche choisie, contrôler la touche témoin, le clavier intégré et le RGB, puis restaurer et relire le contenu initial. L’échec de restauration arrêterait l’essai. L’acceptation de cette architecture ouvre uniquement le prototype de simulation. [Critères de faisabilité native](Native-feasibility-checklist.fr.md)
