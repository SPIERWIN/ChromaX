# Atelier contributeur — d'un périphérique inconnu à un adaptateur testé

Ce guide formalise le parcours réalisé sur l'Ornata 542, pour aider à développer un nouvel adaptateur. Il ne garantit pas la compatibilité des autres périphériques, et ne constitue pas un SDK officiel. Une preuve locale de pilotage n'est pas une preuve d'installation native persistante.

## 1. Préparer l'atelier

Prérequis de référence : Mac Apple Silicon, Python 3.11+, Node 20+, macOS et AppEngine dont les versions et empreintes sont enregistrées, périphérique USB de test identifié sans ambiguïté. Installer les outils provenant de leurs sources officielles. Éviter les sessions connectées, ne connecter qu'un seul périphérique cible et fermer les autres contrôleurs RGB. Ne pas désactiver SIP, Gatekeeper, protections TLS ou signature. Aucun firmware ne doit être écrit par ce projet.

Dans une copie de travail du dépôt (le ZIP est partageable, pas un dépôt publié) :

```sh
git init                       # seulement pour une copie ZIP sans dépôt existant
git switch -c feat/device-candidate
python3 Native/Devices/registry.py list
python3 Native/Devices/registry.py validate
```

Conserver une sauvegarde indépendante du travail utilisateur avant tout test matériel, identifiants exclus. Les tests de registre et de mapping ne nécessitent ni Razer lancé, ni accès au clavier. Une fois le dépôt publié, préférer cloner et créer une branche depuis la version de référence, en suivant les licences.

## 2. Reconnaître correctement le produit

Le **product ID Razer** (catalogue/manifestes) et le **PID USB** (identifiant matériel hexadécimal) ne sont pas interchangeables même si leur valeur coïncide pour 542. Vérifier les deux indépendamment. Le VID identifie le fabricant ; l'interface USB/HID et la disposition importent autant que le PID.

- Relever le modèle commercial exact et la révision, le VID/PID affiché dans Informations système > USB, le mode de liaison et le firmware.
- Pour chaque interface, établir son usage (clavier logique, contrôle RGB, autre) à partir de la documentation et de mesures non destructives. Ne jamais deviner l'interface d'écriture sur un autre matériel.
- Comparer les références publiques et manifestes disponibles sous Windows et Mac pour le même produit. Une liste Windows n'accorde pas automatiquement la compatibilité sur Mac ; un fichier de géométrie identique n'implique pas que le middleware existe.
- Si une route ne répond pas ou refuse l'accès, l'inscrire comme telle ; ne pas essayer de contourner la restriction, de substituer des certificats, d'écrire dans un service worker authentifié, ni de modifier une origine officielle.

L'exemple 542 : VID 1532, PID 021E (hex), produit Razer 542 (décimal), français layout 4, interface HID RGB 2 après vérification. Pour un autre appareil, tous ces paramètres doivent être redémontrés.

## 3. Créer la fiche candidate

Exemple **fictif**, dans une copie de travail uniquement :

```sh
python3 Native/Devices/registry.py new 1234 04D2 "Périphérique fictif"
python3 Native/Devices/registry.py validate
python3 Native/Devices/registry.py list
```

Le fichier créé `Native/Devices/models/1234.json` ressemble à :

```json
{
  "product_id": 1234,
  "usb_vid": "1532",
  "usb_pid": "04D2",
  "name": "Périphérique fictif",
  "status": "candidate",
  "module": null,
  "evidence": null,
  "official_connected": "not-validated"
}
```

Ne pas soumettre la fiche fictive. Pour un vrai modèle ajouter des chemins relatifs vers l'adaptateur et les preuves à mesure qu'ils existent. La validation refuse un doublon de produit ou de VID:PID. Le garde `official_connected: not-validated` du registre actuel est volontairement conservateur : ce champ ne certifie pas la voie expérimentale du helper 542 connecté. Il ne faut pas le contourner pour afficher un statut de compatibilité. Le passage d'un candidat à `local-verified` est une décision de revue, pas une conséquence d'une fiche JSON valide ; aucune fiche ne charge de code.

## 4. Lire l'architecture et isoler les responsabilités

