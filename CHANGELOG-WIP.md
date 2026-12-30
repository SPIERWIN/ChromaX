# Travaux préparatoires du portage local

Ces notes techniques ont un périmètre distinct du compagnon. Pour le pilote Mac, voir les [versions du compagnon](Native/Experiments/Companion/VERSIONS.md), le [guide utilisateur](GUIDE-details.md) et les [limites de validation](VALIDATION.md).

- Helper SameRuntime : lancement secondaire attendu 120 s au lieu de 15 s, demande précoce de la page reprise après validation, une seule nouvelle tentative avant toute autorisation matérielle. Moteur ouvert par Chroma : non pris en charge, signalé dans le journal ; service lié au Python d'Apple. Neuf démarrages réels réussis, dont un après redémarrage, sur une machine, moteur ouvert par Synapse (issue 18).

- Pipeline AIO, comparaison des catalogues, disponibilité du middleware, nouveau test préinstallation et chargeur. Voir Wiki/07-preinstallation-aio.md.
- Pilote stable et Bridge inchangés. Le mode connecté reste non validé.
- Ce dossier est une source de travail ; actualiser les empreintes et vérifier les fichiers avant la prochaine release. Ne pas refaire un ZIP pour chaque jalon.

- Cinématique complète et schéma SVG/PNG, réinstallation avec ancien profil, trajet d’une frappe vers LED.

- Preuve physique du mécanisme AIO : marqueur texte importé par AppEngine officiel dans profil neuf, sauvegarde et restauration contrôlées. Aucun 542 ni compte introduit pendant cet essai.

- Preuve AIO réelle avec compatibilité locale 542 : liste et module cache préinstallés, HID confirmé sans neuf routes, événement DEVICE_ADD et CreateDevice uniques. Mode invité isolé, profil officiel restauré.

- Menu d’installation et de diagnostic multimode, activation automatique facultative, choix AIO et ressources/modèles/Bridge indépendants.

- Après release 1.2 : admission de la déclaration publique 542 en profil officiel invité vierge, préinstallée par AIO. Deux admissions confirmées ; aucune indisponibilité, mais module HTTP403. Aucun code injecté ni compte, retour au profil original vérifié.

- Après 1.2.1 : orientation patcher communautaire ponctuel, audit supplémentaire des chemins de chargement local Electron ; aucune voie de module local produit démontrée. Voir Wiki/10-chargeur-officiel.md.

- Contrôle réel de l’amorce Connect : cercle et trame virtuelle visibles, aucune nouvelle admission ou requête MW 542 ; profil restauré. Deux analyses indépendantes documentées dans Wiki/10-chargeur-officiel.md.

- Analyse communautaire : cinq précédents, dont quatre étudiés en parallèle ; Huntsman Web est le plus proche mais aucun ne fournit le chargeur 542 natif Mac. Voir Wiki/11-precedents-communautaires.md.

- Contrôle depuis le cloud : refus produit Mac 542 reproduit hors du Mac utilisateur, contrôles 647 Mac et 542 Windows positifs. Manifestes éclairage strictement identiques, middleware dépendances plateforme ; voie onglet local non démontrée.

- Audit du moteur réinstallé : distinction entre paramètres de démarrage, actions internes du moteur de mapping et import du middleware (Wiki/10). Aucun nouveau patch ni archive.

- Jalon 19h25 : fenêtre de diagnostic locale hôte du middleware dans le processus AppEngine officiel, initialisation HID réelle, CreateDevice et effet natifs dans le clone invité ; Studio officiel reçoit mais ignore le premier événement. Wiki/10. Ne pas annoncer la persistance ou le compte connecté.

- Cycle réel d’arrêt du module dans le même AppEngine : pas de remove côté RGB sans retrait USB. Deuxième admission non exécutée, restauration vérifiée (Wiki/10).

- Jalon 19h40 : seconde admission matérielle authentique après débranchement/rebranchement ; Studio officiel invité accepte DEVICE_ADD et dessine le clavier AZERTY 542, applique la couche native. Validation physique, compte et persistance encore à établir. Wiki/10.

- Confirmation utilisateur 19h44 : les effets pilotent réellement les LED de l’Ornata dans Studio officiel invité. Jalon technique atteint ; persistance et compte à valider.

- Jalon 19h47 : relance de l'AppEngine officiel avec profil Studio invité existant, sans retrait USB. Réouverture de l'onglet Studio après middleware ready : clavier et deux couches restaurés, effet appliqué au handle natif. Démarrage transparent et compte à valider.

- 19h51 : ordre Synapse seul → module local ready → Chroma/Studio validé au premier affichage, sans replug ni réouverture (profil invité sauvegardé). Automatisation et compte connecté encore à faire.

- 20h03 : authentification réelle effectuée par utilisateur sur Razer ID officiel, clavier 542 visible dans Studio connecté après report du conflit, anciens profils listés. Synchronisation non destructive et persistance automatique restent à valider.

- 20h11 : reprise de la même session connectée sur le même Mac, sans copier ni lire les identifiants ; profil ancien sélectionné, cinq couches chargées. Validation matérielle du profil ancien demandée.

- 20h12 : l’utilisateur juge parfait le résultat physique du profil ancien dans la session officielle connectée. Mode connecté validé ; récupérations de profils visibles, pas d’écrasement cloud.

- 20h24 : prototype SameRuntime détecte Synapse officiel et initialise 542, ouverture Chroma automatique après ready, Studio visible au premier clic. Test réel invité/restauration vérifiée.
- 20h26 : ajout idempotent et undo de aioDevices validés sur copie véritable LevelDB invitée ; 12 tests de compat et 2 tests de runtime synthétiques PASS.
