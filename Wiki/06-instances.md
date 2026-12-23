# Carte des instances, profils, fichiers et origines
Bêta 1.1.1, vérification des chemins sur le Mac de développement, 23 décembre 2026.

**Principe : un seul exécutable AppEngine, plusieurs environnements de données, pas plusieurs installations Razer.**

`$HOME` est le chemin absolu du dossier personnel, normalement `/Users/<nom-du-compte>` sur macOS. Pour afficher votre chemin absolu dans Terminal : `printf '%s\n' "$HOME"`. Les noms ci-dessous sont exacts pour le build validé (4.4.25.194). Les répertoires historiques de recherche ne doivent pas être copiés d'un Mac à l'autre.

## 1. Instance officielle
| Élément | Chemin / valeur |
|---|---|
| Lanceur officiel Synapse | `/Applications/Razer/Razer Synapse.app` |
| Lanceur officiel Chroma | `/Applications/Razer/Razer Chroma.app` |
| Moteur partagé | `$HOME/Library/Razer/RazerAppEngine/Razer.app` |
| Exécutable | `$HOME/Library/Razer/RazerAppEngine/Razer.app/Contents/MacOS/Razer` |
| Ressources signées | `$HOME/Library/Razer/RazerAppEngine/Razer.app/Contents/Resources/app.asar` |
| Profil officiel, lorsque le portage est arrêté | `$HOME/Library/Application Support/Razer/RazerAppEngine/User Data/` |
| Origine Web | `https://apps-mac.razer.com` |
| Configuration de lancement | `$HOME/Library/Application Support/Razer/RazerAppEngine/User Data/appSetting.json` |
| Bibliothèques installées | `$HOME/Library/Application Support/Razer/RazerAppEngine/User Data/Apps/` |
| Préférences macOS | `$HOME/Library/Preferences/com.razer.appengine.app.plist` |

La session est connectée au compte officiel et utilise ses paramètres, profils et synchronisations. Le 542 n'a pas été admis dans ce mode pendant les essais. Aucun de ces fichiers signés ou de compte n'a été modifié dans le banc de rafraîchissement.

## 2. Portage local fonctionnel (mode invité)
| Élément | Chemin / valeur |
|---|---|
| Lanceur ajouté | `$HOME/Applications/Chroma Ornata.app` |
| Service utilisateur | `$HOME/Library/LaunchAgents/local.ornata.chroma.plist` |
| Dossier de portage DEST | `$HOME/Library/Application Support/OrnataChroma/` |
| Exécutable utilisé | Le même `$HOME/Library/Razer/RazerAppEngine/Razer.app/Contents/MacOS/Razer` |
| Origine Web | `http://localhost:57757` (écoute sur 127.0.0.1 uniquement) |
| Lanceur Python | `$HOME/Library/Application Support/OrnataChroma/runtime.py` |
| Inventaire d'intégrité généré | `$HOME/Library/Application Support/OrnataChroma/assets-integrity.json` |
| Banque Web | `$HOME/Library/Application Support/OrnataChroma/public/` |
| Module réel | `$HOME/Library/Application Support/OrnataChroma/hid542_live/` |
| Déclaration produit | `$HOME/Library/Application Support/OrnataChroma/dev542/manifest.json` |
| Profil invité lorsque le portage est arrêté | `$HOME/Library/Application Support/OrnataChroma/studio-guest/` |
| Journal expurgé du runtime | `$HOME/Library/Application Support/OrnataChroma/runtime.log` |

Ce profil se déplace temporairement vers le chemin `User Data/` utilisé par AppEngine pendant le fonctionnement. L'original officiel est déplacé vers `DEST/original/` et restauré après fermeture. Les fichiers `DEST/runtime-state.json` et `DEST/runtime-prefs.plist` matérialisent la restauration à faire. Ne pas déplacer ni supprimer à la main.

## 3. Banc de persistance du cache 542 (recherche isolée)
| Élément | Chemin / valeur |
|---|---|
| Origine | `http://localhost:57759` |
| Dossier recommandé pour reproduire le ZIP | `$HOME/Library/Application Support/OrnataChroma/experiments/cache-trial/` |
| Profil expérimental à l'arrêt | `$HOME/Library/Application Support/OrnataChroma/experiments/cache-trial/studio-guest/` |
| Lanceur | `runtime_cache.py` + `run-cache.command` dans le dossier expérimental |
| Initialisation de la liste | `seed-original.js` |
| Contrôle en lecture seule | `read-only.js` (nom historique : `ornata-aio-test.js` durant l'essai) |
| Worker du module | `register-cache.js`, `sw.js` |
| Indicateur de phase de cache | `cache-only.flag` (généré, facultatif) |
| Banque Web | Celle de DEST/public, partagée en lecture, pas une deuxième copie |
| Scope du worker | `/synapse/products/542/mw/` |
| Nom du cache testé | `ornata-542-cache-v1-/synapse/products/542/mw/` |

Les données de recherche historiques du Mac sont dans un dossier de travail distinct `reprise/cache-trial/` avec les mêmes noms de scripts, profil invité et journal `cache-runtime.log`. Le ZIP ne redistribue ni ce profil ni ce journal. Le banc Synapse complet antérieur utilisait une quatrième origine locale `http://localhost:57758` et `reprise/full-synapse/` ; il a été fermé après l'erreur relative de récupération de compte HTTP 501. Il ne fait pas partie du portage livré.

## 4. Où sont les catalogues et la liste additionnelle ?
Pour chacun des profils décrits ci-dessus, remplacer **PROFILE** par le chemin correspondant quand Razer est arrêté. Les dossiers suivants ont été vérifiés par leur existence, sans lecture des bases du compte :

| Chemin relatif à PROFILE | Fonction |
|---|---|
| `appSetting.json` | Paramètres du lanceur. |
| `Default/Local Storage/leveldb/` | Stockage Chromium de clés/valeurs par origine, dont la clé logique `aioDevices` si elle est renseignée. **Ce n'est pas un fichier aioDevices.json** ; ne pas éditer les fichiers LevelDB. |
| `Default/Service Worker/Database/` | Enregistrements des service workers par origine et portée. |
| `Default/Service Worker/ScriptCache/` | Scripts gérés par Chromium. |
| `Default/Service Worker/CacheStorage/` | Contenu des caches Web gérés par Chromium, par origine. Les noms de cache sont logiques, pas des chemins de fichier stables. |
| `Apps/` | Bibliothèques natives installées. |

Le catalogue officiel est fourni par `https://apps-mac.razer.com/synapse/dashboard/AvailableDevices.json` et `UnavailableDevices.json`. Le cache logique du gestionnaire s'appelle `DeviceDataJson`. Les fichiers téléchargés pour le portage sont sous `DEST/public/synapse/dashboard/`. Le gestionnaire de liste de cette version se trouve sous `DEST/public/background-manager/assets/index-3e0174bc.js`, les mécanismes de cache dans `DEST/public/background-manager/sw.js` et `service-worker-message.js`.

Pendant le rafraîchissement, le cache DeviceDataJson peut être remplacé, mais le gestionnaire lit séparément `localStorage.getItem("aioDevices")` et fusionne les entrées. Le module doit également être accessible à son origine. La présence d'un répertoire de stockage sur la session officielle **ne prouve pas** qu'il contient une entrée 542, ni qu'une voie d'installation autorisée et persistante existe. Ne pas copier ou modifier les bases officielles, ni mélanger les profils.

Voir les preuves : [expérience cache](03-cache.md), [carte du code et fichiers](02-fichiers.md), [tests](05-tests.md).
