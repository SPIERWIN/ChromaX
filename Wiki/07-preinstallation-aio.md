# Pipeline de chargement natif et point de préinstallation AIO
**En chantier, après Bêta 1.1.1 — découverte du 23 décembre 2026.**

## Comprendre en dehors du projet
Synapse héberge un moteur natif Mac (AppEngine) et charge ses composants Web sur l'origine officielle Razer. La reconnaissance matérielle découle de plusieurs décisions successives : préinstallation éventuelle, acquisition de catalogue, fusion d'une liste additionnelle, disponibilité du module produit, véritable initialisation HID, puis création de la scène Chroma Studio.

Notre portage local a validé le vrai clavier Ornata 542 et les effets Chroma natifs. Il n'est cependant pas encore un correctif ponctuel pour Synapse officiel connecté. L'objectif final est une installation unique, puis lancement de Synapse officiel habituel, sans serveur ou lanceur supplémentaire, avec compte, profils et synchronisation préservés.

## Diagramme
![Pipeline et point de préinstallation AIO](pipeline-aio.svg)

~~~mermaid
flowchart TD
  A[Ouverture Synapse officiel] --> B[AppEngine signé]
  B --> C{checkPreinstalledAIO<br/>source existe ET User Data/Apps absent ?}
  C -->|Oui, profil neuf| D[Copie récursive du profil préinstallé<br/>vers User Data]
  C -->|Non, profil existant| E[Conserve le profil existant]
  D --> F[Gestionnaire de périphériques]
  E --> F
  F --> G[Catalogue officiel téléchargé ou cache]
  G --> H[Fusion avec localStorage aioDevices]
  I[Liste additionnelle 542<br/>admise aussi en officiel invité] --> H
  H --> J{542 disponible ?}
  J -->|Non| K[Clavier indisponible]
  J -->|Oui| L[Chargement du middleware 542]
  L --> M{Module accessible à son origine ?}
  M -->|Non / 403 officiel| N[Blocage actuel]
  M -->|Oui| O[Initialisation HID 1532:021E]
  O --> P[Moteur natif + Studio + LED]
  Q[Compte et synchronisation officiels] -. conserver .-> E
~~~

## Emplacement et fonctionnement vérifiés
- Source de l'importateur constructeur sur Mac : `/Applications/Razer/RazerAppEngine/User Data/`.
- Destination : `$HOME/Library/Application Support/Razer/RazerAppEngine/User Data/`.
- Condition : la source existe **et** le sous-dossier `Apps/` de destination est absent.
- Implémentation : `$HOME/Library/Razer/RazerAppEngine/Razer.app/Contents/Resources/app.asar`, entrée `electron/mainSubFunction.js`, fonction `checkPreinstalledAIO`. Appel dans `electron/main.js` au démarrage ; `electron/constants.js` définit programFilesDir = /Applications sur Mac.
- La routine copie récursivement la source vers la destination. Elle ne constitue pas un import incrémental de périphérique documenté.

Sur le Mac testé, la source n'existe pas et le profil utilisateur contient déjà Apps. L'importateur ne s'y déclencherait pas actuellement.

## Preuves et étapes suivantes
| État | Preuve |
|---|---|
| ✅ | Trois tests synthétiques sur l'implémentation réelle de checkPreinstalledAIO, archive AppEngine épinglée. Copie si profil neuf ; aucune copie si Apps existe ; aucune copie si source manque. |
| ✅ | Quatre tests synthétiques du chargeur : URL à la même origine, manifeste seul insuffisant, worker non activé refusé, worker activé ouvre la route hors ligne. |
| ✅ | Catalogue Windows 336 disponibles dont 542 ; Mac 33 disponibles, 542 parmi 264 indisponibles. |
| ✅ | Le manifeste lumineux 542 répond HTTP 200 ; module, manifeste middleware et worker Mac 542 répondent HTTP 403. Contrôle positif 647 : module et worker HTTP 200. |
| 🟡 | Trouver un format de préinstallation constructeur autorisé contenant les ressources produit nécessaires à l'origine officielle. |
| 🟡 | Préserver le compte, ses données et la session déjà installée. Une copie globale du profil existant n'est pas une solution fiable. |
| 🟡 | Valider après lancement officiel, véritable Studio, ondulation physique, redémarrage, synchro et absence de doublon. |

**Tests reproductibles** (lecture seule, ni lancement officiel, ni réseau, ni matériel) depuis la racine du dossier :
~~~sh
python3 Native/Experiments/InstallerPreflight/test-preinstalled-aio.py
node Native/Experiments/InstallerPreflight/test-loader.cjs "$HOME/Library/Application Support/OrnataChroma/public"
~~~
Voir [notes de recherche AIO](../Native/Experiments/InstallerPreflight/AIO-notes.md).

Ne pas supprimer ou renommer Apps pour forcer la branche, ne pas introduire un profil tiers ou du code arbitraire dans une origine de compte. Ne pas désactiver les protections, ni contourner les réponses HTTP 403. La présence d'un point d'importation natif est la découverte : les essais réels ci-dessous distinguent l'admission 542 validée du chargement officiel non validé.

