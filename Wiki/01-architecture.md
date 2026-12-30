# Architecture

ChromaX ajoute l'Ornata Chroma (produit Razer 542, USB `1532:021E`) au moteur officiel de Razer, en marche sur le Mac. Il ne modifie ni l'application de Razer, ni sa signature, ni les pages de Synapse.

```mermaid
flowchart TD
    S["Synapse, ouvert normalement"] --> E["Moteur Razer signé (AppEngine)"]
    H["Service ChromaX<br>companion.py, 127.0.0.1:3000"] -->|"second lancement : ouvre une page locale"| E
    E --> P["Page locale ChromaX"]
    P --> M["Module du clavier 542<br>couleurs"]
    P --> V["Vitrine et moteur des touches"]
    P --> O["Onglet ChromaX dans Synapse"]
    M --> C["Chroma Studio"]
    H --> L["ChromaX LED<br>voyants 1, S, M, G"]
    C --> K["Ornata Chroma"]
    V --> K
    L --> K
```

## Les parties

| Partie | Dossier | Rôle |
|---|---|---|
| Installateur | `Installer/` | Prépare, met à jour et retire ChromaX pour un compte du Mac |
| Service | `Native/Experiments/Companion/companion.py` | Attend Synapse, vérifie le moteur, sert les pages locales |
| Couleurs | `Native/Experiments/SameRuntime/`, `Native/hid542_live/` | Ouvre l'Ornata et la déclare au moteur d'éclairage |
| Touches | `Native/Experiments/Showcase/` | Vitrines, macros, Fn, pavé numérique et voyants |
| Onglet | `Native/Experiments/Companion/` | État de la connexion, choix de vitrine, catalogue |

Les dossiers s'appellent encore `Experiments` : c'est leur nom d'origine, et leur contenu est bien celui de la version publiée.

## Au démarrage

1. Le service `local.chromax.helper` démarre à l'ouverture de session et attend Synapse. Il ne le lance jamais.
2. Il vérifie l'empreinte et la signature du moteur. Pour une version inconnue, il s'arrête sans rien ouvrir.
3. Quand Synapse est l'instance principale de Razer, il demande au moteur d'ouvrir la page `http://localhost:3000/`.
4. Cette page trouve l'Ornata, lit son micrologiciel et sa disposition, puis charge le module du clavier.
5. Le moteur d'éclairage prend le relais : le journal affiche `PRET`, et Studio peut dessiner le clavier.
6. L'onglet ChromaX s'ouvre dans Synapse, et la dernière configuration des touches est appliquée.

À la fermeture de Synapse, le service remet les touches en état et attend l'ouverture suivante.

## Ce que l'installateur écrit

| Emplacement | Contenu |
|---|---|
| `~/Library/Application Support/OrnataChroma/ChromaX/` | Les fichiers de ChromaX et son journal `helper.log` |
| `…/OrnataChroma/Python-<version>/` | Le Python livré avec ChromaX |
| `…/OrnataChroma/ChromaX LED.app` | Le programme des voyants |
| `…/OrnataChroma/ChromaX.ancien-<date>/` | Les versions précédentes |
| `…/OrnataChroma/same-runtime-compat-542.json` | De quoi annuler la ligne ajoutée à la liste de Synapse |
| `~/Library/LaunchAgents/local.chromax.helper.plist` | Le service |
| `~/Library/Caches/ChromaX/` | La copie locale de la page de la vitrine Portage |

Une seule donnée de Synapse est modifiée : la liste locale `aioDevices` des claviers connus, qui reçoit « Ornata Chroma, 542 ». Cela se fait Razer fermé, avec un journal qui permet de revenir en arrière.

## Règles du serveur local

- Il écoute seulement sur `127.0.0.1` et refuse les demandes venues d'un autre site.
- La page Portage de Razer ne peut parler qu'à ce serveur, grâce à sa politique de sécurité (CSP).
- Aucune touche tapée n'est écrite dans le journal.
- Une seule tentative de plus en cas d'échec, et jamais après avoir ouvert le clavier.
