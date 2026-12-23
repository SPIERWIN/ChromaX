# Guide détaillé (procédure manuelle)

## Prérequis
- Un Razer Ornata Chroma USB original 1532:021E (produit 542), Azerty FR, firmware 1.0 testé ; architecture Apple Silicon. Sur un autre modèle, ne pas forcer le PID.
- Chroma officiel version 4.4.25.194, Studio installé. Ouvrir puis quitter Razer avant le portage. Vérifier que le clavier fonctionne en saisie normale.
- Python 3.11+, connexion internet pour les ~50 Mo de ressources. Node 18+ et Xcode CLI seulement pour le Bridge ou les tests JavaScript hors ligne ; pas pour l'exécution native.
- Aucune permission supplémentaire n'est accordée automatiquement. Si macOS demande une autorisation à **Razer officiel**, vérifier le nom et arriver à Réglages Système > Confidentialité et sécurité > Surveillance de l'entrée ; autoriser uniquement l'application Razer concernée si nécessaire pour les effets réactifs, puis quitter/réouvrir. Microphone uniquement pour un effet audio souhaité, pas nécessaire au portage. Ne pas autoriser les captures, clavier d'autres logiciels ou accès complet au disque par défaut. Ne pas modifier SIP/Gatekeeper ni la configuration réseau.

## Installation manuelle
Ouvrir Terminal dans le dossier décompressé. Exécuter les commandes dans l'ordre, une par une (garder les guillemets autour des chemins) :
```sh
cd Native
python3 setup_launch.py --check
DEST="$HOME/Library/Application Support/OrnataChroma"
python3 bootstrap/install.py "$DEST"
cp runtime.py "$DEST/runtime.py"
python3 setup_launch.py --destination "$DEST"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/local.ornata.chroma.plist"
```
Le dossier destination doit ne pas exister. Si la vérification échoue, ne pas poursuivre. La commande bootstrap téléchargera exclusivement les ressources publiques épinglées, sans redirection réseau ; elle applique deux ajouts ciblés dans ses propres fichiers locaux et ne modifie aucun fichier signé. Elle vérifie SHA-256 ; une ressource différente ou inaccessible bloque l'installation. Le `runtime.py` utilise le vrai AppEngine installé et le catalogue local afin de détecter le matériel, lire les identifiants HID, initialiser puis exposer le clavier. Il n'envoie aucune mise à jour firmware.

## Où vont les fichiers ?
| Emplacement | Rôle |
|---|---|
| `~/Library/Application Support/OrnataChroma/public/` | Ressources Web Razer officielles vérifiées ; serveur 127.0.0.1:57757 uniquement. |
| `~/Library/Application Support/OrnataChroma/hid542_live/` | Module 542, modèle officiel téléchargé, carte FR, vérification HID et source. |
| `~/Library/Application Support/OrnataChroma/dev542/` | Déclaration locale du produit et références de catalogue. |
| `~/Library/Application Support/OrnataChroma/runtime.py` | Serveur et cycle de vie, empreintes, récupération et lancement. |
| `~/Library/Application Support/OrnataChroma/original/` | Pendant la session, profil Razer **original déplacé, non supprimé**, vérifié au retour. Ne jamais le modifier. |
| `~/Library/Application Support/OrnataChroma/studio-guest/` | Profil invité et scènes du portage, présent lorsque Chroma est fermé. |
| `~/Library/Application Support/Razer/RazerAppEngine/User Data/` | Dossier utilisé par l'application officielle : profil invité pendant session portage, original après fermeture normale. |
| `~/Library/LaunchAgents/local.ornata.chroma.plist` | Démarrage du portage au prochain login Mac, sans privilège administrateur. |
| `~/Applications/Chroma Ornata.app` | Petit lanceur, **pas** une copie de Chroma. |
| `~/Library/Razer/RazerAppEngine/Razer.app` | AppEngine installé par l'éditeur, inchangé. |

