# Validation de la bêta 1.2 (preuves de l’alpha et du cache expérimental) (23 décembre 2026)

| Contrôle | Résultat |
|---|---|
| Identification USB réelle 1532:021E, interface 2 | Validé sur l'Ornata original |
| Firmware 1.0, layout FR 4, édition 0 | Lecture HID confirmée |
| Chroma Studio affichage natif des 105 touches AZERTY | Validé sur l'application officielle Mac |
| Vert statique | Confirmation visuelle physique par utilisateur |
| Starlight (lucioles indépendantes en couleurs aléatoires) | Confirmation visuelle physique |
| Ondulation déclenchée et centrée sur la touche pressée | Confirmation physique par utilisateur |
| Relance du portage sans temporisation, profils sauvegardés | Validé, 3 scènes retrouvées après relance du service LaunchAgent |
| Recovery profil original et scène invitée | Test synthétique : restauration exacte, refus de corruption, interruption entre les déplacements |
| Ressources publiques | 1032 fichiers vérifiés et reconstruction hors ligne identique au déploiement, 1033 avec le script local |
| Module HID/géométrie | 31 trames de requête firmware hors ligne, 111 positions, 110 entrées, 105 touches nommées, 7 mappings vérifiés |
| Bridge | Compilation réelle des deux helpers arm64 et syntaxe JS/C, sans lancer un deuxième pilote |

Le redémarrage intégral macOS après installation du lanceur reste à vérifier. Les jeux Chroma SDK, branchement/débranchement à chaud, autres claviers, Intel, autres dispositions ou versions du logiciel ne sont pas déclarés compatibles. Aucun test depuis une deuxième machine indépendante. Le script d'installation complet a été vérifié avec reconstruction locale des ressources, pas un téléchargement intégral neuf sur un autre Mac.


## Jalon cache isolé (14:14–14:17, heure française)
- Deux catalogues identiques aux originaux ; ajout du 542 par liste locale du gestionnaire.
- Premier lancement : initialisation réelle HID, un seul objet Studio (événements d’ajout répétés sans doublon), effet moteur accepté.
- Relance : entrée 542 déjà présente, lecture seule, initialisation matérielle confirmée.
- Cache seul pour le module : neuf ressources retirées des routes du serveur local ; initialisation et création d’effet confirmées. Le serveur local restait actif pour le socle et le contrôle de l’essai. Ce n’est pas un test hors ligne global.
- Profil officiel restauré et vérifié après chaque essai.
- Expérience livrée séparément ; le nouveau script guidé et les gardes sont vérifiés hors ligne, pas rejoués physiquement depuis cette archive.

## Non validé
Compte Razer connecté et synchronisation des profils avec le 542 dans la même session, lancement officiel transparent, reboot intégral macOS, autre Mac, SDK jeux et hotplug. Le nom bêta désigne uniquement le portage local. Aucune solution officielle d’extension produit n’a été identifiée pour cette version.

## Vérification du reconditionnement bêta
La suite synthétique de récupération a passé les tests, y compris les liens Chromium Singleton connus (empreinte du lien, pas de suivi) et refus d'un lien non attendu. La suite cache a validé sur la banque locale préexistante les catalogues intacts, les neuf routes et le retrait des neuf routes. L'ancien diagnostic dev542/test.mjs nécessite une URL de serveur et n'est pas un test autonome ; lancé sans URL, il s'arrête sur URL invalide. Il ne fait pas partie des critères bêta.

Reconstruction de 1032 ressources officielles épinglées depuis une fixture locale (pas un téléchargement neuf) : PASS. Vérification du modèle et des 31 trames, 111 positions, 110 entrées, 105 touches, 7 mappings : PASS. Test des routes cache sur cette nouvelle banque : PASS. Syntaxe JS des scripts cache et syntaxe zsh des trois scripts de lancement/installation/désactivation : PASS. Aucun test matériel supplémentaire n'a été exécuté pendant le reconditionnement.


## Bêta 1.1 — vérification de rafraîchissement
Six assertions PASS sur le code public du worker et du gestionnaire, fixtures seulement : remplacement cache en cas de succès, conservation en cas d'échec, fusion du 542, déduplication si futur support, exclusion inDevelopment, disparition si liste vidée. Banc reproductible et épinglé par SHA-256. Aucun test de production connecté ni matériel supplémentaire. Aucun changement du pilote stable ni du Bridge depuis Bêta 1.

