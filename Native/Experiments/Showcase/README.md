# Vitrine Ornata Chroma dans Synapse (essai)

Deux vitrines au choix, dans un onglet de Synapse :

- **Vitrine Windows** (par défaut) : la vraie page Razer de l'Ornata, adaptée au Mac. Elle permet de changer plusieurs touches, avec raccourcis, touches multimédia et touches désactivées. Les réglages sont gardés d'une fois sur l'autre et restent actifs quand l'onglet est fermé, tant que le Helper tourne.
- **Vitrine ChromaX** : la page faite maison, pour changer une touche ou en inverser deux. Elle sert aussi de secours si la page de Razer est indisponible, ou avec `--simple`.

Un bouton en haut de chaque vitrine passe à l'autre, et le choix est retenu. Le Helper demande au moteur Razer d'ouvrir la vitrine en onglet ; si l'onglet ne s'ouvre pas en 15 s, elle s'ouvre dans une fenêtre.

**État au 29/12/2026 :** les deux vitrines sont confirmées par Erwin sur le vrai clavier, avec B et N inversés, dans un onglet de Synapse. La marche avec les couleurs, les profils, le Turbo, le Snap Tap, le mode Gaming et la fonction texte le sont aussi. Le reste du tableau n'est vérifié qu'avec un faux moteur, essai sur le Mac à faire.

| Option de la page Windows | Sur Mac |
|---|---|
| Touche, raccourci, multimédia, désactiver, profils | Oui |
| Turbo (1 à 20 par seconde) | Oui, pour une touche, un raccourci ou un clic |
| Fonction souris | Oui |
| Hypershift | Oui, avec une touche choisie. Fn aussi depuis la version 0.4.0. |
| Texte, site web | Oui. Seuls les caractères sans effet dans un shell sont acceptés dans une adresse. La table des caractères de Windows est masquée ; le choix d'émojis marche. |
| Raccourcis Windows | Remplacés par leurs équivalents Mac ; ceux qui n'en ont pas sont masqués |
| Mode Gaming | Oui, avec Cmd au lieu de Windows, Cmd + Tab et Cmd + Q. « En jeu uniquement » est masqué : aucune détection des jeux ici. |
| Touche Windows (Cmd) | Oui. La page de Razer la verrouille, comme Fn : `relay.py` la retire de sa liste au moment de la servir. Le mode Gaming la désactive toujours, même réattribuée. Pas encore essayé sur le Mac. |
| Snap Tap | Oui |
| Lancer une application | Oui, choisie dans la liste des dossiers Applications |
| Changer de profil par une touche | Oui. Le moteur renvoie la touche au Helper, qui change le profil. Prévoir aussi une touche de retour dans l'autre profil. |
| Ver. Num, voyants d'état | Oui, vitrine Windows seulement. Voir plus bas. |
| Macros | Oui. « Configurer les macros » ouvre l'onglet MACRO de Synapse, ou l'éditeur ChromaX s'il ne s'ouvre pas. Les macros déjà faites avec l'éditeur ChromaX se modifient par un lien juste en dessous. Cet éditeur : enregistrement des touches et des délais, une ou plusieurs lectures, en boucle, tant que la touche est tenue. Pas de souris dans ces macros. Celles de l'onglet MACRO de Synapse sont proposées aussi, avec « (Razer) » après leur nom. |
| Périphérique voisin, effets et luminosité par une touche | Pas encore |
| Propriétés du clavier Windows | Sans équivalent |
| Éclairage | Dans Chroma Studio |

Le Turbo et les macros remplacent chacun une liste du moteur, commune à tous les périphériques Razer. Ces listes ne sont envoyées que si une touche s'en sert. Un Turbo réglé sur un autre périphérique peut cesser de marcher jusqu'à la réouverture de sa page.

Pour les macros, `razer_macros.py` relit la liste de Razer dans les journaux que Synapse écrit sur ce Mac (`macro*.log` et `background-manager*.log`), sans rien y changer. La vitrine envoie toujours les deux listes ensemble, et recommence quand Razer vient de renvoyer la sienne. Limites : Razer écrit ces journaux toutes les 10 s environ, donc une macro ChromaX peut rester muette pendant ce temps ; les macros ChromaX n'apparaissent pas dans l'onglet de Razer ; un changement de format du journal couperait ce lien sans toucher au reste. Ces journaux gardent les touches en clair : ne pas mettre de mot de passe dans une macro. Confirmé sur le vrai clavier le 29/12/2026.