## Après installation : validation
1. Dans Chroma Studio : dessiner vert sur toutes les touches, sauvegarder et comparer avec clavier physique.
2. Starlight : sélectionner Tout, cocher Aléatoire, densité 5, désactiver le Cycle de spectre sous-jacent. Les touches doivent scintiller indépendamment sur fond noir.
3. Dupliquer la scène, ajouter Ondulation, sélectionner Tout, choisir un dégradé et lecture « Sur toute touche appuyée ». Sauvegarder. Appuyer sur Z, Espace et une flèche : l'onde doit partir de la touche réelle.
4. Quitter entièrement Chroma, ouvrir Chroma Ornata, constater retour des profils. Après redémarrage du Mac, vérifier le retour du clavier et des scènes. Le redémarrage complet sur d'autres machines reste à confirmer.

## Dépannage
- **Version/hash différent / HTTP 403** : ne pas désactiver ces vérifications. Vérifier que l'application et ses dépendances officielles correspondent ; le portage est épinglé à la version testée. Les liens publics peuvent évoluer. Le constructeur n'a pas activé officiellement le 542 côté Mac.
- **AppEngine ne démarre pas** : vérifier que les autres contrôleurs RGB sont fermés, qu'aucune instance Razer n'est déjà active, que l'USB fonctionne et que macOS répond normalement (en particulier Audio MIDI/CoreAudio). Aucun reset audio automatique. Le journal est `~/Library/Application Support/OrnataChroma/runtime.log` ; partager seulement les messages utiles, pas des journaux de compte.
- **Studio affiche aucun périphérique** : attendre la fin d'initialisation (jusqu'à 3 min), vérifier le modèle, choisir invité. Si besoin quitter entièrement puis relancer avec le lanceur. Ne pas tenter d'ouvrir deux instances.
- **Fichier manquant ou plantage** : ne pas déplacer les dossiers `original`, `studio-guest` ou `runtime-state.json` à la main. Quitter Razer, puis lancer la commande de récupération seule (ci-dessous). En cas de changement d'empreinte, la récupération refuse au lieu de risquer les profils : garder les deux dossiers et demander une assistance.
- **Ouvrir Chroma après l'avoir quitté** : utiliser `~/Applications/Chroma Ornata.app`, pas le raccourci fournisseur, car le chargeur officiel ne connaît pas le module local. Au login le service démarre le portage automatiquement.

## Retour arrière / sauvegarde
Quitter Razer. Pour désactiver complètement, ouvrir `Désactiver Ornata Chroma.command` (ou `zsh './Désactiver Ornata Chroma.command'`). Ne pas supprimer le dossier de portage tant qu'il contient `original` ou `runtime-state.json`. En cas de session interrompue, après fermeture complète de Razer :
```sh
DEST="$HOME/Library/Application Support/OrnataChroma"
python3 "$DEST/runtime.py" --recover-only
```
Une fois le profil original vérifié, le dossier `studio-guest` conserve les scènes du portage. Sauvegarder celles que vous voulez garder via Exporter dans Studio avant de désinstaller. Le script de désactivation déplace le lanceur et sa configuration dans le dossier du portage sans effacer les données. Ne jamais supprimer des fichiers ouverts par Razer.

## Tests et limitations
Le test physique sur un Mac Apple Silicon a validé affichage natif AZERTY, vert réel, lucioles multicolores par touche, ondulation déclenchée à la frappe et retour des trois scènes après relance du service. Les 1032 ressources officielles ont été reconstruites hors ligne à l'identique, les tests de géométrie ont validé 105 touches, 111 positions LED, 110 entrées et les sept correspondances physiques, et le test de récupération utilise un profil synthétique hors ligne. Compatibilité Intel, autres dispositions, versions Razer, hotplug et intégrations jeu/SDK : non validées. Le support officiel Razer sur Mac n'a pas changé. Pour le pont indépendant, consulter `Bridge/README.md`.
