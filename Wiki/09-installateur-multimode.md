# Installateur à choix — Bêta 1.2
Double-cliquer `Installer Ornata - choisir.command` dans le dossier décompressé. Le menu décrit l'état réel de chaque voie, et demande la confirmation appropriée avant préparation ou lancement. Aucun mode ne remplace le lanceur Razer officiel ni ne modifie les binaires signés.

| Choix | Action | État attendu |
|---|---|---|
| 1 | Préparation et installeur du lanceur local natif invité ; démarrage séparé | Mode matériel validé |
| 2 | Banque de ressources publiques et module, aucun service | Reconstruction hors ligne validée |
| 3 | Modules seuls dans ~/Library/Application Support/OrnataChromaModules | Dossier autonome de source + modèle officiel épinglé, pas un pilote installé |
| 4 | Bridge sources, compilation et ws épinglé, aucun lancement | Helpers validés dans les versions précédentes ; réseau requis pour npm |
| 5 | Préparer les scripts d'expérience cache local | Ne lance pas Razer |
| 6 | Préparer une capsule AIO du seul profil invité 57759 | Paquet privé dans DEST/experiments/aio-seed ; le transport réel a été prouvé sur le banc. Ne pas importer dans le profil officiel. |
| 7 | Greffe directe/cache brut **diagnostic seulement** | Préconditions non réunies ; aucun code injecté dans l'origine officielle |
| 8 | Contrôler les bibliothèques officielles | Aucune bibliothèque signée fournie ou remplacée |
| 9 | Activer le démarrage automatique et démarrer local en invité | Seulement si demandé ; aucun compte officiel |
| 10 | Suspendre service local | Réversible, profils conservés, le raccourci Razer reste officiel |
| 11 | Protocole de test hors ligne | Pas de coupure réseau ou redémarrage automatique |
| 12–14 | Exécuter seed / persist / cache-only du banc invité | Fermeture et restauration entre les phases |
| 15 | Récupération du banc cache | À utiliser après fermeture de Razer uniquement |
| 16 | Import AIO réel de la capsule locale | Essai expérimental dans profil neuf, sauvegarde et retour arrière ; ancienne preuve matérielle, lanceur portable à valider sur nouvel environnement |
| 17 | Récupération AIO | Après fermeture de Razer, en cas d’essai interrompu |
| 18 | Démarrage local ponctuel | Aucun lancement automatique activé |
| 19 | Mise à jour du runtime local | Versions épinglées précédentes uniquement, sauvegarde du script |

Exemples dans Terminal à la racine du dossier :
~~~sh
zsh './Installer Ornata - choisir.command' --list
zsh './Installer Ornata - choisir.command' --plan 6
zsh './Installer Ornata - choisir.command' --mode 2
~~~
Les deux premiers ne modifient rien. Les modes d'installation refusent les dossiers existants au lieu de les écraser. Une installation historique peut être vérifiée et conservée : on n'effectue pas de migration automatique des profils.

## AIO et installation ponctuelle
Le choix 6 prépare un payload minimal à partir d'une session locale **invitée uniquement**, déjà créée par 12–14 et fermée. Il vérifie l'origine localhost:57759 et exclut Cookies, IndexedDB, Session Storage, historiques et logs. Le test réel de cette méthode a importé le paquet local via checkPreinstalledAIO et initialisé le clavier 542, mais Synapse officiel ne relit pas le stockage d'une autre origine. La capsule n'est pas activée en production. Voir [preuves AIO](07-preinstallation-aio.md).

Les chemins officiels et le cache d'authentification ne sont jamais modifiés par ce menu. Le 542 n'a pas encore été admis en mode connecté et les routes officielles de son middleware renvoient 403. Le choix 7 signale explicitement cette limitation au lieu de prétendre appliquer un patch.

## Tests de l'installateur
~~~sh
python3 Native/test_install_picker.py
~~~
Les tests utilisent des répertoires temporaires synthétiques, vérifient les plans du menu, le refus d'écrasement, le nettoyage après échec et la capsule invitée minimaliste. Aucun pilote, service, réseau ou profil réel n'est lancé. Les tests de portage physique antérieurs restent dans VALIDATION.md.

L’option 16 exige un chargeur stable contenant la garde de récupération AIO et les scripts de cache de cette version. Elle utilise le chemin constructeur /Applications/Razer/RazerAppEngine/User Data seulement s’il est absent et accessible en écriture ; pas de sudo automatique. Un échec de permissions arrête la procédure. Après la fin, le profil invité de test reste préservé dans aio-import-test ; ne pas effacer de données en attente de restauration.


## v1.3.0-rc1 — options supplémentaires

| Choix | Action | État |
|---|---|---|
| 20 | Vérifier le helper du même moteur officiel | Lecture seule |
| 21 | Préparer, déclarer 542 de manière ciblée, et activer facultativement l'agent utilisateur | RC, confirmé avant écriture |
| 22 | Désactiver l'agent et annuler facultativement sa déclaration | RC, sans suppression du profil |

Les 19 choix historiques sont inchangés. Voir [INSTALL.md](../Native/Experiments/SameRuntime/INSTALL.md).
