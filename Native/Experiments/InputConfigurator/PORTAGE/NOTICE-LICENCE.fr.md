# Notice de licence — lot original PORTAGE

Le titulaire du projet ChromaX, SPIERWIN, a adopté le 25 décembre 2026 la
licence **GNU General Public License, version 3 ou toute version ultérieure**
(`GPL-3.0-or-later`) pour les cinq fichiers originaux nommés ci-dessous et
l'ensemble original PORTAGE : « Oui, GPLv3 ou ultérieure pour ce lot original ».
Cette notice met en œuvre cette décision, strictement limitée à ce lot.

## Licence des cinq fichiers originaux

Les fichiers suivants, dont les chemins sont relatifs à ce dossier, sont
distribués sous **GPL-3.0-or-later** par la présente notice nominative :

- `sources/CX041-observation/select.mjs`
- `sources/ERW1-130-host-close/HOST-BASE-SHA256.txt`
- `sources/dot-contract-wave/webkit-harness/dispose-fixture.py`
- `sources/dot-contract-wave/webkit-harness/host/runner.mjs`
- `sources/dot-contract-wave/webkit-harness/main.swift`

Vous pouvez redistribuer et modifier ces fichiers selon les termes de la
GNU General Public License publiée par la Free Software Foundation, soit la
version 3, soit (à votre choix) toute version ultérieure. Ils sont fournis
sans aucune garantie, y compris les garanties implicites de qualité marchande
ou d'adaptation à un usage particulier. Le texte complet figure dans
`LICENSE-GPL-3.0.txt`.

La couverture est portée par cette notice, sans ajout d'en-tête dans les
fichiers : leurs octets et leurs empreintes épinglées restent inchangés,
y compris ceux du hôte, du runner et de `HOST-BASE-SHA256.txt`.

## Licence de l'ensemble et licences individuelles

**L'ensemble original PORTAGE est distribué sous GPL-3.0-or-later**, y compris
son packaging, ses fixtures synthétiques, ses tests et sa documentation
originale. L'assemblage associe des composants GPL-2.0-or-later et
GPL-3.0-or-later ; la faculté « or later » permet cet ensemble sous GPLv3 ou
ultérieure.

Les fichiers déjà sous GPL-2.0-or-later conservent cette licence et leurs
possibilités de réutilisation individuelle. Les fichiers déjà sous
GPL-3.0-or-later conservent leur licence. Tous les en-têtes, avis de copyright,
attributions et textes de licence existants sont conservés ; les textes GPL
fournis gardent leurs propres mentions. `LICENSE-GPL-2.0.txt` reste disponible
pour les composants correspondants.

## Portée de la décision

La décision concerne exclusivement le lot original contenu dans ce dossier.
Elle ne modifie ni la licence globale du dépôt, ni ses notices historiques,
ni les licences individuelles existantes. Elle n'accorde aucun droit sur du
code, des actifs, des marques ou d'autres éléments appartenant à Razer ou à
des tiers. Node, Python et la toolchain Apple sont externes et non redistribués.

La décision du titulaire ne remplace pas une revue indépendante de provenance.
Tout élément dont un droit tiers incompatible serait établi doit être exclu
et signalé, sans être relicencié par cette notice. L'approbation de licence
ne constitue pas un accord de publication, push, PR ou merge du projet.

## Référence limitée du checksum

`sources/serial_probe.mjs` conserve GPL-2.0-or-later et ne contient que le calcul
XOR des octets 2 à 87. Ce calcul correspond au protocole présent dans
`Bridge/source/librazermacos` (GPL-2.0). Cette correspondance ne certifie pas
une implémentation indépendante ; aucune lecture ou construction de série,
aucun transport et aucune opération HID ne sont fournis dans ce fichier.
