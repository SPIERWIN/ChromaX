# ChromaX, compagnon de Synapse

ChromaX s'ouvre en onglet de Synapse. L'écran montre l'état de la connexion, les claviers branchés, le choix de vitrine et la compatibilité des claviers Razer sur Mac. Si l'onglet est refusé, il s'ouvre dans sa propre fenêtre, comme Chroma.

`companion.py` est le service installé sur le Mac : il réunit les couleurs, les vitrines et cet écran.

- **Vitrine et Synapse :** la vitrine remplace l'onglet « 403 Forbidden » que Synapse ouvre pour l'Ornata. Un clic sur l'Ornata dans Synapse et « Ouvrir la vitrine » dans ChromaX ramènent ce même onglet.
- **Ouvrir Synapse avant Chroma.** Sinon ChromaX ne démarre pas : quitter complètement Razer, puis ouvrir Synapse.
- **En arrière-plan**, Razer met l'onglet en veille après 2 minutes, malgré `canHibernate=0`. Il se recharge au clic. La fenêtre de service cachée n'est pas concernée.
- **Info-bulle des onglets :** Razer l'ajoute dans la page (`#tooltip-id`) avec un style en ligne. `companion.html` doit autoriser ce style, sinon l'info-bulle s'étale et repousse l'écran.

## Comment Chroma s'ouvre

Lu dans les pages publiques de Synapse pour Mac. Synapse et Chroma tournent dans le même moteur. Synapse ouvre Chroma avec `window.open` et les options `policy=5,app_name=chroma-app`, une taille et un titre. ChromaX fait la même demande avec `app_name=chromax` pour sa fenêtre de secours. Pour son onglet, il reprend la demande de la vitrine (`attachToWindow=synapse`), voir `open.mjs`.

- **Le lanceur de Synapse** a une liste d'applications écrite dans le code de Razer (Chroma, Synapse, Streamer Companion, Virtual Ring Light). ChromaX n'y apparaîtra pas sans modifier les pages de Razer, ce que ce projet ne fait pas. C'est le Helper qui l'ouvre.
- **Le Dock** garde une seule entrée « Razer » pour toutes les fenêtres : `SetWindowAppId`, qui les sépare, n'est pas pris en charge sur Mac.

## Lancer depuis les sources

Pour l'usage courant, passez par l'[installateur](../../../README.md#installation). Pour essayer un changement, retirez d'abord le ChromaX installé, qui occupe le même port, puis :

```sh
python3 companion.py --check   # vérifie, n'ouvre rien
python3 companion.py           # puis ouvrir Synapse
```

Il faut `model.json` dans `Native/hid542_live` (voir [Porter un nouveau clavier](../../../Wiki/13-portage-nouveau-produit.md)). Les couleurs démarrent d'abord. Après leur `PRET`, ChromaX ouvre son onglet et le journal affiche `COMPAGNON`.

Aperçu sans Mac, avec des données d'exemple : servir ce dossier et ouvrir `companion.html?demo`.

## Service

`install.py` écrit et charge le service `local.chromax.helper` ; [`Installer/chromax_setup.py`](../../../Installer/chromax_setup.py) l'appelle après avoir préparé Python, le module du clavier et ChromaX LED.

- Fichiers et journal : `~/Library/Application Support/OrnataChroma/ChromaX`.
- La version précédente est gardée dans `ChromaX.ancien-<date>` et remise en place si l'installation échoue.
- À chaque version, augmenter `version.json` et compléter [VERSIONS.md](VERSIONS.md).

## Lien avec les vitrines et les couleurs

L'écran relit l'état toutes les 5 secondes :

- `helper` dans `GET /state` : la fenêtre de service répond.
- `mode` : `windows` = les deux vitrines sont disponibles, `simple` = seulement la vitrine maison, absent = aucune.
- Le choix est lu dans `localStorage`, clé `chromax-542-showcase`. Pour en changer, l'écran envoie `{choose: 'windows'}` ou `{choose: 'simple'}` sur le `BroadcastChannel` `chromax-542` et attend que la fenêtre du Helper l'enregistre : elle remet d'abord les touches en état. L'écran n'écrit jamais ce choix lui-même.
- Adresses : `/synapse/products/542/ui/` (Portage) et `/showcase.html` (Fait maison).

`colors` dans `GET /state` vaut `starting` ou `ready`. Absent, l'écran affiche « Non vérifiées ».

Les noms des deux sortes de lumières sont dans `NAMES` (`model.mjs`) : « LED Chroma » pour les couleurs, « Voyants d'état » pour Ver. Num, S, M et G. L'étape des voyants n'apparaît que si le Helper donne ces informations :

- `lightsAccess` : réponse de macOS pour « ChromaX LED » (`granted`, `denied`, `unknown`, `missing`). `lights` : cause du dernier échec, absent si tout va bien.
- `GET /lights/settings` ouvre « Surveillance des entrées » dans Réglages Système.
- « Choisir leur rôle » ouvre la vitrine Portage avec `?panel=lights`.

Aperçu : `companion.html?demo=voyants`.

## Le catalogue

`catalog.json` a été relevé en décembre 2026 ; `id` est le numéro de produit Razer (le PID USB pour les modèles connus d'OpenRazer). Il couvre les claviers externes et pavés de jeu, pas les ordinateurs portables ni les souris.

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
