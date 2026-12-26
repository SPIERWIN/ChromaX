# Razer Ornata Chroma sur Mac — portage communautaire v1.3.0-rc2

**Un clavier de 105 touches réellement affiché dans Chroma Studio.** Le portage du modèle USB d'origine (VID `1532`, PID `021E` = produit Razer 542) utilise le moteur natif Mac installé par Razer et le véritable éditeur Studio. Un moteur local minimal fournit le module absent et ses ressources. Ce projet n'est ni officiel, ni approuvé par Razer.

> **Release candidate du mode complet.** Le clavier réel, le mode officiel connecté, la récupération d’un ancien profil et deux relances classiques ont fait l’objet de preuves sur un seul Mac. Le nouvel installateur est épinglé à AppEngine 4.4.25.194. Installation réelle du helper et ouverture classique de Synapse confirmées sur la machine de référence. La persistance après redémarrage intégral, une deuxième machine et la synchronisation complète restent à vérifier.
>
> [Mini-wiki et guide de reprise](Wiki/README.md) · [Architecture](Wiki/architecture-ornata.svg) · [Validation](VALIDATION.md)

## Réactivation RGB — 26 décembre 2026

**Chroma Studio officiel affiche à nouveau le clavier physique 542 en AZERTY**, avec éclairage confirmé en temps réel par l'utilisateur. Ce résultat concerne un essai ponctuel du helper, sur une machine de référence, et non une nouvelle version installée. Une tentative précédente avec l'attente de 120 secondes avait franchi le transfert sans atteindre l'état matériel prêt. Le 542 est aussi visible dans Jeux associés, mais la configuration native des touches et Macro ne sont pas rétablies (fiche produit toujours en 403). La persistance après relance ou redémarrage de cette variante reste à valider. Voir [le relevé de réactivation et les critères de fiabilité](Wiki/14-reactivation-rgb.md).

## Jalon expérimental après Bêta 1.2.1 (23 décembre, 19 h 44)

**Ornata affiché et pilotable dans Chroma Studio officiel, confirmé par l'utilisateur.** Une fenêtre locale de diagnostic héberge le vrai middleware 542 dans le même AppEngine que Synapse/Studio officiels, sans modifier Studio ni le binaire Razer. Le second ajout après débranchement/rebranchement physique a franchi le filtre initial de Studio. Cette voie est encore expérimentale. Le profil de test officiel connecté a été validé à 20 h 12 : compte reconnu, anciens profils récupérés, clavier piloté et résultat visuel confirmé. Lancement sans geste USB en invité validé avec un profil sauvegardé ; automatisation, synchronisation effective sans écrasement et reboot restent à valider. La Bêta 1.2.1 était antérieure à cette voie. v1.3.0-rc2 contient maintenant le helper et son installateur explicite, testés sur des fixtures ; l’activation persistante reste à valider. Voir [schéma et chemins de la nouvelle voie](Wiki/12-meme-processus.md), [preuves](Wiki/10-chargeur-officiel.md) et [validation](VALIDATION.md).

## Nouveau mode même AppEngine (RC)

Dans **Installer Ornata - choisir.command**, choisissez 2 pour préparer les ressources si nécessaire, 20 pour vérifier la build/les signatures, puis 21 pour découvrir le plan d'installation. Le mode connecté utilise le vrai Synapse officiel, son compte et le même processus AppEngine, avec un helper local versionné. N'activez pas simultanément le portage invité ou Bridge. L'option 22 désactive le helper et peut annuler seulement sa déclaration de compatibilité. Voir [le guide d’installation dédié](Native/Experiments/SameRuntime/INSTALL.md) et [ses limites](Native/Experiments/SameRuntime/README.md).

### Mode local invité éprouvé (repli)


1. Vérifiez le modèle : Ornata Chroma **original**, pas V2, V3 ou V3 X. La validation concerne un Mac Apple Silicon, macOS 27.3, Chroma/AppEngine **4.4.25.194**, clavier français AZERTY et firmware 1.0. Les autres versions restent à tester.
2. Installez Razer Chroma depuis le site officiel Razer. Lancez-le au moins une fois en **invité**, ouvrez Studio pour terminer l'installation officielle de ses bibliothèques. Installez Python **3.11+** depuis python.org ou Homebrew (`brew install python`, si vous utilisez déjà Homebrew).
3. Quittez complètement Razer (menu Quitter, pas seulement la croix rouge) et tout logiciel RGB : Hypercolor, OpenRGB, Bridge. Laissez l'Ornata branché directement en USB si possible. Sauvegardez vos profils personnels si vous en avez.
4. Décompressez l'archive, ouvrez **Installer Ornata - choisir.command**, choisissez 1 et confirmez. Si vous préférez Terminal, tapez `cd `, glissez le dossier décompressé dans Terminal, validez, puis lancez `zsh './Installer Ornata - choisir.command'`. Le téléchargement des ressources publiques vérifiées fait environ 50 Mo et peut durer plusieurs minutes.
5. Dans le menu, choisissez 18 pour un lancement local ponctuel, ou 9 pour l’autodémarrage local et le lanceur Chroma Ornata, puis ouvrez Chroma Studio. Si Razer vous demande de vous identifier, choisissez **Continuer en tant qu'invité**. Sélectionnez une touche ou « Tout », puis Statique ou Ondulation. Les profils se conservent lors de la fermeture. Le démarrage local automatique est optionnel (choix 9) ; choisir 18 pour un lancement ponctuel. Le lancement Razer classique reste officiel.

