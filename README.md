<p align="center">
  <img src="docs/media/chromax-header.svg" alt="ChromaX — Redonnez vie à votre Razer" width="100%">
</p>

<p align="center">
  <strong>macOS · Apple silicon · Projet communautaire · Pilote 0.6.2 · En prépublication</strong><br>
  <a href="docs/ChromaX-Guide-utilisateur-FR.pdf"><strong>📖 GUIDE UTILISATEUR PDF</strong></a> &nbsp;·&nbsp;
  <a href="#installation">Installation</a> &nbsp;·&nbsp;
  <a href="#compatibilite">Compatibilité</a> &nbsp;·&nbsp;
  <a href="#contribuer">Contribuer</a>
</p>

## Votre clavier mérite une seconde vie

ChromaX est un complément communautaire à Razer Synapse et Razer Chroma pour Mac. Son objectif : prolonger la vie de périphériques dont les fonctions de personnalisation ne sont plus proposées officiellement sur macOS. Il ne remplace pas Synapse, et n'est ni affilié à Razer ni approuvé par le constructeur.

Notre premier clavier est le **Razer Ornata Chroma original** (RZ03-0204), en disposition française AZERTY.

> [!IMPORTANT]
> Les fonctions décrites ci-dessous correspondent aux essais réalisés sur le matériel de référence. La version 0.6.2 est intégrée au dépôt, mais le paquet utilisateur définitif n'est pas encore publié. Attendez l'annonce d'une version compatible avant d'installer ChromaX.

## 📖 Guide utilisateur

**[Télécharger le guide utilisateur illustré (PDF, français)](docs/ChromaX-Guide-utilisateur-FR.pdf)**

Douze pages pour préparer votre Mac, découvrir le parcours d'installation, créer vos effets Chroma Studio, personnaliser des touches et comprendre les macros, les voyants et les jeux associés. Le guide distingue les fonctions essayées des fonctions encore en validation. Pour le détail des évolutions, consultez le [journal du compagnon](Native/Experiments/Companion/VERSIONS.md).

<a id="compatibilite"></a>
## Compatibilité

| Matériel | Éclairage Studio | Configuration des touches | État |
|---|---|---|---|
| Ornata Chroma original — RZ03-0204 | Démontré sur le clavier réel | Démontrée sur le clavier réel | 🟢 Portage en validation |
| Ornata V2, V3, V3 X | Non validé par ChromaX | Non validée | ⚪ À étudier selon modèle |
| Autres modèles non pris en charge | Non validé | Non validée | ⚪ Candidats |

