# Ouvrir un onglet ChromaX dans Synapse

**Constaté sur le vrai Mac le 29 décembre 2026**, avec AppEngine Mac 4.4.25.194. Une page écrite par ChromaX s'est ouverte comme un onglet de la fenêtre Synapse officielle, à côté de Macro et Paramètres. Aucun fichier de Razer n'a été modifié.

## L'idée

La fiche Ornata (produit 542) n'existe pas sur le serveur Mac de Razer. Au lieu de chercher à la remplacer ou à faire croire qu'elle existe, on demande au moteur Razer d'ouvrir **notre propre page** et de la rattacher à la fenêtre Synapse.

```mermaid
flowchart TD
    A["Synapse ouvert normalement"] --> B["Moteur AppEngine officiel"]
    C["showcase.py : serveur local sur localhost:3000"] --> D["Second lancement de Razer, qui transmet la demande"]
    D --> B
    B --> E["Page d'accueil ChromaX, chargée par le moteur"]
    E -->|"window.open avec attachToWindow=synapse"| F["Onglet Ornata Chroma dans Synapse"]
```

## Les étapes

1. **Servir la page.** `showcase.py` écoute sur `127.0.0.1:3000` uniquement. Il vérifie d'abord la version et la signature du moteur.
2. **Faire entrer la page dans le moteur.** Synapse étant déjà ouvert, un second lancement de l'exécutable officiel transmet la demande au moteur en marche, puis se termine :

   ```sh
   Razer --url-params=apps=jstestrzdevice-tab --application-host=apps-mac.razer.com
   ```

   Le moteur charge alors `http://localhost:3000/`. Le 29/12, il a fallu 61 secondes. Cette entrée était déjà connue ([même processus](12-meme-processus.md)).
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

## Fausse piste à ne pas reprendre

Le code 403 reçu pour la fiche 542 ressemblait à une interdiction. `apps-mac.razer.com` répond en fait 403 pour **tout** fichier absent, même un nom inventé, alors que `apps.razer.com` répond 404. La fiche Mac n'a donc très probablement jamais été publiée.

## Enregistrer un changement de touche

Le premier essai a été rejeté avec `invalid hash`. Deux points sont à respecter :

- `hash` est le MD5 du contenu en JSON, **clés triées**, sans les champs `hash` et `gamemode`. Pour une liste vide : `de2ccb2014607a84df08306567cd96f0`.
- `localStorageSetItem` répond `1` dès que la demande arrive, même si les données sont ensuite rejetées. Dans le journal `mapping_engine.log` du moteur, `json data applied` confirme le chargement et `json data error` signale un rejet. Seule une vraie frappe prouve l'effet.

**Confirmé par Erwin sur la vraie Ornata le 29/12/2026 :** B et N inversés depuis la vitrine.

## Limites

- Ces options sont internes à Razer et non documentées. Elles sont vérifiées pour la version 4.4.25.194 seulement ; `showcase.py` refuse les autres.
- La vitrine et le Helper des couleurs utilisent tous deux le port 3000. Ils ne fonctionnent pas encore ensemble.
- L'onglet doit être rouvert à chaque démarrage du moteur.
- Le message `ONGLET` du Terminal dit que la page s'est chargée. Son emplacement se vérifie à l'œil.

Code et mode d'emploi : [Native/Experiments/Showcase](../Native/Experiments/Showcase/README.md).

## Piège : la mise en veille après 2 minutes

Razer détruit toute fenêtre cachée au bout de 2 minutes, dont la page ouverte par le Helper (constaté le 29/12/2026 dans `main.log`, `tab jstestrzdevice-tab is hibernated`). Un onglet est concerné aussi dès qu'on passe à un autre. Pour l'éviter, ajouter `canHibernate=0` aux options de `window.open`, et loger ce qui doit durer dans une fenêtre dont le nom finit par `_mw`. Cette protection a été lue dans le code du moteur ; son essai sur le Mac reste à faire.

Autre piège : un seul cadre (iframe) qui ne se charge pas fait remplacer tout l'onglet par « No internet connection ».
