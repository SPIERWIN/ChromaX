# ChromaX · Documentation sur Mac

**Utiliser ChromaX** · [Accueil](../README.md) · [Guide pas à pas](../GUIDE-details.md) · [Guide illustré PDF](../docs/ChromaX-Guide-utilisateur-FR.pdf) · [Guide HTML hors ligne](../Guide.html)

## Trouver le bon document

| Besoin | Ressource |
|---|---|
| Vérifier le modèle ou préparer le Mac | [Prérequis et première installation](../GUIDE-details.md#preparer) |
| Configurer l’Ornata | [Éclairage](../GUIDE-details.md#studio), [touches et profils](../GUIDE-details.md#touches), [macros](../GUIDE-details.md#macros), [voyants](../GUIDE-details.md#voyants) |
| Identifier les fonctions de sa version | [Versions du compagnon](../Native/Experiments/Companion/VERSIONS.md) et [journal du projet](../CHANGELOG.md) |
| Vérifier une fonction sur le clavier réel | [Périmètre du pilote](../VALIDATION.md) et [matrice de qualification RGB](16-matrice-fiabilite.md) |
| Préparer un autre modèle | [Contribution](../CONTRIBUTING.md), [atelier de portage](13-portage-nouveau-produit.md), [registre](../Native/Devices/README.md) et [rapport candidat](../Native/Devices/templates/REPORT.md) |

## Composants du pilote

- Le **compagnon 0.6.2** réunit l’état de la connexion, les claviers branchés, le choix de vitrine et le catalogue. Le numéro affiché dans l’onglet concerne le compagnon. Les numéros 1.x du portage local suivent un autre calendrier.
- Les vitrines **Portage** et **Fait maison** présentent des réglages différents. La gestion des voyants d’état et l’accès à **Mes macros ChromaX** se trouvent dans Portage.
- Le [moniteur passif du 542](../Native/Experiments/PassiveRGB542Monitor/README.md) traite des observations anonymisées. Sa sortie seule ne valide ni le canevas de Studio ni les couleurs physiques.
- Le [Bridge](../Bridge/README.md) est une voie indépendante. Évitez les commandes RGB concurrentes sur un même clavier.

## Dossiers techniques et archives

Ces documents décrivent des travaux de portée et d’ancienneté différentes. Pour préparer un Mac, utilisez le [guide utilisateur](../GUIDE-details.md). Les prototypes, scripts d’essai et procédures historiques ne constituent pas le paquet utilisateur.

1. [Architecture et périmètre](01-architecture.md) — comprendre les six briques.
2. [Carte des fichiers et chemins](02-fichiers.md) — aller directement au bon fichier.
3. [Expérience cache reproductible](03-cache.md) — compte rendu technique archivé.
4. [Journal des décisions, fausses pistes, suite](04-reprise.md) — ne pas recommencer les impasses.
5. [Validation et critères de sortie](05-tests.md) — ce qui doit être prouvé sur le matériel.
6. [Carte comparative des instances et chemins complets](06-instances.md) — profils, stockages, origines et fichiers.
7. [Pipeline de chargement et préinstallation AIO](07-preinstallation-aio.md) — travaux préparatoires.
8. [Cinématique complète : installation, compte, catalogue et LED](08-cinematique-complete.md).
9. [Installateur à choix et options](09-installateur-multimode.md).
10. [Admission officielle et chargeur](10-chargeur-officiel.md) — preuves AIO, chargement local dans le processus officiel et jalon matériel 19 h 44.
11. [Précédents communautaires et analyse comparative](11-precedents-communautaires.md).
12. [Chemin expérimental dans le même AppEngine](12-meme-processus.md) — diagramme, chemins, première preuve et relance.
13. [Inventaire partiel de la distribution](INVENTAIRE.tsv) — chemins, rôles et empreintes des fichiers référencés.
14. [Ouvrir un onglet ChromaX dans Synapse](14-onglet-synapse.md) — méthode constatée le 29/12/2026.
15. [Réactivation des couleurs, 26/12/2026](15-reactivation-rgb.md) — historique, avec ce qui a changé depuis.
16. [Matrice de fiabilité des couleurs](16-matrice-fiabilite.md) — grille vierge pour qualifier une version, utile avant la V1.
