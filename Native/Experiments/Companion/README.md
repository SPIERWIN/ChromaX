# ChromaX, compagnon de Synapse (essai)

ChromaX s'ouvre en onglet de Synapse, à la demande d'Erwin. Si l'onglet est refusé, il s'ouvre dans sa propre fenêtre, comme Chroma. L'écran montre l'état de la connexion, les claviers branchés, le choix de vitrine et la compatibilité des claviers Razer sur Mac.

**État au 29/12/2026 :** sur le Mac d'essai (AppEngine 4.4.25.194), ChromaX s'est ouvert dans sa propre fenêtre à côté de Synapse et a tenu plus de 5 minutes. L'Ornata y est reconnue et « Ouvrir la vitrine » a ouvert le portage en onglet. Erwin a confirmé la bascule entre les deux vitrines. **L'ouverture en onglet n'a pas encore été essayée sur le Mac.**

## Comment Chroma s'ouvre

Lu dans les pages publiques de Synapse pour Mac. Synapse et Chroma tournent dans le même moteur. Synapse ouvre Chroma avec `window.open` et les options `policy=5,app_name=chroma-app`, une taille et un titre. ChromaX fait la même demande avec `app_name=chromax` pour sa fenêtre de secours. Pour son onglet, il reprend la demande de la vitrine (`attachToWindow=synapse`) (`landing.mjs`).

- **Le lanceur de Synapse** a une liste d'applications écrite dans le code de Razer (Chroma, Synapse, Streamer Companion, Virtual Ring Light). ChromaX n'y apparaîtra pas sans modifier les pages de Razer, ce que ce projet ne fait pas. C'est le Helper qui l'ouvre.
- **Le Dock** garde une seule entrée « Razer » pour toutes les fenêtres : `SetWindowAppId`, qui les sépare, n'est pas pris en charge sur Mac.

## Essai sur le Mac

Le port 3000 est partagé : arrêter d'abord le Helper des couleurs et la vitrine. Ensuite :

```sh
cd Native/Experiments/Companion
python3 companion.py --check   # vérifie le moteur, n'ouvre rien
python3 companion.py           # puis ouvrir Synapse
```

`COMPAGNON` dans le Terminal dit que la page est chargée ; son emplacement se vérifie à l'œil. Pendant cet essai, les couleurs sont en pause. « Ouvrir la vitrine » ouvre la vitrine choisie en onglet de Synapse. La liaison avec le clavier passe par la fenêtre de service cachée de la vitrine, que l'écran rouvre si elle disparaît.

Aperçu sans Mac, avec des données d'exemple : servir ce dossier et ouvrir `companion.html?demo`.

## Lien avec les vitrines et les couleurs

`companion.py` est le serveur de la vitrine (`Native/Experiments/Showcase`), avec une autre première page et l'écran ChromaX en plus. L'écran relit l'état toutes les 5 secondes :

- `helper` dans `GET /state` : la fenêtre de service répond.
- `mode` : `windows` = les deux vitrines sont disponibles, `simple` = seulement la vitrine maison, absent = aucune.
- Le choix est lu dans `localStorage`, clé `chromax-542-showcase`. Pour en changer, l'écran envoie `{choose: 'windows'}` ou `{choose: 'simple'}` sur le `BroadcastChannel` `chromax-542` et attend que la fenêtre du Helper l'enregistre : elle remet d'abord les touches en état. L'écran n'écrit jamais ce choix lui-même.
- Adresses : `/synapse/products/542/ui/` (Portage) et `/showcase.html` (Fait maison).

`colors` dans `GET /state` (`ready`, `starting`, `paused` ou `failed`) reste à fournir par un Helper commun. Absent, l'écran affiche « Non vérifiées ».

## Le catalogue

`catalog.json` a été relevé le 29/12/2026 ; `id` est le numéro de produit Razer (le PID USB pour les modèles connus d'OpenRazer). Il couvre les claviers externes et pavés de jeu, pas les ordinateurs portables ni les souris.

| Groupe | Critère |
|---|---|
| `native` | dans `apps-mac.razer.com/synapse/dashboard/AvailableDevices.json` |
| `ported` | porté par ChromaX : l'Ornata Chroma |
| `candidate` | `ui` et `mw` publiés sur `apps.razer.com`, absents du Mac. Aucun essai n'a été fait. |
| `unlisted` | connu d'[OpenRazer](https://github.com/openrazer/openrazer), sans fiche sur `apps.razer.com` |

Les noms viennent de la liste Mac de Razer ou des identifiants d'OpenRazer. Aucun fichier ni image de Razer n'est repris.

## Tests

```sh
node --test companion.test.mjs
python3 -B test_companion.py
```
