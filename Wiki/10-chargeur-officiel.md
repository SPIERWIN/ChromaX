# Admission officielle et chargement du module — 23 décembre 2026

## Résultats / périmètre
| Étape | Résultat |
|---|---|
| AIO constructeur : import initial d'un profil neuf | ✅ marqueur importé réellement |
| AIO local : 542 + cache même origine | ✅ HID, Studio et moteur RGB réels, neuf routes module absentes |
| Profil neuf officiel non connecté : déclaration aioDevices seule | ✅ deux admissions après actualisation, zéro classement indisponible |
| AIO officiel : ressources ordinaires copiées dans Apps/Synapse/products/542/mw et User Data/synapse/products/542/mw | ❌ copie réussie, chargeur demande encore le manifeste distant, HTTP 403 |
| Lancement AppEngine avec confinement réseau expérimental | ⚪ SIGTRAP avant Studio : non concluant, pas preuve d'échec hors ligne |
| Studio officiel connecté et persistance complète | ⏳ non validés |

Les profils d'origine ont été restaurés et vérifiés à chaque essai réel. Le compte n'a pas été transféré dans les expériences. Le module invité local et le Bridge restent disponibles, l'autodémarrage local est facultatif.

## Trois investigations indépendantes
1. **Chargeur web** : dans le build étudié, `background-manager/assets/index-3e0174bc.js`, `openDeviceMWTab` construit l'URL de middleware à partir du productId : `/synapse/products/542/mw/index.html`, à la même origine. Le champ `moduleUrl` concerne les onglets fonctionnels/UI, pas le middleware produit. Hors ligne, un service worker produit actif à son origine est nécessaire ; manifeste seul insuffisant. Les fonctions natives downloadDeviceResource / prepareDeviceResource étudiées concernent le firmware, pas un import produit. Aucune API publique d'ajout identifiée.
2. **Interface native** : dans les bibliothèques officielles installées, `libChromaStudioNative_v0.0.4.dylib` (53 exports étudiés) concerne notamment l'UI et la sélection de couleur/région. `RzLightingEngineApi_4.0.56.dylib` exporte CreateLightingEngine/CreateLightingDevice et des symboles internes AddDevice/CreateDeviceAccess ; `lighting_driver_1.9.11.dylib` expose RegisterDevice/UnregisterDevice internes. Une exportation de symbole n'est pas une API publique ni une preuve que le Studio officiel accepte un périphérique ajouté par un client externe. Le script fournisseur `synapse/lighting-engine/static/js/main.ac5078b4.js` utilise doMappingEngineAction et les événements connectedDevices. Dans AppEngine, `electron/modules/window_storage/index.js` implémente un stockage en mémoire et une diffusion entre fenêtres, distincts de localStorage/aioDevices. Notre `Native/hid542_live/hid.mjs` publie des données HID vérifiées, attend initializedDevices, libère HID puis publie ready ; ne pas simuler cet état.
3. **Préinstallation constructeur** : checkPreinstalledAIO est réel, mais aucune spécification publique d'un paquet produit tiers n'a été identifiée. Le manifeste razer-installer-manifest-aio concerne les composants logiciels, pas une API de déclaration de pilotes. Le profil neuf officiel peut contenir la déclaration 542, mais son module reste indisponible (HTTP 403). La cause de ce code HTTP n'est pas démontrée.

~~~mermaid
flowchart TD
 A[AppEngine officiel] --> B[Préinstallation AIO profil neuf]
 B --> C[Liste aioDevices + catalogue officiel]
 C --> D[542 admis : validé]
 D --> E[Chargeur MW à origine officielle]
 E --> F[403 observé : verrou actuel]
 E -. si voie autorisée .-> G[Initialisation HID réelle]
 G --> H[Studio officiel et effet par touche]
 H --> I[Compte + synchronisation + reboot : à tester]
~~~