Méthode expliquée pas à pas : [Ouvrir un onglet ChromaX dans Synapse](../../../Wiki/14-onglet-synapse.md).

## Essai sur le Mac

Il faut le Mac d'essai (AppEngine 4.4.25.194), l'Ornata branchée, et le Helper RGB arrêté : les deux utilisent le port 3000. Fermer Synapse, puis :

```sh
cd Native/Experiments/Showcase
python3 showcase.py --check   # vérifie le moteur, n'ouvre rien
python3 showcase.py
```

Ouvrir Synapse normalement, puis noter :

1. **Onglet :** « Ornata Chroma » apparaît-il parmi les onglets de Synapse ? Le Terminal affiche `ONGLET` ou `FENETRE`, mais `ONGLET` dit seulement que la page demandée en onglet s'est chargée : l'emplacement se vérifie à l'œil.
2. **Touche :** choisir B, « Elle écrira N », cocher « Inverser les deux touches », Appliquer, puis taper `bn` dans la zone d'essai : il doit s'écrire `nb`. `TOUCHE` dans le Terminal signifie que le moteur a reçu la demande, pas que la frappe a changé : il répond `1` même quand il rejette ensuite les données.
3. **Annulation :** cliquer sur « Annuler le changement », puis retaper `bn` : il doit s'écrire `bn`.
4. **Fermeture :** appliquer à nouveau, fermer l'onglet, vérifier que B et N sont redevenues normales. Même essai avec Ctrl-C dans le Terminal.

Si l'annulation n'est pas confirmée, le Terminal affiche `ATTENTION` : quitter Synapse. La disparition du changement à la fermeture de Synapse est attendue, mais pas encore vérifiée.

Ces étapes 2 à 4 décrivent la vitrine ChromaX. Dans la vitrine Windows : cliquer sur B, « Fonction clavier », taper N, Enregistrer ; faire de même de N vers B ; puis fermer l'onglet, les touches doivent rester changées jusqu'au Ctrl-C.

## Avec les couleurs (essai)

`combined.py` remplace `runtime.py` : il garde tous les contrôles du Helper RGB et sert la vitrine à côté, sur le même port. Il accepte les mêmes options (`--check`, `--watch`).

```sh
python3 combined.py --check
python3 combined.py
```

Les couleurs démarrent toujours en premier. La vitrine attend leur « PRET », puis ouvre son onglet sans prendre le focus. À l'arrêt, les touches reviennent à la normale avant la libération du clavier. Si les couleurs ne démarrent pas, la vitrine ne s'ouvre pas : utiliser alors `showcase.py`. Confirmé sur le vrai clavier le 29/12/2026. Rien n'est installé dans le service des couleurs.

## Ver. Num

