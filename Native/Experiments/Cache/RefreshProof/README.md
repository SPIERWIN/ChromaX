# Vérification du rafraîchissement du catalogue (23 décembre, 14 h 29)
Le test `node test-official-refresh.cjs "$HOME/Library/Application Support/OrnataChroma/public"` charge le code public du gestionnaire et du worker du build validé dans des contextes Node VM, avec seulement des fixtures synthétiques. Aucun accès aux données de compte, au stockage officiel, au réseau ou au matériel.

Le worker `background-manager/sw.js` utilise une stratégie cache-first pour le cache de catalogues `DeviceDataJson`. Le gestionnaire `background-manager/assets/index-3e0174bc.js` demande pourtant explicitement `updateURL` à l'activation d'un nouveau worker et au démarrage si un contrôleur existe déjà. Le code de `background-manager/service-worker-message.js` supprime les réponses en cache correspondant à l'URL (ignorant la query), puis met la nouvelle réponse en cache, uniquement en cas de réponse réussie. Après une réponse d'actualisation réussie, le gestionnaire recalcule la liste, vide son inventaire des périphériques non pris en charge puis vérifie ceux branchés.

Résultats de l'exécution :
- PASS remplacement d'un catalogue synthétique contenant le 542 par un catalogue officiel sans 542 ;
- PASS si échec HTTP : le cache ancien reste ;
- PASS fusion de la liste additionnelle après deux recalculs, précisément un 542, filtré de la liste indisponible ;
- PASS déduplication si futur catalogue officiel contient déjà le 542 ;
- PASS entrée `inDevelopment` : exclusion du 542 de la liste disponible ;
- PASS suppression de la liste additionnelle : disparition du 542.

Conclusion : modifier seulement le cache du catalogue est fragile même au relancement. La liste additionnelle est le bon concept logique, pas une preuve d'installation officielle. Les ressources d'app produit et leur admission officielle restent à résoudre. L'extension d'AppEngine est explicitement désactivée sur ce build ; aucune modification de protection, de compte ou d'origine officielle n'a été effectuée. La documentation publique Razer de prise en charge Mac ne donne pas de point d'installation de module utilisateur.

Références : https://www.razer.com/fr-fr/synapse-4-mac ; https://developer.razer.com/connected-devices/
