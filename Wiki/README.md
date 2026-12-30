# Mini-wiki — Ornata 542 sur macOS
**Point d'entrée pour humains et agents.** Version bêta 1.2.1 du mode local, 23 décembre 2026. Ne pas traiter comme une bêta du mode connecté.

1. [Architecture et périmètre](01-architecture.md) — comprendre les six briques.
2. [Carte des fichiers et chemins](02-fichiers.md) — aller directement au bon fichier.
3. [Expérience cache reproductible](03-cache.md) — le dernier résultat, les six tests de rafraîchissement et leurs limites.
4. [Journal des décisions, fausses pistes, suite](04-reprise.md) — ne pas recommencer les impasses.
5. [Validation et critères de sortie](05-tests.md) — ce qui doit être prouvé sur le matériel.
6. [Carte comparative des instances et chemins complets](06-instances.md) — profils, stockages, origines et fichiers.
7. [Pipeline de chargement et préinstallation AIO](07-preinstallation-aio.md) — découverte et preuve ; en chantier.
8. [Cinématique complète : installation, compte, catalogue et LED](08-cinematique-complete.md).
9. [Installateur à choix et options](09-installateur-multimode.md).
10. [Admission officielle et chargeur](10-chargeur-officiel.md) — preuves AIO, chargement local dans le processus officiel et jalon matériel 19 h 44.
11. [Précédents communautaires et analyse comparative](11-precedents-communautaires.md).
12. [Nouveau chemin expérimental dans le même AppEngine](12-meme-processus.md) — diagramme, chemins, première preuve et relance.
13. [Inventaire exhaustif du ZIP](INVENTAIRE.tsv) — chemin, fonction et SHA-256.
14. [Ouvrir un onglet ChromaX dans Synapse](14-onglet-synapse.md) — méthode constatée le 29/12/2026.
15. [Réactivation des couleurs, 26/12/2026](15-reactivation-rgb.md) — historique, avec ce qui a changé depuis.
16. [Matrice de fiabilité des couleurs](16-matrice-fiabilite.md) — grille vierge pour qualifier une version, utile avant la V1.

![Schéma Alpha 1, encore valable pour le chemin stable](architecture-ornata.png)

## En trois lignes
- Le vrai Ornata Chroma original, USB 1532:021E / produit 542, fonctionne dans Chroma Studio **en session locale invitée**, avec couleurs par touche et ondulation physique.
- La greffe locale via le gestionnaire et service worker a persisté après relance et retrait de neuf routes module. L’admission et le middleware 542 sont démontrés dans le même AppEngine officiel invité ; après un retrait/rebranchement réel, Studio officiel affiche le clavier et l’utilisateur confirme le pilotage des LED.
- Mode officiel connecté validé à 20 h 12 : anciens profils listés, profil ancien profil sélectionné et résultat visuel confirmé. Priorité suivante : automatiser le démarrage classique et vérifier la synchronisation effective sans écrasement du cloud. Ne pas confondre preuve d'initialisation avec preuve de fonctionnement complet.

Pour installer : [README](../README.md), [guide HTML](../Guide.html), [manuel](../GUIDE-details.md). Pour une intégration indépendante : [Bridge](../Bridge/README.md).

[Contribuer à de nouveaux modèles](../CONTRIBUTING.md) · [Registre](../Native/Devices/README.md).

[Précédents communautaires et analyse comparative](11-precedents-communautaires.md) : Huntsman Web, RGB.NET, OpenRazer, installateurs Windows, Blade Blocker.

- v1.3.0-rc1 : [installation du helper dans le même AppEngine](../Native/Experiments/SameRuntime/INSTALL.md), options 20–22.

- [Atelier contributeur – porter un nouveau modèle de bout en bout](13-portage-nouveau-produit.md).
