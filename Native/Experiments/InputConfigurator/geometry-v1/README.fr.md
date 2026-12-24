# geometry-v1 (source-only expérimental)

Ce sous-dossier est entièrement original et volontairement **limité aux fixtures synthétiques**. Le document `fixture.json` représente un petit panneau de démonstration arbitraire, pas un clavier Razer ni le 542. Aucun modèle, HID, LED, numéro de série, données de compte, propriété ou capacité d'application ne peut être encodé. Même un jeu de mesures original réel devra être admis par une future version revue du schéma, pas maquillé en fixture. Pas d'intégration Synapse : le module exporte une représentation indépendante, il ne pilote aucun appareil.

## Contrat

Champs obligatoires et exclusifs :
- `schema: "geometry-v1"`, `scope: "synthetic-fixture"`, `units: "key-unit"`.
- `canvas: {width,height}` en unités de touche arbitraires ; coordonnées finies `[0,100]`, dimensions strictement positives, précision jusqu'à 0,001.
- `keys` : 1–256 entrées denses avec `{id,label,category,rect:{x,y,width,height},source:"synthetic-fixture"}`. IDs ASCII uniques ; légendes NFC, sans contrôles, non vides et bornées. Catégories `primary`, `function`, `modifier`, `navigation`, `numpad`. Rectangles dans le canvas, non chevauchants (bords adjacents autorisés).

Le validateur rejette les champs inattendus, y compris tout modèle ou identifiant matériel, données HID/LED et capacités. Il produit une copie indépendante à ordre canonique des clés, sans mutation de l'entrée. Le scope explicite et sa provenance sont des déclarations de fixture, **pas** des preuves d'origine physique. Ne pas fournir une ressource constructeur à la CLI.

## Tests et export

```sh
node --test test_geometry.mjs
node export.mjs json fixture.json
node export.mjs svg fixture.json
```

L'export écrit uniquement sur stdout (format JSON canonique et SVG inerte, géométrie et labels originaux, texte échappé). Aucun appel réseau, service, pilote ni périphérique. Les fixtures et tests ne lisent pas les cartes du portage actuel.

Pour le futur flux de données réellement mesurées ou autorisées : voir `../Geometry-provenance-plan.fr.md`. Cet outil n'est pas le générateur `fr.json` natif, et ne répare pas le 403 de Synapse. Aucun changement de l'installateur, du manifeste actif ou des empreintes du helper.