## Où reprendre
- Vérifier auprès de Razer s'il existe un format de provisionnement OEM documenté ou une publication officielle du middleware Mac pour 542. Ne pas contacter le constructeur au nom d'autrui sans accord.
- Ne pas refaire les tests de copie brute, de manifeste seul, de déclaration seule ou de symboles natifs en prétendant obtenir Studio.
- Ne pas altérer l'origine authentifiée, ses protections, les binaires signés ni le firmware. Pas d'interception TLS, cookies, service worker injecté dans l'origine officielle, ou faux état ready.
- Critères de sortie : lancement classique Synapse, compte d'origine, appareil 542 unique et physique dans Studio, couleurs indépendantes, ondulation depuis la touche, fermeture/reboot, coupure et reprise réseau, synchro sans écrasement.

## Références publiques à consulter
- Guide et FAQ Mac : https://insider.razer.com/razer-synapse-for-mac-preview-61/razer-synapse-for-mac-guide-and-faq-76388
- Liste des modèles Mac : https://mysupport.razer.com/app/answers/detail/a_id/14809
- Connected Devices : https://developer.razer.com/connected-devices/
- Chroma Link : https://developer.razer.com/works-with-chroma/chroma-link-guide/
- Contact développeurs (à utiliser volontairement) : https://developer.razer.com/contact/

Ces références orientent la recherche ; ni Connected Devices ni Chroma Link ne documentent l'inscription d'un véritable clavier produit dans Synapse. Les constats portent sur le build testé, pas sur toutes les versions futures.


## 23 décembre — piste patcher manuel : chargement local Electron

Analyse statique supplémentaire, en lecture seule de l'archive officielle épinglée. Les appels `loadFile` observés dans `electron/common.js`, `electron/components/Tab/common.js`, `electron/components/Tab/Tab.js` concernent des pages intégrées (DebugWindow, page racine de l'application, NetworkLostFallback, secours de connexion Razer ID). Le chemin normal des onglets passe par loadURL. La recherche des chaînes registerFileProtocol, registerBufferProtocol, protocol.handle, registerSchemesAsPrivileged et protocol.register dans les fichiers JavaScript sous electron/ n'a pas trouvé de gestionnaire de protocole local produit. Limite de l'analyse : recherche textuelle, pas preuve d'absence universelle ni d'absence de code natif compilé. Aucun programme Razer lancé, aucune donnée de compte consultée.

**Cible communautaire : patcher ponctuel et réversible**, pas une attente passive de publication de Razer. Les deux parties restent distinctes :
1. Installer/valider la déclaration de compatibilité 542 via AIO (preuve réelle dans un profil officiel invité neuf).
2. Résoudre un chargement effectif du module à partir des ressources locales, avec isolation de l'authentification, intégrité des binaires et contrôle de l'initialisation HID.

Le patcher final devra refuser d'écrire si la version et les empreintes n'ont pas été vérifiées, faire une sauvegarde et proposer une restauration ; il ne doit ni maquiller une admission catalogue en périphérique prêt, ni dégrader les garanties du compte. L'installateur multimode contient déjà un préflight et le chemin local éprouvé. Le second volet n'est pas implémenté pour Synapse officiel à ce stade. Ne pas refaire une archive uniquement pour cette note.


## 16 h 22–24 — hypothèse d'amorce Chroma Connect (une seule tuile)

Deux analyses indépendantes concordent :
- Gestionnaire `background-manager/assets/index-3e0174bc.js` : les cinq appels de checkAllRzDevice concernent activation initiale/listes prêtes (setCanOpenMW, checkLatestListDone), reprise système, déverrouillage d'écran et actualisation des catalogues par worker. initConnectEvent écoute USB, BLE, moniteur et IoT, pas Chroma Connect. onDeviceConnected ouvre _openMW pour le produit et conteneur détectés, puis openDeviceMWTab résout son URL. L'ouverture de Chroma elle-même peut lancer un scan ; ne pas le confondre avec l'arrivée du cercle.
- `synapse/lighting-engine/static/js/main.ac5078b4.js` : le rafraîchissement Connect suit getAllAppsInfo → addChromaConnectDevices → createChromaConnectRzDevice → addChromaDeviceFromMemoryStorage. Type interne 770 (clé 770-index, appName chroma-connect), distinct du produit USB 542. Le fournisseur fournit nom, index, icône, activation et couleurs, sans identifiant USB matériel.

