# Vitrines et touches de l'Ornata

Deux vitrines au choix, dans un onglet de Synapse :

- **Portage** (`windows` dans le code) : la page Razer de l'Ornata pour Windows, adaptée au Mac. Les réglages sont conservés et restent actifs quand l'onglet est fermé, tant que ChromaX tourne.
- **Fait maison** (`simple` dans le code) : une page ChromaX pour changer une touche ou en inverser deux. Le changement s'annule à la fermeture de la page. Elle sert aussi de secours si la page de Razer est indisponible.

Le bouton de l'onglet ChromaX passe de l'une à l'autre, et le choix est retenu.

| Option de la page Windows | Sur Mac |
|---|---|
| Touche, raccourci, multimédia, désactiver, profils | Oui |
| Turbo (1 à 20 par seconde) | Oui, pour une touche, un raccourci ou un clic |
| Fonction souris | Oui |
| Hypershift | Oui, avec Fn ou une touche choisie |
| Texte, site web | Oui. Seuls les caractères sans effet dans un shell sont acceptés dans une adresse. La table des caractères de Windows est masquée ; le choix d'émojis marche. |
| Raccourcis Windows | Remplacés par leurs équivalents Mac ; ceux qui n'en ont pas sont masqués |
| Mode Gaming | Oui, avec Cmd au lieu de Windows, Cmd + Tab et Cmd + Q. « En jeu uniquement » est masqué : aucune détection des jeux ici. |
| Touche Windows (Cmd) | Oui. La page de Razer la verrouille, comme Fn : `relay.py` la retire de sa liste au moment de la servir. Le mode Gaming la désactive toujours, même réattribuée. |
| Snap Tap | Oui |
| Lancer une application | Oui, choisie dans la liste des dossiers Applications |
| Changer de profil par une touche | Oui. Le moteur renvoie la touche au Helper, qui change le profil. Prévoir aussi une touche de retour dans l'autre profil. |
| Ver. Num, voyants d'état | Oui, dans Portage seulement. Voir plus bas. |
| Macros | Oui. « Configurer les macros » ouvre l'onglet MACRO de Synapse, ou l'éditeur ChromaX s'il ne s'ouvre pas. Les macros déjà faites avec l'éditeur ChromaX se modifient par un lien juste en dessous. Cet éditeur : enregistrement des touches et des délais, une ou plusieurs lectures, en boucle, tant que la touche est tenue. Pas de souris dans ces macros. Celles de l'onglet MACRO de Synapse sont proposées aussi, avec « (Razer) » après leur nom. |
| Périphérique voisin, effets et luminosité par une touche | Pas encore |
| Propriétés du clavier Windows | Sans équivalent |
| Éclairage | Dans Chroma Studio |

Le Turbo et les macros remplacent chacun une liste du moteur, commune à tous les périphériques Razer. Ces listes ne sont envoyées que si une touche s'en sert. Un Turbo réglé sur un autre périphérique peut cesser de marcher jusqu'à la réouverture de sa page.

Pour les macros, `razer_macros.py` relit la liste de Razer dans les journaux que Synapse écrit sur ce Mac (`macro*.log` et `background-manager*.log`), sans rien y changer. La vitrine envoie toujours les deux listes ensemble, et recommence quand Razer vient de renvoyer la sienne. Limites : Razer écrit ces journaux toutes les 10 s environ, donc une macro ChromaX peut rester muette pendant ce temps ; les macros ChromaX n'apparaissent pas dans l'onglet de Razer ; un changement de format du journal couperait ce lien sans toucher au reste. Ces journaux gardent les touches en clair : ne pas mettre de mot de passe dans une macro.

Méthode expliquée pas à pas : [Ouvrir un onglet ChromaX dans Synapse](../../../Wiki/14-onglet-synapse.md).

## Ver. Num