Bêta 1.1.1 : existence des chemins de profil et dossiers Local Storage/Service Worker vérifiée par métadonnées sur le Mac de développement ; aucune lecture des données du compte et aucun changement des scripts.


## Bêta 1.2 — installation à choix
Tests synthétiques du menu exécutés, tous les plans 0–19 lisibles, garde de destination existante, rollback de staging, refus d'origine officielle et allowlist de capsule invitée : PASS. Suite récupération : PASS. Vérification des bibliothèques natives sur Mac : PASS. Préparation du module seul dans un dossier temporaire à partir de la banque officielle vérifiée, 31 trames / géométrie : PASS. Syntaxe des scripts : PASS. Le portage du pilote natif et la couche Bridge sont inchangés ; nouvelles gardes de restauration et interface de choix. Les variantes de test AIO ont été reconditionnées depuis les essais réels du banc, mais le nouveau menu et son test AIO portable n'ont pas encore été exécutés intégralement sur un deuxième Mac. La greffe brute officielle reste diagnostic seulement.

## Bêta 1.2.1
Admission 542 officielle en profil neuf invité par AIO : deux événements d’admission, aucun classement indisponible. Copie des fichiers middleware ordinaires : import réussi, chargement distant 403. Test de confinement réseau : SIGTRAP avant Studio, non concluant. Trois investigations : aucun chargeur produit tiers public trouvé. Voir Wiki/10-chargeur-officiel.md. Le pilote 542, le Bridge et les 19 choix d’installation sont inchangés. Nouveau registre déclaratif : vérification fiche 542, génération d’un candidat fictif, refus des doublons et PID invalides, aucune action matérielle. Aucun test matériel supplémentaire pendant ce reconditionnement.


## Jalon matériel ultérieur — Studio officiel, 23 décembre 19 h 44

| Contrôle | Résultat |
|---|---|
| Même processus AppEngine, UI officielle sur apps-mac.razer.com, fenêtre locale du middleware | Validé en invité, aucune modification de code Studio/binaire signé |
| HID 542, retrait USB réel, nouveau handle RGB et deuxième DEVICE_ADD | Validés par observation et journaux natifs |
| Clavier effectivement affiché dans Studio officiel | Validé, layout FR 4, une couche Cycle de spectre, devices.length=1 |
| Pilotage physique des LED | **Validé par l’utilisateur** : confirmation positive |
| Relance du profil invité sauvegardé sans replug | **Validé 19 h 47**, avec réouverture de Studio |
| Ordre Synapse seul → module prêt → Chroma/Studio au premier affichage | **Validé 19 h 51**, profil invité sauvegardé, sans replug ni réouverture |
| Connexion Razer ID officielle dans le même AppEngine, ancien profil récupéré et vérification visuelle | **Validé 20 h 12** ; conflit de synchronisation reporté |
| Automatisation du lancement classique, synchronisation effective, reboot | Non validés ; chantier suivant |

Protocole, heures, garde-fous et limites dans [Wiki/10-chargeur-officiel.md](Wiki/10-chargeur-officiel.md). Cette preuve concerne le banc expérimental postérieur à la sortie du ZIP Bêta 1.2.1, pas une capacité déjà livrée dans cet installateur.


## v1.3.0-rc1 — critères restants avant stabilisation

- ✅ Le banc du même AppEngine officiel a affiché et piloté le vrai 542 en invité puis en session connectée.
- ✅ Deux relances classiques ont fait l'objet de validation technique ; réinitialisation réelle sans déclarer un faux périphérique, profil Studio existant.
- ✅ L'installateur, le journal de compatibilité et la désactivation sont testés sur des fixtures isolées ; le menu conserve les choix antérieurs.
- 🟡 Ne pas déduire une installation matérielle de ces seuls tests synthétiques. Le helper est épinglé au build 4.4.25.194 et à ses ressources ; l'entrée de diagnostic est interne et expérimentale.
- 🟡 Vérifier après installation approuvée : démarrage LaunchAgent, relance normale, redémarrage complet, reprise de synchronisation non destructive et une deuxième machine.

## v1.3.0-rc2

- Installation réelle du helper et ouverture classique dans Synapse officiel : le 542 et un ancien profil sont visibles sur la machine de référence. Résultat distinct des tests synthétiques du wrapper.
- Choix local lors du conflit cloud effectué par l’utilisateur ; ne pas annoncer une validation complète de la synchronisation.
- Le redémarrage intégral et une deuxième machine restent à vérifier. Aucun nouveau modèle admis ; RC2 ajoute le guide contributeur, sa checklist et le parcours de validation.