**Contrôle pratique réel** : session officielle invitée neuve, AIO data-only 542 ; profil original déplacé temporairement avec empreinte sur 8939 entrées. Le seul fournisseur de diagnostic, boucle locale, sans contrôle HID ni journaux de données de compte, a d'abord fourni une liste vide. Quinze secondes après la demande initiale il a annoncé un cercle et reçu une nouvelle demande de liste : une entrée puis une trame RGB virtuelle, sans émission matériel. Studio affichait réellement « Diagnostic Connect (virtuel) », après « Aucun appareil compatible détecté ». Le compteur gestionnaire 542 est resté identique avant et après annonce : 2 admissions, 0 indisponible, 2 refus de manifeste 403, aucun nouveau scan imputable à Connect constaté. Aucun clavier natif visible. Fin de test 16:23:52, restauration du profil original vérifiée 16:24:02 ; fournisseur arrêté. Résultat négatif pour l'hypothèse d'amorce dans ce build, positif pour le témoin virtuel. Ne pas assimilier le type 770 à un module produit, ni simuler un PID USB. Aucun nouveau ZIP pour ce jalon mineur.


## 17 h 50 — contrôle CDN indépendant et onglet local
Depuis un autre réseau (cloud), sans compte ni cookies : Mac 542 middleware index et manifest.json HTTP 403 ; Mac 647 middleware index et manifest.json HTTP 200 ; Windows 542 middleware index et manifest.json HTTP 200. Les manifestes éclairage Mac/Windows 542 sont identiques, 2 814 589 octets, SHA256 774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104. Les manifestes middleware Mac 647 (build 2603160835, branche master_co_mac, dépendance rz-middleware-kb-blade release-mac-m8) et Windows 542 (build 2609301506, master-m16-beta) référencent des versions distinctes de bibliothèques. Le resourceManifest du Mac 647 contient même une référence de pilote Windows .exe ; il s'agit d'une métadonnée de ressources, pas d'une route de chargement du middleware Mac. Aucun exécutable téléchargé.

Une nouvelle analyse indépendante confirme que moduleUrl et addFeatureTab ouvrent des interfaces et fonctionnalités prédéfinies ; ouvrir un onglet local ne constitue pas un enregistrement du module 542. Même l'intégration Hue (769) utilise une origine Razer prévue. Aucun mécanisme de chargement natif depuis une origine locale distincte dans la même instance n'est démontré. Un hypothétique module local ne doit pas recevoir les données d'authentification ni simuler l'origine officielle.

