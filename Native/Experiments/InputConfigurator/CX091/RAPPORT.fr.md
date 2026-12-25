# CX-091 — Fermeture documentaire des modules de référence

Analyse originale en lecture seule du 25 décembre 2026 : deux modèles pris en charge,
BlackWidow 647 et Huntsman 688, pour leurs builds Mac et Windows. La présente
publication contient uniquement analyses, empreintes et agrégats. Les ressources Razer
ne sont pas redistribuées et aucune n'est exécutée.

| Mesure enregistrée | 647 Mac | 688 Mac | 647 Windows | 688 Windows |
|---|---:|---:|---:|---:|
| UI : entrées de précache | 706 | 627 | 633 | 565 |
| UI : chunks JS/CSS nommés | 205 | 153 | 134 | 86 |
| MW : entrées de précache | 78 | 76 | 75 | 76 |
| MW : chunks nommés | 63 | 62 | 71 | 70 |
| UI : scripts partagés chargés | 8 | 8 | 11 | 11 |
| MW : scripts partagés chargés | 6 | 6 | 7 | 7 |

Les chunks nommés dans le fichier principal sont couverts par les listes étudiées.
Les scripts partagés exigent d'autres ressources et ne figurent pas dans les listes
produit. Cela ne démontre ni une fermeture complète de toutes les dépendances
dynamiques ni le démarrage effectif hors connexion.

Disponibilité historique : les 1 487 entrées des deux produits Mac ont répondu HTTP 200
au contrôle enregistré (date ci-dessus), sans téléchargement de leur contenu. Aucune
nouvelle interrogation réseau n’est nécessaire pour relire ces agrégats. Ce contrôle
ne constitue pas une attestation constructeur ni une preuve d'installation du cache.

Le 542 Mac n'est pas étudié dans ces résultats : aucun module autorisé ni capacité
d'affectation dans Synapse n'est démontré. Il ne faut pas transposer les capacités des
modèles témoins au 542.

## Vérification locale

- `analyse.json` : agrégats et SHA-256 des 32 fichiers de référence observés.
- `disponibilite.json` : statuts et totaux historiques des deux modèles Mac.
- `comparer-local.py` : analyse statique originale hors réseau. Les copies autorisées
  de chaque édition doivent se trouver sous un dossier séparé (par exemple
  `mac-647-ui`), sous les noms index.html, service-worker.js, main.js, assets-index.json.
  Ce script ne télécharge rien, ne consulte pas les caches réels, ne lance pas Razer.
- `test_etage.py` : cas synthétiques de classement ; les formes non reconnues
  restent strictes. Le classement documentaire ne prétend pas reproduire le worker.
- `SHA256SUMS` : intégrité des cinq sources et résultats de ce dossier.
- L'analyse locale requiert un corpus de référence non livré. Les seuls résultats
  reproductibles sans ce corpus sont la vérification des empreintes des fichiers
  distribués et la cohérence des agrégats.

```sh
shasum -a 256 -c SHA256SUMS
python3 -B test_etage.py
python3 -I comparer-local.py analyser DOSSIER
python3 -I comparer-local.py autotest DOSSIER
```

Revue du classificateur original : sur les huit copies de référence déjà épinglées,
les 2 836 classes sont inchangées et les 24 mutations de l'analyse statique
restent détectées. Aucune nouvelle interrogation réseau.
