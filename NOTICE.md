# Licence, citation et provenance

Copyright © 2026 SPIERWIN et les contributeurs de ChromaX.

ChromaX est un logiciel libre : vous pouvez le redistribuer et le modifier selon les termes de la **licence publique générale GNU, version 3 ou toute version ultérieure** (`GPL-3.0-or-later`), dont le texte est dans [LICENSE](LICENSE). Il est fourni sans aucune garantie.

## Clause de citation (article 7, alinéas b et c, de la GPL-3.0)

Ces conditions s'ajoutent à la licence, pour tout le code et toute la documentation propres à ChromaX :

1. **Citer ChromaX.** Toute copie, version modifiée ou œuvre qui reprend une partie de ChromaX doit conserver cette notice et afficher de façon lisible, dans sa documentation et parmi les mentions légales de son interface si elle en a une :
   > Contient du code de ChromaX, par SPIERWIN et les contributeurs de ChromaX — https://github.com/SPIERWIN/ChromaX
2. **Ne pas tromper sur l'origine.** Une version modifiée doit être présentée comme telle, et ne doit pas se faire passer pour ChromaX d'origine.

Comme le veut la GPL, qui distribue une version modifiée doit aussi en fournir le code source, sous la même licence. Cela vaut pour tout le monde, entreprises comprises.

### English

ChromaX is free software under the GNU General Public License, version 3 or (at your option) any later version. Additional terms under section 7(b) and 7(c): you must preserve this notice and the attribution above, in legible form, in the documentation and in the Appropriate Legal Notices displayed by works containing ChromaX material; and modified versions must be marked as different from the original.

## Exceptions

| Partie | Licence |
|---|---|
| `Bridge/`, programme séparé, avec les sources librazermacos | GPL-2.0, texte dans `Bridge/source/librazermacos/LICENSE`. La dépendance `ws` est sous licence MIT. |
| Composants joints à l'installateur | Python (PSF), Node.js (MIT) et classic-level avec ses dépendances (MIT, BSD). Leurs licences sont dans le paquet. |

## Razer

ChromaX est un projet communautaire, sans lien avec Razer. Razer, Ornata, Synapse et Chroma sont des marques de leurs titulaires. Le dépôt et l'installateur ne contiennent aucun logiciel de Razer. Certaines données de correspondance (positions des touches et des LED) sont dérivées de descriptions publiques, dont les adresses et les empreintes sont dans `Native/hid542_live/sources.json`.

Sur le Mac de l'utilisateur, ChromaX télécharge depuis les serveurs publics de Razer la description du clavier et, pour la vitrine Portage, la page de l'Ornata. Ces fichiers restent soumis aux conditions de Razer et ne doivent pas être redistribués.

Les captures `docs/media/portage.png` et `docs/media/portage-touche.png` montrent la page de l'Ornata et la photo du clavier, qui appartiennent à Razer. Elles servent à expliquer ChromaX et ne sont pas couvertes par sa licence.
