# Carte des fichiers et chemins
Tous les chemins en « ~ » sont relatifs au dossier personnel ; ne jamais remplacer par le nom d'utilisateur du développeur. Dans le ZIP, les chemins partent de sa racine. Après installation, **DEST** = `$HOME/Library/Application Support/OrnataChroma`.

| Dans le ZIP | Après installation / rôle |
|---|---|
| Installer Ornata Chroma.command | Double-clic ; vérifie Python et version, télécharge et configure le lanceur. |
| Désactiver Ornata Chroma.command | Retour arrière sans effacer les scènes. |
| Native/setup_launch.py | Préflight hash AppEngine, bibliothèques, création du lanceur et LaunchAgent. |
| Native/runtime.py | DEST/runtime.py : serveur 127.0.0.1:57757, catalogue, autorisation unique de lecture, cycle de profil et récupération. |
| Native/bootstrap/install.py | Télécharge 1032 ressources officielles épinglées ; crée DEST/public, modules et assets-integrity.json. |
| Native/bootstrap/resources.json | Inventaire URL, taille, hash et deux adaptations locales exactes. |
| Native/bootstrap/local-installed-resources.js | DEST/public/chroma-app/dashboard/local-installed-resources.js ; descripteurs des bibliothèques déjà installées. |
| Native/hid542_live/product.mjs | DEST/hid542_live/product.mjs ; sélection réelle, ouverture HID, lecture firmware/édition, profil, initialisation moteur. |
| Native/hid542_live/hid.mjs | Sélection USB/HID interface 2, rapports 90 octets, validation et construction des lectures. |
| Native/hid542_live/layout.mjs + fr.json | Carte FR 4, positions et correspondance des entrées/LED. |
| Native/hid542_live/index.html | Entrée middleware locale du produit. |
| Native/hid542_live/mount542.py | Route uniquement les ressources et témoignages de résultat autorisés du module. |
| Native/hid542_live/SHA256SUMS + sources.json | Vérification locale et provenance des références Mac/Windows ; pas des fichiers propriétaires. |
| Native/hid542_live/verify.mjs | Test hors ligne du modèle, 31 trames et 7 mappings ; modèle local téléchargé par bootstrap requis. |
| Native/dev542/manifest.json | Déclaration de module incluse ; modèle officiel téléchargé au bootstrap. |
| Native/dev542/product.mjs, index.html, test.mjs, validated.txt | Ancien diagnostic, pas le pilote complet à lancer. |
| Native/test_recovery.py | Tests de profils sur un dossier temporaire synthétique ; aucun profil réel. |
| Native/Experiments/Cache/ | Opt-in uniquement, copie vers DEST/experiments/cache-trial ; voir le guide de cache. |
| Bridge/ | Pont séparé ; voir son README, ne jamais le lancer avec le mode natif. |

## Fichiers Razer à inspecter (localement téléchargés, pas dans le ZIP)
Tous sous DEST/public/.
- `background-manager/assets/index-3e0174bc.js` : chercher `getLatestDeviceData`, `aioDevices`, `openDeviceMWTab`, `getManifest`. Catalogue et découverte middleware.
- `synapse/dashboard/AvailableDevices.json` et `UnavailableDevices.json` : 33 disponibles, 264 indisponibles pour le build analysé. Le 542 ne fait pas partie des disponibles officiels.
- `chroma-app/dashboard/index.html` : index adapté localement pour descripteurs.
- `synapse/chroma-studio/static/js/EditorCanvas.3a502862.chunk.js` : filtre initial de l'événement DEVICE_ADD ; adaptation locale ciblée.
- `synapse/lighting-engine/manifest/DeviceManifest_542_0.json` : manifeste physique officiel ; SHA256 774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104. Bootstrap le copie dans les deux dossiers de module sous model.json.

## Fichiers système (ne pas modifier manuellement)
| Chemin absolu adaptable | Rôle |
|---|---|
| ~/Library/Razer/RazerAppEngine/Razer.app/Contents/Resources/app.asar | Version AppEngine 4.4.25.194, SHA-256 9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751 ; inchangé. |
| ~/Library/Application Support/Razer/RazerAppEngine/User Data/ | Profil Razer utilisé par le processus ; original quand le portage est arrêté. |
| .../User Data/Apps/Common/ | Bibliothèques natives installées par Razer (notamment RzLightingEngineApi_4.0.56.dylib et lighting_driver_1.9.11.dylib). |
| .../User Data/Apps/ChromaApp/libChromaStudioNative_v0.0.4.dylib | Moteur natif Studio installé par Razer. |
| ~/Library/Preferences/com.razer.appengine.app.plist | Préférences sauvegardées/restaurées par runtime, ne pas éditer. |
| DEST/original, runtime-state.json, runtime-prefs.plist | Restauration en attente ; jamais supprimer ni éditer. |
| DEST/studio-guest | Scènes locales invitées ; distinctes du cloud. |
| DEST/runtime.log | Journal local de jalons, à expurger avant partage. |
| ~/Library/LaunchAgents/local.ornata.chroma.plist | Service utilisateur du lanceur invité, pas le Synapse officiel. |
| ~/Applications/Chroma Ornata.app | Lanceur ajouté, pas une deuxième installation Razer. |

Voir l'inventaire TSV pour les autres fichiers Bridge, sources C/Swift, licences et SHA-256. Ne pas télécharger/rechercher toutes les ressources pour comprendre le projet : lire d'abord les entrées précises ci-dessus.


## Nouveau banc Bêta 1.1
- `Native/Experiments/Cache/RefreshProof/test-official-refresh.cjs` : six assertions en mémoire, vérification des hashes, aucun accès au compte. Requiert la banque publique générée.
- `Native/Experiments/Cache/RefreshProof/README.md` : mécanisme de rafraîchissement, résultat, commandes.
- `DEST/public/background-manager/sw.js` : cache-first, clé URL sans query, cache DeviceDataJson.
- `DEST/public/background-manager/service-worker-message.js` : `updateURL` remplace les réponses après succès HTTP.

Voir également [la carte comparative complète des instances et stockages](06-instances.md), avec chemins absolus adaptables.
