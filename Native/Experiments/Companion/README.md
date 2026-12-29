# ChromaX, compagnon de Synapse (essai)

ChromaX s'ouvre en onglet de Synapse, à la demande d'Erwin. Si l'onglet est refusé, il s'ouvre dans sa propre fenêtre, comme Chroma. L'écran montre l'état de la connexion, les claviers branchés, le choix de vitrine et la compatibilité des claviers Razer sur Mac.

**État au 29/12/2026 :** sur le Mac d'essai (AppEngine 4.4.25.194), ChromaX s'ouvre en onglet de Synapse, avec son titre et son icône. Couleurs, vitrines et ChromaX marchent dans un seul Helper. Erwin a confirmé la bascule entre les deux vitrines.

- **Vitrine et Synapse :** la vitrine remplace l'onglet « 403 Forbidden » que Synapse ouvre pour l'Ornata. Un clic sur l'Ornata dans Synapse et « Ouvrir la vitrine » dans ChromaX ramènent ce même onglet.
- **Installé comme service** le même jour (commit 33ceaa7) : couleurs et ChromaX prêts 74 s après l'ouverture de Synapse. Le lancement après un redémarrage du Mac n'est pas encore vérifié.
- **Ouvrir Synapse avant Chroma.** Sinon ChromaX ne démarre pas : quitter complètement Razer, puis ouvrir Synapse.
- **En arrière-plan**, Razer met l'onglet en veille après 2 minutes, malgré `canHibernate=0`. Il se recharge au clic. La fenêtre de service cachée n'est pas concernée.
- **Info-bulle des onglets :** Razer l'ajoute dans la page (`#tooltip-id`) avec un style en ligne. `companion.html` doit autoriser ce style, sinon l'info-bulle s'étale et repousse l'écran.

## Comment Chroma s'ouvre

Lu dans les pages publiques de Synapse pour Mac. Synapse et Chroma tournent dans le même moteur. Synapse ouvre Chroma avec `window.open` et les options `policy=5,app_name=chroma-app`, une taille et un titre. ChromaX fait la même demande avec `app_name=chromax` pour sa fenêtre de secours. Pour son onglet, il reprend la demande de la vitrine (`attachToWindow=synapse`), voir `open.mjs`.

- **Le lanceur de Synapse** a une liste d'applications écrite dans le code de Razer (Chroma, Synapse, Streamer Companion, Virtual Ring Light). ChromaX n'y apparaîtra pas sans modifier les pages de Razer, ce que ce projet ne fait pas. C'est le Helper qui l'ouvre.
- **Le Dock** garde une seule entrée « Razer » pour toutes les fenêtres : `SetWindowAppId`, qui les sépare, n'est pas pris en charge sur Mac.

## Essai sur le Mac

`companion.py` remplace `Showcase/combined.py`, avec les mêmes options : couleurs, vitrines et ChromaX dans un seul Helper. Arrêter d'abord tout autre Helper, puis :

```sh
cd Native/Experiments/Companion
python3 companion.py --check   # vérifie, n'ouvre rien
python3 companion.py           # puis ouvrir Synapse
```

Les couleurs démarrent d'abord. Après leur « PRET », ChromaX ouvre son onglet sans prendre le focus ; `COMPAGNON` dans le Terminal dit que la page est chargée, son emplacement se vérifie à l'œil. La vitrine ne s'ouvre plus seule : c'est le bouton « Ouvrir la vitrine ». Les touches enregistrées restent appliquées, grâce à la fenêtre de service cachée de la vitrine.

Aperçu sans Mac, avec des données d'exemple : servir ce dossier et ouvrir `companion.html?demo`.

## Installer

`install.py` installe ChromaX comme service de la session macOS : il attend Synapse, sans le lancer. Il remplace le service des couleurs seules (`SameRuntime`), qui doit déjà être installé.

```sh
python3 install.py install             # affiche le plan, n'écrit rien
python3 install.py install --confirm   # quitter Razer avant
python3 install.py undo --confirm      # remet le service des couleurs
```

- Fichiers et journal : `~/Library/Application Support/OrnataChroma/ChromaX`, service `local.chromax.helper`.
- L'ancien service reste dans `SameRuntime`, sa déclaration dans `service-avant-chromax.plist`. En cas d'échec, il est remis automatiquement.
- Relancer la commande met à jour ChromaX et garde la version précédente dans `ChromaX.ancien-<date>`.
- Avant chaque installation, augmenter le numéro de `version.json` et compléter [VERSIONS.md](VERSIONS.md).
- Tant que ChromaX est installé, ne pas utiliser `SameRuntime/install_helper.py` : les deux services se gêneraient.

## Lien avec les vitrines et les couleurs

`companion.py` est `Showcase/combined.py` avec l'écran ChromaX en plus. L'écran relit l'état toutes les 5 secondes :

- `helper` dans `GET /state` : la fenêtre de service répond.
- `mode` : `windows` = les deux vitrines sont disponibles, `simple` = seulement la vitrine maison, absent = aucune.
- Le choix est lu dans `localStorage`, clé `chromax-542-showcase`. Pour en changer, l'écran envoie `{choose: 'windows'}` ou `{choose: 'simple'}` sur le `BroadcastChannel` `chromax-542` et attend que la fenêtre du Helper l'enregistre : elle remet d'abord les touches en état. L'écran n'écrit jamais ce choix lui-même.
- Adresses : `/synapse/products/542/ui/` (Portage) et `/showcase.html` (Fait maison).

`colors` dans `GET /state` vaut `starting` ou `ready`. Absent, l'écran affiche « Non vérifiées ».

Les noms des deux sortes de lumières sont dans `NAMES` (`model.mjs`) : « LED Chroma » pour les couleurs, « Voyants d'état » pour Ver. Num, S, M et G. L'étape des voyants vient de la PR 24 et n'apparaît que si le Helper donne ces informations :

- `lightsAccess` : réponse de macOS pour « ChromaX LED » (`granted`, `denied`, `unknown`, `missing`). `lights` : cause du dernier échec, absent si tout va bien.
- `GET /lights/settings` ouvre « Surveillance des entrées » dans Réglages Système.
- « Choisir leur rôle » ouvre la vitrine Portage avec `?panel=lights`.

Aperçu : `companion.html?demo=voyants`.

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
python3 -B test_install.py
```