Source historique utile pour une éventuelle demande de restauration de compatibilité : [manuel français Ornata Chroma original](https://dl.razerzone.com/master-guides/RazerSynapse/OrnataChroma-00000542-fr.pdf). Le manuel documente la prise en charge Mac OS X de lancement, pas du macOS actuel. Aucun contact externe.


## 18 h 40 — réinstallation officielle propre
L'installation officielle et son profil n'étaient plus présents après une désinstallation confirmée à l'écran par l'utilisateur. Réinstallation autorisée, à partir du programme nouvellement téléchargé depuis la page Razer : https://dl.razerzone.com/drivers/Synapse4/mac/RazerSynapseInstaller.pkg (176 220 841 octets). Signature du paquet Razer USA Ltd. R2H967U7J8 et notarisation Apple valides. Installation macOS réussie à 18:40:31. Moteur réinstallé 4.4.25.194, app.asar SHA256 9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751, identique à la version des essais. Verification codesign et Gatekeeper valide en utilisant les services macOS normalement ; une première commande confinée avait renvoyé une erreur non représentative. Aucun fichier signé modifié. Profil neuf créé automatiquement, Apps et Local Storage présents : l'import de première installation AIO est donc déjà sauté au démarrage classique. Scènes invitées du portage et ZIP bêta 1.2.1 préservés.

## 19 h 06 — distinction entre chargement produit et moteur de mapping

Après reconnexion du Mac, audit statique en lecture seule de l'archive AppEngine réinstallée (SHA256 inchangé). Dans les fichiers JavaScript d'Electron examinés, `electron/lib/appSetting.js` persiste `defaultLaunchVars` ; `electron/main.js` relit l'hôte applicatif et la liste d'applications, mais aucun chemin de sélection locale spécifique au middleware produit n'a été identifié. Les appels `open-modules` du menu macOS concernent des interfaces (réglages, profils, macros, feedback, Studio), pas l'enregistrement du 542.

Point complémentaire : `electron/modules/mapping_engine/mac/index.js` expose des actions internes de gestion USB/mapping, dont `addUsbDeviceWithoutFilterDriver`, `addDevice`, et `notifyInputForExternalDevice`. Le module public Mac 647 déjà téléchargé (`mac647-2592.js`) appelle ces actions via son adaptateur Electron `doMappingEngineAction`. La comparaison montre que ces actions sont des opérations effectuées par un module déjà exécuté, pas un importateur de middleware. En particulier, la notification d'entrée exige une entrée USB existante dans la table du moteur. Ne pas confondre l'ajout au moteur de mapping et la création du périphérique lumineux dans Studio.

Conclusion : nouvelle piste interne clarifiée, pas de preuve d'une voie externe supportée de chargement du 542 dans la session officielle. Aucun appel interne déclenché, aucun fichier Razer ni profil modifié. Le portage HID local et la préinstallation AIO restent des résultats distincts validés ; l'initialisation native dans Synapse officiel demeure non résolue.

## 19 h 19–27 — nouvelle voie : fenêtre locale dans le véritable processus officiel

Essai d'une voie expérimentale prévue dans AppEngine 4.4.25.194 : une fenêtre de diagnostic localhost distincte de l'interface distante du produit. Le premier lancement secondaire a été remis au processus officiel déjà actif et s'est aussitôt terminé (verrou d'instance unique). AppEngine a servi la page HTML inerte, puis Chroma et Synapse sont restés sur apps-mac.razer.com ; aucun code, HID ni compte dans ce premier témoin. Il ne faut pas confondre cette voie avec le remplacement global de application-host par localhost.

Deux essais réels réversibles, module 542 local contrôlé et inventaire USB/HID limité au produit physique :
- Profil invité neuf importé par AIO data-only, 7866 entrées du profil original vérifiées et restaurées. La fenêtre locale reçoit l'API native, retrouve l'Ornata réel et l'interface 2. Après lectures firmware/édition/mode, le profil local est créé, l'état waiting publié, l'événement natif initializedDevices confirmé puis HID libéré et état ready vérifié. Le Studio n'a pas pu démarrer : erreur séparée d'installation de ses bibliothèques (RzFWSDKWrapper, RzSystemCommon, saveFileToDisk). Aucun compte connecté.
- Copie APFS temporaire du profil officiel invité existant, déjà fonctionnel dans Studio, avec unique modification data-only aioDevices dans la copie. Le 542 est visible sur le dashboard Synapse officiel. Le véritable middleware local réinitialise HID et passe ready à 19:25:56. Le moteur d'éclairage officiel crée le 542 (deviceHandle=1) et crée l'effet (effectHandle=1), et transmet à Studio un événement add. Le proxy ChromaSDK distinct ne renvoie pas de résultat JSON. Le Studio officiel reçoit l'événement mais continue d'afficher « Aucun appareil compatible détecté » ; même après actualisation et test dans les effets rapides. Aucune validation visuelle des LED dans cette instance. Le filtre firstRender d'EditorCanvas connu du portage local est maintenant le candidat principal à ce dernier écart. Ne pas modifier le code de l'origine officielle, ne pas inventer le deuxième événement : tester uniquement une vraie désinitialisation/réinitialisation ou un rafraîchissement pris en charge.

