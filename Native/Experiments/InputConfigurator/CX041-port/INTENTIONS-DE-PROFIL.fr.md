# 542 — Correction de l'intention de profil synthétique inchangée

Le contrat de fixture est un modèle original de proposition locale, indépendant
du logiciel constructeur. Il ne contient aucun lien vers un appareil, une
interface Razer, un compte, le réseau ou un profil natif.

Un profil de test peut déjà contenir les surcharges normales `7 → 21` et
`4 → 22`. Répéter `4 → 22` ne change aucune intention. Le contrôle initial
n'écartait que le cas source égale destination : il pouvait accepter ce doublon
et afficher une validation synthétique trompeuse.

Le contrat corrigé compare la surcharge existante de la même source et de la
même couche, après vérification du profil et de sa révision. Une paire identique
est refusée avant proposition. Une autre destination reste proposable, ainsi
qu'une source sans surcharge ; dans ce dernier cas, l'affectation effective
demeure inconnue. Plusieurs sources peuvent proposer la même destination.
Annuler préserve l'état complet du profil fictif et sa révision.

Cette correction ne définit pas la sémantique du défaut natif, de l'héritage,
de la touche Fn ou d'une remise à zéro. Le refus précédent source égale
destination demeure inchangé. La validation `fixture-verified` reste uniquement
une réponse synthétique ; un acquittement matériel ou natif n'est pas établi.

## Vérification hors ligne

Depuis le dossier parent `InputConfigurator`, avec Node.js 26 et sans dépendance
externe :

```sh
node test_configurator_contract_fixture.mjs
node test_configurator_contract_matrix.mjs
```

Le test ajouté au contrat échouait sur sa version antérieure, au point de
refus d'une surcharge inchangée. Le contrôle indépendant de la matrice
éprouve les 48 usages simples autorisés, sur deux profils (vide et renseigné) :
4 608 paires, 99 refus sans changement, 4 509 propositions synthétiques.
Les annulations restituent les snapshots complets ; un retour non synthétique
ne valide jamais une proposition. Les deux tests utilisent uniquement des
objets fictifs et les modules standard de Node.

Aucune géométrie constructeur, page générée, ressource Razer ou données de
profil réel ne sont distribuées. La voie de chargement autorisée du configurateur
542 Mac et sa communication native avec AppEngine restent non démontrées.
