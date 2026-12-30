# ChromaX sur Mac · Guide pas à pas

**Pour l’Ornata Chroma original AZERTY · Compagnon 0.6.2**

[Préparer le Mac](#preparer) · [Ouvrir ChromaX](#compagnon) · [Éclairage](#studio) · [Touches et profils](#touches) · [Macros](#macros) · [Fn et voyants](#voyants) · [Dépannage](#depannage) · [Retour aux réglages initiaux](#retour)

> [!IMPORTANT]
> Le paquet d’installation grand public est en préparation. Si vous n’avez pas ChromaX, faites les vérifications de la première section puis attendez une édition annoncée pour votre modèle. Le reste de ce guide s’adresse aux utilisateurs disposant déjà du pilote.

[Voir les écrans de référence dans le PDF illustré](docs/ChromaX-Guide-utilisateur-FR.pdf) · [Version HTML à ouvrir depuis le dossier du projet](Guide.html)

<a id="preparer"></a>
## 1. Préparer le Mac et le clavier

1. **Identifiez le clavier.** Cherchez **RZ03-0204** sous le clavier. Les Ornata V2, V3 et V3 X sont des modèles différents. La configuration de référence utilise un Mac Apple silicon, macOS 27.3 et les applications Synapse et Chroma 0.8.11.
2. **Vérifiez la frappe.** Branchez le clavier en USB. Ouvrez un document vide dans TextEdit, tapez `azerty` puis quelques chiffres au pavé. Si la disposition est incorrecte, vérifiez la source de saisie de macOS avant de réattribuer des touches.
3. **Préparez les applications Razer.** Si nécessaire, suivez le [guide officiel pour Mac](https://mysupport.razer.com/app/answers/detail/a_id/15229). Dans Synapse, repérez les appareils affichés. Dans Razer Chroma, ouvrez **Studio** et regardez si le clavier est dessiné.
4. **Notez vos réglages.** Gardez le nom du profil et de la scène en cours, les touches personnalisées et le comportement initial des LED. Si votre application propose un export, conservez-en une copie privée.

Pour une première installation, vérifiez que le paquet publié par le projet mentionne votre modèle et votre version de macOS avant de suivre sa notice. Télécharger le code source ne suffit pas pour installer ChromaX. Conservez les logiciels Razer et les protections du Mac.

<a id="compagnon"></a>
## 2. Retrouver le compagnon

Si votre éclairage et vos touches fonctionnent déjà, passez directement au réglage qui vous intéresse. Au prochain lancement, ouvrez **Razer Synapse en premier**. Attendez l’onglet au **X vert** ou la fenêtre ChromaX, puis ouvrez Razer Chroma. Le temps de chargement varie.

| Repère dans ChromaX | Action |
|---|---|
| **Claviers branchés** | Recherchez l’Ornata. Si vous venez de le brancher, choisissez **Vérifier à nouveau**. |
| **Vitrine de l’Ornata** | Sélectionnez **Portage** pour les réglages détaillés ou **Fait maison** pour le configurateur simplifié. Cliquez sur **Ouvrir la vitrine**. |
| **Compatibilité des claviers** | Vérifiez le statut de votre modèle. Un candidat est encore à étudier. |
| **Version** | Lisez le numéro en bas de l’onglet pour connaître les fonctions de votre édition. |

En 0.6.2, l’onglet revient avec la fenêtre de Synapse. Si vous quittez complètement Synapse durant le chargement, le compagnon abandonne son démarrage. À la prochaine ouverture, laissez Synapse démarrer en premier.

<a id="studio"></a>
## 3. Composer un éclairage dans Chroma Studio

**Contrôle sans rien changer.** Dans **Razer Chroma → Studio**, cherchez la rangée AZERTY et le pavé numérique. Si votre scène est animée, comparez deux changements de couleur successifs sur les mêmes touches à l’écran et sur le clavier. La carte du tableau de bord identifie l’appareil. Le canevas permet de sélectionner les touches. Seule la réaction du clavier permet de vérifier la synchronisation physique.

![Quatre exemples dessinés d’effets lumineux sur des touches](docs/media/effets-chroma.svg)

**Pour créer un premier effet**, travaillez sur une nouvelle scène de test afin de préserver votre scène habituelle.

1. Dans **Ajouter un effet**, choisissez **Statique**. Repérez la couche ajoutée dans **Couches d’effet**.
2. Sélectionnez quelques touches faciles à retrouver sur le clavier. Utilisez **Sélections rapides** si vous souhaitez viser une zone entière.
3. Choisissez une couleur différente du fond, puis **Enregistrer**. Comparez les touches sélectionnées aux touches voisines.
4. Ajoutez une couche **Réactif** pour obtenir une réponse à la frappe ou **Respiration** pour une variation progressive. Réglez les propriétés proposées par l’effet.
5. Revenez à votre scène habituelle pour terminer. Si le clavier reste noir, contrôlez d’abord la luminosité et la zone sélectionnée.

Évitez de piloter le même clavier depuis deux applications d’éclairage en parallèle. Les voyants du haut ont des réglages séparés.

<a id="touches"></a>
## 4. Personnaliser les touches et les profils

Dans **ChromaX → Vitrine de l’Ornata**, ouvrez le configurateur de votre choix. Les fonctions proposées varient selon la vitrine. Si vous cherchez les voyants et leur éditeur de macros, choisissez **Portage**.

1. Prenez un profil de test. Vérifiez le nom du profil avant chaque modification.
2. Choisissez une touche peu utilisée et notez son affectation. Conservez les touches dont vous avez besoin pour vous connecter et revenir au profil d’origine.
3. Sélectionnez une nouvelle fonction, enregistrez puis essayez-la dans TextEdit. Pour un premier essai, affectez une simple lettre.
4. Restaurez la fonction initiale, enregistrez et vérifiez la frappe avant de passer à une autre touche.

| Besoin | Fonction à rechercher |
|---|---|
| Garder deux fonctions sur une touche | **Hypershift** utilise Fn pour accéder à la seconde affectation. |
| Changer de disposition en cours d’utilisation | **Changer de profil** peut être affecté à une touche. Prévoyez la commande de retour dans le second profil. |
| Répéter une action | **Turbo** répète une touche, un raccourci ou un clic. Commencez à faible cadence. |
| Insérer du texte ou lancer une application | Choisissez le texte, le raccourci Mac ou l’application correspondante dans la vitrine si l’option existe. |
| Éviter les raccourcis involontaires | Le **mode Gaming** peut bloquer la touche Windows (Cmd), y compris si elle est réattribuée. Contrôlez les options Cmd + Tab et Cmd + Q. |

**Jeux associés** est un module distinct de Synapse. Si le clavier figure dans la liste des appareils du module, choisissez le jeu et le profil proposés. Si la liste est vide, utilisez la sélection manuelle du profil. L’activation de Gaming ne déclenche pas à elle seule une détection de jeu.

<a id="macros"></a>
## 5. Créer et gérer des macros

Une macro rejoue une séquence de touches. Faites vos essais dans un document vide, sans mot de passe, message privé ni commande qui pourrait déclencher une action.

> [!CAUTION]
> Les affectations **Turbo** et **Macro** peuvent affecter d’autres périphériques Razer. Si vous les utilisez déjà sur plusieurs appareils, relevez les affectations avant tout changement. Vérifiez chaque appareil après l’essai. Rouvrez sa page de configuration si une action ne répond plus.

### Enregistrer directement sur le clavier

| Étape | Geste | Voyant M avec son rôle par défaut |
|---|---|---|
| 1 | Appuyez sur **Fn + F9**, puis relâchez. | Rouge fixe pendant l’enregistrement |
| 2 | Tapez par exemple `abc`. | Reste allumé |
| 3 | Appuyez de nouveau sur **Fn + F9**. | Clignote en attendant une touche |
| 4 | Choisissez une touche libre ou maintenez **Fn** et appuyez sur **F8**. | Fin de l’attente |

**Échap** annule l’opération en cours. Si vous choisissez **Fn + F8**, la touche F8 seule conserve son action. Placez le curseur sur une nouvelle ligne, rejouez la combinaison et vérifiez le résultat. Si vous ne pouvez pas distinguer l’état de l’enregistrement, annulez avant toute autre saisie et utilisez l’éditeur.

### Modifier une séquence ChromaX

1. Dans la vitrine **Portage**, ouvrez **Voyants d’état → Mes macros ChromaX**.
2. Sélectionnez une séquence pour la renommer ou choisissez **Nouvelle**. Pour refaire la saisie, cliquez sur **Enregistrer des touches**, jouez la suite puis **Arrêter l’enregistrement**.
3. Vérifiez les touches et les intervalles affichés. **Accélérer (20 ms)** règle les pauses sur 20 ms. Conservez le rythme initial si l’application a besoin de temps entre les actions.
4. Cliquez sur **Sauvegarder**. Pour retirer une séquence, vérifiez les touches qui l’utilisent avant de choisir **Supprimer** et de sauvegarder.

### Utiliser une macro de Synapse

**Configurer les macros** ouvre l’onglet **MACRO** de Synapse lorsqu’il est disponible. L’éditeur ChromaX peut aussi s’ouvrir selon la configuration. Dans Synapse, créez et nommez la macro, démarrez puis arrêtez l’enregistrement et sauvegardez. Revenez à la vitrine, choisissez la touche puis la macro proposée. Vérifiez l’action dans un document de test.

<a id="voyants"></a>
## 6. Utiliser Fn, le pavé numérique et les voyants

| Avec les affectations par défaut | Résultat |
|---|---|
| **Fn + F1 à F3** | Commandes de son |
| **Fn + F5 à F7** | Commandes de lecture |
| **Fn + F9** | Enregistrement à la volée |
| **Fn + F10** | Mode Gaming activé ou désactivé |
| **Fn + F11 / Fn + F12** | Luminosité générale plus faible / plus forte |
| **Ver. Num** | Pavé en mode chiffres ou flèches |

Dans **Portage → Voyants d’état**, le témoin **1** indique le mode chiffres. Par défaut, **S** suit Arrêt défil., **M** l’enregistrement et **G** le mode Gaming. Vous pouvez changer les rôles de S, M et G. Cochez **Seulement pour ce profil** pour les limiter au profil actif. Décochez cette option pour reprendre les rôles communs. macOS garde la gestion de **Verr. Maj**.

Le composant **ChromaX LED** utilise **Surveillance des entrées** pour les voyants supplémentaires. **Ouvrir le réglage** affiche le réglage macOS correspondant. Vérifiez le composant et la nécessité de cet accès avant de décider. Vous pouvez conserver la frappe normale sans cette option.

<a id="depannage"></a>
## 7. Identifier ce qui bloque

| Symptôme | Vérification à faire en premier |
|---|---|
| La frappe ne fonctionne pas | Contrôlez le câble USB et la frappe dans TextEdit avant d’examiner l’éclairage. |
| L’onglet ChromaX manque | Cherchez une fenêtre séparée. Si seule la fenêtre Synapse a été fermée, rouvrez-la. Vérifiez la version du compagnon. |
| Studio indique « Aucun appareil compatible détecté » | Vérifiez le modèle, la frappe et **Claviers branchés**. Au prochain lancement normal, ouvrez Synapse avant Chroma. Évitez les relances en boucle. |
| Le canevas apparaît, mais les LED semblent figées | Vérifiez la luminosité, la scène et la couche sélectionnées. Un effet Statique garde la même couleur. |
| La fiche du constructeur répond 403 | La page est indisponible. Gardez vos profils et vos réglages de compte. Ce message ne renseigne pas sur la réaction physique des LED. |
| Un voyant manque ou affiche « Indisponible » | Lisez la raison indiquée, le rôle choisi et l’état de ChromaX LED. |
| Une touche ou une macro ne répond plus | Vérifiez le profil et la couche Hypershift, puis Gaming et les affectations de la touche. |
| Fn + Pause ne fonctionne pas | Cette fonction reste à confirmer sur le pilote. |

Si le problème persiste, notez le modèle, la version de macOS, les versions de Synapse, Chroma et ChromaX, le nom de l’écran et le symptôme. Pour un signalement public, retirez les identifiants, les noms de profils et le contenu des macros. Ne joignez aucun journal brut.

<a id="retour"></a>
## 8. Revenir aux réglages initiaux

Rétablissez les affectations relevées au départ. Quittez le mode Gaming si vous l’aviez activé, puis sélectionnez le profil et la scène d’origine. Testez à nouveau la frappe et le pavé. Pour retirer le pilote, suivez uniquement la notice de l’édition installée. Sans procédure correspondante, conservez les fichiers et les profils en place.

[Retour à l’accueil](README.md) · [Guide illustré PDF](docs/ChromaX-Guide-utilisateur-FR.pdf)
