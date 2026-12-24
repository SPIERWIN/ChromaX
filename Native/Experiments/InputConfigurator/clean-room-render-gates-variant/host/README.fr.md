# ERW1-44 — ChromaX communautaire, protocole local v1

Prototype **indépendant et synthétique**, fondé sur le contrat accepté (commit 4d72ca03513ef32c55ba313135f187fffe0b8177) et la variante ISO105 originale PR3 (commit 49823a9706c8f3d57e08a8333bf0da8fe575a82c). Les fichiers ont été extraits des commits en lecture seule dans ce dossier isolé. Aucun fichier de Synapse, helper, souche active ou dépôt Git distant n'a été changé. Aucun code/donnée propriétaire, matériel, compte, réseau, permission d'entrée, stockage ou intégration native. La géométrie reste illustrative.

## Ouvrir
Ouvrir manuellement `Vitrine-ISO105.html` dans une fenêtre de navigateur ordinaire. Le titre est « ChromaX communautaire — simulation ». L'état initial sans profil présente 105 formes et bloque les commandes. Dans le deuxième scénario, profil fictif sans capacité, le rendu reste visible et les commandes verrouillées. Dans le troisième, sélectionner par exemple Q vers S, proposer, constater révision 1, annuler, constater révision 2 et brouillon vide. Changer de scénario purge et remet la révision à zéro. Le bouton Appliquer au clavier reste désactivé partout.

## Transport
Un MessageChannel privé par scénario ; le backend seul détient l'état via createHost, la vue ne reçoit que des instantanés asynchrones. Le backend refuse les tailles >16 Kio UTF-8, les types, doublons décodés de clés, objets transférés, versions/ID mal formés, champs inattendus ; les enveloppes correctes consomment leur ID, refus conservant l'état. Opérations view/propose/undo, aucune écriture native. Une demande en vol, expiration par défaut 2 s, révision monotone, validation des réponses côté vue et scénario fermé à chaque changement. Le client et le backend sont dans le même document embarqué : la séparation teste un contrat, elle n'est pas une barrière contre le code exécutant ce même document. Aucun listener de messages globaux.

## Recette automatique
```
node build.mjs
node --test test_protocol.mjs
node test_host.mjs
node test_artifact.mjs
shasum -a 256 -c SHA256SUMS
```

- 21/21 cas de transport, concurrence, révision, refus et expiration via vrais MessagePorts Node.
- 13/13 cas du témoin ISO105 original.
- Artefact HTML exact reproductible, SHA-256 CSP, 105 SVG sans chevauchement, selections/scénarios/propositions/purge et fermeture via DOM simulé du **script effectivement embarqué** (MessageChannel Node réel). Pas de requête externe ni d'auditeur global de message ou de frappe dans le script, CSP fermée. Le test ne remplace pas un navigateur réel, la preuve visuelle doit être faite séparément par l'agent principal. Aucun navigateur utilisateur ouvert ici.
- Mapping matériel et affichage dans Synapse : non démontrés. Ce prototype ne résout pas la route 403.
