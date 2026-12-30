# Versions de ChromaX

À chaque version : changer `version.json`, puis ajouter ici une entrée en tête. Le deuxième chiffre augmente pour une nouveauté, le troisième pour une correction. Le numéro s'affiche en bas de l'onglet ChromaX. Les versions 0.x n'ont pas été publiées.

## 1.0.0 — 30/12/2026

- Installateur autonome (`.dmg` ou Terminal) : Python, module du clavier et ChromaX LED sont fournis. Un Mac neuf n'a plus besoin d'outils de développement ni d'une ancienne version.
- Le profil d'éclairage de l'Ornata est créé s'il n'existe pas, et un profil existant est contrôlé avant usage.
- La marque laissée dans la liste de Synapse est reconnue même si macOS change le numéro du disque au redémarrage.
- ChromaX revient aussi quand macOS rouvre lui-même Razer après un redémarrage (« Rouvrir les fenêtres à la réouverture de session »). Razer est alors lancé sans indiquer qu'il ouvre Synapse ; ChromaX le lit dans son journal.
- Quand macOS refuse les voyants pendant le verrouillage de l'écran, ChromaX dit qu'il attend, au lieu de réclamer une autorisation déjà donnée.

## 0.6.2 — 30/12/2026

- L'onglet ChromaX revient quand la fenêtre de Synapse est fermée puis rouverte.
- Synapse ou Chroma lancés une seconde fois ne retardent plus ChromaX, et ne peuvent plus empêcher son démarrage.
- Si Synapse est quitté pendant le démarrage de ChromaX, celui-ci n'essaie plus de prendre sa place.

## 0.6.1 — 29/12/2026

- Macro à la volée : la touche choisie peut être tenue avec Fn (Fn + F8, par exemple), sans toucher à F8 seule.
- M clignote deux fois plus vite.
- « Mes macros ChromaX » dans le cadre des voyants d'état : voir, renommer, réenregistrer, supprimer.

## 0.6.0 — 29/12/2026

- Fn + F9 : macro à la volée. Fn + F9, la macro, Fn + F9, puis la touche qui la jouera. M reste allumé pendant l'enregistrement et clignote en attendant la touche ; Échap annule.

## 0.5.0 — 29/12/2026

- Fn + F11 et Fn + F12 : baisser et augmenter la luminosité de tout le clavier.
- Fn + F10 bloque aussi la touche Windows, comme le bouton Mode Gaming de la vitrine.
- La touche Windows (Cmd) peut être réattribuée.

## 0.4.1 — 29/12/2026

- Corrige ChromaX absent après un redémarrage du Mac : il attend maintenant que Synapse soit l'instance principale de Razer avant de demander son onglet.

## 0.4.0 — 29/12/2026

- Fn devient la touche Hypershift, avec le son (F1 à F3), la lecture (F5 à F7) et le mode Gaming (F10).
- Corrige les touches réattribuées restées inactives, sans alerte, après certaines ouvertures de Synapse : deux parties du Helper se prenaient l'une pour l'autre.
- Le journal signale maintenant un Helper de vitrine absent.

## 0.3.0 — 29/12/2026

- Voyants d'état : cadre dans la page de la vitrine, « Indisponible » avec la raison s'il manque quelque chose.
- Verr. Maj affiché ; M en rouge, allumé aussi pendant un enregistrement dans l'onglet MACRO de Synapse.
- Mode Gaming par Hypershift + F10, si une touche est attribuée à Hypershift.
- « Configurer les macros » ouvre l'onglet MACRO de Synapse.
- Numéro de version dans l'onglet ChromaX.

## 0.2.0 — 29/12/2026

- Ver. Num bascule le pavé numérique entre chiffres et flèches.
- Voyants 1, S, M et G pilotés par le petit programme « ChromaX LED », rôles au choix.
- Macros de l'onglet MACRO de Synapse utilisables dans la vitrine.

## 0.1.0 — 29/12/2026

- Première installation : LED Chroma, vitrines Portage et Fait maison, onglet ChromaX.
