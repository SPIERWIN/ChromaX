# Ornata Bridge (prototype indépendant)

Ce pont de compatibilité RGB vise exclusivement le Razer Ornata Chroma USB
1532:021E (produit 542), sur macOS. Ce n'est pas un pilote Synapse officiel.
Il présente des fournisseurs logiques à Chroma Studio et réachemine
les valeurs RGB (5 images/s au maximum) vers une matrice physique 6×22.
Le mode 105 présente 105 touches sélectionnables séparément dans Studio,
sous forme de périphériques génériques distincts ; ce n'est pas une vraie
géométrie de clavier natif. Certaines LED supplémentaires sont liées
aux touches et les cases sans LED restent noires. Aucun enregistrement de
frappes, accès au texte, ni changement de firmware.

## Installation et utilisation manuelle
Prérequis : Mac avec Node.js 18+, npm et outils de ligne de commande Xcode.
Dans ce dossier, en utilisateur normal :
```sh
npm install --ignore-scripts
./build.sh
npm start
```
Le port 127.0.0.1:1337 doit être libre. Ouvrir Chroma Studio ensuite, ou
actualiser ses périphériques. Les annonces sont fractionnées par lots
de 15 avec un intervalle de 9 s ; cela peut prendre environ une minute.
Une reconnexion peut être nécessaire si Studio n'affiche pas tous les
fournisseurs. Les autres variantes expérimentales sont
`node bridge-keys.cjs` (7 groupes),
`node bridge-keys.cjs --individual-zqsd` (10 groupes),
`node bridge-groups.cjs` et `node bridge.cjs` (anciens modes).
Ne pas lancer plusieurs modes simultanément.

**Arrêt et retour au natif :** Ctrl+C dans le terminal qui exécute le
pont. Pour une installation antérieure démarrée autrement, utilisez sa
commande d'arrêt correspondante (pas un kill de tous les processus Node).
Ne démarrez pas le pont si un pilote natif ou une autre application RGB
contrôle déjà le clavier. Fermer le pont avant toute expérimentation
de portage natif. Aucun démarrage automatique n'est installé par ce dossier.

## API facultative
`npm run start:api` active les mêmes 105 touches et l'API sur
127.0.0.1:54237. Un secret aléatoire privé est créé au lancement dans
.local-api-token ; ne jamais le publier, ni exposer le port sur Internet.
POST /api/v1/frame, Content-Type application/json, Authorization:
Bearer <jeton>, corps {"frame": [...]} : exactement 6 rangées de
22 triplets RGB entiers 0–255. Cadence maximum 5 appels/s.
Le dernier appel valide emprunte la sortie 10 secondes ; POST
/api/v1/release avec le même jeton rend la main immédiatement à Studio.
API locale indépendante : pas de compatibilité automatique avec les jeux
Chroma SDK, pas d'événements natifs de frappe et donc pas de Ripple natif.
Une réponse HTTP valide confirme l'acceptation de la trame, pas son
application physique ; le journal signale les confirmations USB.

## Fichiers et dépendances
Les sources JS/C, cartes AZERTY et badges sont incluses. Aucun profil
utilisateur, journal, historique, secret, programme compilé ou node_modules.
Les cartes sont des données de correspondance des touches, basées sur le
manifeste public de Razer PID 542 (PC_French=4), et les badges sont générés.
Le manifeste et les ressources visuelles officielles ne sont pas inclus.
Référence : https://apps-mac.razer.com/synapse/lighting-engine/manifest/DeviceManifest_542_0.json

Les helpers utilisent les sources librazermacos du commit
6825520bdcca811e22c00dc499c7a267c4f27be5 (GPL-2.0, licence jointe) ; respecter
les obligations GPL lors de toute redistribution des sources ou binaires
dérivés. La dépendance ws 8.21.3 est déclarée, licence MIT jointe.
Ne pas confondre ce pont expérimental avec un SDK ou un module produit
officiel de Razer. Les profils et le contour graphique ne font pas partie
de cette distribution minimale. La syntaxe des sources est vérifiable sans
démarrer le pont ni communiquer avec le clavier.
