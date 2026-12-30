# ChromaX sur Mac · Guide pas à pas

**Pour l'Ornata Chroma d'origine AZERTY (RZ03-0204) · ChromaX 1.0.0**

[1. Préparer](#preparer) · [2. Installer](#installer) · [3. Démarrer](#compagnon) · [4. Couleurs](#studio) · [5. Touches et profils](#touches) · [6. Macros](#macros) · [7. Fn et voyants](#voyants) · [8. Dépannage](#depannage) · [9. Mettre à jour ou retirer](#retour)

Ce guide existe aussi [en PDF illustré](docs/ChromaX-Guide-utilisateur-FR.pdf).

<a id="preparer"></a>
## 1. Préparer le Mac et le clavier

1. **Vérifiez le modèle.** Cherchez **RZ03-0204** sous le clavier. Les Ornata V2, V3 et V3 X sont d'autres modèles, et seule la disposition AZERTY est prise en charge.
2. **Vérifiez le Mac.** Menu Apple → **À propos de ce Mac** : la puce doit être une puce Apple (M1 ou plus récente).
3. **Branchez le clavier en USB** et tapez quelques mots dans TextEdit. Il doit déjà écrire normalement.
4. **Installez Synapse et Chroma** avec le [guide officiel de Razer](https://mysupport.razer.com/app/answers/detail/a_id/15229), puis ouvrez Synapse une première fois jusqu'à son tableau de bord. L'Ornata n'y apparaît pas encore, c'est normal.
5. **Enregistrez votre scène** dans Chroma Studio si vous en avez une.

<a id="installer"></a>
## 2. Installer ChromaX

1. Téléchargez **ChromaX-1.0.0.dmg** depuis la [page des versions](https://github.com/SPIERWIN/ChromaX/releases) et ouvrez-le.
2. Double-cliquez sur **Installer ChromaX**. macOS affiche un refus : l'application n'est pas signée par un compte développeur Apple payant. Fermez le message.
3. Ouvrez **Réglages Système → Confidentialité et sécurité**. Tout en bas, à côté de « Installer ChromaX », cliquez sur **Ouvrir quand même** et confirmez. Aucune autre protection du Mac n'est à désactiver.
4. Cliquez sur **Installer**. L'installateur ferme Synapse et Chroma, vérifie leur version, puis télécharge la description du clavier (3 Mo) chez Razer.
5. Cliquez sur **Ouvrir Synapse**.

macOS peut signaler que **ChromaX** peut s'exécuter en arrière-plan. C'est le service qui attend Synapse : laissez-le activé.

**Avec le Terminal**, une seule commande remplace les étapes 1 à 4 :

```sh
/bin/bash -c "$(curl -fsSL https://github.com/SPIERWIN/ChromaX/releases/download/v1.0.0/install.sh)"
```

<a id="compagnon"></a>
## 3. Démarrer avec ChromaX

**Ouvrez toujours Synapse en premier.** Attendez l'onglet ChromaX, avec son X dans un cercle vert, puis ouvrez Chroma. Si Chroma est ouvert avant Synapse, l'Ornata n'apparaît pas dans Studio : quittez les deux, puis rouvrez Synapse.

![L'onglet ChromaX dans Synapse](docs/media/compagnon.png)

| Zone | Ce qu'elle montre |
|---|---|
| **État de la connexion** | Cinq étapes : moteur Razer, Helper ChromaX, Ornata, LED Chroma et voyants d'état. Une coche verte veut dire que l'étape fonctionne. |
| **Claviers branchés** | Les claviers Razer reconnus. **Vérifier à nouveau** relance la recherche. |
| **Vitrine de l'Ornata** | Le choix entre **Portage** et **Fait maison**, puis **Ouvrir la vitrine**. |
| **Compatibilité des claviers** | Les claviers Razer compatibles Mac, portés par ChromaX ou encore à porter. |

Le numéro de version est en bas de l'onglet. Si vous fermez la fenêtre de Synapse puis la rouvrez, l'onglet revient seul.

### Autoriser les voyants d'état

![L'étape Voyants d'état attend une autorisation](docs/media/autorisation.png)

Les petits voyants du haut (1, S, M et G) passent par un programme à part, **ChromaX LED**. macOS exige pour lui l'autorisation **Surveillance des entrées**, même s'il ne lit aucune touche.

1. Cliquez sur **Ouvrir le réglage**.
2. Activez **ChromaX LED** dans la liste.
3. Revenez dans Synapse : la coche apparaît seule en quelques secondes.

Sans cette autorisation, seuls ces voyants restent éteints.

<a id="studio"></a>
## 4. Composer un éclairage dans Chroma Studio

![Exemples dessinés de quatre effets](docs/media/effets-chroma.svg)

1. Ouvrez **Razer Chroma → Studio**. L'Ornata AZERTY y est dessinée en entier.
2. Créez une nouvelle scène pour garder votre scène habituelle intacte.
3. Dans **Ajouter un effet**, choisissez **Statique**. Une couche apparaît dans **Couches d'effet**.
4. Sélectionnez des touches, choisissez une couleur, puis cliquez sur **Enregistrer**. Les touches du clavier changent de couleur.
5. Ajoutez une couche **Réactif** ou **Onde** au-dessus pour combiner les effets.

Si le clavier reste noir, augmentez la luminosité avec **Fn + F12**, puis vérifiez la scène active. N'utilisez pas une autre application d'éclairage en même temps.

<a id="touches"></a>
## 5. Changer les touches et les profils

Dans ChromaX, choisissez une vitrine, puis **Ouvrir la vitrine**. Un clic sur l'Ornata dans Synapse ouvre la même page.

### Portage, la vitrine complète

C'est la page de l'Ornata pour Windows, adaptée au Mac. Vos réglages y sont conservés et restent actifs quand la page est fermée, tant que Synapse est ouvert.

![La vitrine Portage dans Synapse](docs/media/portage.png)

1. Choisissez un profil en haut à gauche, ou créez-en un pour vos essais.
2. Cliquez sur une touche du clavier dessiné, puis sur la fonction voulue.
3. Enregistrez et essayez la touche dans TextEdit.
4. Pour revenir en arrière, cliquez à nouveau sur la touche et choisissez la fonction par défaut.

![La touche B va écrire N](docs/media/portage-touche.png)

*Page et photo du clavier : Razer, adaptées au Mac par ChromaX.*

| Fonction | Ce qu'elle fait |
|---|---|
| Clavier, souris, multimédia | Remplace la touche par une autre, un raccourci, un clic ou une commande de lecture |
| **Hypershift** | Donne une seconde fonction à chaque touche, tenue avec **Fn** |
| **Turbo** | Répète une touche ou un clic, de 1 à 20 fois par seconde |
| Texte, site web, application | Écrit un texte, ouvre une adresse ou une application |
| Raccourcis Mac | Capture d'écran et autres raccourcis de macOS |
| Changer de profil | Passe à un autre profil. Prévoyez une touche de retour dans celui-ci. |
| **Mode Gaming** | Bloque Cmd et Menu, et au choix Cmd + Tab et Cmd + Q |
| **Snap Tap** | Quand deux touches sont tenues, garde la dernière |

### Fait maison, la vitrine simple

1. Cliquez sur la touche à changer.
2. Choisissez la lettre dans **Elle écrira**, et cochez **Inverser les deux touches** si besoin.
3. Cliquez sur **Appliquer** et essayez dans la zone de texte.

Le changement disparaît quand vous fermez la page. Pour un réglage durable, utilisez Portage.

<a id="macros"></a>
## 6. Enregistrer des macros

> [!CAUTION]
> N'enregistrez jamais de mot de passe dans une macro : Synapse garde les touches en clair dans ses journaux. Les touches tapées agissent aussi dans l'application ouverte : faites vos essais dans un document vide.

### Directement au clavier

| Étape | Geste | Voyant M |
|---|---|---|
| 1 | **Fn + F9** | Rouge fixe : l'enregistrement commence |
| 2 | Tapez la séquence | Reste allumé |
| 3 | **Fn + F9** | Clignote : ChromaX attend une touche |
| 4 | Appuyez sur la touche qui jouera la macro, seule ou tenue avec **Fn** | S'éteint |

**Échap** annule. Avec **Fn + F8**, par exemple, la touche F8 seule garde son rôle.

### Dans la vitrine ou dans Synapse

- **Portage → Voyants d'état → Mes macros ChromaX** : voir, renommer, réenregistrer ou supprimer les macros faites au clavier.
- **Portage → Configurer les macros** : ouvre l'onglet **MACRO** de Synapse. Les macros créées là sont proposées dans la vitrine avec « (Razer) » après leur nom.

**Si vous avez plusieurs périphériques Razer :** les listes de Turbo et de macros du moteur sont communes. Si le Turbo d'un autre appareil ne répond plus, rouvrez sa page dans Synapse.

<a id="voyants"></a>
## 7. Utiliser Fn, le pavé numérique et les voyants

| Touches | Action |
|---|---|
| **Fn + F1, F2, F3** | Couper le son, baisser, augmenter |
| **Fn + F5, F6, F7** | Piste précédente, lecture ou pause, piste suivante |
| **Fn + F9** | Enregistrer une macro |
| **Fn + F10** | Activer ou couper le mode Gaming |
| **Fn + F11, F12** | Baisser ou augmenter la luminosité |
| **Ver. Num** | Pavé numérique en chiffres ou en flèches |

**Fn + Pause** (veille) ne fonctionne pas encore. Tous ces raccourcis demandent que Synapse et ChromaX soient ouverts.

![Le cadre Voyants d'état de la vitrine Portage](docs/media/voyants.png)

Le cadre **Voyants d'état** de Portage montre ce que chaque voyant signale. Vous pouvez choisir le rôle de **S**, **M** et **G**, pour tous les profils ou **seulement pour ce profil**. Le voyant **1** suit toujours le pavé numérique, et **Verr. Maj** reste géré par macOS.

<a id="depannage"></a>
## 8. Dépannage

| Symptôme | À faire |
|---|---|
| macOS refuse d'ouvrir l'installateur | Suivez l'étape 3 de [l'installation](#installer), ou utilisez la commande du Terminal. |
| « Cette version du moteur Razer n'est pas encore prise en charge » | ChromaX 1.0.0 attend le moteur 4.4.25.194. Cherchez une version plus récente de ChromaX. |
| L'onglet ChromaX manque | Attendez une minute. Puis quittez complètement Synapse et Chroma, et rouvrez Synapse en premier. |
| Studio affiche « Aucun appareil compatible détecté » | Chroma a sans doute été ouvert avant Synapse : quittez les deux, puis rouvrez Synapse. |
| ChromaX met plus d'une minute à chaque fois | Ouvrez **Configuration audio et MIDI**. Un périphérique agrégé qui contient une sortie débranchée ou muette peut bloquer Razer 30 à 60 secondes. |
| Le clavier apparaît, mais les couleurs ne changent pas | Vérifiez la luminosité (**Fn + F12**), la scène active et les touches sélectionnées. |
| Le navigateur ou Synapse affiche une page « 403 » pour l'Ornata | Razer n'a pas publié de page Mac pour ce clavier. Ouvrez la vitrine depuis l'onglet ChromaX. |
| Une touche réattribuée ne répond plus | Vérifiez que l'étape **Helper ChromaX** est verte, puis le profil actif. |
| Cmd ne répond plus | Coupez le mode Gaming avec **Fn + F10**. |
| Les voyants du haut restent éteints | Lisez l'étape **Voyants d'état** de l'onglet ChromaX. |

Le journal est dans `~/Library/Application Support/OrnataChroma/ChromaX/helper.log`. Pour un [ticket](https://github.com/SPIERWIN/ChromaX/issues), indiquez vos versions de macOS, Synapse et ChromaX, et retirez toute information personnelle de ce que vous copiez.

<a id="retour"></a>
## 9. Mettre à jour ou retirer ChromaX

**Mettre à jour :** lancez l'installateur de la nouvelle version. Les réglages sont conservés, et si l'installation échoue, la version précédente est remise en place.

**Retirer :** ouvrez **Installer ChromaX**, puis choisissez **Retirer ChromaX**. Ou, dans le Terminal :

```sh
/bin/bash -c "$(curl -fsSL https://github.com/SPIERWIN/ChromaX/releases/download/v1.0.0/install.sh)" chromax uninstall
```

ChromaX enlève son service, ses fichiers, son autorisation et la ligne ajoutée à la liste de Synapse. Synapse, Chroma, votre compte et vos profils restent en place.

[Retour à l'accueil](README.md)
