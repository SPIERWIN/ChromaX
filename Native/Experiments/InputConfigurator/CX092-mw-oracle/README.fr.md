# CX-092 — Oracle documentaire portable des déclarations middleware

Version de publication originale issue de l'oracle documentaire indépendant.
Elle utilise **uniquement** les deux documents de référence déjà intégrés dans
la [PR #7](https://github.com/SPIERWIN/ChromaX/pull/7) (dossier voisin
`CX041-port`) : le tableau de présentation et l'inventaire TSV des ressources
de référence. Elle ne dépend d'aucun commit Git privé, ne télécharge rien, ne
charge aucune ressource propriétaire et n'ouvre aucune interface Razer.

## Rejeu

Depuis ce dossier, avec Python 3 (bibliothèque standard uniquement) :

```sh
python3 -B oracle.py --catalog catalog.json --catalog-sha256 802938adf327359e93526937db5eb4b9e262afc28c9dbb0545f2ff2b75ea1de9 --report observations.json
python3 -B test_oracle.py
python3 -B test_mutants.py
shasum -a 256 -c SHA256SUMS
```

Le verrou est fixé par cette commande revue, distinct du rapport proposé.
Les seules pièces autorisées sont `CX041-port/README.fr.md` et
`CX041-port/mw-sources.tsv`, sous la racine de fixtures (par défaut le
dossier parent). Le lecteur refuse tout autre nom, lien symbolique et
changement d'empreinte.

## Portée

- 5 identités produit/système/build/couche recoupées depuis les 32 lignes du TSV.
- 5 manifestes : métadonnées enregistrées, **pas** leurs octets ni leurs statuts HTTP.
- 10 faits rapportés (rapports déclarés et mémoire annoncée) lus dans le tableau
  de la PR publique ; 20 faits non observés dans ce périmètre, pas des zéros.
- 30 états de capacité `not-demonstrated` : ni admission native, affectation,
  macro, texte, profil embarqué effectif ni analogique ne sont validés.
- Le verdict garde `raw_vendor_bytes_verified: false`.

Le catalogue est un plan de preuve et reste distinct du rapport. Les valeurs
ne sont pas extrapolées entre éditions. `prepare.py` reconstruit les deux JSON
depuis les mêmes pièces locales ; modifier une pièce et regénérer le verrou
est une nouvelle décision de confiance à revoir, et non une réparation
automatique d'une incohérence. Le changement de ce plan est volontairement
distinct de l'oracle d'exécution ou des tests de portage du constructeur.

Les tests vérifient le refus des mélanges de modèles et systèmes, des identités
et manifestes incomplets ou incorrects, des faux zéros et capacités inventées,
des mutations de sources, des chemins hors allowlist et des symlinks.
Les huit mutants neutralisent des gardes du code original en mémoire ; aucune
ressource constructeur n'entre dans ce processus.

**Le GOAL natif Synapse Mac 542 reste non démontré.**
