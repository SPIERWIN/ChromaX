# Réactivation RGB de l'Ornata Chroma original (542) — 26 décembre 2026

> **Document daté du 26 décembre 2026, conservé comme historique.** Depuis, plusieurs constats ont changé. Les 28 et 29 décembre, neuf démarrages réels sur neuf ont abouti, dont un redémarrage complet du Mac, et le Helper démarre tout seul. Les touches se réattribuent dans la [vitrine ChromaX](../Native/Experiments/Showcase/README.md), macros comprises, par un [onglet ouvert dans Synapse](14-onglet-synapse.md) : la fiche de Razer, elle, répond toujours 403. La cause de l'activation aléatoire et la durée de 61 s sont expliquées dans le [Helper](../Native/Experiments/SameRuntime/README.md) et ci-dessous.
>
> **Les 61 secondes :** mesuré le 30 décembre, chaque lancement de Razer attend 60 s une réponse de l'audio de macOS. Un programme sans lien avec Razer attend autant. L'origine de ce délai dans macOS reste à trouver.
>
> **Restent non vérifiés :** une deuxième machine, la synchronisation complète des profils et les effets lancés par les jeux.

## Périmètre du résultat

Le 26 décembre à 03 h 40 CET, sur la machine de référence, le véritable Chroma Studio macOS a de nouveau affiché le clavier Ornata Chroma original, avec sa disposition AZERTY. L'utilisateur a confirmé que les couleurs des LED physiques correspondaient aux couleurs affichées et évoluaient en temps réel. Il ne s'agit ni d'une image décorative ni d'une simulation ChromaX.

Ce compte rendu est une synthèse originale de la recette privée et d'un relevé d'événements anonymisé. Les observations visuelles et la confirmation de l'utilisateur sont distinctes du relevé technique, effectué en lecture seule par une autre session. Aucun journal brut, fichier fournisseur, profil ou identifiant de session n'est diffusé ici. Le résultat concerne une seule machine et n'ajoute pas le modèle à la liste de compatibilité officielle du constructeur.

## Chronologie et portée de l'hypothèse de délai

Heures CET, le 26 décembre 2026 :

| Heure | Observation | Conclusion limitée |
|---|---|---|
| 03 h 34–03 h 35 | Candidat de test à attente prolongée (120 s), transfert terminé après environ 61 s | L'ancien délai de 15 s aurait interrompu cette étape. |
| 03 h 36 | L'attente distincte de disponibilité matérielle expire sans état prêt | Premier essai négatif malgré le transfert réussi. |
| 03 h 39–03 h 40 | Second cycle, variante instrumentée à des fins d'observation ; transfert de nouveau après environ 61 s | Le transfert a réussi, sans préjuger de la disponibilité du périphérique. |
| 03 h 40 min 22 s | Échange HID réel attesté | Le périphérique physique répond. |
| 03 h 40 min 25 s | État matériel prêt, ajout du périphérique et affichage dans Studio | Admission RGB observée dans le logiciel officiel. |
| 03 h 41 | Événements de stockage de trame et d'activation de l'éclairage | Relevé indépendant cohérent avec la confirmation physique de l'utilisateur. |

Le délai prolongé est une différence mesurable, mais ne suffit pas à expliquer la résolution : deux essais utilisant 120 s ont eu des résultats différents. L'instrumentation n'est pas non plus une cause démontrée. Les vérifications initiales d'identité, de sortie normale et d'instance unique ont été maintenues ; l'attente de disponibilité était distincte et inchangée. Dix-neuf tests isolés avaient précédé les essais matériels ; ils ne constituaient pas une preuve d'admission.

Les tentatives de redémarrage ou de reconnexion examinées avant ce jalon n'avaient pas suffi à rétablir Studio. La fenêtre de secours observée après expiration est un symptôme, et non une cause établie.

## Capacités : ne pas confondre les interfaces

| Fonction | État au jalon |
|---|---|
| Reconnaissance macOS et communication HID | Observées sur le clavier physique. |
| Chroma Studio officiel : dessin AZERTY et éclairage réel | Rétabli pendant l'essai ponctuel ; confirmé visuellement et physiquement. |
| Synapse : Jeux associés | Le 542 est visible dans la liste. Cela ne démontre pas de configuration de touches. |
| Macro : configuration des touches | Non rétablie ; le 542 n'est pas proposé dans le sélecteur d'affectation. |
| Fiche produit de personnalisation native | Indisponible, réponse 403 constatée. |
| Effets déclenchés par le SDK Chroma d'un jeu | Aucune nouvelle preuve. |
| Redémarrage complet, démarrage automatique, deuxième machine, synchronisation | Non validés pour la variante victorieuse. |

## Guide de qualification d'une future version

Le jalon n'est pas une procédure d'installation. Le helper original installé est resté intact et a été arrêté durant les essais ; le candidat victorieux est une variante ponctuelle, sans déploiement permanent. Les copies sources originales et les empreintes des variantes sont conservées séparément pour contrôle de provenance. Aucun résultat ne justifie de modifier des ressources signées du constructeur ou de contourner des contrôles d'intégrité.

Avant toute mise à niveau, obtenir une revue indépendante du lot source original : correspondance de la version réellement testée, empreintes et signatures, vérifications de concurrence et d'annulation, échecs fermés sans commande sur un périphérique non prêt. Réexécuter la recette isolée, sans interaction matérielle, avant une nouvelle validation autorisée en session graphique.

La recette matérielle doit consigner séparément :

- le démarrage classique et la disponibilité effective de l'application ;
- la fin normale de l'initialisation et l'état prêt du matériel réel, sans faux périphérique ;
- le dessin interactif du clavier dans Studio officiel, puis la correspondance d'un changement lumineux à l'écran et sur le clavier physique, confirmée par l'utilisateur ;
- la fermeture normale et reprise, les relances répétées puis le redémarrage complet, comme essais indépendants ;
- les échecs avec périphérique absent, annulation et refus ; conserver un état sûr en absence de preuve ;
- la qualification sur une autre machine avant toute affirmation générale de compatibilité.

Une carte produit ou un nom de profil n'établit pas à lui seul un fonctionnement RGB. Un échec de Macro n'annule pas une preuve lumineuse réelle, mais interdit de présenter la personnalisation native des touches comme acquise.

## Conservation et retour arrière

Ne pas interrompre une session fonctionnelle pour produire une preuve de répétition immédiate. Avant une éventuelle intervention réelle, vérifier l'autorisation distincte, l'état graphique, les sauvegardes et les sources de restauration. Une procédure normale de mise à niveau et de retour arrière doit préserver la version complète précédente et ses preuves d'intégrité ; ne pas corriger artificiellement un reçu ou accepter une discordance d'empreintes pour faciliter le remplacement.

En cas d'échec, arrêter l'essai de façon contrôlée, ne pas annoncer un succès et ne pas engager de commandes matérielles supplémentaires. Une restauration autorisée doit être vérifiée avant tout nouveau lancement, sans réinstallation de l'application fournisseur ni altération des protections système. Aucune mise à jour permanente n'a été effectuée pendant cette réactivation.

Pour les jalons antérieurs, voir [le registre historique de validation](../VALIDATION.md).