```mermaid
flowchart TD
    H["Périphérique physique : identité USB/HID"] --> I["Adaptateur original du modèle : lecture et initialisation"]
    M["Manifestes publics : positions LED, entrées et layout"] --> L["Mapping modèle/layout original"]
    L --> I
    C["Déclaration de compatibilité locale distincte"] --> A["Gestionnaire AppEngine"]
    I --> A
    A --> E["Moteur RGB natif Razer"]
    E --> S["Chroma Studio : périphérique réel et effets"]
    U["Frappe physique / environnement autorisé"] --> E
    E --> D["LED physiques"]
    B["Bridge (voie indépendante)"] -. "effets / providers, pas une inscription de produit" .-> E
```

| Couche | Contribuer | Ne pas confondre |
|---|---|---|
| Catalogue | fiche de compatibilité ciblée et test de fusion | installation d'un pilote |
| Géométrie | positions, mapping, dispositions et zones vérifiées | protocole USB |
| Transport | lecture de l'identité, interface exacte, protocole et contrôle de cycle de vie | fausse présence ou PID substitué |
| Middleware | adaptateur original, fonctions compatibles avec le moteur, états justifiés | code Windows transplanté |
| Runtime | point de chargement expérimental versionné ; contrôles du build | API publique de Razer |
| Studio / moteur | configuration et effets du moteur natif | un dessin seul n'est pas un test RGB |
| Bridge | voie indépendante de programmation RGB | prise en charge complète du produit dans Synapse |

La [cinématique](08-cinematique-complete.md) décrit AIO, catalogue et Studio. Le [même processus](12-meme-processus.md) montre la voie expérimentale qui a permis le 542 connecté ; elle ne charge aucun nouveau modèle par simple inscription au registre. Le [précédent communautaire](11-precedents-communautaires.md) rappelle pourquoi l'ajout d'un PID à une bibliothèque externe ne prouve pas une compatibilité native Mac.

## 5. Construire l'adaptateur sans redistribuer de fichiers propriétaires

### 5.1 Références publiques et données dérivées

Pour chaque ressource publiquement accessible, consigner URL, plateforme, date, taille, SHA-256 et fonction. Utiliser uniquement des téléchargements autorisés, authentiques et locaux. Ne pas conserver une réponse HTTP privée, un token, un journal brut ou une copie de code propriétaire dans le dépôt. Décrire le comportement observé et implémenter son propre adaptateur avec des API légitimes et des données publiables. Respecter les conditions de réutilisation et les licences ; ne pas présumer que « accessible publiquement » signifie « redistribution permise ».

Comparer catalogue et manifestes Mac/Windows pour identifier les champs stables : produit, version, layout, matrice logique, coordonnées physiques, association événements/LED et zones non dessinées. Vérifier le sens des lignes/colonnes, le nombre réel de LED, les offsets, le traitement AZERTY et les entrées non mappées. Ne pas inventer d'association pour les positions inconnues.

Exemple : le 542 possède une matrice logique 7×23 et physique 6×22, 111 positions LED, 110 associations d'entrée et 105 touches géométriques visibles en français. Ces nombres ne doivent pas être recopiés dans un autre modèle.

### 5.2 Protocole et cycle de vie matériel

Commencer avec des fixtures : sélection d'un seul modèle, déduplication d'enregistrements identiques, refus des interfaces inconnues et des appareils ambigus, temporisations et annulation. Valider le format, la taille et la cohérence des réponses sans effet matériel. Documenter les sources autorisées du protocole et les réponses réelles après chaque essai. Utiliser des requêtes d'information non destructives avant toute commande d'effet. Ne pas essayer des commandes inconnues, modifier le firmware ou reproduire aveuglément une trame du 542.

Prévoir des états distincts : non présent, identifié, ouvert, initialisé, effet appliqué, fermé. Ne publier « prêt » qu'après preuve de l'initialisation réelle. En cas d'erreur, annulation et libération de l'interface ; ne pas réessayer en ouvrant plusieurs handles ou en simulant les événements de présence. Le teardown doit être vérifiable sur un arrêt/retrait physique et une relance.

Les effets doivent respecter la géométrie réelle du produit et les limites matérielles. Les tests d'animation doivent éviter une cadence excessive ou les flashs inconfortables.

### 5.3 Entrées et permissions macOS