Conclusion : preuve nouvelle, module, HID, création du périphérique et d'un effet ont fonctionné dans le même AppEngine que le véritable Synapse/Chroma officiel (invité). Mais le rendu Studio, contrôle visuel, compte connecté/synchronisation, lancement ordinaire persistant et reboot sont encore à valider. La fenêtre locale expérimentale nécessite pour l'instant un lancement explicite et un serveur local ; ce n'est pas encore l'installateur unique. Aucun patch ni affaiblissement des protections du logiciel officiel. Scripts de laboratoire dans reprise/same-runtime-local-tab et reprise/same-runtime-studio, ne pas distribuer les profils/test logs. 

## 19 h 29–34 — contrôle du second événement sans modifier Studio

Le code d'EditorCanvas positionne firstRender à false à la réception du premier add d'un appareil Razer non WDL, mais peut abandonner ce premier événement si hasRefresh est faux et subDevices absent. Une seconde **véritable** admission après un vrai retrait constitue donc une hypothèse discriminante. Le premier essai de cycle a perdu sa liaison et expiré avant l'ouverture HID, profil restauré. L'essai automatique suivant a obtenu round 1 ready (19:32:54), événement add Studio, puis arrêt explicite du module local à 19:33:00 avec retour de attach après son bloc de libération. Aucune destruction de handle ni annonce remove du 542 n'a été observée après cet arrêt tant que le clavier demeurait physiquement branché. Le second cycle est resté bloqué par cette condition de sécurité ; il n'a pas été simulé. Le geste de débranchement/rebranchement a été demandé puis annulé faute de confirmation dans la fenêtre. La méthode du moteur handleRefreshDevices étudiée dans le build public concerne HDK 3849, pas un rafraîchissement générique du 542. Le profil officiel a été restauré et vérifié à 19:34:40 ; aucun état de récupération pending. Prochain essai spécifique : préparer le cycle à deux admissions, attendre une disponibilité réelle de l'utilisateur pour le replug, vérifier teardown avant second démarrage et identifier la vraie interface physique après retour. Garder l'onglet Studio ouvert, ne pas réinitialiser son firstRender. Aucun fichier Razer officiel modifié.

## 19 h 40 — JALON : véritable clavier affiché dans Chroma Studio officiel

