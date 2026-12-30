# Moniteur passif de preuve RGB — produit 542

Lot original sous GPL-3.0-or-later. Réducteur autonome de métadonnées **déjà expurgées**, sans intégration automatique et sans dépendance constructeur. Il n’ouvre ni journal, ni socket, ni périphérique ; il ne capture aucune frappe, aucun identifiant de session ou de matériel, ni contenu d’effet. Il n’a pas accès à la couche Razer. Le code ne démarre et n’arrête aucun processus et ne modifie aucun fichier d’installation.

## Contrat minimal

Chaque observation est un `Event(product, generation, at_ms, kind)`. `product` est le numéro de modèle, ici 542 ; `generation` est un ordinal synthétique de session, distinct de tout PID/identité native ; `at_ms` est une horloge monotone relative à la recette. Le producteur des événements (hors périmètre de ce lot) doit garantir leur provenance, leur ordre et leur corrélation. N’envoyer aucune ligne brute, aucun contenu de trame, aucune donnée d’entrée et aucun paramètre matériel. Ne jamais fabriquer de READY.

Le modèle distingue manifeste disponible, pilote déclaré, métadonnées prêtes, ajout natif terminé, READY et application d’effet observée. La séquence doit être complète et ordonnée dans la même génération. Un autre produit, une génération ancienne, une observation manquante, tardive ou périmée ne sont pas une preuve de réussite. Les marqueurs de retrait, erreur, arrêt ou perte du pilote après qualification bloquent l’état jusqu’à une nouvelle génération.

## Fraîcheur et causalité

`last_seen_ms` représente le dernier horodatage reçu et chronologiquement admissible dans la génération courante ; `last_evidence_ms` représente uniquement le dernier jalon pertinent accepté (nouveau jalon causal, nouvel effet ou marqueur terminal). Un doublon de jalon antérieur, un effet de même horodatage ou un constat pilote négatif avant sa déclaration n’actualisent pas la preuve. `DRIVER_OFF` avant `MANIFEST` laisse `WAITING` : il ne prouve aucune disponibilité du manifeste. Un événement hors ordre ou une génération future sans nouvelle session rend la chaîne non confirmée.

Le seuil de fraîcheur est strict : une preuve est périmée dès que l’écart atteint `stale_ms`, y compris entre deux jalons ; l’arrivée ultérieure d’un effet ne rétablit pas une chaîne périmée ou causalement rompue. Une nouvelle session corrélée et une nouvelle séquence complète sont nécessaires. Le réducteur rejette une horloge négative, des événements futurs et un seuil nul ou négatif. Les horodatages égaux sont admis pour des jalons distincts ordonnés ; le producteur doit conserver le véritable horodatage des événements et ne pas réhorodater un doublon. Une valeur historique `last_effect_ms` dans un rapport non confirmé ne constitue plus une preuve fraîche.

`EFFECT_OBSERVED` signifie exclusivement qu’une métadonnée d’application d’effet a été observée après la chaîne READY. Ce n’est ni une mesure physique, ni une preuve visuelle dans Studio, ni une validation de remappage Synapse. Une preuve matérielle et visuelle doit toujours être établie séparément. Le modèle ne prouve pas l’authenticité des événements, l’identité de processus au niveau noyau, la persistance ou la compatibilité Razer.

## Tests

Dans le dossier de cette recette : `python3 -B -m unittest -v test_watch_state`.

38 contrôles entièrement synthétiques, sans attente réelle, sans collecte ni écriture système. Le fichier `PROOF.sha256` atteste les octets du lot testé ; `PROOF.txt` résume le résultat. Ce lot n’est pas déployé. L’intégration réelle et une éventuelle stratégie de rafraîchissement peu fréquente nécessiteraient une revue distincte et une voie d’observation autorisée. Aucune surveillance en boucle n’est incluse.
