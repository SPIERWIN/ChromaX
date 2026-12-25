# Recette proposée : vrai hôte ChromaX WKWebView, fixture seulement

Base publique : ChromaX main `4c5d2b0c287a3d2fd9f314218fe7eeeacbac72c7` (PR12).
Ne pas inclure ni modifier les sources publiées ; conserver ce lot distinct.

## Constat et limites

Le PORTAGE assemblé n'a pas de `Harness.html`. Son renderer est destiné au DOM doublé. Le vrai Swift attend exclusivement cette page locale, et refuse les navigations tierces. Le générateur indépendant `make_harness.py` crée cette page dans **une copie jetable du vrai assemblage** : 53 identifiants exacts, 20 boutons désactivés au départ, SVG original sans géométrie constructeur, script et CSS inline épinglés par CSP SHA256, aucune autre ressource. Le script exact reste inchangé. Le contenu est explicitement fictif, non lié à une touche physique.

Le cloud Linux dispose de Node 24.24.0 (incompatible avec l'exigence Node 26 de la recette publiée), et le CHILD_PATH fixé par la recette n'y contient pas Node. Le premier assemble a produit le code et échoué lors du lancement Node par son nom. Le builder original a été lancé ensuite en chemin absolu dans cet assemblage, ce qui a rendu les mêmes empreintes hôte/runner/renderer. Aucun test de runtime officiel, de Swift compilé ou d'interface native ne peut être déclaré passé sur ce cloud.

Preuves cloud : 46 blobs GitHub vérifiés par SHA-1 Git, audit.py et recipe.py --verify PASS ; FILES.sha256 = aab233208968a054754494bc6ac9c00b505f34fb6de54d63c150a50617e1b08f. Node --check renderer.js PASS. Tests shell 12/12, générateur et HTML exacts :
- make_harness.py SHA256 2c1f53e00f0a532f126b02d79bd96883be31b6fa45ebb803fa1b6213952bf737
- test_harness.py SHA256 6be25f66c5ef57bab28230e45f2cbdccd4eb997903912e6af40b460116c5ec53
- Harness.html SHA256 5850673fb81b631ad4d91b78a7f31a626c57561b06407bc44aa54dfb5e29d22c
- Swift  e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f
- renderer 30b4c0265fd9b395000fe303fc325020bacd1908d4907ebfe9bc53e710b45983
- runner 93621f270ddf6316a4d55c44511a6c4f39943464cf94f62aa1167a6760313e54

## Préparation Mac (à réellement exécuter, non validée ici)

Pré-requis : accord de recette et de prise de fenêtre ; session macOS graphique disponible, Swift toolchain, Python 3.9+, Node 26+ à **/opt/homebrew/bin/node** (chemin imposé dans Swift). Ne pas adapter la signature ou modifier Razer.

1. Extraire uniquement PORTAGE du main exact, dans un dossier temporaire. Vérifier inventaire, 45 empreintes, hash de FILES.sha256, trois recettes publiées (audit.py, test_packaging.py, recipe.py) avec leur verdict et environnement.
2. Créer un second assemblage jetable, sans retoucher les sources PORTAGE. En Python (-I -B), importer le module local recipe.py par importlib.util.spec_from_file_location, puis `host=recipe.assemble(Path(disposable_workdir))`. Vérifier `recipe.verify_swift(host)` qui doit indiquer TYPECHECK_AND_CLOSE_BARRIER_PASS, et l'assemblySHA256 attendu c3d99759611ad8e06e93a0d970cc7f4631c49eed37be4c055ba401cc3a402655.
3. Exécuter `python3 -I -B make_harness.py "$host"` et `python3 -I -B test_harness.py "$host"` : même hash HTML, 12/12. Vérifier les trois hashes ci-dessus. Compiler le Swift exact en local : `swiftc -module-cache-path "$work/cache" -o "$host/ChromaXFixture" "$host/main.swift" -framework AppKit -framework WebKit`. Ne pas prétendre PASS si le compilateur échoue ; aucune réécriture silencieuse.
4. Provisionner un **nouveau** dépôt fictif privé, jamais un profil Razer. `root=$(mktemp -d /tmp/cx079-cxpack-XXXXXX)` et `code=$(cd "$host/package" && pwd -P)`. Déclarer une fonction de test (zsh/bash) :

```sh
fixture_entry() {
  env -i PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin LC_ALL=C PYTHONDONTWRITEBYTECODE=1 \
    /opt/homebrew/bin/node --permission --allow-child-process \
    "--allow-fs-read=$code" "--allow-fs-read=$root" "--allow-fs-read=/private$root" \
    "--allow-fs-write=$root" "--allow-fs-write=/private$root" \
    "$code/entry.mjs" "$1" "$root"
}
fixture_entry provision
```

La sortie doit déclarer `phase:provision,empty:true,networkPermission:false`. Ne jamais ouvrir un dépôt préexistant. Aucun `--allow-net`.

5. Lancer une vraie fenêtre ChromaX de test (dans cette seule instance) : `"$host/ChromaXFixture" --fixture-session "$root"`. Attendre le rendu et l'état initial. Interagir par clics sur la fixture, **aucun monitoring ou frappe physique**. Ne pas ouvrir l'app officielle, ni toucher aux ressources Razer.

## Critères discriminants à enregistrer

| Étape | Attendu réel |
|---|---|
| Fenêtre | Titre banc fictif, processus distinct, HTML sur file local, vrai WKWebView visible. Pas Synapse. |
| Démarrage froid | Route native indisponible, canvas absent (0 cellule), pas de profil actif. |
| Ouvrir la fixture | Bouton open-local : moteur initialisé, état ready, 105 cellules arithmétiques, exactement 7 associations arbitraires, 98 non associées. Le texte de portée reste fictif. |
| Sélection d’une cellule | Clic sur première cellule ou bouton dédié, confirmation « aucune frappe observée », sans événement clavier réel. |
| Édition fictive | Créer un profil par clic. Inspection finale après fermeture : révision 1, deux profils, nativeEffect:false et realApplied:false. Aucune action d'application réelle n'existe. |
| Fermeture | Quitter normalement la seule fenêtre. Vérifier processus terminé, sortie CHROMAX_EPHEMERAL_PURGED_DURABLE_FIXTURE_RETAINED, aucun enfant restant. Si déclaration de purge non vérifiée ou timeout : échec, pas de nouvelle session avant diagnostic. |
| Persistance | Après fermeture, fixture_entry inspect : révision et 2 profils. Relancer nouvelle instance avec la même racine, confirmer 0 cellule avant ouverture, puis 105 après ouverture de fixture et 2 profils conservés ; aucun droit d'annulation d'une édition d'une ancienne session. |
| Fermeture pendant interaction | Cliquer une action de fixture et fermer immédiatement. Le véritable hôte ne doit jamais réactiver la fenêtre ; son callback est barré. La fermeture immédiate seule ne prouve pas une réponse tardive effectivement observée ; instrumenter une variante distincte et épinglée pour certifier ce cas. |
| Fin | Tous écrivains fermés. Inspecter le dernier mark exact et appeler `python3 -I -B "$host/dispose-fixture.py" confirm-dispose "$root" "$mark"` (outil de propriétaire du test ; n'agit que sur cette racine privée et ce mark validé). Requiert le témoin DURABLE_TEMPORARY_FIXTURE_DISPOSED. N'effacer aucun autre chemin. |

Un reçu inclut les hashes des sources et de la page, versions Node/Swift/macOS, un relevé de l'instance, l'état initial puis final, l'exacte purge, les captures anonymisées et l'inspection du dépôt fictif. Étiqueter **fixture synthétique**, nativeRun de ChromaX seulement, notGoal1, notGoal2, notMapping. Préserver une capture d'échec si le rendu ne s'affiche pas. Ne pas qualifier une vue d'attente, un titre ou un simple chargement de fichier comme configurateur.

## Futur panneau compagnon et vraie observation

Le panneau compagnon est une autre projection originale, pas du renderer exact PR12. Pour l'intégrer, préparer un nouveau candidat en greffant la source de panneau dans build-renderer, avec `paintCompanionOverview(document.getElementById('companion-overview'), state)` uniquement au début de `paintState`, la valeur de state issue de availability, et un élément aside original distinct. Recalculer hashes renderer/HTML/CSP et refaire les 12 tests, sans prétendre réemploi du résultat de recette exact PR12. Aucune observation physique dans ce delta ; celle-ci exige un lot séparé, consentement explicite et aucun remapping, et ne vaut ni admission Synapse ni communication App Engine.

