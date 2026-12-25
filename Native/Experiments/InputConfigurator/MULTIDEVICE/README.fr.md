<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
# ChromaX : diagnostic multi-modèles et témoin Mac 647

Ce lot ajoute uniquement des sources originales et tests à la base publique `a9b5958121435327fb888c11a6fe1c50a43fd829`. Aucun fichier préexistant n'est modifié. Aucun corpus constructeur, asset, manifeste de produit, binaire, capture, identifiant privé, compte ou configuration utilisateur n'est distribué.

- `Native/Devices/compatibility_report.py` produit un diagnostic déclaratif par identité et capacité, avec les dépendances manquantes. Aucun reçu n'est authentifié et aucune autorité matérielle, de téléchargement, d'installation, de configuration ou d'admission n'est conférée.
- `COMPANION/` présente le résultat en lecture seule et raccorde la vue au banc fictif existant. Aucun contrôle ni pont n'est ajouté ; la CSP demeure sans accès réseau. Les tests couvrent aussi le refus d'une mutation des octets épinglés, et le masquage/purge de la présentation.
- `WITNESS-647/` contient un prévol local en lecture seule d'un inventaire explicitement épinglé. L'inventaire et son corpus doivent être obtenus par des moyens autorisés, en dehors du dépôt. La preuve n'est qu'une cohérence des octets déclarés ; le prévol ne télécharge pas, n'authentifie pas la provenance, ne rend pas la vitrine, ne communique pas avec App Engine et ne détecte pas le matériel. Utiliser uniquement une copie privée immuable pendant la lecture : une course stat/open sur répertoire adversarial n'est pas intégralement exclue.

## Recettes (depuis la racine d'une copie jetable du dépôt)

Prérequis de la base PORTAGE : Python 3.9+ et Node 26+. La recette Mac a été expérimentée sur Python 3.15.3 et Node 26.14.0.

```sh
python3 -B Native/Devices/test_compatibility_report.py
node --test Native/Experiments/InputConfigurator/COMPANION/test-multidevice-diagnostic-panel.mjs
python3 -B Native/Experiments/InputConfigurator/WITNESS-647/test_mac647_preflight.py
```

Pour le raccord : suivre d'abord la recette PORTAGE/GUI initiale, sur assemblage jetable et vérifié, puis :

```sh
python3 -I -B Native/Experiments/InputConfigurator/COMPANION/test_multidevice_companion.py "$host" Native/Devices/compatibility_report.py
```

Voir [la note du diagnostic compagnon](../COMPANION/DIAGNOSTIC-MULTIDEVICE.fr.md) pour les empreintes et la méthode. Les 34 tests du routeur, 24 du panneau, 12 du raccord et 22 du prévol utilisent des données de test (92 contrôles). Le CLI 647 peut également lire un inventaire local fourni explicitement via stdin, avec un chemin absolu canonique et un hash d'inventaire SHA-256 enregistré indépendamment ; ne pas fournir de fichier non autorisé.

**Limites :** ni une vitrine BlackWidow complète affichée dans le compagnon, ni une vitrine admise dans Synapse, ni une réponse App Engine réelle, ni les frappes physiques ou le mapping de l'Ornata 542 ne sont attestés par ce lot. Le banc conserve les distinctions entre fixture, témoin et cible. L'intégration native est un jalon séparé.