Le scénario `reprise/same-runtime-replug/probe.py` a été exécuté sur une copie APFS du profil officiel invité (7840 entrées de l'original vérifiées lors de sa sauvegarde). Même processus AppEngine, hôte officiel inchangé, une seule déclaration de compatibilité 542 dans la copie, module du portage hébergé dans la fenêtre locale de diagnostic existante. Studio officiel ouvert avant le premier ajout et laissé ouvert. Premier cycle : initialisation réelle HID et native ready à 19:39:51, puis arrêt du module local à 19:39:59. L'utilisateur a effectivement débranché et rebranché l'Ornata sur signal.

- 19:40:22 : le moteur officiel détruit le handle du 542, génère puis publie remove ; aucune simulation.
- 19:40:28 : après preuve de retrait, second cycle de lectures réelles HID sur le même produit.
- 19:40:31 : événement native initializedDevices confirmé et ready publié après libération HID.
- 19:40:32 : Studio officiel (apps-mac.razer.com) reçoit add, réducteur DEVICE_ADD pour le 542, layout 4, catégorie keyboard, inscrit le clavier dans le profil Effet Chroma 1 ; devices.length=1, éditeur affiche la géométrie complète. RzLightingEngine.setMask retourne 0, applyLayersEffect_region_devices traite la grille 7×23 et le handle natif 3 avec une couche Cycle de spectre (moteur aperçu 5, effet 1).

**Conclusion** : le second ajout réel résout le filtre initial d'EditorCanvas sans modifier son code ni les fichiers signés. C'est la première preuve que l'Ornata est affiché dans le véritable Studio officiel (invité), pas dans une instance localhost de Studio. Confirmation visuelle par l'agent à l'écran. Le rendu physique de l'effet reste à confirmer par l'utilisateur sauf nouveau témoignage ; pas encore de compte connecté, synchronisation ou persistance au lancement normal. Le scénario dépend encore d'une fenêtre locale et du cycle de reconnexion physique. Ne pas redistribuer les profils ni journaux contenant des identifiants matériels.

Piste de persistance ciblée après cette réussite (analyse en lecture seule) : `EditorCanvas.onComponentDidMount` appelle `addChromaDevicesToReducer(true)` si `hasProfiles` est déjà vrai ; `componentDidUpdate` le fait également lors de l'apparition de profils. Cette lecture de la liste de périphériques peut éviter le filtre événementiel du premier add. Le profil de Studio de l'essai réussi a réellement été créé et les journaux montrent `saveProfileItem` sur le 542 à 19:42:57, 19:43:07 et 19:43:18. Conserver cette copie invitée locale comme fixture de reprise, sans identifiants de compte. Tester d'abord démarrage du module réel avant ouverture de Studio avec ce profil existant ; vérifier que le périphérique est connecté/pilotable, pas simplement dessiné comme appareil déconnecté. Ne jamais fabriquer de profil ni de faux second événement pour faire passer un rendu.

**Confirmation utilisateur 19 h 44 : confirmation positive.** Le pilotage physique des LED dans Studio officiel invité est confirmé par l’utilisateur, en plus de la trace native et du rendu visuel. Le GOAL technique du middleware 542 dans le vrai Studio est franchi. Le fonctionnement sans geste USB, le lancement normal durable et le compte connecté/synchronisé ne sont pas encore validés.

Fin du scénario 19:45:49 ; **profil original restauré, empreinte vérifiée à 19:45:59**. La copie de test réussie est conservée localement comme fixture invitée pour un essai de relance. Aucun ZIP supplémentaire généré.

## 19 h 47 — relance sans débrancher confirmée (profil Studio existant)

Scénario `reprise/same-runtime-persistence/probe.py` : copie APFS de la fixture invitée réellement sauvegardée lors du jalon 19 h 44, sans nouveau changement de la déclaration de compatibilité. AppEngine officiel redémarré à partir du lanceur habituel, fenêtre locale de diagnostic explicitement lancée ensuite. Aucun retrait USB. Nouveau cycle de lecture HID à 19:46:58, événement initializedDevices et état ready à 19:47:01. Les deux effets enregistrés (Ondulation / Cycle de spectre) sont chargés par le moteur natif sur handle 1. Le premier affichage préouvert de Studio était vide ; fermeture de l'onglet Studio seulement et réouverture depuis le tableau de bord Chroma, sans arrêter le moteur ni le middleware. À 19:47:40, nouveau DEVICE_ADD par la lecture initiale du profil existant, devices.length=1, clavier AZERTY complet affiché ; les deux couches restaurées sont appliquées aux moteurs natifs. Confirmation visuelle agent. Cette séquence ne nécessite **plus de replug** après la création réelle du profil initial. Demande de vérification physique de l'effet après relance envoyée à l'utilisateur. 

**Reste à faire :** rendre l'initialisation locale explicite et fiable au démarrage classique et éviter la première ouverture prématurée de Studio (pas de fermeture forcée via manipulation de l'origine officielle). Profil invité expérimental, aucun compte connecté ni reboot complet encore validés. La première installation sans profil Studio préexistant a nécessité un vrai premier replug dans le banc ; ne pas présenter cette preuve comme une installation universelle sans geste.

La relance expérimentale s’est terminée à 19:49:48. Profil d’origine restauré et empreinte vérifiée à **19:49:58**. La fixture relancée reste locale ; aucun fichier officiel signé modifié.

## 19 h 51 — ordre de lancement sans rouvrir Studio, validé