macOS ne connaît pas Ver. Num : le [code publié par Apple](https://github.com/apple-oss-distributions/IOHIDFamily) n'a pas de bascule pour un clavier USB ordinaire, et son filtre clavier n'allume que la LED Verr. Maj. Le pavé reste donc en chiffres.

- **Bascule** (`numpad.mjs`) : le moteur renvoie Ver. Num au Helper, comme une touche « changer de profil ». Le Helper change alors le pavé : flèches, Origine, Fin, Page haut et bas, Inser (0), Suppr (point), rien sur 5. Il démarre toujours en chiffres. Une touche du pavé réattribuée dans la vitrine garde son choix ; réattribuer Ver. Num désactive la bascule.
- **Limites :** seulement quand Razer et le Helper tournent, avec la vitrine Windows choisie.

À vérifier sur le Mac : 8 puis Ver. Num puis 8 dans un texte (chiffre, puis flèche), la LED à chaque appui, la LED après Verr. Maj, et le retour aux chiffres à l'arrêt du Helper.

## Voyants d'état

Les petites LED du haut s'appellent « Voyants d'état » à l'écran, pour ne pas les confondre avec les couleurs (« LED Chroma »). Mots et rôles choisis par Erwin le 29/12/2026, après maquette. Les voyants 1, S, M et G ont été vus allumés sur le vrai clavier. Un cadre de la vitrine Windows, à côté de Mode Gaming et de Snap Tap, montre leur état et leur rôle (`lights-card.mjs`, `lights.mjs`). « Choisir leur rôle » dans ChromaX (`?panel=lights`) y amène. Il affiche « Indisponible », avec la raison, tant que ChromaX n'est pas prêt ou autorisé :

| Voyant | Au départ | Autres rôles au choix |
|---|---|---|
| 1 | pavé en chiffres | aucun : comme sous Windows, il ne parle que du pavé |
| S | touche Arrêt défil | pavé en chiffres ou en flèches, mode Gaming, enregistrement, autre profil que le premier, toujours allumé, toujours éteint |
| M (rouge) | enregistrement de touches ou de macro, dans la vitrine ou dans l'onglet MACRO de Synapse | les mêmes |
| G | mode Gaming | les mêmes |

- **Profils :** les rôles sont communs à tous. « Seulement pour ce profil » en donne d'autres au profil actif ; décocher lui rend les rôles communs.
- **Touche Arrêt défil :** allume et éteint son voyant, ou active le mode Gaming, ou reste comme macOS la prévoit.
- **Autorisation :** `/state` donne `lightsAccess` (`granted`, `denied`, `unknown` jamais demandée, `missing` programme absent, `null` non lue), relue toutes les 3 s tant qu'elle manque et chaque minute ensuite, sans jamais la demander. `/lights/settings` ouvre « Surveillance des entrées » dans les Réglages Système.
- **Verr. Maj :** géré par macOS, son état est seulement montré (`led.caps_lock`, une lecture d'état, jamais une touche).
- **Onglet MACRO de Synapse :** le moteur écrit le début et la fin d'un enregistrement dans `mapping_engine.log`. `razer_macros.Recording` ne lit que ces deux lignes.
- **Mode Gaming au clavier :** Hypershift + F10, comme sous Windows où Fn est la touche Hypershift, ou Arrêt défil au choix. Une touche réattribuée gagne.
- **Fn :** Synapse ouvert, l'Ornata est déjà en « driver mode » (lu sur le Mac le 29/12/2026 avec `Fn/fn-trial.c` : mode 3). Dans ce mode, elle n'exécute plus elle-même les raccourcis Fn. `numpad.mjs` déclare donc Fn comme touche Hypershift, à la façon des pages de Razer (`razerKey` 1), et refait F1 à F3 (son), F5 à F7 (lecture) et F10 (mode Gaming). Son, lecture et Hypershift confirmés par Erwin. F11 et F12 règlent la luminosité de tout le clavier par pas de 10 % (`brightness.mjs`, commande Razer 15/4, acceptée par l'Ornata ; effet à confirmer à l'œil). F9 enregistre une macro à la volée (`recorder.mjs`) : Fn + F9, la macro, Fn + F9, puis la touche qui la jouera, seule ou tenue avec Fn (Échap annule). Elle s'ajoute aux macros ChromaX, que « Mes macros ChromaX » ouvre depuis le cadre des voyants d'état. Pas encore refait : Pause (veille).
- **Macro à la volée :** elle passe par l'enregistreur du moteur Razer, unique pour tout Razer : ChromaX refuse de démarrer si l'onglet MACRO enregistre, n'arrête que son propre enregistrement, et arrête au démarrage suivant celui qu'une page disparue aurait laissé. Les touches agissent aussi dans l'application ouverte, et tous les claviers du Mac sont enregistrés : ne pas y taper de mot de passe. Les clics de souris ne sont pas gardés. Sans rien pendant deux minutes, elle est abandonnée. M est allumé pendant l'enregistrement et clignote en attendant la touche. Enregistrement, relecture et clignotement confirmés par Erwin ; le choix avec Fn est testé avec un faux moteur seulement. La page de fond de Razer (`start-otfm`) n'est pas utilisée : elle remplacerait toute la configuration de ChromaX.
- **Commande** (`chromax-led.c`) : macOS (`IOHIDDeviceSetValue`) pour 1 et S, commandes Razer connues d'[OpenRazer](https://github.com/openrazer/openrazer) pour M et G.
- **« ChromaX LED » :** macOS exige « Surveillance des entrées », même pour les lumières, et l'a refusée à `python3` sans rien demander. Erwin a choisi un petit programme à part, seul autorisé, plutôt que tout Python. `install.py` le compile et le signe sur le Mac, dans `OrnataChroma/ChromaX LED.app`, et ne le refait que si son code change : macOS redemande alors l'autorisation. `led.py` le lance avec `responsibility_spawnattrs_setdisclaim`, une fonction d'Apple non documentée que LLDB utilise aussi, pour que l'autorisation compte pour lui et non pour Python. Sans lui, les touches marchent, les voyants restent éteints et ChromaX le dit.
- **Plusieurs LED allumées ensemble pendant le premier essai :** le script envoyait l'extinction de l'une et l'allumage de la suivante sans pause. OpenRazer attend entre deux commandes ; chaque commande est maintenant envoyée deux fois, avec 30 ms de pause. Cause probable, à confirmer sur le clavier.
- Après un débranchement ou une veille, une LED peut rester éteinte jusqu'à son prochain changement.

## Essai des LED du haut

| LED | Rôle | Commande |
|---|---|---|
| 1, A | Ver. Num, Verr. Maj | standard ; macOS n'allume que A |
| S | Arrêt défil (d'après un autre clavier Razer) | standard, jamais utilisée par macOS |
| M | enregistrement de macro à la volée (Fn + F9) | Razer, connue d'[OpenRazer](https://github.com/openrazer/openrazer) pour l'Ornata Chroma |
| G | mode Gaming (Fn + F10) | Razer, connue d'OpenRazer |

`essai_led.py` les allume l'une après l'autre, puis les éteint. Il ne ferme pas Razer. macOS demande l'autorisation au premier essai :

```sh
python3 led.py --build   # compile ChromaX LED, une seule fois
python3 essai_led.py
```

## Comment la page Windows fonctionne sur Mac

1. `relay.py` lit la page publique de Razer et la sert sur `localhost:3000`. Une copie reste dans le cache privé du Mac, jamais dans ce dépôt.
2. `ui-bridge.js` lui donne un remplaçant inoffensif du moteur Razer et corrige la position des touches AZERTY.
3. `/helper` est une fenêtre de service cachée. Razer détruit après 2 minutes la première page qu'il ouvre : elle ne sert donc qu'à ouvrir cette fenêtre, dont le nom finit par `_mw` et qui demande `canHibernate=0`. Si elle disparaît quand même, la vitrine la rouvre.
4. `middleware.mjs`, dans cette fenêtre, tient le rôle du service Windows : il répond à la page et reçoit les touches choisies.
5. Synapse ouvre aussi son propre onglet pour l'Ornata, vers une page Mac que Razer n'a jamais publiée (« 403 Forbidden »). `razer-tab.mjs` ferme cet onglet et donne son nom à la vitrine : cliquer sur l'Ornata dans Synapse l'affiche. Vérifié sur le Mac le 29/12/2026.
6. `convert.mjs` traduit ces choix pour le moteur Mac. Ce qui n'est pas traduit est refusé avec un message, sans rien changer.

## Sécurité

- La page de Razer ne peut parler qu'au Helper : ni compte, ni statistiques, ni autre site.

- Aucun fichier de Razer n'est modifié. Synapse n'est ni lancé ni arrêté par le script.
- La version et la signature du moteur sont vérifiées avant tout, comme pour le Helper RGB.
- Le serveur n'écoute que sur `127.0.0.1:3000` et refuse les autres sites.
- Le changement est annulé par le bouton, à l'arrêt du Helper et, pour la vitrine ChromaX, à sa fermeture. La fenêtre du Helper sert de secours si la vitrine disparaît.
- Les modificateurs, Fn, le pavé numérique et les touches `²`, `<` et `*` ne sont pas modifiables dans cette version.

## Comparaison qui a servi de base

Fichiers publics de Razer lus le 28/12/2026 et moteur installé lu sans modification. Aucun fichier ni image de Razer n'est repris ici.

| Point | Constat |
|---|---|
| 403 du 542 sur Mac | `apps-mac.razer.com` répond 403 pour tout fichier absent, même un nom inventé ou le produit 99999 ; `apps.razer.com` répond 404. La fiche Mac n'a donc très probablement jamais été publiée. |
| Ornata et BlackWidow V4 sous Windows | Mêmes commandes natives relevées dans les deux fiches. |
| BlackWidow V4 sur Mac | Les commandes de touches et de macros de la fiche Windows de l'Ornata y existent aussi. |
| Onglet | Le moteur accepte `localhost` et l'option `attachToWindow=synapse` à l'ouverture d'une page. |
| Empreinte | MD5 du contenu écrit en JSON avec les clés triées, sans `hash` ni `gamemode`. Une empreinte fausse fait rejeter tout l'enregistrement. |
| Réattribution | Le moteur Mac reçoit le clavier par `addUsbDevice`, puis les touches par `localStorageSetItem` sous la clé `synapse_<produit>_<clavier>`. Aucune liste de modèles n'a été vue dans sa partie JavaScript ; la partie native n'a pas été entièrement étudiée. |

## Tests sans matériel

```sh
node --test
python3 -B test_showcase.py
python3 -B test_combined.py
```
