<p align="center">
  <img src="docs/media/chromax-header.svg" alt="ChromaX — Redonnez vie à votre Razer" width="100%">
</p>

<p align="center">
  <strong>macOS · Puce Apple · Projet communautaire · Version 1.0.0 (préversion)</strong><br>
  <a href="https://github.com/SPIERWIN/ChromaX/releases"><strong>⬇️ TÉLÉCHARGER</strong></a> &nbsp;·&nbsp;
  <a href="docs/ChromaX-Guide-utilisateur-FR.pdf"><strong>📖 Guide PDF</strong></a> &nbsp;·&nbsp;
  <a href="GUIDE-details.md">Guide pas à pas</a> &nbsp;·&nbsp;
  <a href="#depannage">Dépannage</a> &nbsp;·&nbsp;
  <a href="#contribuer">Contribuer</a>
</p>

## Votre clavier mérite une seconde vie

Le **Razer Ornata Chroma d'origine (RZ03-0204)** n'a jamais été pris en charge sur Mac. ChromaX le fait apparaître dans Razer Chroma Studio et dans Razer Synapse, avec ses couleurs, ses touches, ses macros et ses voyants. Le projet est indépendant de Razer et ne modifie aucun de ses fichiers.

<img src="docs/media/compagnon.png" alt="L'onglet ChromaX dans Synapse : l'Ornata est connectée, ses LED Chroma sont actives" width="100%">

- **Couleurs** — composez vos effets touche par touche dans Chroma Studio.
- **Touches** — réattribuez une touche, un raccourci, un clic, du texte ou une application, avec des profils et une seconde couche Hypershift.
- **Macros** — enregistrez-les directement au clavier avec **Fn + F9**, ou dans l'onglet MACRO de Synapse.
- **Touches Fn et voyants** — son, lecture, luminosité, mode Gaming, pavé numérique et voyants 1, S, M et G.

<a id="installation"></a>
## Installation

**Il vous faut :**

