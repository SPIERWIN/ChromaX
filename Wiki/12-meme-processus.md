# Nouveau chemin expérimental — middleware local, Synapse officiel

**État du 23 décembre 2026 à 20 h 12 (postérieur à Bêta 1.2.1 livrée).** Ornata original, VID 1532 / PID 021E (produit 542), AppEngine Mac 4.4.25.194. L'interface Synapse et Studio utilise toujours son origine officielle. Le middleware du portage fonctionne dans une fenêtre de diagnostic localhost du **même processus signé**, et non un deuxième AppEngine local. Les LED physiques ont été confirmées par l’utilisateur à 19 h 44. Initialement en invité ; compte officiel connecté et profil ancien testé avec succès à 20 h 12.

```mermaid
flowchart TD
    A["Synapse officiel : lancement normal"] --> B["AppEngine signé / même processus"]
    C["Déclaration 542 dans aioDevices (profil invité de test)"] --> B
    D["Fenêtre de diagnostic locale / localhost:3000"] --> B
    D --> E["Middleware 542 du portage : USB/HID 2 réel"]
    E --> F["Lectures firmware, édition et mode ; initialisation native"]
    F --> G["Moteur RGB officiel : handle réel"]
    G --> H["Chroma Studio officiel : DEVICE_ADD"]
    H --> I{"Profil Studio existant ?"}
    I -->|"Non : premier add filtré"| J["Vrai retrait USB + second ajout réel"]
    J --> K["Clavier AZERTY + effet natif"]
    I -->|"Oui : ouvrir Studio après ready"| K
    K --> L["LED physiques confirmées"]
```

## Points d'entrée et rôles (preuve de laboratoire, pas installeur fini)

| Acteur | Chemin / rôle |
|---|---|
| Application Synapse | `/Applications/Razer/Razer Synapse.app` ; lancement officiel habituel |
| AppEngine Mac | `~/Library/Razer/RazerAppEngine/Razer.app/Contents/MacOS/Razer` ; moteur signé installé par Razer |
| Profil du moteur | `~/Library/Application Support/Razer/RazerAppEngine/User Data` ; **ne jamais éditer le profil d'origine pendant un essai**, utiliser une copie invitée et une restauration vérifiée |
| Fenêtre de diagnostic | Native AppEngine, second lancement via `--url-params=apps=jstestrzdevice-tab --application-host=apps-mac.razer.com`. Le second processus quitte après remise au moteur actif. Cette voie est interne/expérimentale, pas une API tierce publique garantie. |
| Serveur local du banc | Boucle locale uniquement, port 3000, page de test puis ressources du module du portage. Aucun relais de compte, aucun service exposé au réseau, pas de modification de TLS, cookies, origine officielle ni service worker officiel. |
| Middleware | `Native/hid542_live/product.mjs`, `hid.mjs`, `layout.mjs`, `fr.json`, manifeste physique public épinglé par SHA-256. Vérifier la vraie identité et l'interface 2, refuser les ambiguïtés et ouvrir une seule fois après contrôle. |
| Éditeur | `https://apps-mac.razer.com/synapse/chroma-studio/` ; inchangé. Le premier add peut être filtré ; après création/sauvegarde du profil, rouvrir l'onglet une fois après ready donne la liste native. |

## Séquence constatée

1. Première configuration de laboratoire (invité vierge ou clone vérifié), unique déclaration de compatibilité 542.
2. AppEngine officiel démarré ; fenêtre de diagnostic locale lancée ; ouvrir Studio avant le premier ajout.
3. Le middleware réel lit firmware/édition/mode, attend l'événement natif d'initialisation, libère HID, et passe ready uniquement sur preuve. Le vrai moteur crée un handle et un effet.
4. Si l'éditeur filtre le premier ajout, arrêter le module proprement. Débrancher puis rebrancher ce clavier seulement, sur signal ; vérifier la vraie destruction du handle et le retour de l'USB avant la seconde initialisation. Aucun appareil fictif ni événement synthétique. Le second ajout a donné un seul clavier visible et fonctionnel.
5. Le profil de Studio réellement créé et sauvegardé est réutilisable : au redémarrage du moteur invité, module réinitialisé sans replug, onglet Studio fermé puis rouvert une fois (19 h 47). Mieux à 19 h 51 : démarrer Synapse seul, lancer seulement la fenêtre locale, attendre ready, ouvrir Chroma et Studio. Le clavier et les deux couches enregistrées (Ondulation / Cycle de spectre) reviennent au premier affichage, sans rouvrir l’onglet ; effets appliqués au nouveau handle natif.

## Limites / critères de sortie

