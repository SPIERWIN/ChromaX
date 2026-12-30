# Ouvrir un onglet ChromaX dans Synapse

Méthode vérifiée avec le moteur Razer 4.4.25.194 pour Mac : une page écrite par ChromaX s'ouvre comme un onglet de la fenêtre Synapse officielle, à côté de Macro et Paramètres. Aucun fichier de Razer n'est modifié.

## L'idée

La fiche Ornata (produit 542) n'existe pas sur le serveur Mac de Razer. Au lieu de chercher à la remplacer ou à faire croire qu'elle existe, on demande au moteur Razer d'ouvrir **notre propre page** et de la rattacher à la fenêtre Synapse.

```mermaid
flowchart TD
    A["Synapse ouvert normalement"] --> B["Moteur AppEngine officiel"]
    C["ChromaX : serveur local sur localhost:3000"] --> D["Second lancement de Razer, qui transmet la demande"]
    D --> B
    B --> E["Page d'accueil ChromaX, chargée par le moteur"]
    E -->|"window.open avec attachToWindow=synapse"| F["Onglet Ornata Chroma dans Synapse"]
```

## Les étapes

1. **Servir la page.** Le service écoute sur `127.0.0.1:3000` uniquement. Il vérifie d'abord la version et la signature du moteur.
2. **Faire entrer la page dans le moteur.** Synapse étant déjà ouvert, un second lancement de l'exécutable officiel transmet la demande au moteur en marche, puis se termine :

   ```sh
   Razer --url-params=apps=jstestrzdevice-tab --application-host=apps-mac.razer.com
   ```

   Le moteur charge alors `http://localhost:3000/`. Le plus souvent, quelques secondes suffisent. Ce lancement peut prendre une minute quand un périphérique audio du Mac ne répond pas : Razer interroge l'audio avant de transmettre la demande.
3. **Demander l'onglet.** Chargée par le moteur, la page peut appeler :

   ```js
   window.open('http://localhost:3000/showcase.html?place=tab', 'chromax_ornata_542',
     'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1');
   ```

4. **Prévoir l'échec.** Si la page ne s'est pas annoncée au serveur en 15 secondes, elle est rouverte dans une fenêtre séparée.

## Pourquoi cela marche

- Le contrôle d'adresse du moteur (`checkURLInApp`) accepte `localhost`.
- `attachToWindow=synapse` désigne la fenêtre à laquelle rattacher la page. C'est l'élément qui transforme une fenêtre de diagnostic en onglet.
- La page reçoit `window.apiElectron`, l'interface du moteur. Elle peut donc trouver le clavier et parler au moteur de réattribution.

## Le code 403 de la fiche 542

Ce n'est pas une interdiction : `apps-mac.razer.com` répond 403 pour **tout** fichier absent, même un nom inventé, alors que `apps.razer.com` répond 404. La fiche Mac n'a donc très probablement jamais été publiée. L'onglet ChromaX n'essaie pas de la remplacer.

## Enregistrer un changement de touche

Deux points sont à respecter, sinon le moteur rejette les données (`invalid hash`) :

- `hash` est le MD5 du contenu en JSON, **clés triées**, sans les champs `hash` et `gamemode`. Pour une liste vide : `de2ccb2014607a84df08306567cd96f0`.
- `localStorageSetItem` répond `1` dès que la demande arrive, même si les données sont ensuite rejetées. Dans le journal `mapping_engine.log` du moteur, `json data applied` confirme le chargement et `json data error` signale un rejet. Seule une vraie frappe prouve l'effet.

## Limites

- Ces options sont internes à Razer et non documentées. Elles sont vérifiées pour la version 4.4.25.194 seulement ; ChromaX refuse les autres.
- Les couleurs, la vitrine et l'onglet partagent le port 3000 : un seul service les réunit, `companion.py`.
- L'onglet doit être redemandé à chaque démarrage du moteur, et quand la fenêtre de Synapse est rouverte. ChromaX le fait seul.

Code et mode d'emploi : [Native/Experiments/Showcase](../Native/Experiments/Showcase/README.md).

## Piège : la mise en veille après 2 minutes

Razer détruit toute fenêtre cachée au bout de 2 minutes, dont la page ouverte par le Helper (`tab … is hibernated` dans son journal `main.log`). Un onglet est concerné aussi dès qu'on passe à un autre. Pour l'éviter, ajouter `canHibernate=0` aux options de `window.open`, et loger ce qui doit durer dans une fenêtre dont le nom finit par `_mw`. Un onglet laissé en arrière-plan peut quand même être mis en veille ; il se recharge au clic.

Autre piège : un seul cadre (iframe) qui ne se charge pas fait remplacer tout l'onglet par « No internet connection ».