**Environnement de référence :** Mac Apple silicon, macOS 27.3, Synapse/Chroma 0.8.11 et App Engine 4.4.25.194. La compatibilité d'autres versions n'est pas garantie. Pour les périphériques officiellement pris en charge, consultez la [liste Razer](https://mysupport.razer.com/app/answers/detail/a_id/14809).

<a id="installation"></a>
## Installation — avant de commencer

1. Vérifiez la référence au dos de votre clavier et branchez-le en USB.
2. Installez Razer Synapse pour Mac et Razer Chroma par les voies officielles. [Guide Razer](https://mysupport.razer.com/app/answers/detail/a_id/15229).
3. Ouvrez Synapse, vérifiez que la frappe normale fonctionne, enregistrez vos scènes et gardez vos profils.
4. Quand une version ChromaX utilisateur compatible est publiée, suivez son parcours d'installation. Dans la version pilote, ouvrez Synapse avant Chroma et attendez la disponibilité du compagnon.
5. Contrôlez séparément la présence du clavier dans Studio, le changement physique de couleur, puis la configuration des touches.

La version 0.6.2 améliore la réouverture de l'onglet ChromaX et les ouvertures successives de Synapse/Chroma. Le délai de démarrage peut varier (environ 35 secondes lors d'un essai rapporté).

Le simple éclairage de mise sous tension du clavier ne démontre pas son activation dans Studio. N'effacez pas vos profils et n'affaiblissez pas les protections macOS pour tenter de le faire fonctionner.

## Le compagnon ChromaX

Dans la version pilote, le compagnon apparaît en onglet dans Synapse (icône X verte). Si nécessaire, il peut s'ouvrir dans une fenêtre distincte.

- **État :** connexion, clavier et disponibilité des LED Chroma.
- **Vitrine :** choix entre la page du modèle adaptée au Mac et le configurateur communautaire.
- **Catalogue :** distinguer les modèles déjà compatibles des candidats, qui ne sont pas encore pris en charge.
- **Voyants d'état :** accès aux indications d'autorisation macOS pour les fonctions de voyants supplémentaires.

La version pilote 0.6.1 a été installée sur le Mac de référence. Le code 0.6.2 est intégré à main. Le paquet public et sa reprise après redémarrage restent à valider.

## Chroma Studio — créez vos effets

<img src="docs/media/effets-chroma.svg" alt="Schémas de quatre effets lumineux : statique, onde, réactif et compteur audio" width="100%">

<sub>Schémas explicatifs originaux. Les repères et captures de référence de Studio figurent dans le guide PDF. <a href="https://dl.razerzone.com/master-guides/RazerChromaApp/RazerChromaApp-en.pdf">Source Razer</a>.</sub>

- **Couches :** ajoutez et superposez les effets.
- **Éclairage :** sélectionnez une zone, une touche ou tout le clavier, puis choisissez la couleur, la vitesse et les propriétés.
- **Scènes :** créez un effet statique, une onde, une respiration, un effet réactif ou un compteur audio.
- **Enregistrer :** appliquez le réglage puis observez les LED du clavier physique.

**Premier essai :** créez une scène de test, sélectionnez toutes les touches, choisissez Statique et vert, cliquez sur Enregistrer. Le clavier doit changer réellement de couleur.

## Synapse — personnalisez votre clavier

<img src="https://uploads-us-west-2.insided.com/razer-us/attachment/d87df5b2-4b19-4bee-bd60-09fdd73d9cb9.png" alt="Capture officielle du configurateur clavier Synapse pour Mac" width="100%">

<sub>Capture officielle Synapse Mac : exemple BlackWidow V4 Pro, pas une capture de la vitrine ChromaX. <a href="https://insider.razer.com/razer-synapse-for-mac-preview-61/razer-synapse-for-mac-guide-and-faq-76388">Source Razer</a>.</sub>

ChromaX propose une vitrine communautaire ; le projet expérimente aussi un portage de la page de configuration du modèle pour macOS. Les deux approches ont permis un essai d'affectation de touches sur l'Ornata réel.

Choisissez un profil de test, sélectionnez une touche, choisissez sa nouvelle fonction, puis enregistrez et vérifiez dans TextEdit. Rétablissez l'affectation d'origine après l'essai.

### Macros et jeux associés

<img src="https://uploads-us-west-2.insided.com/razer-us/attachment/c8ed6afe-e16e-48a4-a926-c09ab84c6cae.png" alt="Menu des modules Razer Synapse Mac : Macro et Jeux associés" width="420">

<sub>Capture du guide officiel Synapse pour Mac sur périphériques compatibles. <a href="https://insider.razer.com/razer-synapse-for-mac-preview-61/razer-synapse-for-mac-guide-and-faq-76388">Source Razer</a>.</sub>

Sur les périphériques compatibles, utilisez le module Macro pour créer et enregistrer une séquence, puis l'affecter à une touche. Jeux associés permet de lier jeux et profils lorsque ces options sont disponibles.

**Sur l'Ornata :** macros ChromaX et macros de Synapse, Hypershift, lancement d'applications et changement de profil par touche sont rapportés validés sur la branche de vitrine ; ne présumez pas de leur validation dans tous les assemblages. Le clic droit, la capture d'écran et la réattribution de Cmd ont également été rapportés comme essayés ; cela ne valide pas tous les raccourcis ni toutes les actions souris.

### Fn, pavé numérique et voyants

L'essai pilote 0.6.1 rapporte la bascule chiffres/flèches avec Ver. Num et les voyants NUM, S, M et G. Fn pour le son et la lecture, puis Fn + F9 (enregistrement/relecture d'une macro à la volée) ont été essayés sur le clavier réel. Les voyants supplémentaires nécessitent l'autorisation macOS « Surveillance des entrées » du composant ChromaX LED. La frappe normale reste indépendante de cette autorisation.

Fn + F11/F12 (luminosité), Fn + F10 (blocage Gaming) et l'affectation d'une macro à Fn + F8 ont aussi été essayés. Fn + Pause et la reprise après redémarrage complet de la version 0.6.2 restent à confirmer.

## Résultats de validation — pilotes, non release

| Fonction | Derniers essais documentés (29 décembre 2026) |
|---|---|
| Studio et reconnaissance | 🟢 9/9 démarrages rapportés avec Synapse en premier ; 0/2 avec Chroma en premier |
| LED physiques | 🟢 Réaction confirmée pendant les essais, pas à chaque cycle |
| Vitrine / touches | 🟢 B et N réattribuées sur le clavier réel, puis restaurées lors d'un essai |
| Couleurs, profils et quelques options avancées | 🟢 Essais positifs rapportés ; disponibilité selon l'édition |
| Macros | 🟢 Macros ChromaX et Synapse rapportées sur la vitrine ; reproduction sur assemblage final à vérifier |
| Pavé et voyants, Fn | 🟢 Essais physiques rapportés en 0.6.1 (Ver. Num, S, M, G, son/lecture, Fn + F9, F11/F12, Gaming) ; fonctions restantes en validation |
| Compagnon | 🟢 Onglet et choix de vitrine essayés ; service unifié installé sur le Mac pilote |
| Reboot de 0.6.2, autres Mac, paquet public | 🟡 À qualifier |
| Nouveaux claviers | ⚪ Pas encore validés |

Les derniers travaux sont en cours de qualification avant distribution. Le code est réuni dans main ; les résultats proviennent d'essais distincts : [démarrage](https://github.com/SPIERWIN/ChromaX/pull/21), [vitrine](https://github.com/SPIERWIN/ChromaX/pull/22), [compagnon](https://github.com/SPIERWIN/ChromaX/pull/23), [pavé, voyants et Fn](https://github.com/SPIERWIN/ChromaX/pull/24). La fusion des branches ne constitue pas un nouvel essai matériel de l'ensemble. Ne considérez pas cette grille comme une garantie de fonctionnement universelle.