- ✅ Déclaration 542, middleware réel, HID, création du vrai clavier dans Studio officiel invité et pilotage LED confirmé utilisateur.
- ✅ Relance du moteur avec un profil existant, sans débrancher le clavier (19 h 47). ✅ Ordre optimal Synapse seul → module ready → Chroma/Studio, premier affichage réussi (19 h 51).
- 🟡 Automatisation sans deuxième instance ni clic ou geste supplémentaire au lancement normal, première configuration ergonomique.
- ✅ Compte Razer connecté, profils anciens visibles, ancien profil chargé et résultat visuel confirmé (20 h 12).
- 🟡 Synchronisation effective sans écraser les profils, reboot complet Mac, hors ligne/reconnexion, deuxième Mac.
- Rien n'est livré comme patch natif persistant dans le ZIP 1.2.1. Le banc de laboratoire doit encore être reconditionné, épuré des profils et logs privés, testé et documenté.

Voir [preuves détaillées datées](10-chargeur-officiel.md), [grille de tests](05-tests.md) et [journal de travail](../CHANGELOG-WIP.md).

## Conception du prochain installateur (spécification, non livré)

- Installer une seule fois les ressources publiques épinglées et le module original du projet, et préparer **uniquement** la donnée de compatibilité 542 hors application active (sauvegarde/rollback ciblé, ne pas lire ni déplacer des identifiants de compte). Refuser un build non testé ou un profil/verrou non conforme.
- Helper facultatif et explicite : attendre le processus officiel Synapse, ne jamais lancer une instance invitée séparée, vérifier la version et l'intégrité, ouvrir uniquement la fenêtre locale native prévue, sur loopback 3000 si disponible. Si port déjà utilisé, ne tuer aucun autre service. Pas de demande d'autorisation système superflue, aucune protection désactivée.
- Vérifier les lectures matérielles, le ready natif et la vraie libération des accès ; n'ouvrir Chroma/Studio qu'après cet état. La preuve du 23/12 permet de conserver le lanceur classique Synapse ; un petit helper de démarrage reste nécessaire tant qu'aucun point de préchargement natif du module n'est disponible. Le démarrage de Chroma trop tôt peut filtrer le premier événement.
- Premier profil Studio : une vraie reconnexion physique a été nécessaire dans le banc neuf. Après réelle sauvegarde, l'ordre optimal a supprimé le replug et la réouverture de l'onglet. Proposer le choix explicite de la première configuration ; ne pas distribuer un profil contenant des IDs matériels particuliers.
- Arrêt/désinstallation : quitter normalement Razer, arrêter uniquement le helper, rétablir les données de compatibilité sauvegardées sans écraser d'autres entrées, conserver profils utilisateur et installation officielle. Vérifier la restauration après interruption et ne pas modifier la signature.
- **Avant packaging :** test de connexion officielle réussi avec authentification directe par l’utilisateur, puis profil ancien chargé. Vérifier la synchronisation non destructive, relance normale et reboot. Ne jamais intégrer les données de compte au helper ou au bundle. Distinguer preuves, spécification et limites dans toutes les annonces.

## 20 h 24–26 — Prototype de helper automatique vérifié

Nouveau dossier `Native/Experiments/SameRuntime/` : `runtime.py`, page et script local de lancement, tests de routes et détection du processus officiel, `compat.cjs` + tests et dépendance Node verrouillée, `COMPAT.md`. Aucune modification du binaire ni des fichiers d'origine Razer. Préflight SHA-256 des six ressources et de l'archive AppEngine, vérification codesign via services macOS, port loopback 3000 strict, une seule ouverture matérielle, aucune route d'authentification, contrôle du processus officiel et de la fermeture. Tests synthétiques HTTP et parseur processus PASS ; 12 tests data-only PASS.

Banc `reprise/same-runtime-helper-test` : helper lancé avant le lancement normal Synapse par son icône/application officielle (20:24:15), détecte le processus officiel et ouvre la fenêtre locale via le mécanisme de verrou existant, confirme HID et événement ready à 20:24:28, demande Chroma officiel seulement après ready à 20:24:29. Studio affiche le clavier réel et les couches sauvegardées au premier clic, sans replug ni réouverture ; contrôle visuel par l'agent. Le contrôle a utilisé une copie invitée du profil fonctionnel déjà sauvegardé, sans nouvelle déclaration ; profil d'origine restauré vérifié à 20:25:39, serveur arrêté à 20:25:35.

Banc `reprise/same-runtime-compat-real-guest` : copy-on-write de la base LevelDB du profil invité original (non connecté, fichier d'origine untouched), garde de build et arrêt de Razer réellement exécutées. Application data-only du 542 : installed ; deuxième application : already-installed ; annulation : removed ; deuxième annulation : no-backup. Journal retiré après succès. Aucun profil original modifié. Ce test prouve le mécanisme de compatibilité sur une vraie structure locale invitée, sans toucher au compte.

**Reste :** installer le helper de manière explicitement consentie (LaunchAgent facultatif), tester une relance automatique durable avec le profil officiel connecté, démarrage du Mac, cloud sans écrasement. Première configuration d'un profil Studio neuf encore susceptible de demander un replug initial ; l'ordre avec profil existant est prouvé.
