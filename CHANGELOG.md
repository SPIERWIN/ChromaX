# Versions de ChromaX

Le [journal du compagnon](Native/Experiments/Companion/VERSIONS.md) suit la version affichée dans ChromaX. Les versions 1.x ci-dessous concernent le portage local. Elles ne désignent pas une mise à jour du compagnon.

## Compagnon 0.6.2 · Pilote Mac

- **Fenêtre Synapse** — l’onglet ChromaX revient à la réouverture. Une deuxième ouverture de Synapse ou Chroma ne retarde plus le chargement. Quitter Synapse en cours de chargement interrompt le démarrage du compagnon.
- **Macros à la volée** — depuis 0.6.0, Fn + F9 démarre et arrête l’enregistrement. Depuis 0.6.1, une combinaison avec Fn peut déclencher une macro en gardant la touche simple disponible. Le témoin M clignote plus vite pendant le choix et « Mes macros ChromaX » donne accès à l’éditeur.
- **Commandes du clavier** — le pilote comprend aussi les voyants personnalisables, le pavé chiffres/flèches, Hypershift, la luminosité et le mode Gaming. [Consulter les raccourcis](GUIDE-details.md#voyants).

Le [guide du pilote](GUIDE-details.md) décrit les fonctions disponibles. Le [tableau de validation](VALIDATION.md) précise les limites de la configuration de référence.

---

# v1.3.0-rc2 — parcours contributeur

- Guide Git de contribution français et orientation anglaise.
- Atelier documenté de portage d’un nouveau périphérique, modèle de rapport et validation par paliers.
- Aucun nouveau modèle admis ni changement du registre.
- Installation réelle du helper et ouverture classique de Synapse avec le 542 et un ancien profil confirmées ; reboot et synchronisation complète restent à vérifier.

# v1.3.0-rc1 — même AppEngine, candidat à livraison stable

- Ornata réel dans Chroma Studio officiel, testé en invité puis avec un compte officiel connecté et un ancien profil.
- Deux relances classiques avec réinitialisation du vrai clavier ; les preuves et limites restent dans Wiki/12-meme-processus.md.
- Nouveau helper local à activation optionnelle, sans seconde instance invitée ni modification des binaires Razer. Installation de la déclaration 542 ciblée, journal et retour arrière.
- Options 20–22 dans le menu, les 19 choix précédents, le Bridge et le registre restent disponibles.
- Tests synthétiques du helper, de la compatibilité et de l’installateur. Persistance LaunchAgent, reboot complet Mac, deuxième machine et synchronisation cloud non validés. Un refus de version/signature ne doit pas être contourné.

# Bêta 1.2.1 — preuves AIO et ouverture aux contributions

- Admission 542 par AIO dans l’origine officielle invitée validée ; chargement officiel non résolu (403).
- Trois recherches documentées, essai hors ligne non concluant, pistes à ne pas répéter.
- Registre de fiches produit extensible et guide de contribution ; aucun nouveau pilote déclaré compatible.
- ZIP complet : 19 choix, scripts, module 542 et Bridge conservés. Pas de réinstallation nécessaire.

# Bêta 1.2 — installateur multimode

- Pipeline AIO, comparaison des catalogues, disponibilité du middleware, nouveau test préinstallation et chargeur. Voir Wiki/07-preinstallation-aio.md.
- Pilote stable et Bridge inchangés. Le mode connecté reste non validé.
- Version livrée du menu local et des outils de diagnostic ; aucun nouveau portage officiel connecté.

- Cinématique complète et schéma SVG/PNG, réinstallation avec ancien profil, trajet d’une frappe vers LED.

- Preuve physique du mécanisme AIO : marqueur texte importé par AppEngine officiel dans profil neuf, sauvegarde et restauration contrôlées. Aucun 542 ni compte introduit pendant cet essai.

- Preuve AIO réelle avec compatibilité locale 542 : liste et module cache préinstallés, HID confirmé sans neuf routes, événement DEVICE_ADD et CreateDevice uniques. Mode invité isolé, profil officiel restauré.

- Menu d’installation et de diagnostic multimode, activation automatique facultative, choix AIO et ressources/modèles/Bridge indépendants.