## Dépannage

| Symptôme | Premier réflexe |
|---|---|
| Clavier absent de Studio | Vérifiez l'USB et la frappe ; dans le pilote, ouvrez Synapse en premier après avoir quitté Razer. |
| LED inchangées | Vérifiez les touches sélectionnées, le bon profil et le bouton Enregistrer. |
| Vitrine ou Macro indisponible | Vérifiez les fonctions supportées par votre édition et votre modèle. |
| Voyants supérieurs éteints | Vérifiez l'autorisation spécifique de ChromaX LED si vous utilisez cette fonction. |
| Retour aux réglages d'origine | Restaurez le profil d'origine et suivez le parcours de désinstallation prévu. |

[Consulter le guide utilisateur PDF pour plus de détails](docs/ChromaX-Guide-utilisateur-FR.pdf).

---

<a id="contribuer"></a>
# Espace contributeurs

## Porter un nouveau clavier

<img src="docs/media/portage-briques.png" alt="Schéma des quatre composants principaux : manifeste, middleware, vitrine et validation" width="100%">

Un portage n'est pas une simple traduction de libellés. Il doit couvrir l'identification du modèle, l'adaptation des fonctions au Mac, la configuration visuelle et les tests matériels.

| Brique | Rôle attendu |
|---|---|
| Manifeste du périphérique | Référence exacte, identifiants USB, variantes de disposition, positions LED et fonctionnalités déclarées. |
| Middleware / adaptateur | Traduction des fonctions du modèle vers les interfaces macOS et du projet autorisées ; états explicites, arrêt propre et retour arrière. |
| Vitrine / configurateur | Interface adaptée au modèle, disposition fidèle, traduction, profils et actions réellement supportées. |
| Catalogue et qualification | Inscription comme candidat, suivi de la compatibilité et preuves reproductibles, avant toute annonce de support. |

### Parcours de contribution proposé

1. **Identifier le matériel.** Relever la référence commerciale, la variante, le VID/PID, le firmware et la disposition. Vérifier la liste de compatibilité Mac avant de créer un candidat.
2. **Documenter les capacités.** Enregistrer les références documentaires et les interfaces autorisées, les zones RGB et les fonctions de touches. Distinguer les fonctions Windows des capacités effectivement disponibles sous macOS.
3. **Séparer les composants.** Préparer des données de manifeste propres au modèle, un adaptateur indépendant utilisant des interfaces autorisées, et une interface de configuration originale ou distribuable sous licence appropriée. Les tests sans matériel doivent rester clairement étiquetés.
4. **Valider sur le vrai clavier.** Frappe normale, détection USB, affichage Studio, réponse LED, réattribution et restauration, démarrages répétés, reconnexion et désinstallation. Qualifier chaque résultat séparément.
5. **Soumettre la contribution.** Utiliser le registre et le rapport de preuve existants. Joindre les versions, résultats et limitations, anonymiser les journaux, et ne déclarer compatible qu'après revue.

**Points d'entrée du dépôt :**

- [Guide de contribution](CONTRIBUTING.md)
- [Registre des périphériques](Native/Devices/README.md)
- [Modèle de rapport candidat](Native/Devices/templates/REPORT.md)
- [Documentation technique](Wiki/README.md)
- [Documentation du compagnon](Native/Experiments/Companion/README.md)
- [Ancienne page d’accueil et historique des modes expérimentaux](https://github.com/SPIERWIN/ChromaX/blob/625b7708941a4c4dee74e5a956fc0c6e35ea8248/README.md)
- [Historique des versions](CHANGELOG.md)

## Architecture et distribution

Le projet garde distincts le compagnon ChromaX, la configuration du modèle, les fonctions natives de Synapse/Studio et le pont RGB indépendant. Ne faites pas fonctionner plusieurs contrôleurs RGB en parallèle sur le même périphérique. Les contributions doivent préserver l'installation officielle et les données de l'utilisateur.

Pour contribuer, ne publiez ni identifiants personnels ni profils, clés, logiciels propriétaires ou ressources dont vous ne détenez pas le droit de redistribution. Respectez les licences applicables et les instructions de contribution du dépôt.

## Licence et attribution

ChromaX est un projet indépendant. Les droits et la licence de distribution du code original sont en cours de clarification avant la v1.0 ; les licences applicables aux dépendances et aux contributions existantes restent en vigueur. Consultez [NOTICE.md](NOTICE.md) et [LICENSE](LICENSE). Razer, Synapse, Chroma et les noms de périphériques sont les marques de leurs propriétaires. Les visuels de référence Razer sont crédités à leurs sources ; leur réutilisation publique doit respecter les droits applicables.

<sub>Bandeau et schémas : illustrations originales du projet. Les captures externes de référence sont hébergées par Razer et identifiées comme telles.</sub>
