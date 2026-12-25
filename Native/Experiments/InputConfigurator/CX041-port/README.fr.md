# Comparaison statique de cinq middlewares de référence

Analyse originale en lecture seule du 25 décembre 2026. Aucune ressource propriétaire
n’est distribuée. Les 32 ressources d'entrée sont identifiées par URL publique,
taille et SHA-256 dans `mw-sources.tsv`, et doivent être fournies localement
depuis une source autorisée.

| Édition | Modèle | Rapports déclarés | Profils embarqués annoncés |
|---|---|---|---|
| Windows | 542 — Ornata Chroma | 4, 5 | non annoncés |
| Windows et Mac | 647 — BlackWidow V4 | 4, 5 | 4 emplacements |
| Windows et Mac | 688 — Huntsman V3 Pro Mini | 4, 11 | 5 emplacements |

Les déclarations ont été comparées dans les cinq builds. Des noms partagés ne
démontrent ni une équivalence du protocole, ni un accès effectif au matériel,
ni une capacité d'affectation. Le 542 n'acquiert aucune capacité des autres modèles.
Le chargement autorisé d'un module 542 Mac et son admission dans Synapse restent
non démontrés.

`verifier-mw.cjs` inspecte statiquement les fichiers épinglés avec Acorn (8.17.0
lors du test). Il n'importe ni n'exécute les fichiers Razer. Le corpus comprend
les cinq répertoires nommés dans la première colonne du TSV ; les fichiers
portent le dernier segment du chemin de leur URL. Installer ou utiliser un
analyseur Acorn local de confiance, sans télécharger implicitement de code.

```sh
ACORN_MODULE=/chemin/local/acorn/dist/acorn.js node verifier-mw.cjs DOSSIER_DU_CORPUS
```

Rejeu indépendant : cinq éditions, 32 fichiers épinglés ; SHA-256 de sortie JSON
`c231cbc44c7b397bd46d3032b62649dc721d95101f5170ce8fb56bcd9653353a`.
Le corpus n'est pas inclus dans le dépôt. Aucun test matériel, App Engine réel
ou Synapse natif. Aucun résultat de cette comparaison ne constitue un mapping.
