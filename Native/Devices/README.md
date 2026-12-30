# Registre communautaire extensible des périphériques

Chaque fichier JSON de `models/` décrit un produit distinct. Le registre est un point d'extension de contribution, **pas** un chargeur de middleware universel : le 542 reste le seul portage matériel validé. Les nouveaux modèles sont candidats jusqu'aux preuves ; un changement de PID ne suffit pas.

Depuis la racine du dépôt (Python 3.11 ou plus récent) :

~~~sh
python3 Native/Devices/registry.py list
python3 Native/Devices/registry.py new 1234 04D2 "Nom du modèle"
python3 Native/Devices/registry.py validate
~~~

L'exemple 1234 est fictif. La commande new ajoute seulement une fiche candidate, jamais un programme ni une modification de Razer. Le numéro de produit Razer et le PID USB doivent être vérifiés indépendamment sur le périphérique ; ils coïncident pour le 542 mais pas nécessairement ailleurs. Modifier la fiche et joindre des preuves expurgées. Le registre exige des identifiants uniques pour les produits et VID:PID.

Pour le module : utiliser comme exemple `Native/hid542_live/` ; créer un adaptateur distinct pour le produit testé (manifeste officiel épinglé par hash, géométrie LED, mapping clavier, communication HID adaptée, tests et garde d'origine locale). Ne jamais simplement renommer les scripts 542. Voir [CONTRIBUTING](../../CONTRIBUTING.md), [l’atelier](../../Wiki/13-portage-nouveau-produit.md) et le [modèle de rapport](templates/REPORT.md). L'ajout d'une fiche n'inscrit rien dans Synapse et ne lance aucun code.
