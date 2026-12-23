# Architecture — six briques, deux chemins

Le moteur Razer Mac officiel, ses bibliothèques et son exécutable signé restent intacts. Le portage ajoute des composants d'interopérabilité à **une origine locale isolée**. Il n'est pas une extension Razer officiellement approuvée.

| Brique | Chemin stable (57757) | Expérience cache (57759) |
|---|---|---|
| 1 Admission | Deux réponses JSON de catalogue adaptées en mémoire par runtime.py | Catalogues byte-à-byte originaux ; liste additionnelle locale du gestionnaire |
| 2 Initialisation | hid542_live/product.mjs, hid.mjs, dev542/manifest.json | Identique |
| 3 Géométrie | layout.mjs, fr.json, manifeste 542 officiel téléchargé | Identique |
| 4 Bibliothèques | Descripteurs locaux + adaptation index du dashboard, bibliothèques natives installées | Identique |
| 5 Studio | Adaptation ciblée EditorCanvas, événement réel et appareil de scène | Identique |
| 6 Chargeur | runtime.py, lanceur, profil invité, sauvegarde et restauration | Lanceur expérimental séparé, cache strictement limité au module |

![Schéma historique de la voie stable](architecture-ornata.svg)

~~~mermaid
flowchart TD
  A[Catalogues Razer originaux] --> B[Gestionnaire local]
  S[Liste additionnelle 542] --> B
  B --> C[Module 542 local]
  W[Cache du module / 9 ressources] --> C
  C --> D[HID réel / USB 1532:021E]
  C --> E[Moteur éclairage Mac officiel]
  E --> F[Chroma Studio : scène réelle]
  F --> D
  G[Synapse officiel connecté] -. intégration non résolue .-> B
~~~

Quatre adaptations de ressources Razer dans le chemin stable : deux réponses catalogue et deux ressources Web locales. Le chemin cache ne modifie pas les deux catalogues ; il adapte localement l'index du gestionnaire et celui du module pour préparer le cache, en plus des deux adaptations d'affichage/bibliothèques. Six briques ne veut pas dire six fichiers. Aucun code commercial Razer brut, binaire, profil ni compte n'est redistribué. 


## Rafraîchissement du catalogue (Bêta 1.1)
~~~mermaid
flowchart TD
  O[Réponses officielles] -->|succès updateURL| J[Cache DeviceDataJson remplacé]
  J --> G[Recalcul du gestionnaire]
  L[Liste additionnelle locale 542] --> G
  G --> D{Présent une fois et hors inDevelopment ?}
  D -->|Oui| P[542 disponible]
  D -->|Non| X[542 non disponible]
  P --> M[Module 542 requis]
  M --> S[Studio]
  U[Point d'intégration Synapse officiel] -. non trouvé .-> L
~~~
Cette preuve concerne la logique de rafraîchissement ; le schéma historique SVG/PNG décrit le chemin stable de l'Alpha, toujours préservé.
