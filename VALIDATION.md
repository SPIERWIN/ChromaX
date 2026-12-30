# Ce qui a été vérifié

**Configuration d'essai** — Ornata Chroma d'origine AZERTY (RZ03-0204, USB `1532:021E`, produit Razer 542), MacBook Air M4, macOS 27.3.1, Synapse et Chroma 0.8.11, moteur Razer 4.4.25.194. Tous les essais matériels viennent de ce seul Mac.

| Fonction | Constaté sur le vrai clavier | Reste à vérifier |
|---|---|---|
| Chroma Studio | Clavier AZERTY complet, couleurs fixes et animées visibles sur les touches | Jeux compatibles Chroma |
| Démarrage | ChromaX prêt après l'ouverture de Synapse, puis onglet rendu quand la fenêtre est rouverte | Voir [la version publiée](https://github.com/SPIERWIN/ChromaX/releases/latest) pour l'essai de redémarrage du Mac |
| Vitrines | Portage et Fait maison, bascule de l'une à l'autre, touches réattribuées puis rétablies | |
| Fonctions des touches | Raccourcis, multimédia, souris, texte, applications, sites web, profils, Hypershift, Turbo, Snap Tap, mode Gaming, touche Windows | |
| Macros | Enregistrées avec Fn + F9, dans l'éditeur ChromaX et dans l'onglet MACRO de Synapse | |
| Fn, pavé, voyants | Son, lecture, luminosité, Ver. Num, voyants 1, S, M et G | Fn + Pause n'existe pas encore |
| Installateur | Installation par-dessus une version d'essai | Mac neuf, autre modèle de Mac, autre version de macOS |

Un résultat sur un autre Mac est bienvenu, même négatif : [ouvrez un ticket](https://github.com/SPIERWIN/ChromaX/issues). Pour qualifier une nouvelle version ou un autre clavier, suivez la [grille de qualification](Wiki/16-matrice-fiabilite.md).

## Tests sans clavier

```sh
python3 Installer/test_chromax_setup.py
node Native/hid542_live/verify-profile.mjs
for dossier in Companion Showcase SameRuntime; do
  (cd Native/Experiments/$dossier && for test in test_*.py; do python3 -B "$test"; done)
done
node --test Native/Experiments/Companion/*.test.mjs Native/Experiments/Showcase/*.test.mjs Native/Experiments/SameRuntime/*.test.mjs
(cd Native/Experiments/SameRuntime && npm ci && npm run test:compat)
```

Ces tests n'ouvrent ni Razer ni le clavier : ils ne remplacent pas un essai réel.
