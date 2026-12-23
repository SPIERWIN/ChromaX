# Grille de validation et reprise
Voir [résultats détaillés](../VALIDATION.md).

| Statut | Test | Responsable |
|---|---|---|
| ✅ | Détection USB, firmware, FR, édition et initialisation native | Agent — preuve sur matériel réel |
| ✅ | Studio AZERTY et vert physique | Utilisateur — visuel |
| ✅ | Lucioles et ondulation centrée sur la touche | Utilisateur — visuel |
| ✅ | Relance service et trois scènes, restauration de profil | Agent |
| ✅ | Cache isolé seed/persist/cache-only (banc antérieur) | Agent |
| 🟡 | Installer le ZIP bêta neuf depuis Internet, vérifier une seconde machine | Mainteneur/utilisateur |
| 🟡 | Démarrage Mac complet, ouvrir le portage, vérifier scènes | Utilisateur + agent |
| ✅ | Studio officiel invité : second DEVICE_ADD réel, clavier 542 visible et LED physiques confirmées | l’utilisateur et agent — 19 h 44, un replug pendant le test |
| 🟡 | Lancement classique avec 542 sans replug | Agent |
| ✅ | Synapse officiel connecté, 542 affiché, anciens profils récupérés ; profil ancien testé | Agent + l’utilisateur — 20 h 12 |
| 🟡 | Synchronisation cloud effective et onglets Jeux/Appareils, sans écrasement | Agent + utilisateur |
| 🟡 | Hors ligne puis retour réseau en mode complet, sans conflit ni perte de 542 | Agent + utilisateur |
| 🟡 | Intel, autres dispositions, hotplug général, jeux SDK, autres versions | Mainteneur |
| 🟡 | Désactivation sur installation neuve et retour au profil officiel | Agent + utilisateur |

## Tests hors ligne
Depuis la racine ZIP : `python3 Native/test_recovery.py` (fixtures seulement). Le fichier `Native/dev542/test.mjs` est un ancien diagnostic HTTP nécessitant un serveur, pas un test hors ligne ; ne pas le lancer seul. Après le bootstrap : `node "$HOME/Library/Application Support/OrnataChroma/hid542_live/verify.mjs"` (modèle officiel récupéré, ne touche pas au matériel). Pour le Bridge : `cd Bridge && ./build.sh` (compile, n'exécute pas de pilote). Ne lancez pas automatiquement les tests qui contrôlent les LED ou l'interface HID.

**Critère de livraison :** bêta locale = preuve matérielle déjà obtenue + installation documentée avec limitations explicites. Le mode complet connecté demeure en chantier. 


✅ Bêta 1.1 : six tests synthétiques du vrai code de rafraîchissement, sans réseau ni accès au compte. Reproduire avec la commande dans [03-cache](03-cache.md). Le mode connecté reste non validé.

✅ En chantier après Bêta 1.1.1 : trois tests synthétiques de préinstallation AIO et quatre du chargeur 542. Voir [07-preinstallation-aio.md](07-preinstallation-aio.md).
