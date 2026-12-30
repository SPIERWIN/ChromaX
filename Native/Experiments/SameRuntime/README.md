# Couleurs : l'Ornata dans le moteur Razer

Cette partie ouvre l'Ornata Chroma dans le moteur officiel de Razer (AppEngine), pour qu'elle apparaisse dans Chroma Studio. Elle est installée par ChromaX avec le reste : ce dossier ne s'installe pas seul.

`runtime.py` attend que Synapse soit ouvert, vérifie la version et la signature du moteur, puis lui demande d'ouvrir une page locale par un second lancement. Ce second processus transmet la demande et se termine. La page charge le module du clavier (`Native/hid542_live`) dans le moteur déjà ouvert. Aucun fichier de Razer n'est modifié.

## Démarrage et nouvelle tentative

- Le second lancement a 120 s pour se terminer, puis l'ouverture du clavier a 80 s. Seul `PRET` dans le journal signifie que les couleurs fonctionnent.
- La page est servie tout de suite, mais elle n'a le droit d'ouvrir le clavier qu'après la fin des contrôles. Refuser la page elle-même rendrait le démarrage aléatoire : le moteur ne la redemande pas.
- Si le démarrage échoue avant que le clavier soit ouvert, **une seule** nouvelle tentative a lieu après 5 s.
- Il n'y en a aucune si le second lancement reste bloqué, si le module a déjà été autorisé, si plusieurs Ornata sont branchées, si le moteur change ou si l'arrêt est demandé.
- Synapse est reconnu aux arguments du processus. Quand macOS rouvre Razer après un redémarrage, il n'y en a aucun : ChromaX lit alors dans `main.log` les applications que ce processus a ouvertes.
- **Ouvrir Synapse en premier.** Si Chroma a ouvert le moteur, ChromaX n'agit pas et l'écrit dans son journal : le clavier n'apparaîtrait pas dans Studio.

Le serveur écoute seulement sur `127.0.0.1:3000`, refuse les autres sites et vérifie l'empreinte de chaque module. Il n'ouvre le clavier qu'une fois par moteur. Si on arrête ChromaX pendant que Synapse tourne, il faut quitter Razer pour libérer le clavier.

## La liste des claviers de Synapse

`compat.cjs` ajoute « Ornata Chroma, 542 » à la liste locale `aioDevices` de Synapse, Razer fermé. Un journal garde l'état précédent et permet de revenir en arrière. Si la liste a changé entre-temps, l'outil s'arrête sans rien écrire.

## Tests sans clavier

```sh
python3 -B test_runtime.py
python3 -B test_install_helper.py
node --test landing.test.mjs
npm ci && npm run test:compat
```
