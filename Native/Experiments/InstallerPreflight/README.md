# Cible : correctif unique, aucune instance supplémentaire
Le 542 (1532:021E) doit être reconnu au lancement OFFICIEL, compte et synchro conservés, sans serveur permanent, lanceur supplémentaire, duplication du profil ou affaiblissement des protections. Le portage local actuel est une preuve de fonctionnement matériel, pas l'installateur final.

Test : `node test-loader.cjs "$HOME/Library/Application Support/OrnataChroma/public"`. Le code public exact du gestionnaire est épinglé, exécuté en contexte Node avec des fixtures. Aucune connexion, aucun compte, aucun cache réel, aucun matériel.
- PASS en ligne : ouverture de l'URL middleware à la même origine ; le manifeste seul ne fournit pas le module.
- PASS hors ligne : manifeste en cache mais service worker absent, ouverture refusée.
- PASS hors ligne : état non activé refusé.
- PASS hors ligne : état activé, ouverture de l'URL à la même origine ; fixture ne prouve pas l'initialisation réelle.

Préconditions de l'installateur : intégration localement autorisée du produit dans la liste additionnelle ET de son module (y compris les fichiers nécessaires) dans l'origine officielle ; aucun point d'installation documenté pour ce build. Le module Mac 542 officiel a antérieurement répondu 403. Pas de modification de cache officiel/authentification, de redirection ni de binaires signés. Un exécutable qui écrirait seulement un 542 dans une liste ne satisferait pas le but. Ne pas déclarer la greffe réussie sans Studio et HID réels dans la session officielle connectée ainsi que redémarrage et synchro.
