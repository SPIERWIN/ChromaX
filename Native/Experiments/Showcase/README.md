# Vitrine Ornata Chroma dans Synapse (essai)

Une page ChromaX montre l'Ornata AZERTY et permet de changer **une seule touche** ou d'**inverser deux touches**, puis d'annuler. Le Helper demande au moteur Razer de l'ouvrir en onglet dans Synapse ; si l'onglet ne s'ouvre pas en 15 s, la même page s'ouvre dans une fenêtre.

**État au 29/12/2026 :** sur le Mac d'essai, la vitrine s'ouvre bien en onglet dans Synapse et l'Ornata est acceptée par le moteur. Le premier changement de touche a été rejeté à cause d'une empreinte mal calculée ; elle est corrigée ici, mais la réattribution n'a pas encore été vérifiée sur le vrai clavier.

Méthode expliquée pas à pas : [Ouvrir un onglet ChromaX dans Synapse](../../../Wiki/14-onglet-synapse.md).

## Essai sur le Mac

Il faut le Mac d'essai (AppEngine 4.4.25.194), l'Ornata branchée, et le Helper RGB arrêté : les deux utilisent le port 3000. Fermer Synapse, puis :

```sh
cd Native/Experiments/Showcase
python3 showcase.py --check   # vérifie le moteur, n'ouvre rien
python3 showcase.py
```

Ouvrir Synapse normalement, puis noter :

1. **Onglet :** « Ornata Chroma » apparaît-il parmi les onglets de Synapse ? Le Terminal affiche `ONGLET` ou `FENETRE`, mais `ONGLET` dit seulement que la page demandée en onglet s'est chargée : l'emplacement se vérifie à l'œil.
2. **Touche :** choisir B, « Elle écrira N », cocher « Inverser les deux touches », Appliquer, puis taper `bn` dans la zone d'essai : il doit s'écrire `nb`. `TOUCHE` dans le Terminal signifie que le moteur a reçu la demande, pas que la frappe a changé : il répond `1` même quand il rejette ensuite les données.
3. **Annulation :** cliquer sur « Annuler le changement », puis retaper `bn` : il doit s'écrire `bn`.
4. **Fermeture :** appliquer à nouveau, fermer l'onglet, vérifier que B et N sont redevenues normales. Même essai avec Ctrl-C dans le Terminal.

Si l'annulation n'est pas confirmée, le Terminal affiche `ATTENTION` : quitter Synapse. La disparition du changement à la fermeture de Synapse est attendue, mais pas encore vérifiée.

## Sécurité

- Aucun fichier de Razer n'est modifié. Synapse n'est ni lancé ni arrêté par le script.
- La version et la signature du moteur sont vérifiées avant tout, comme pour le Helper RGB.
- Le serveur n'écoute que sur `127.0.0.1:3000` et refuse les autres sites.
- Le changement est annulé par le bouton, à la fermeture de la vitrine et à l'arrêt du Helper. La fenêtre du Helper sert de secours si la vitrine disparaît.
- Les modificateurs, Fn, le pavé numérique et les touches `²`, `<` et `*` ne sont pas modifiables dans cette version.

## Comparaison qui a servi de base

Fichiers publics de Razer lus le 28/12/2026 et moteur installé lu sans modification. Aucun fichier ni image de Razer n'est repris ici.

| Point | Constat |
|---|---|
| 403 du 542 sur Mac | `apps-mac.razer.com` répond 403 pour tout fichier absent, même un nom inventé ou le produit 99999 ; `apps.razer.com` répond 404. La fiche Mac n'a donc très probablement jamais été publiée. |
| Ornata et BlackWidow V4 sous Windows | Mêmes commandes natives relevées dans les deux fiches. |
| BlackWidow V4 sur Mac | Les commandes de touches et de macros de la fiche Windows de l'Ornata y existent aussi. |
| Onglet | Le moteur accepte `localhost` et l'option `attachToWindow=synapse` à l'ouverture d'une page. |
| Empreinte | MD5 du contenu écrit en JSON avec les clés triées, sans `hash` ni `gamemode`. Une empreinte fausse fait rejeter tout l'enregistrement. |
| Réattribution | Le moteur Mac reçoit le clavier par `addUsbDevice`, puis les touches par `localStorageSetItem` sous la clé `synapse_<produit>_<clavier>`. Aucune liste de modèles n'a été vue dans sa partie JavaScript ; la partie native n'a pas été entièrement étudiée. |

## Tests sans matériel

```sh
node --test engine.test.mjs
python3 -B test_showcase.py
```