Une ondulation réactive native ne rend pas automatiquement nécessaire une capture personnalisée des frappes. Employer le mécanisme de saisie natif lorsque celui-ci est disponible. Si une adaptation indépendante doit recevoir des événements, prévoir une autorisation explicite, une portée limitée au VID/PID et à la seule fonction RGB, et une désactivation claire. Ne jamais surveiller les autres claviers, enregistrer le texte ou recopier, exporter ou transmettre les événements de frappe. Si macOS demande Input Monitoring, expliquer pourquoi et refuser proprement si l'autorisation manque. Ne demander ni Accessibilité ni accès intégral au disque s'ils ne sont pas nécessaires.

## 6. Exemple annoté : le 542

Les chemins ci-dessous sont relatifs à la racine du bundle.

| Fichier | Ce que contient le portage |
|---|---|
| `Native/Devices/models/542.json` | Identité déclarative du modèle et lien de preuve ; pas d'activation |
| `Native/hid542_live/sources.json` | Références HTTPS publiques Mac/Windows et empreintes, non les fichiers propriétaires |
| `Native/bootstrap/resources.json` | Inventaire public épinglé, tailles/empreintes et adaptations locales documentées |
| `Native/bootstrap/install.py` | Récupère les ressources autorisées, vérifie les empreintes, refuse un changement distant, prépare le module |
| `Native/hid542_live/fr.json` | Carte française dérivée, à comparer au manifeste matériel public |
| `Native/hid542_live/layout.mjs` | Vérifie identité, configuration, coordonnées, entrées et géométrie ; refuse des dimensions incompatibles |
| `Native/hid542_live/hid.mjs` | Inventaire, sélection de l'interface, validations de trame et cycle d'ouverture/libération |
| `Native/hid542_live/product.mjs` | Adaptateur du produit ; utilise les services de l'AppEngine, ne simule pas le clavier |
| `Native/hid542_live/index.html` | Point d'entrée du middleware original du projet |
| `Native/hid542_live/verify.mjs` | 31 trames de requête, 105 touches, mapping et refus testés hors matériel |
| `Native/Experiments/SameRuntime/compat.cjs` | Déclaration 542 seule, journal et annulation ciblée, build épinglé |
| `Native/Experiments/SameRuntime/runtime.py` | Helper local versionné, attend le lanceur officiel, aucun compte ni deuxième session invitée |
| `Native/Experiments/SameRuntime/install_helper.py` | Préparation et activation explicite de l'agent utilisateur, retour arrière |
| `Bridge/` | Pont externe indépendant et code licencié, pas un module Synapse produit |

Le fichier `model.json` utilisé par le 542 n'est pas dans l'archive : il est téléchargé et contrôlé par le bootstrap. Les bibliothèques authentiques de Chroma, son moteur, les effets natifs, le compte officiel et Studio **n'ont pas été réécrits**. Le helper n'est pas un mécanisme d'installation officiellement supporté ; il est limité à la version étudiée et ne doit pas être étendu à un autre produit sans architecture et revue distinctes.

Pour un nouveau modèle, créer par convention un dossier `Native/dev<product-id>_candidate/` distinct des répertoires exécutables livrés. Prévoir un README, les références/hash, votre propre module, mappings, fixtures et tests. Ne pas ajouter de montage automatique, de route active ou de nouvelle entrée d'installation tant que l'adaptateur est candidat.

## 7. Validation par paliers

Passer au palier suivant uniquement après réussite ou décision documentée. Ne jamais utiliser un compte connecté pour déboguer un modèle inconnu.

| Palier | Démonstration attendue |
|---|---|
| 0 — identité | VID/PID et product ID distinctement vérifiés, versions, interface/modalité et références publiques |
| 1 — tests synthétiques | parsing strict, mapping sans doublons, limites, trames/retours invalides, annulation, refus d'identité ; zéro HID physique |
| 2 — profil isolé | un seul appareil, inventaire et lecture non destructive, initialisation puis libération démontrées |
| 3 — RGB réel | vérifier couleur fixe, touches/zone individuelles, concordance géométrique et absence de conflit de contrôle |
| 4 — effets | cycle, animation et frappe réactive si matériellement pris en charge ; observation d'une LED physique, pas seulement la vue Studio |
| 5 — cycle de vie | vrai retrait/retour, arrêt propre, relance ; preuve d'absence de doublon et restauration |
| 6 — moteur officiel | si voie légitime disponible : même AppEngine/Studio officiel, pas de réutilisation aveugle des caches de compte ; invité puis compte connecté avec autorisation directe |
| 7 — persistance | plusieurs ouvertures classiques, helper optionnel si utilisé, redémarrage intégral, mode hors ligne puis retour réseau ; résultats séparés |
| 8 — synchronisation | vérifier profils et changements sur un flux normal sans écraser des données anciennes ni choisir un conflit automatiquement |
| 9 — portabilité | deuxième machine/build, installation et désactivation, validation de signature, restauration et documentation |

