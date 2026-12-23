# Journal de reprise — décisions et fausses pistes

| Observation | Conclusion / prochaine piste |
|---|---|
| USB Ornata d'origine bien détecté, catalogue officiel le classait indisponible | La détection physique n'était pas le blocage initial. 542 = 1532:021E. |
| URL produit Mac 542 renvoie HTTP 403 ; fichier seul dans l'arborescence/cache insuffisant | Ne pas retenter en boucle ni contourner l'accès ; le produit n'est pas admis par le catalogue. Le module porteur est créé localement ; le 23/12 une voie distincte dans le processus officiel a été validée. |
| Razer parfois bloqué au démarrage avant les pages, avec CoreAudio non réactif même hors Razer | Redémarrage de CoreAudio a coïncidé avec déblocage, causalité complète non prouvée. Tester l'audio système indépendamment ; ne pas désactiver permissions ou pilotes par défaut. Les hubs et périphériques audio agrégés étaient une piste. |
| Multiples entrées HID identiques ou chemin partagé | Dédupliquer par identifiants matériel, interface, chemin, conteneur ; refuser les divergences ambiguës. Interface 2 / rapport 90 octets. |
| Lecture firmware 1.0, layout FR 4, édition 0, firmwareId 0 | Preuve matérielle ; utiliser layout 4, pas un mapping QWERTY approximatif. |
| Apparition « En attente » | Le tableau de bord a reçu la présence mais attend le cycle d'initialisation réel. Ne pas synthétiser un faux état prêt. |
| Studio absent / bibliothèques manquantes | Vérifier les ressources du serveur local et descripteurs des bibliothèques déjà installées, pas installer des binaires en double. |
| SDK crée un vrai device/effet mais Studio ne dessine rien | Filtre initial EditorCanvas sur DEVICE_ADD ; correction locale ciblée dans Alpha. 19 h 40 : deuxième ajout authentique après débranchement/rebranchement accepté dans Studio officiel non modifié. |
| Session officielle ouvre le compte automatiquement ; locale échoue après Razer ID | POST relatif /api/emily/7/user/get renvoie HTTP 501 du serveur local (non implémenté). Cela ne prouve pas une erreur de mot de passe. Le service officiel ne déclare pas d'origine localhost autorisée pour ces appels. |
| Compte officiel reste visible pendant coupure réseau | Le nuage signale synchro et mises à jour suspendues ; les modules restent actifs. Cela ne démontre ni réauthentification hors ligne ni admission du 542 dans l'origine officielle. |
| Cache isolé réussi | Les catalogues d'origine restent intacts ; la liste et les neuf fichiers de module survivent au test. Pas d'extension de production documentée identifiée. |
| Point d'installation direct | Le lanceur officiel spécifie son hôte ; l'origine locale ne s'applique pas automatiquement. Le code de cette version n'expose pas d'interface d'ajout de produit locale documentée. Ne pas remplacer un lanceur officiel par une version invitée en la présentant comme complète. |

## Suite par priorité
1. **Agent / mainteneur** : la voie de diagnostic locale dans le même moteur officiel est démontrée. Tester le profil Studio réellement sauvegardé et le chargement du middleware avant ouverture de Studio, afin de supprimer le besoin du replug, sans altération du trousseau, des données de compte, des signatures, des protections réseau ou du cache d’authentification. Aucun contournement de CORS/TLS, de permissions Mac ou de réponse HTTP 403.
2. **Agent + utilisateur** : après persistance en invité, tester une session Synapse réellement connectée en conservant le vrai environnement de compte. Ne pas transférer des cookies ou jetons vers un autre service. Aucun relais de compte n'est fourni, aucune action de synchronisation destructrice.
3. **Utilisateur** : confirmer visuellement que l'Ornata est présent dans l'onglet Chroma, jeux associés et profils cloud conservés, puis valider les effets. Si conflit de synchro, ne choisir aucun écrasement automatique.
4. **Agent + utilisateur** : redémarrage intégral macOS, coupure/reprise réseau, relance depuis l'icône officielle, vérification de persistance 542. Deuxième Mac et désinstallation.
5. **Mainteneur** : décider d'une licence de redistribution pour le code d'intégration, garder les références de provenance, ne pas publier de profils, logs, secrets ou binaires Razer. Ne pas marquer le mode complet bêta avant preuves.

## Références de recherche
Les ressources publiques exactes et SHA-256 sont dans Native/bootstrap/resources.json et Native/hid542_live/sources.json. La documentation publique Connected Devices décrit un autre modèle d'intégration partenaire : https://developer.razer.com/connected-devices/ ; elle ne documente pas l'installation d'un module physique additionnel Mac 542. Les résultats négatifs sont limités au build étudié.


**Décision Bêta 1.1 :** la modification du seul JSON de cache est écartée, car le code officiel la remplace lors d'un rafraîchissement réussi. Six essais synthétiques, dont déduplication future et inDevelopment, sont reproductibles via le nouveau banc. Pas de nouveau test connecté/physique. Ne pas traiter la liste additionnelle comme une API d'extension documentée.

**Nouvelle piste :** [checkPreinstalledAIO, pipeline et tests](07-preinstallation-aio.md), import constructeur à la première installation, pas une greffe existante démontrée.
