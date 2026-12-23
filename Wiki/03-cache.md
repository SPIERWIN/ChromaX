# Expérience du cache — option de recherche, pas installation de production

## Pourquoi
Le gestionnaire officiel `getLatestDeviceData` fusionne les catalogues avec une liste additionnelle locale `aioDevices` et déduplique les identifiants. `openDeviceMWTab` attend une ressource middleware et, hors ligne, un service worker actif à la portée du module. Le premier essai a montré que ce mécanisme peut admettre le 542 **sur une origine isolée** sans adapter les deux catalogues Razer.

## Dernière preuve matérielle
| Phase | Observé |
|---|---|
| Seed (14:14) | 542 ajouté par liste additionnelle ; catalogues identiques ; HID initialisé ; Studio : 1 appareil ; effet accepté. |
| Persist (14:15) | La liste préexistante contient exactement un 542, aucun ajout du script ; relance HID et Studio confirmées. |
| Cache-only (14:16) | Neuf routes statiques du module ne sont plus fournies par serveur ; HID, Studio et moteur fonctionnent encore. |
| Retour (14:17) | Profil officiel restauré et empreinte vérifiée. |

Ce test n'est ni une coupure Internet intégrale ni une validation du compte Razer. La couche locale reste chargée, et le module reste réellement piloté par le moteur physique. Le cache ne contient ni données de compte ni fichiers d'authentification.

## Reproduire sur la bêta (option avancée)
Le chemin stable doit être installé **et fonctionnel**. Fermer tous les logiciels RGB, Razer et le lanceur. Ne pas exécuter pendant une synchronisation, ne pas saisir de compte Razer dans l'environnement local. Désactiver le service de démarrage avant les essais au besoin : `launchctl bootout gui/$(id -u)/local.ornata.chroma` uniquement s'il est chargé et après fermeture de Razer. Ne jamais modifier les profils à la main.

Depuis la racine du ZIP décompressé, avec Python 3.11+ :
~~~sh
DEST="$HOME/Library/Application Support/OrnataChroma"
EXP="$DEST/experiments/cache-trial"
mkdir -p "$DEST/experiments"
# Le dossier EXP ne doit pas déjà exister.
test ! -e "$EXP" && mkdir "$EXP" && cp Native/Experiments/Cache/{runtime_cache.py,seed-original.js,read-only.js,register-cache.js,sw.js,run-cache.command} "$EXP/"
cd "$EXP"
zsh run-cache.command seed
~~~
Choisir invité uniquement, vérifier Studio, appliquer un effet. Fermer complètement Razer ; attendre que Terminal confirme `original profile verified and restored`. Puis, dans ce même Terminal :
~~~sh
zsh run-cache.command persist
# Observer : served /background-manager/aio-preserved.txt
# Quitter Razer, attendre restauration avant la phase suivante.
zsh run-cache.command cache-only
~~~
Attendre confirmation native, observer un appareil Studio, vérifier un effet. Quitter et attendre le retour du profil. En cas d'arrêt inattendu : après fermeture de Razer, `zsh run-cache.command recover`. Ne pas supprimer `original` ni `runtime-state.json` si la récupération est en attente. En cas d'erreur d'empreinte, garder les dossiers pour diagnostic.

- `seed-original.js` : ajoute une seule entrée 542 dans la liste de la **seule origine locale 57759** ;
- `read-only.js` : compte les entrées sans rien écrire ; marqueur de succès ;
- `register-cache.js` / `sw.js` : service worker du seul chemin du module ; GET statique ; sans cookies, sans API de compte ;
- `runtime_cache.py` : même logique de récupération, banque publique stable partagée, verrou partagé avec le lanceur stable. Le profil de test séparé n'est jamais fourni dans l'archive.
- `run-cache.command` : choisit les trois phases sous le verrou du runtime, ou récupération seule.
- Fichiers générés (non livrés) : ornata-aio-test.js, cache-only.flag, studio-guest, runtime-state.json, original, runtime-prefs.plist. Ne pas copier ceux d'une autre machine.

La version livrée a été rendue portable et munie d'un choix explicite des phases ; ces adaptations de distribution sont vérifiées hors ligne, mais le parcours matériel exact a été réalisé avant ces adaptations. Le mode stable n'est pas remplacé automatiquement par cette variante.

Test hors ligne facultatif avant utilisation, depuis la racine du ZIP : `python3 Native/Experiments/Cache/test_cache_routes.py` (banque stable préexistante requise ; lecture des ressources publiques seulement). Il vérifie les catalogues intacts et le retrait des neuf routes, pas la persistance du navigateur.


## Bêta 1.1 : le rafraîchissement réel du catalogue
Le worker officiel utilise le cache `DeviceDataJson` avec une stratégie cache-first, mais actualise explicitement ses entrées en présence d'un contrôleur au démarrage et après activation d'un nouveau worker. Après une réponse réussie, il remplace la réponse cache, puis le gestionnaire refait la liste et la détection.

| Vérification synthétique (code public Razer inchangé) | Résultat |
|---|---|
| Réponse officielle réussie écrase le catalogue modifié localement | PASS : le 542 n'y reste pas |
| Réponse échouée | PASS : cache précédent conservé |
| Deux recalculs avec liste additionnelle 542 et catalogues intacts | PASS : un seul 542, retiré des indisponibles |
| Catalogue officiel futur contenant le 542 | PASS : déduplication |
| 542 présent dans la liste des modèles en développement | PASS : exclu de la liste des disponibles |
| Liste additionnelle vidée | PASS : le 542 disparaît |

Ces tests sont une simulation du vrai code de gestionnaire/worker dans Node, **sans accès à l'origine officielle, au compte, au réseau ou au matériel**. Le banc vérifie les empreintes des ressources avant exécution. Aucun changement de pilote. On ne peut pas garantir la persistance dans l'application officielle avant de trouver une voie d'intégration autorisée pour la liste additionnelle **et** le module.

Depuis la racine ZIP si la banque publique stable a déjà été reconstruite :
~~~sh
node Native/Experiments/Cache/RefreshProof/test-official-refresh.cjs "$HOME/Library/Application Support/OrnataChroma/public"
~~~

Voir [preuve et contexte](../Native/Experiments/Cache/RefreshProof/README.md).