Un modèle reste candidat même s'il est affiché dans un catalogue ; seule une preuve de l'effet physique atteste du pilotage. Une validation locale ne certifie ni la session officielle connectée ni la synchronisation.

### Commandes de référence reproductibles

Depuis la racine du bundle :

```sh
python3 Native/Devices/registry.py validate
python3 Native/test_install_picker.py
python3 Native/test_recovery.py
python3 Native/install_picker.py --list
python3 Native/install_picker.py --plan 21
```

Pour reconstruire la référence 542 dans un dossier **nouveau** (téléchargement public épinglé, pas une installation Synapse) :

```sh
python3 Native/bootstrap/install.py /chemin/absolu/portage-test-neuf
node /chemin/absolu/portage-test-neuf/hid542_live/verify.mjs
```

Pour les tests de l'architecture du helper 542 (pas le nouveau modèle) :

```sh
cd Native/Experiments/SameRuntime
npm ci
npm run test:compat
python3 test_install_helper.py
python3 test_runtime.py
python3 install_helper.py install --dry-run --apply-compat --enable
```

Ce dernier plan ne lance pas Razer, n'active pas launchd et ne modifie aucun fichier. Les tests ne valident pas le code d'un nouveau modèle. `test_runtime.py` utilise une socket loopback temporaire et échouera si l'environnement de test interdit cette opération ; ne pas désactiver les protections système pour le faire passer.

## 8. Dépannage et retour arrière

| Symptôme | Action sûre |
|---|---|
| Le manifeste est accessible, mais le module Mac renvoie une erreur | consigner portée/plateforme/code HTTP ; demander une voie de chargement documentée au fournisseur ; ne pas substituer l'origine |
| Plusieurs interfaces/identités possibles | s'arrêter ; obtenir un inventaire non destructif et limiter le banc à un appareil |
| Appareil visible mais LED inchangée | séparer reconnaissance catalogue et initialisation matérielle ; vérifier état réel et mapping |
| Studio ne montre rien au premier ajout | examiner état natif réel et profil Studio ; aucune simulation d'événement ; voir les observations 542 |
| Version/empreinte/signature différente | arrêter le test ; revoir la nouvelle version, ne pas forcer |
| Démarrage ou fermeture interrompue | consulter le journal de restauration et quitter Razer normalement ; ne pas supprimer un verrou ni remplacer une base par une vieille copie |
| Conflit de synchronisation | ne choisir aucun écrasement par défaut ; laisser l'utilisateur décider ou reporter la validation |

Le helper 542 n'a pas vocation à tester un module candidat. Pour son arrêt/retour arrière uniquement, voir [INSTALL.md](../Native/Experiments/SameRuntime/INSTALL.md). Le Bridge et le mode local ont leurs propres voies d'arrêt ; ne pas mélanger les contrôleurs. Vérifier l'intégrité de la configuration avant/après et conserver un journal ciblé hors du profil, jamais un dump de compte dans un rapport public.

## 9. Préparer la contribution

Copier [le modèle de rapport](../Native/Devices/templates/REPORT.md) dans votre dossier candidat. Mentionner sources publiques, versions, statuts par palier, tests et commandes, limites, modalités de retour arrière et problèmes restants. Ajouter uniquement des captures recadrées et expurgées si elles sont nécessaires. Aucun numéro de série, identifiant de session, chemin absolu personnel, cookie, profil privé, journal brut ni code fournisseur redistribué.

Avant la revue : valider le registre, vérifier les changements Git, retirer les artefacts compilés, dossiers de dépendances, caches et ressources Razer téléchargées. La contribution n'est pas une promesse de compatibilité universelle. Les échecs correctement documentés sont également utiles.
