# Helper expérimental dans le même AppEngine officiel
Résultats prouvés en laboratoire (Wiki/12-meme-processus.md), pas encore un installeur du mode complet. Ce helper **ne lance pas Synapse**, ne change pas le profil et ne modifie aucun fichier signé. Il attend un lancement classique Synapse avec l'hôte officiel, puis utilise l'entrée native de fenêtre locale. Le processus secondaire lui transmet la commande et se termine ; le vrai module est exécuté dans le processus AppEngine officiel.

Prérequis : build épinglé, signature vérifiable, ressources du portage local déjà préparées par bootstrap (dont le manifeste officiel dans hid542_live/model.json), compatibilité 542 admise dans un profil de test, profil Studio existant pour éviter le premier replug, aucun autre contrôleur RGB ni serveur port 3000. Ce n'est pas une API tierce publique garantie.

Vérification seule : `python3 runtime.py --check`. Tests synthétiques (port loopback éphémère, aucun accès matériel) : `python3 test_runtime.py` et `node --test landing.test.mjs`. Essai ponctuel : `python3 runtime.py` (mode ponctuel par défaut), puis lancer Synapse normalement. Attendre « PRET », ouvrir Chroma/Studio. Option explicite `--open-chroma-after-ready` : ouvre Chroma officiel après l'initialisation réelle. `--watch` surveille les lancements successifs, option explicite, aucun LaunchAgent créé par ce script. Ne pas démarrer en même temps que le portage invité ou Bridge.

## Démarrage lent et nouvelle tentative

- Le lancement secondaire a 120 s pour se terminer (environ 61 s constatées deux fois le 26 décembre), puis l'initialisation matérielle a 80 s. Ces deux attentes sont distinctes et un transfert réussi ne vaut pas « PRET ».
- La page locale peut demander l'autorisation avant la fin du lancement : elle est servie tout de suite, mais l'autorisation est refusée jusqu'à la validation et la page la redemande. Rien n'accède au clavier avant. Refuser la page elle-même rendrait l'activation aléatoire : AppEngine ne la redemande pas.
- Si le cycle échoue avant toute autorisation, **une seule** nouvelle tentative a lieu après 5 s, avec un nouvel identifiant de cycle ; une page restée d'un cycle précédent est refusée.
- Aucune nouvelle tentative si le lancement secondaire ne se termine pas (il n'est pas arrêté de force), si le module a déjà été autorisé, si l'API manque, si plusieurs 542 sont présents, si le moteur officiel change ou si l'arrêt est demandé.
- Le journal donne le numéro de cycle, la durée du lancement, l'écart entre la demande de la page et la validation, et l'étape manquante en cas d'échec.
- Une liste des processus trop lente est traitée comme inconnue : nouvel essai, sans second lancement pour le même processus.
- **Ouvrir Synapse en premier.** Si Chroma a ouvert le moteur, le Helper n'agit pas et le note dans son journal : quitter complètement Razer, puis ouvrir Synapse. Deux essais réels avec Chroma en premier ont atteint « PRET » sans que le clavier apparaisse dans Studio.

Neuf démarrages réels sur neuf ont réussi les 28 et 29 décembre sur une machine, moteur ouvert par Synapse, dont un après redémarrage du Mac.

Le serveur écoute uniquement 127.0.0.1:3000 avec Host localhost, routes allowlist, sans proxy, sans CORS ni lecture du compte ; les modules sont vérifiés par empreintes. Une seule ouverture HID réelle par processus. En cas d'arrêt du helper alors que Synapse tourne, arrêter Razer normalement pour libérer aussi ses handles natifs ; ni le helper ni le script d'installation ne doivent simuler un périphérique prêt. Désactiver tout helper temporaire avant restauration de profil. Refus de version/signature inconnue : ne pas désactiver les protections.