- un Mac avec une puce Apple (M1 ou plus récente) ;
- un Ornata Chroma d'origine **AZERTY**, référence **RZ03-0204** sous le clavier, branché en USB ;
- [Razer Synapse et Razer Chroma pour Mac](https://mysupport.razer.com/app/answers/detail/a_id/15229), avec Synapse ouvert au moins une fois.

### Avec l'installateur

1. Téléchargez **ChromaX-1.0.0.dmg** depuis la [page des versions](https://github.com/SPIERWIN/ChromaX/releases) et ouvrez-le.
2. Double-cliquez sur **Installer ChromaX**. macOS refuse la première ouverture, car le projet n'a pas de compte développeur Apple payant. Fermez le message.
3. Ouvrez **Réglages Système → Confidentialité et sécurité**, descendez jusqu'à « Installer ChromaX » et cliquez sur **Ouvrir quand même**.
4. Cliquez sur **Installer**. Synapse et Chroma sont fermés pendant l'installation : enregistrez votre scène avant.
5. Ouvrez **Synapse en premier**, attendez l'onglet **ChromaX**, puis ouvrez Chroma.

### Avec le Terminal

Cette commande fait la même chose, sans passer par les Réglages Système. Elle vérifie l'empreinte du paquet avant de l'ouvrir :

```sh
/bin/bash -c "$(curl -fsSL https://github.com/SPIERWIN/ChromaX/releases/download/v1.0.0/install.sh)"
```

### Mettre à jour ou retirer

Pour mettre à jour, lancez l'installateur de la nouvelle version : vos réglages sont conservés. Pour retirer ChromaX, rouvrez **Installer ChromaX** et choisissez **Retirer ChromaX**, ou lancez :

```sh
/bin/bash -c "$(curl -fsSL https://github.com/SPIERWIN/ChromaX/releases/download/v1.0.0/install.sh)" chromax uninstall
```

<a id="compatibilite"></a>
## Compatibilité

| Clavier | État |
|---|---|
| Ornata Chroma d'origine, RZ03-0204, AZERTY | ✅ Pris en charge |
| Ornata Chroma d'origine, autres dispositions (QWERTY…) | ❌ Pas encore |
| Ornata V2, V3, V3 X et autres modèles Razer | ❌ À porter, voir [Contribuer](#contribuer) |

> [!IMPORTANT]
> ChromaX 1.0.0 est prévu pour le **moteur Razer 4.4.25.194** (Synapse et Chroma 0.8.11). Avec une autre version, il refuse de démarrer plutôt que de risquer un mauvais réglage : le clavier tape normalement, mais les couleurs et les touches réattribuées attendent une mise à jour de ChromaX. La 1.0.0 est une **préversion** : elle a été essayée sur un seul Mac, sous macOS 27.3.1, et pas encore installée sur un Mac neuf. [Ce qui a été vérifié](VALIDATION.md).

## Premiers pas

1. **L'onglet ChromaX** montre l'état de la connexion. Cinq coches vertes : tout fonctionne.
2. **Les voyants d'état** demandent une autorisation macOS. Cliquez sur **Ouvrir le réglage**, puis activez **ChromaX LED**. Sans elle, tout le reste fonctionne.
3. **Les couleurs** se règlent dans **Chroma → Studio**.
4. **Les touches** se règlent dans **ChromaX → Ouvrir la vitrine**, ou en cliquant sur l'Ornata dans Synapse.

<img src="docs/media/portage.png" alt="La vitrine Portage dans Synapse : le clavier, le mode Gaming et les voyants d'état" width="100%">

<sub>La vitrine Portage. Page et photo du clavier : Razer, adaptées au Mac par ChromaX.</sub>

| Vitrine | Pour quoi faire |
|---|---|
| **Portage** | La page de l'Ornata pour Windows, adaptée au Mac : profils, Hypershift, macros, Turbo, Snap Tap, mode Gaming et voyants. Les réglages sont conservés. |
| **Fait maison** | Une page ChromaX très simple pour changer une touche ou en inverser deux. Le changement disparaît quand on ferme la page. |

### Les raccourcis Fn

| Touches | Action |
|---|---|
| **Fn + F1, F2, F3** | Couper le son, baisser, augmenter |
| **Fn + F5, F6, F7** | Piste précédente, lecture ou pause, piste suivante |
| **Fn + F9** | Enregistrer une macro : Fn + F9, la séquence, Fn + F9, puis la touche qui la jouera |
| **Fn + F10** | Mode Gaming |
| **Fn + F11, F12** | Baisser, augmenter la luminosité |
| **Ver. Num** | Pavé numérique en chiffres ou en flèches |

<a id="depannage"></a>
## Dépannage

| Symptôme | À faire |
|---|---|
| L'onglet ChromaX n'apparaît pas, ou Studio dit « Aucun appareil compatible détecté » | Quittez complètement Synapse et Chroma, puis ouvrez **Synapse en premier**. |
| ChromaX met plus d'une minute à arriver | Un périphérique audio agrégé qui ne répond plus peut bloquer Razer 30 à 60 secondes. Vérifiez-les dans **Configuration audio et MIDI**. |
| Plus rien depuis une mise à jour de Razer | Le moteur a changé de version. Installez la dernière version de ChromaX. |
| Les voyants du haut restent éteints | Lisez l'étape **Voyants d'état** de l'onglet ChromaX. |
| Cmd ne répond plus | Coupez le mode Gaming avec **Fn + F10**. |

D'autres cas sont dans le [guide pas à pas](GUIDE-details.md#depannage). Pour demander de l'aide, [ouvrez un ticket](https://github.com/SPIERWIN/ChromaX/issues) avec votre version de macOS, de Synapse et de ChromaX, sans numéro de série ni journal brut.

## Vie privée

ChromaX n'a ni compte, ni statistiques, ni publicité. Il fonctionne sur votre Mac et n'écoute que sur `127.0.0.1`. Il télécharge seulement deux choses, sur les serveurs publics de Razer : la description du clavier à l'installation, et la page de la vitrine Portage. Pour proposer vos macros Synapse dans la vitrine, il relit leur liste dans les journaux de Synapse, sur votre Mac. Il n'utilise pas votre compte Razer.

---

<a id="contribuer"></a>
# Contribuer

Un autre clavier Razer oublié sur Mac ? Le portage de l'Ornata peut servir de modèle.

<img src="docs/media/portage-briques.png" alt="Les quatre briques d'un portage : manifeste, middleware, vitrine et validation" width="100%">

- [Guide de contribution](CONTRIBUTING.md) : par où commencer
- [Porter un nouveau clavier](Wiki/13-portage-nouveau-produit.md) : le parcours complet
- [Architecture](Wiki/01-architecture.md) : comment ChromaX s'insère dans Synapse
- [Documentation technique](Wiki/README.md) et [registre des claviers](Native/Devices/README.md)

Pour fabriquer l'installateur depuis les sources, sur un Mac avec les outils de développement d'Apple :

```sh
python3 Installer/test_chromax_setup.py
python3 Installer/build.py dist
```

## Licence

ChromaX est distribué sous licence [GPL-3.0 ou ultérieure](LICENSE), avec une [clause de citation](NOTICE.md) : qui réutilise ChromaX doit le citer et partager ses modifications sous la même licence. Le dossier `Bridge` garde sa licence GPL-2.0.

Razer, Ornata, Synapse et Chroma sont des marques de leurs titulaires. ChromaX n'est ni affilié à Razer, ni approuvé par Razer.
