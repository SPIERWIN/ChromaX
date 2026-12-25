# ChromaX — composants compagnons pour le banc PORTAGE

Base = [PR 12](https://github.com/SPIERWIN/ChromaX/pull/12), commit `4c5d2b0c287a3d2fd9f314218fe7eeeacbac72c7`. Les sources de PORTAGE restent inchangées. Ce lot est expérimental, séparé du vrai Synapse et du helper RGB existant.

| Répertoire | Rôle | Limite |
|---|---|---|
| GUI | Générateur HTML original et contrôles structurels | 105 cellules arbitraires, aucune géométrie physique certifiée |
| COMPANION | Panneau de quatre états indépendants et recette DOM | Renderer original et panneau sur fixture ; pas de rendu WKWebView démontré |
| OBSERVATION | Contrat d'observation v2 et raccord Node inerte | Événements exclusivement fictifs ; aucune observation matérielle ni affectation réelle |
| MACOS | Construction expérimentale d'un paquet de référence du banc GUI | Vérification des ressources v2 ; le paquet v1 signé a échoué avant création de la fenêtre |

Ces quatre lots ne constituent pas encore une application unique compilée. Ils ne distribuent aucune ressource Razer, aucun binaire, ni aucun HTML généré.

## Recettes séparées

Exécuter sur un répertoire temporaire privé et une copie de la base publique exacte, pas sur l'installation utilisateur. Consulter [la recette PORTAGE](../PORTAGE/README.fr.md) et [la recette GUI initiale](../GUI/RECETTE.fr.md). Préserver l'arborescence complète de l'assemblage (hôte et dépendances sœurs). Sur Mac, utiliser la version Node 26+ requise par PORTAGE. Les tests exploratoires Node 24 sur Linux ne remplacent pas cette exigence.

Après la génération du host de référence PORTAGE et du HTML initial GUI dans un assemblage jetable :

- `python3 -I -B GUI/test_harness.py "$host"` : 12 tests structurels.
- `python3 -I -B COMPANION/make_companion.py "$host" "$out"` : destination neuve strictement extérieure aux sources et à l'assemblage ; les empreintes attendues sont ci-dessous.
- `node --test COMPANION/test-companion-summary.mjs COMPANION/test-companion-panel.mjs` : 23 tests unitaires.
- `python3 -I -B COMPANION/test_integration.py "$host"` : 13 tests structurels et garde de destination.
- `CX_STARTUP_TEST_HOST="$host" CX_REPLIES_OUT="$replies" node --test COMPANION/capture_fixture_replies.mjs` : une recette du vrai runner fictif. Utiliser un chemin de sortie neuf hors des sources.
- `node COMPANION/test_dom_integration.mjs "$host" "$out" "$replies"` : comparaison sur DOM doublé, incluant la fermeture.
- `python3 -I -B OBSERVATION/integration.py "$portage_copy"` : 27 tests, dont 16 de PR12, sur une autre copie, Node réel et doubles DOM.
- `python3 -I -B MACOS/test_package_app.py "$host" --resources-only` : 20 tests purs de garde et inventaire. Ne construit ni ne lance l'app.
- Le constructeur `MACOS/package_app.py` est une recette expérimentale distincte pour le **host GUI initial**, pas pour le renderer compagnon. Le paquet v2 corrigé n'a pas été compilé ou signé sur Mac. Ne pas répéter les lancements déjà échoués sans nouvelle condition de session interactive.

Empreintes SHA-256 du résultat compagnon (HTML et JS générés, non distribués) :

- Renderer : `b02b29e46d1e71537ca6a65f84e35e65aea63a8b5d3425947ee7040f8ce235c8`
- HTML : `a26cbab85893a6847d4fd6d93dc174c89c56903bcd47ac878835a5134a14c837`

Le test navigateur fourni est expérimental ; la tentative n'a pas pu démarrer Chromium. Aucun rendu navigateur ou WKWebView n'est attesté pour ce candidat. L'hôte GUI de référence compilé a rencontré une erreur de lancement macOS ; le paquet v1 de test avait une signature ad hoc valide et 16 tests du runner réussis depuis Resources, mais LaunchServices a renvoyé -10827. Aucun écran obtenu. V2 durcit les gardes de fichiers ; ces résultats de compilation/signature v1 ne sont pas transférables à V2.

**Aucun jalon natif n'est validé** : ni vitrine admise dans Synapse macOS, ni réponse App Engine authentifiée depuis une telle vitrine, ni sélection Macro ou mapping réel du 542. Le ciblage du matériel et les affectations physiques exigent des preuves séparées. Aucun accès aux frappes réelles ou écriture clavier n'est ajouté ici.