**Lisez [le guide HTML](Guide.html)** pour les permissions, la procédure manuelle, le retour arrière et les erreurs courantes. En cas de version ou hash différent, arrêtez-vous : ne désactivez aucune protection Mac. Ne vous connectez pas à un compte Razer via le serveur local.

## Deux chemins, pas deux contrôleurs simultanés

| Dossier | Usage |
|---|---|
| `Native/` | Portage Chroma Studio : affichage AZERTY réel, éclairage distinct par touche, effets natifs, ondulation déclenchée par frappe validés sur un Ornata d'origine. |
| `Bridge/` | Pont indépendant : 105 fournisseurs Connect sélectionnables et API locale facultative (adaptation à d'autres projets ; pas un clavier natif). Voir `Bridge/README.md`. |

**Ne lancez pas Native et Bridge ensemble**. Ne branchez pas plusieurs Ornata identiques pour ce premier essai. Le hotplug général, les autres claviers et les intégrations de jeux/Chroma SDK restent non validés ; un cycle ciblé de reconnexion physique a réussi dans le nouveau banc officiel invité. Si le clavier disparaît après reconnexion, quittez Chroma puis relancez le lanceur. Ne désactivez pas SIP, Gatekeeper, les protections TLS, ni l'authentification ; aucun firmware n'est modifié.

## Ce que contient le ZIP

- Scripts de portage, installation, récupération, inventaire de ressources officielles et contrôles SHA-256, carte FR dérivée, tests hors ligne.
- Sources Bridge, scripts de compilation, dépendances déclaratives et licences tierces.
- Aucun profil, secret, journal, identifiant matériel personnel, application Razer, binaire propriétaire ou copie des ressources web propriétaires. Le bootstrap récupère directement les fichiers officiels et vérifie leur version ; si Razer modifie ou retire un fichier, l'installateur s'arrête au lieu d'improviser.

## Désactiver et revenir en arrière

Quittez Chroma, ouvrez **Désactiver Ornata Chroma.command**, puis suivez le guide. Le script désactive le démarrage automatique, conserve les profils et le dossier de portage. Il ne supprime pas l'application officielle. Le profil de travail invité et le profil original restent distincts ; ce n'est pas une nouvelle installation de Razer.

## Contribuer un nouveau périphérique

[Lisez le guide communautaire complet](CONTRIBUTING.md), puis [l’atelier technique pas à pas](Wiki/13-portage-nouveau-produit.md) et [le modèle de rapport](Native/Devices/templates/REPORT.md). Seul le 542 dispose de preuves matérielles ; une fiche candidate ne charge aucun adaptateur.

## Avant publication

Le ZIP est une archive de travail personnelle préparée pour partage, pas un dépôt publié. Respecter les licences des dépendances (notamment GPL-2.0 pour librazermacos et MIT pour ws), et les droits des ressources Razer téléchargées séparément. Choisir la licence du code original et relire le dépôt avant publication. Voir `NOTICE.md`.

## Changelog — Bêta 1.1
Le pilote stable et le Bridge sont inchangés par rapport à la bêta 1. Le nouveau test en lecture seule reproduit six comportements du vrai code de rafraîchissement du catalogue avec des fixtures synthétiques. Éditer simplement le JSON en cache n'est pas durable ; la liste additionnelle survit à la fusion du catalogue, si elle reste présente et que le produit n'est pas classé en développement. Le point d'installation officiel connecté reste non résolu. Voir [le banc de preuve](Native/Experiments/Cache/RefreshProof/README.md) et [l'analyse du cache](Wiki/03-cache.md).

## Installation existante Alpha 1
Ne pas réinstaller par-dessus un dossier existant : l'installateur refuse. Le mode stable déjà validé reste utilisable. Garder la bêta comme nouvelle archive et lire son wiki. La migration des profils existants n'a pas été automatisée ; ne pas effacer l'ancien dossier de portage ni les scènes. Pour une installation complète neuve, suivre le guide, après sauvegarde et retour au profil officiel.

## Bêta 1.1.1 — documentation uniquement
[Carte complète des instances, profils, fichiers et origines](Wiki/06-instances.md) ajoutée. Aucune modification du portage ni des scripts.

## Installateur à choix
Ouvrir **Installer Ornata - choisir.command** pour choisir le mode, les composants ou les diagnostics. Le lancement automatique du portage local est désormais optionnel (choix 9), et la greffe officielle reste non livrée. [Guide détaillé du menu](Wiki/09-installateur-multimode.md).

## Notes de version
Voir [changelog de la Bêta 1.2.1](CHANGELOG.md). Le mode officiel connecté n’est pas livré.

## Contribuer à d’autres périphériques
[Guide de contribution](CONTRIBUTING.md) · [Registre extensible](Native/Devices/README.md) · [Jalon chargeur officiel](Wiki/10-chargeur-officiel.md). Les nouveaux modèles restent candidats ; aucun pilote universel ni mode officiel connecté livré.
