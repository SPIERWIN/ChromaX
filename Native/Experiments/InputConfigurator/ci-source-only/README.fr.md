# Recette CI : prototype indépendant, source-only

**Ce périmètre ne fournit ni installation RGB ni configurateur natif Synapse.** Il contient seulement des sources originales de géométrie synthétique, de collecte déclarative non vérifiée de mesures et de planification de démonstration. La reconnaissance permanente du 542, son helper et les essais matériels demeurent des chantiers distincts. Aucune commande ci-dessous ne redémarre, ne modifie ni ne consulte Synapse, le système d'affectation, le clavier ou le compte.

## Exécution locale / CI

Python 3 et Node préinstallés, aucune dépendance npm. Node `26.14.0` est la version effectivement essayée ; aucune matrice CI distante n'a encore tourné. Depuis la racine du checkout qui contient ce périmètre :

```sh
python3 Native/Experiments/InputConfigurator/ci-source-only/test_check.py
python3 Native/Experiments/InputConfigurator/ci-source-only/check.py
python3 Native/Experiments/InputConfigurator/ci-source-only/check.py --list
```

La première commande teste l'exclusion avec des sentinelles fictives. La deuxième fixe les entrées à 21 fichiers nommés, via `allowlist.sha256`. Elle refuse les chemins relatifs anormaux, les liens symboliques, les types inattendus, les entrées de plus de 1 Mio, les dérives de hash et les listes incomplètes ou élargies. Elle copie uniquement ces entrées dans un répertoire temporaire privé, qui est supprimé à la fin. Les tests Node travaillent dans ce répertoire sans hériter du HOME, des tokens d'environnement, des options Node ou d'une configuration shell utilisateur. Aucun accès réseau volontaire, ajout de paquet, installation, archive ou publication. Pour la CI distante, utiliser un runner de confiance sans secrets ni accès matériel ; ces contrôles ne sont pas un mécanisme général d'isolation réseau du système.

La recette vérifie :
- 30 tests du format géométrique synthétique ; export JSON et SVG deux fois et SHA-256 attendus ;
- 36 tests du gabarit de mesures, validation et normalisation uniquement sur le brouillon synthétique fourni ; gabarit, validation et normalisation reproduits deux fois et SHA-256 attendus ;
- 20 tests logiques de planification ; génération HTML deux fois, SHA-256 de sortie et 10 empreintes du composant ; faux DOM, politique CSP fermée, bouton « Appliquer » inactif ;
- 7 tests de staging avec fixtures inventées : rejet des hashes modifiés, des pins ajoutés, des liens symboliques et chemins parents, de l'absence de source, exclusion des fichiers privés/constructeur.

Le HTML autonome original est généré dans le répertoire temporaire : il n'est pas copié d'un fichier construit du WIP, ni ouvert dans un navigateur. Son test vérifie les interactions simulées, pas l'intégration dans Razer ni le remapping physique.

## Règle Git / publication

`--list` propose une **liste exacte de 27 chemins** (21 entrées de test et 6 fichiers de recette) ; c'est un inventaire de candidature à la revue, pas une autorisation de publier. Pas de `git add .`, de copie récursive de l'arborescence WIP, d'archive générale, de push ou de workflow activé automatiquement. Une modification légitime nécessite la revue du diff, des droits et des nouvelles empreintes ; ne pas recalculer les pins simplement pour masquer une dérive.

Tout ce qui ne figure pas dans `--list` est exclu de ce sous-ensemble, notamment :
- **Bridge** entier, ses dépendances et ressources dérivées ; `Native/hid542_live/`, `Native/bootstrap/`, l'installation active et leurs fichiers générés (`fr.json`, `model.json`, pin files, etc.) ;
- ressources officielles et extraits code/UI, manifestes, cartes géométriques dérivées du constructeur, caches et visuels non revus ; documentation globale et résultats de diagnostic hors périmètre ;
- profils, séries, identifiants, captures, dossiers de compte, journaux, fichiers de préférences, clés, exports, archives antérieures, brouillons de mesures réels ou inattendus, `.git`, `.DS_Store`, `node_modules`, compilés ;
- `Configurator-fixture.html` déjà présent dans le WIP et tout résultat généré (JSON/SVG) : reproductible en local, donc exclusion par défaut de ce périmètre source-only.

Le `NOTICE-source-only.md` concerne uniquement les fichiers originaux candidats ; il ne remplace pas les notices d'une redistribution plus large. Relire le contenu et la provenance, vérifier que les docs ne divulguent pas d'identifiants, puis demander l'autorisation de publier. Les liens depuis les READMEs d'origine vers des documents WIP hors périmètre pourront être remplacés par des références publiques explicitement revues dans une future révision. Aucun paquet installable 542 n'est revendiqué par cette recette.

`workflow.yml.example` est un **brouillon inactif**, pas un fichier `.github/workflows` ; les deux SHAs d'actions officielles restent à établir avant activation. Le runner distant n'est pas testé ; activer uniquement après validation du véritable dépôt, de la branche et de la revue Git. Ne pas utiliser `pull_request_target`, secrets, permissions d'écriture ou uploads d'artefacts.