Scénario `same-runtime-order` : même fixture invitée sauvegardée, démarrage habituel de Synapse seul à 19:50:46. Seule la fenêtre locale de diagnostic est lancée à 19:50:59, pas l'application Chroma. Réinitialisation physique HID 542 à 19:51:01, événement initializedDevices et ready à 19:51:04. Ensuite seulement ouverture de Chroma via le menu Applications de Synapse, puis de Studio. DEVICE_ADD à 19:51:20, devices.length=1 et deux couches retrouvées au tout premier affichage ; à 19:51:23 le vrai clavier complet est visible dans Studio officiel, sans replug ni réouverture de l'onglet. C'est l'ordre à reproduire par un futur helper local transparent : attendre Synapse officiel, charger une fenêtre middleware locale dans le même AppEngine, confirmer le ready réel, puis laisser l'utilisateur ouvrir Chroma/Studio naturellement. L'utilisateur garde le lanceur officiel ; aucun profil de compte n'est copié ou utilisé pour ce banc. Ne pas lancer un second moteur ou présenter cet ordre comme déjà automatisé dans l'installeur.

Fin du scénario ordre optimal à 19:53:00 ; profil original restauré, empreinte vérifiée à **19:53:10**. Aucune récupération en attente.

## 20 h 02–03 — Razer ID connecté dans le même AppEngine officiel

Sur clone invité privé, fenêtre native de diagnostic locale et middleware 542 réel prêts à 19:59:55. Synapse et Chroma Studio officiels affichent le clavier avant connexion. Razer ID ouvert depuis le menu officiel (origine id.razer.com) et l'utilisateur s'est authentifié lui-même. À 20:02, capture utilisateur : avatar de compte actif dans les deux applications, conflit de synchronisation local/cloud, clavier visible en arrière-plan dans Studio. Option recommandée et indiquée à l'utilisateur : « Me demander plus tard » sur les deux fenêtres, et aucun écrasement cloud automatique. À 20:03, dialogues fermés, clavier complet visible en Studio dans la session connectée, couche Cycle de spectre, avatar de compte ; le menu des effets liste aussi trois anciens profils Ornata de l'utilisateur en plus des deux effets de test. Le compte officiel et la présence du 542 sont donc compatibles dans le même environnement, sans relais de compte ni modification de l'origine officielle. Les profils anciens sont visibles mais le sens et l'issue de la synchronisation ne sont pas encore validés ; ne pas écraser le cloud. Le scénario de connexion n'est pas redistribuable : la copie de test susceptible d'être authentifiée est privée, ne pas l'ouvrir, copier, inspecter ni exporter dans le bundle.

## 20 h 09–11 — relance de la session connectée et profil ancien

Premier scénario compte : fin 20:09:04, profil original restauré et empreinte vérifiée 20:09:14. À la demande de l'utilisateur de sélectionner un profil, reprise de la **même session temporaire privée sur le même Mac par déplacement de son répertoire intact**, sans copie/lecture des données d'authentification ; sauvegarde de l'original avant toute manipulation, scénario automatique de retour arrière. Le vrai module 542 a de nouveau obtenu ready à 20:10:18 au premier cycle sans replug. L'interface a retrouvé les profils de la session connectée sans seconde saisie de l'utilisateur. Conflit de synchronisation visible à la relance puis disparu ; aucun choix d'écrasement effectué par l'agent. Le profil ancien « ancien profil » a été sélectionné à la demande de l'utilisateur. Le menu indique le profil et les cinq couches existantes (Chroma Generate, Vague, Compteur audio, Statique, Cycle de spectre). La confirmation visuelle physique de ce profil précis est demandée ; ne pas annoncer la synchronisation effective sans preuve. Ne conserver jamais la copie authentifiée comme fixture de distribution.

**20 h 12 :** l’utilisateur a vérifié visuellement le profil ancien sélectionné et confirme que le résultat lui semble parfait. Le compte officiel a retrouvé les profils, et le module réel pilote le clavier dans cette session. La synchronisation cloud demeure reportée (aucun choix d’écrasement effectué) et l’automatisation persistante reste à implémenter.
