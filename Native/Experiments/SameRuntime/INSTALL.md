# Installer expérimental SameRuntime (non livré)

Ce helper n'ouvre pas Synapse tout seul, ne crée aucune seconde session et ne modifie ni le lanceur Razer, ni le compte, ni les binaires signés. Il attend le lancement classique de Synapse, puis pilote uniquement la fenêtre locale de diagnostic dans le moteur en cours, si elle est disponible. L'installation de la déclaration 542 et la surveillance au démarrage sont des décisions explicites.

## Préparer

- Mac Apple Silicon, Python 3, Node 20 ou récent et npm.
- Ressources du portage déjà préparées dans `~/Library/Application Support/OrnataChroma/hid542_live`, par le bootstrap du portage. Ne pas copier un ancien profil.
- Validation des empreintes et de la signature : `python3 runtime.py --check`. En cas de refus, ne pas désactiver les protections.
- Quitter complètement Synapse, Chroma, le Bridge ou le portage invité et enregistrer les autres travaux. Cette version ne ferme pas ces logiciels de force.
- L'exécution du script sur le profil utile reste non validée ; vérifier auparavant sur un banc synthétique/contrôlé et obtenir l'accord de l'utilisateur.

## Choix

Afficher le plan sans écriture (aucune installation de dépendance, aucun chargement de service) :

```sh
python3 install_helper.py install --dry-run --apply-compat --enable --open-chroma-after-ready
```

- Sans autre option : préparation seule.
- `--apply-compat` : modification ciblée de la seule déclaration de compatibilité dans le profil courant, après fermeture du logiciel. Voir [COMPAT.md](COMPAT.md).
- `--enable` : choix du LaunchAgent après la déclaration. Il attend Synapse sans le lancer. Il se charge dans la session utilisateur macOS ; aucun service système.
- `--open-chroma-after-ready` : seulement avec `--enable` ; demande au moteur officiel l'ouverture de Chroma après la disponibilité vérifiée, au lieu de demander de le faire manuellement.
- `--confirm` : autorisation explicite, nécessaire pour toute écriture.

La commande complète, à réserver à une installation approuvée après validation :

```sh
python3 install_helper.py install --apply-compat --enable --open-chroma-after-ready --confirm
```

## Emplacements

- Ressources du helper : `~/Library/Application Support/OrnataChroma/SameRuntime` (une seule copie, pas de profil copié).
- Journal de compatibilité : `~/Library/Application Support/OrnataChroma/same-runtime-compat-542.json` (hors des données Chromium ; ne pas partager).
- LaunchAgent optionnel : `~/Library/LaunchAgents/local.ornata.same-runtime.plist`.
- Journal du helper : `SameRuntime/helper.log`.

Une installation partielle conserve des fichiers vérifiés et un journal de compatibilité. Ne pas supprimer le journal. Si le service ne se charge pas, l'outil essaie de désactiver son propre LaunchAgent puis d'annuler la déclaration qu'il vient d'écrire. Si l'état du processus ou du plist n'est pas vérifiable, il s'arrête pour préserver l'installation.

## Python utilisé par le service

L'installateur choisit `/usr/bin/python3` quand les outils de développement Apple sont présents : son chemin ne change pas lors des mises à jour. Sinon il garde le Python qui l'exécute et prévient qu'une mise à jour pourra exiger une réinstallation. `disable --confirm` fonctionne même si ce Python a disparu ; `--undo-compat` exige encore le Node enregistré.

## Arrêter / annuler

Quitter Synapse et Chroma normalement. Ensuite :

```sh
python3 install_helper.py disable --dry-run --undo-compat
python3 install_helper.py disable --confirm --undo-compat
```

Sans `--undo-compat`, la désactivation ne touche pas à la déclaration 542. Avec cette option, seules les entrées ajoutées par l'outil et couvertes par son journal sont annulées ; une déclaration préexistante est préservée. Aucun profil/scène n'est supprimé. Les ressources et dépendances restent installées afin de faciliter une désactivation réversible. L'outil refuse les fichiers inconnus, les chemins redirigés et les conflits de verrou. Un changement de version exige une nouvelle validation.

## Tests

`python3 test_install_helper.py` et `npm run test:compat` : uniquement des fixtures temporaires. Une installation réelle du helper et une ouverture classique de Synapse ont depuis été confirmées sur la machine de référence ; ne pas en déduire une validation complète du wrapper sur les autres Macs. Le fonctionnement complet après redémarrage et la reprise de synchronisation nécessitent un test distinct.
