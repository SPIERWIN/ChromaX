# Vitrine AZERTY indépendante

Depuis ce dossier, avec Node.js (v26.14.0 utilisée) :

```sh
node build.mjs && node test_artifact.mjs && shasum -a 256 -c SHA256SUMS
```

Ouvrir le fichier généré `Vitrine-ISO105.html` dans un navigateur hors ligne.
La page fonctionne sans serveur, profil réel, capture de frappe ni accès à Synapse.
Elle reprend la variante originale de l’hôte de simulation, avec ouverture directe
sur le gabarit. Le prototype à quatre positions et la CI existante restent séparés.

## Recette visuelle

1. **Sans profil**, puis **Profil sans capacité de proposition**, vérifier la présence des 105 positions. Les listes et les quatre boutons sont grisés.
2. Choisir **Profil et propositions fictifs**. Cliquer sur A ou utiliser la liste Source.
   Choisir Z puis revenir à la source vide. La sélection disparaît et Proposer se désactive.
3. Proposer A → Z, vérifier le contour orange et le brouillon. Choisir Q puis S.
   Annuler la dernière proposition ou tout effacer. Changer de scénario et revenir.
   Le brouillon doit être vide. **Appliquer au clavier** reste toujours désactivé.
4. Sur écran étroit, faire défiler le clavier horizontalement jusqu’au pavé numérique.

Le test d’artefact vérifie la génération, la CSP, les formes SVG, les légendes
et ces interactions dans un DOM simulé. Le contrat de l’hôte seul peut aussi
être vérifié par `node test_host.mjs`. Aucun test ne valide le matériel.

## Origine et limites du dessin

`fixture.mjs` emploie le plan de comptage ISO105 du gabarit manuel d’origine.
Les dimensions sont des choix d’illustration. Une touche ordinaire occupe un pas
de grille, soit 100 unités SVG. La zone principale occupe 15 pas, la navigation 3
et le pavé 4, avec deux intervalles de 0,5. Six rangées et un intervalle de 0,5
donnent une hauteur de 6,5 pas. L’Entrée occupe 1,5 pas en haut et 1,25 en bas.
Elle compte une fois dans la rangée supérieure.

| Zone | Positions |
|---|---:|
| Échap, fonctions et système | 13 + 3 |
| Bloc principal | 14 + 14 + 13 + 13 + 8 |
| Navigation et flèches | 6 + 4 |
| Pavé numérique | 17 |
| Total | 105 |

Les légendes AZERTY sont indicatives et abrégées. Seuls les 26 caractères
alphabétiques et les 10 chiffres de la rangée haute servent au brouillon.
Aucune correspondance HID ou LED n’est déduite.

Pour attester une disposition réelle, relever le pas entre centres, les dimensions
du cadre, les positions, les tailles et les inscriptions sur l’exemplaire autorisé.
Suivre le [guide de collecte](../../geometry-v1/manual-measurement/README.fr.md)
pour les rectangles. Consigner séparément le contour de l’Entrée ISO et son décroché.
Laisser les inconnues vides. Aucun relevé n’est importé par cette simulation.