macOS ne connaît pas Ver. Num : le [code publié par Apple](https://github.com/apple-oss-distributions/IOHIDFamily) n'a pas de bascule pour un clavier USB ordinaire, et son filtre clavier n'allume que la LED Verr. Maj. Le pavé reste donc en chiffres.

- **Bascule** (`numpad.mjs`) : le moteur renvoie Ver. Num au Helper, comme une touche « changer de profil ». Le Helper change alors le pavé : flèches, Origine, Fin, Page haut et bas, Inser (0), Suppr (point), rien sur 5. Il démarre toujours en chiffres. Une touche du pavé réattribuée dans la vitrine garde son choix ; réattribuer Ver. Num désactive la bascule.
- **Limites :** seulement quand Razer et le Helper tournent, avec Portage choisi.

## Voyants d'état

Les petites LED du haut s'appellent « Voyants d'état » à l'écran, pour ne pas les confondre avec les couleurs (« LED Chroma »). Un cadre de Portage, à côté de Mode Gaming et de Snap Tap, montre leur état et leur rôle (`lights-card.mjs`, `lights.mjs`). « Choisir leur rôle » dans ChromaX (`?panel=lights`) y amène. Il affiche « Indisponible », avec la raison, tant que ChromaX n'est pas prêt ou autorisé :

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
- **Fn :** Synapse ouvert, l'Ornata est déjà en « driver mode » (mode 3, lisible avec `Fn/fn-trial.c`). Dans ce mode, elle n'exécute plus elle-même les raccourcis Fn. `numpad.mjs` déclare donc Fn comme touche Hypershift, à la façon des pages de Razer (`razerKey` 1), et refait F1 à F3 (son), F5 à F7 (lecture) et F10 (mode Gaming). F11 et F12 règlent la luminosité de tout le clavier par pas de 10 % (`brightness.mjs`, commande Razer 15/4). F9 enregistre une macro à la volée (`recorder.mjs`) : Fn + F9, la macro, Fn + F9, puis la touche qui la jouera, seule ou tenue avec Fn (Échap annule). Elle s'ajoute aux macros ChromaX, que « Mes macros ChromaX » ouvre depuis le cadre des voyants d'état. Pas encore refait : Pause (veille).
- **Macro à la volée :** elle passe par l'enregistreur du moteur Razer, unique pour tout Razer : ChromaX refuse de démarrer si l'onglet MACRO enregistre, n'arrête que son propre enregistrement, et arrête au démarrage suivant celui qu'une page disparue aurait laissé. Les touches agissent aussi dans l'application ouverte, et tous les claviers du Mac sont enregistrés : ne pas y taper de mot de passe. Les clics de souris ne sont pas gardés. Sans rien pendant deux minutes, elle est abandonnée. M est allumé pendant l'enregistrement et clignote en attendant la touche. La page de fond de Razer (`start-otfm`) n'est pas utilisée : elle remplacerait toute la configuration de ChromaX.
- **Commande** (`chromax-led.c`) : macOS (`IOHIDDeviceSetValue`) pour 1 et S, commandes Razer connues d'[OpenRazer](https://github.com/openrazer/openrazer) pour M et G.
- **« ChromaX LED » :** macOS exige « Surveillance des entrées », même pour les lumières, et la refuse à `python3` sans rien demander. Un petit programme à part est donc seul autorisé, plutôt que tout Python. L'installateur le livre déjà compilé et ne le remplace que si son code change : macOS redemande alors l'autorisation. `led.py` le lance avec `responsibility_spawnattrs_setdisclaim`, une fonction d'Apple non documentée que LLDB utilise aussi, pour que l'autorisation compte pour lui et non pour Python. Sans lui, les touches marchent, les voyants restent éteints et ChromaX le dit.
- **Pause entre deux commandes :** chaque commande est envoyée deux fois, avec 30 ms de pause. Sans elle, plusieurs voyants pouvaient rester allumés ensemble.
- **Essai isolé :** `essai_led.py` allume les voyants l'un après l'autre, puis les éteint.
- Après un débranchement ou une veille, une LED peut rester éteinte jusqu'à son prochain changement.

## Comment la page Windows fonctionne sur Mac

1. `relay.py` lit la page publique de Razer et la sert sur `localhost:3000`. Une copie reste dans le cache privé du Mac, jamais dans ce dépôt.
2. `ui-bridge.js` lui donne un remplaçant inoffensif du moteur Razer et corrige la position des touches AZERTY.
3. `/helper` est une fenêtre de service cachée. Razer détruit après 2 minutes la première page qu'il ouvre : elle ne sert donc qu'à ouvrir cette fenêtre, dont le nom finit par `_mw` et qui demande `canHibernate=0`. Si elle disparaît quand même, la vitrine la rouvre.
4. `middleware.mjs`, dans cette fenêtre, tient le rôle du service Windows : il répond à la page et reçoit les touches choisies.
5. Synapse ouvre aussi son propre onglet pour l'Ornata, vers une page Mac que Razer n'a jamais publiée (« 403 Forbidden »). `razer-tab.mjs` ferme cet onglet et donne son nom à la vitrine : cliquer sur l'Ornata dans Synapse l'affiche.
6. `convert.mjs` traduit ces choix pour le moteur Mac. Ce qui n'est pas traduit est refusé avec un message, sans rien changer.

## Sécurité

- La page de Razer ne peut parler qu'au Helper : ni compte, ni statistiques, ni autre site.
- Aucun fichier de Razer n'est modifié. Synapse n'est ni lancé ni arrêté par le script.
- La version et la signature du moteur sont vérifiées avant tout, comme pour les couleurs.
- Le serveur n'écoute que sur `127.0.0.1:3000` et refuse les autres sites.
- Le changement est annulé par le bouton, à l'arrêt du Helper et, pour Fait maison, à sa fermeture. La fenêtre du Helper sert de secours si la vitrine disparaît.
- Dans Fait maison, les modificateurs, Fn, le pavé numérique et les touches `²`, `<` et `*` ne sont pas modifiables.

## Comparaison qui a servi de base

Fichiers publics de Razer et moteur installé, lus sans modification. Aucun fichier ni image de Razer n'est repris ici.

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
