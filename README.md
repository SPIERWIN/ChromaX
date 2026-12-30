<p align="center">
  <img src="docs/media/chromax-header.svg" alt="ChromaX — Redonnez vie à votre Razer" width="100%">
</p>

<p align="center">
  <strong>macOS · Apple silicon · Projet communautaire · Pilote 0.6.2 · En prépublication</strong><br>
  <a href="docs/ChromaX-Guide-utilisateur-FR.pdf"><strong>📖 GUIDE UTILISATEUR PDF</strong></a> &nbsp;·&nbsp;
  <a href="GUIDE-details.md">Guide pas à pas</a> &nbsp;·&nbsp;
  <a href="#installation">Installation</a> &nbsp;·&nbsp;
  <a href="#compatibilite">Compatibilité</a> &nbsp;·&nbsp;
  <a href="#contribuer">Contribuer</a>
</p>

## Votre clavier mérite une seconde vie

ChromaX permet de personnaliser le **Razer Ornata Chroma original AZERTY (RZ03-0204)** sur Mac. Composez un éclairage dans Chroma Studio, réattribuez des touches dans la vitrine ChromaX et enregistrez une macro directement au clavier. Le projet communautaire est indépendant de Razer.

> [!IMPORTANT]
> **Le paquet public reste en préparation.** Le dépôt contient les sources du compagnon 0.6.2. Si vous découvrez le projet, commencez par les [prérequis](#installation). Les étapes du pilote concernent un Mac déjà équipé.

## 📖 Guide utilisateur

| Pour… | Ouvrez… |
|---|---|
| Découvrir Studio et Synapse en images | [Guide illustré en français · PDF, 12 pages](docs/ChromaX-Guide-utilisateur-FR.pdf) |
| Configurer une touche, une macro ou les voyants | [Guide détaillé sur GitHub](GUIDE-details.md) |
| Garder une aide hors ligne | [Guide HTML](Guide.html) à ouvrir dans un navigateur depuis une copie du dépôt |
| Adapter ChromaX à un autre clavier | [Espace contributeurs](#contribuer) |

### Ce que vous pouvez faire

- **Éclairage par touche** — composez une scène dans Chroma Studio et retrouvez ses couleurs sur le clavier.
- **Personnalisation** — choisissez une vitrine, affectez des raccourcis et passez d’un profil à l’autre.
- **Macros au clavier** — appuyez sur **Fn + F9**, tapez la séquence, puis appuyez à nouveau sur **Fn + F9**. Attribuez-la à **Fn + F8** pour garder F8 libre.
- **Voyants et pavé numérique** — adaptez les témoins à votre profil et passez des chiffres aux flèches avec **Ver. Num**.

<a id="compatibilite"></a>
## Compatibilité

| Matériel | Éclairage Studio | Configuration des touches | État |
|---|---|---|---|
| Ornata Chroma original — RZ03-0204 | Synchronisation par touche | Deux vitrines ChromaX | 🟢 Pilote, validation en cours |
| Ornata V2, V3, V3 X | Non validé par ChromaX | Non validée | ⚪ À étudier selon modèle |
| Autres modèles à étudier | Non validé | Non validée | ⚪ Candidats |

**Configuration de référence du pilote** — Mac Apple silicon, macOS 27.3, Synapse/Chroma 0.8.11 et App Engine 4.4.25.194. La compatibilité d'autres versions n'est pas garantie. Pour les périphériques officiellement pris en charge, consultez la [liste Razer](https://mysupport.razer.com/app/answers/detail/a_id/14809).

<a id="installation"></a>
## Installation — avant de commencer

1. **Avant ChromaX**, relevez le modèle au dos du clavier, branchez-le en USB et vérifiez la frappe dans TextEdit. Notez le profil et la scène actifs.
2. **Côté Razer**, utilisez les applications officielles [Synapse pour Mac et Razer Chroma](https://mysupport.razer.com/app/answers/detail/a_id/15229). Relevez séparément la carte dans Synapse, le canevas dans Studio et la couleur des touches.
3. **Première installation** — attendez un paquet ChromaX annoncé pour votre modèle. Les lanceurs destinés au développement ne constituent pas le paquet utilisateur.
4. **Mac déjà équipé du pilote** — au prochain démarrage, ouvrez **Synapse en premier**, laissez le compagnon apparaître, puis ouvrez **Chroma → Studio**. Si tout fonctionne, conservez la session.
5. **Contrôle** — cherchez le clavier AZERTY complet dans Studio et comparez deux changements de l’aperçu avec les touches physiques. Vérifiez la réaction sur le clavier, même si sa carte apparaît déjà.

## Le compagnon ChromaX

Repérez le **X vert** dans Synapse ou la fenêtre séparée du compagnon. Le numéro en bas de l’onglet identifie votre version. En 0.6.2, l’onglet revient quand vous rouvrez la fenêtre de Synapse. Une seconde ouverture de Synapse ou de Chroma ne retarde plus le chargement du compagnon. Si vous quittez Synapse pendant le chargement, ChromaX abandonne son démarrage.

- **Claviers branchés** affiche les périphériques détectés. Utilisez **Vérifier à nouveau** pour actualiser la liste.
- **Vitrine de l’Ornata** propose **Portage** (page adaptée au Mac) et **Fait maison** (interface communautaire simplifiée). Choisissez une présentation puis **Ouvrir la vitrine**.
- **Compatibilité des claviers** distingue les modèles pris en charge des candidats. L’inscription au catalogue ne garantit aucune fonction matérielle.
- **Voyants d’état** regroupe les réglages des témoins du clavier dans **Portage**. ChromaX LED les gère séparément de l’éclairage des touches dans Studio.

## Chroma Studio — créez vos effets

<img src="docs/media/effets-chroma.svg" alt="Schémas des effets statique, onde, réactif et compteur audio" width="100%">

<sub>Schémas explicatifs originaux. Les repères et captures de référence de Studio figurent dans le guide PDF. <a href="https://dl.razerzone.com/master-guides/RazerChromaApp/RazerChromaApp-en.pdf">Source Razer</a>.</sub>

Une **couche** associe un effet à des touches. Superposez les couches pour combiner couleur de fond et effet réactif. Les propriétés dépendent de l’effet sélectionné.

**Premier essai facultatif** — gardez votre scène habituelle intacte. Dans une scène de test, sélectionnez quelques touches, choisissez **Statique**, puis une couleur distincte et **Enregistrer**. Vérifiez la zone correspondante sur le clavier, puis revenez à la scène initiale. Si votre scène change déjà de couleur, observez-la directement.

## Synapse — personnalisez votre clavier

<img src="https://uploads-us-west-2.insided.com/razer-us/attachment/d87df5b2-4b19-4bee-bd60-09fdd73d9cb9.png" alt="Capture officielle du configurateur clavier Synapse pour Mac" width="100%">

<sub>Synapse Mac sur un BlackWidow V4 Pro. Cette capture officielle illustre l’interface Razer. Les vitrines ChromaX ont leur propre présentation. <a href="https://insider.razer.com/razer-synapse-for-mac-preview-61/razer-synapse-for-mac-guide-and-faq-76388">Source Razer</a>.</sub>

Dans une vitrine ChromaX, choisissez un profil de test. Notez la fonction initiale d’une touche, réattribuez-la, enregistrez et vérifiez le résultat dans TextEdit. Rétablissez ensuite l’affectation initiale et testez-la à nouveau.

Selon la vitrine, vous pouvez aussi utiliser **Hypershift**, des raccourcis Mac, un clic de souris, du texte, le lancement d’une application, **Turbo** ou le changement de profil. Pour basculer entre profils au clavier, prévoyez une touche de retour dans le second profil.

### Macros et jeux associés

<img src="https://uploads-us-west-2.insided.com/razer-us/attachment/c8ed6afe-e16e-48a4-a926-c09ab84c6cae.png" alt="Modules Macro et Jeux associés de Synapse pour Mac" width="420">

<sub>Capture du guide officiel Synapse pour Mac sur périphériques compatibles. <a href="https://insider.razer.com/razer-synapse-for-mac-preview-61/razer-synapse-for-mac-guide-and-faq-76388">Source Razer</a>.</sub>

#### Enregistrer une macro à la volée

1. Dans un document vide, appuyez sur **Fn + F9**. Avec son rôle par défaut, le voyant **M rouge fixe** indique que l’enregistrement a commencé.
2. Tapez une séquence anodine, par exemple `abc`. N’enregistrez aucune donnée privée.
3. Appuyez à nouveau sur **Fn + F9**. **M clignote** en attendant la touche de déclenchement. **Échap** annule.
4. Choisissez une touche libre ou **Fn + F8**. Testez la combinaison dans TextEdit, puis vérifiez que F8 seule a gardé son rôle.

Dans **Portage → Voyants d’état → Mes macros ChromaX**, consultez, renommez, réenregistrez ou supprimez vos séquences, puis choisissez **Sauvegarder**. **Configurer les macros** mène au module **MACRO** de Synapse lorsqu’il est disponible. **Jeux associés** sert à lier un jeu à un profil sur les configurations compatibles. Le mode Gaming fonctionne séparément.

> [!TIP]
> Vous utilisez plusieurs périphériques Razer avec des macros ou Turbo ? Lisez les [précautions du guide](GUIDE-details.md#macros) avant de modifier une affectation.

### Fn, pavé numérique et voyants

| Commande du pilote | Fonction |
|---|---|
| Fn + F1 à F3 / Fn + F5 à F7 | Son / lecture multimédia via Hypershift |
| Fn + F9 | Commencer ou arrêter l’enregistrement d’une macro |
| Fn + F10 | Basculer le mode Gaming qui peut bloquer la touche Windows (Cmd) |
| Fn + F11 / Fn + F12 | Baisser / augmenter la luminosité de tout le clavier |
| Ver. Num | Alterner chiffres et flèches sur le pavé numérique |

Le voyant **1** signale le mode chiffres. **S**, **M** et **G** ont des rôles personnalisables dans **Portage**, y compris par profil. Les voyants supplémentaires utilisent **ChromaX LED** et l’autorisation macOS **Surveillance des entrées**. La frappe normale reste indépendante de cette fonction.

## Dépannage

| Symptôme | Premier réflexe |
|---|---|
| Studio indique « Aucun appareil compatible détecté » | Vérifiez la frappe, le modèle et l’ordre d’ouverture. Consultez le [diagnostic](GUIDE-details.md#depannage). |
| LED inchangées | Vérifiez la scène active, les touches visées et la luminosité. |
| Vitrine ou Macro indisponible | Relevez la version du compagnon. Si la fiche Razer affiche 403, notez la page concernée et vérifiez séparément le clavier dans Studio. |
| Voyants supérieurs éteints | Lisez la raison indiquée sous **Voyants d’état** dans Portage. |
| Cmd ne répond plus | Contrôlez le mode Gaming et le profil actif. |

[Guide détaillé et retour aux réglages initiaux](GUIDE-details.md#retour) · [PDF illustré](docs/ChromaX-Guide-utilisateur-FR.pdf)

---

<a id="contribuer"></a>
# Espace contributeurs

## Porter un nouveau clavier

<img src="docs/media/portage-briques.png" alt="Schéma du manifeste, de l’adaptateur, de la vitrine et de la validation" width="100%">

Un portage n'est pas une simple traduction de libellés. Il doit couvrir l'identification du modèle, l'adaptation des fonctions au Mac, la configuration visuelle et les tests matériels.

| Brique | Rôle attendu |
|---|---|
| Manifeste du périphérique | Référence exacte, identifiants USB, variantes de disposition, positions LED et fonctionnalités déclarées. |
| Middleware / adaptateur | Traduction des fonctions du modèle vers les interfaces macOS et du projet autorisées, états explicites, arrêt propre et retour arrière. |
| Vitrine / configurateur | Interface adaptée au modèle, disposition fidèle, traduction, profils et actions réellement supportées. |
| Catalogue et qualification | Inscription comme candidat, suivi de la compatibilité et preuves reproductibles, avant toute annonce de support. |

### Parcours de contribution proposé

1. **Identifier le matériel.** Relever la référence commerciale, la variante, le VID/PID, le firmware et la disposition. Vérifier la liste de compatibilité Mac avant de créer un candidat.
2. **Documenter les capacités.** Enregistrer les références documentaires et les interfaces autorisées, les zones RGB et les fonctions de touches. Distinguer les fonctions Windows des capacités effectivement disponibles sous macOS.
3. **Séparer les composants.** Préparer des données de manifeste propres au modèle, un adaptateur indépendant utilisant des interfaces autorisées, et une interface de configuration originale ou distribuable sous licence appropriée. Les tests sans matériel doivent rester clairement étiquetés.
4. **Valider sur le vrai clavier.** Frappe normale, détection USB, affichage Studio, réponse LED, réattribution et restauration, démarrages répétés, reconnexion et désinstallation. Qualifier chaque résultat séparément.
5. **Soumettre la contribution.** Utiliser le registre et le rapport de preuve existants. Joindre les versions, résultats et limitations, anonymiser les journaux, et ne déclarer compatible qu'après revue.

### Ressources pour un portage

- [Guide de contribution](CONTRIBUTING.md) et [atelier de portage](Wiki/13-portage-nouveau-produit.md)
- [Matrice de qualification RGB](Wiki/16-matrice-fiabilite.md) à remplir pour chaque version et modèle
- [Registre des périphériques](Native/Devices/README.md)
- [Modèle de rapport candidat](Native/Devices/templates/REPORT.md)
- [Documentation technique](Wiki/README.md) et [moniteur passif RGB du 542](Native/Experiments/PassiveRGB542Monitor/README.md)
- [Documentation du compagnon](Native/Experiments/Companion/README.md)
- [Fonctions et limites du pilote](VALIDATION.md) · [Versions du compagnon](Native/Experiments/Companion/VERSIONS.md)

## Architecture et distribution

Le projet garde distincts le compagnon ChromaX, la configuration du modèle, les fonctions natives de Synapse/Studio et le pont RGB indépendant. Ne faites pas fonctionner plusieurs contrôleurs RGB en parallèle sur le même périphérique. Les contributions doivent préserver l'installation officielle et les données de l'utilisateur.

Pour contribuer, ne publiez ni identifiants personnels ni profils, clés, logiciels propriétaires ou ressources dont vous ne détenez pas le droit de redistribution. Respectez les licences applicables et les instructions de contribution du dépôt.

## Licence et attribution

ChromaX est un projet indépendant. Les droits et la licence de distribution du code original sont en cours de clarification avant la v1.0. Les licences applicables aux dépendances et aux contributions existantes restent en vigueur. Consultez [NOTICE.md](NOTICE.md) et [LICENSE](LICENSE). Razer, Synapse, Chroma et les noms de périphériques sont les marques de leurs propriétaires. Les visuels de référence Razer sont crédités à leurs sources. Leur réutilisation publique doit respecter les droits applicables.

<sub>Le bandeau et les schémas sont des illustrations originales du projet. Les captures externes de référence sont hébergées par Razer et identifiées comme telles.</sub>