## 15 h 11 — preuve sur AppEngine réel
Avec l'autorisation de l'utilisateur, le profil officiel complet (506 Mo, 8 939 entrées vérifiées) a été déplacé temporairement et un profil neuf isolé créé. Un marqueur texte inoffensif a été placé dans le dossier constructeur de préinstallation. Au lancement de Razer Chroma officiel, AppEngine a effectivement importé ce marqueur (15:11:16). L'essai a été arrêté, le profil et les préférences d'origine restaurés et l'empreinte du profil vérifiée (15:11:24), puis le dossier source temporaire supprimé. **Cette preuve réelle valide le transport de données AIO, pas encore l'import du module 542 ni l'acceptation d'un module personnalisé dans la session connectée.** Aucun fichier exécutable ni donnée de compte n'a été placé dans la source AIO. 

## 15 h 15 — AIO transporte la compatibilité 542 en mode local : preuve réelle
Le paquet AIO temporaire était constitué uniquement d'Apps et du stockage local + service worker du profil invité de test 57759, avec une configuration de lancement minimale. Pas de profil officiel, cookies, IndexedDB ou données de compte importés. Après sauvegarde du compte officiel, AppEngine a réellement importé les données ; le gestionnaire a constaté exactement une entrée 542 sans écriture du script. Après sélection du mode invité, le vrai 542 a été initialisé alors que le serveur ne fournissait pas les neuf routes statiques du module. Les journaux du test montrent un DEVICE_ADD et un CreateDevice. Le profil officiel a été restauré et vérifié. Ceci valide un paquet de préinstallation AIO de compatibilité pour l'origine locale déjà validée, **pas** son installation dans l'origine officielle connectée.

## 15 h 18 — même paquet AIO au lancement Synapse officiel : blocage vérifié
Le même paquet de préinstallation local non modifié a été importé dans un profil neuf au lancement depuis le raccourci Synapse officiel, sans serveur local. L'import a bien réussi, mais la session officielle invitée n'a pas relu la liste de l'origine localhost : aucune addition AIO 542, détection USB réelle, requête du manifeste officiel HTTP 403, classement indisponible. Le compte n'a pas été utilisé, car le prérequis périphérique n'était pas rempli. Le profil officiel a été restauré et vérifié. Cette preuve confirme la séparation du stockage par origine et la nécessité d'un module autorisé dans l'origine officielle.

## 15 h 29 — admission officielle 542 validée avec donnée seule, module encore indisponible
Une base de test neuve contenant uniquement la version de stockage, une métadonnée non secrète et la déclaration publique 542 a été préinstallée via AIO dans un profil vierge. Aucun code, cache d'authentification, cookie, compte ou worker personnalisé n'a été importé. Le **lanceur officiel** a lu cette déclaration après lancement, puis après rafraîchissement : deux événements ADD AIO DEVICE, aucun classement indisponible. Le manifeste middleware officiel répond cependant encore HTTP 403. La présence effective dans Studio et le compte connecté ne sont donc pas validés. Profil original et préférences restaurés, empreinte vérifiée ; source AIO retirée.

Nouveau statut du pipeline : préinstallation réelle ✅ ; admission dans l'origine officielle (profil neuf invité) ✅ ; module dans l'origine officielle ❌. 

## 15 h 33 — préinstallation des fichiers middleware ordinaires
Import AIO de la déclaration 542 et des ressources du module local dans deux chemins de fichiers du profil neuf, en conservant la garde localhost, sans service worker injecté dans l'origine officielle. AppEngine les a copiés à l'identique et a admis le 542 deux fois, mais demande toujours le manifeste au serveur et reçoit HTTP 403. La présence des fichiers sur disque ne remplace donc pas une voie de chargement officielle autorisée. Profil restauré et empreinte vérifiée.

## 15 h 39 — tentative de branche hors ligne sans couper le réseau
Confinement réseau ajouté uniquement au processus AppEngine, après vérification que le test HTTP public était bloqué sous ce confinement. Profil invité de test avec la déclaration 542 et un état hors ligne préparé. AppEngine s'est arrêté avant le gestionnaire (SIGTRAP), aucun résultat matériel : test non concluant. Profil officiel restauré et vérifié. La branche hors ligne du gestionnaire exige toujours un service worker produit activé, voir le test synthétique du chargeur. Le test manuel de coupure réseau a été reporté à la demande de l'utilisateur.

## 15 h 46 — interface native entre middleware et Studio
Les bibliothèques Mac exportent CEngineManager::AddDevice et litdriver::LightingDriver::RegisterDevice ; ce sont des symboles natifs, pas une preuve d'API externe supportée. Notre module local publie les données vérifiées du périphérique via le stockage de fenêtre d'AppEngine après lecture HID/profil, attend le vrai événement initializedDevices, libère l'interface et publie ready. Le fichier interne electron/modules/window_storage/index.js implémente une Map en mémoire diffusée aux fenêtres : différente du localStorage persistant aioDevices. Un préchargement catalogue ne crée donc pas à lui seul un objet prêt.

Voir [synthèse du chargeur et des trois investigations](10-chargeur-officiel.md).
