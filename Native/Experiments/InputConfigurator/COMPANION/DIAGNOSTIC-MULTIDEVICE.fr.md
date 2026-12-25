<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
# Diagnostic multi-claviers : raccord expérimental

Extension originale du compagnon de PR 13, base `a9b5958121435327fb888c11a6fe1c50a43fd829`. Les fichiers publiés du compagnon, du GUI et du PORTAGE restent inchangés. Le panneau v1 et le routeur v1 doivent être présents aux empreintes exactes de la recette ; ils ne sont pas recopiés dans ce lot.

L'entrée `candidate(base, router_path, request_wire)` de `multidevice_companion.py` exploite le prévol existant. Elle renvoie uniquement les octets du nouveau renderer, du HTML et le validateur QA dérivé. Le futur empaquetage devra vérifier ces octets : aucune modification de l'empaqueteur macOS ou de l'hôte n'est incluse. `base` est un assemblage PORTAGE jetable possédant le HTML QA initial, pas une installation Synapse. `router_path` est le fichier local original `compatibility_report.py` validé et épinglé. `request_wire` est un tableau JSON de 0 à 64 requêtes déclaratives conformes au routeur, sans secrets. La copie générée incorpore exclusivement les rapports dérivés, pas les requêtes, ni les noms et chemins de référence du registre. Ne jamais injecter un rapport arbitraire dans une page native.

Un seul point de peinture est ajouté après le panneau compagnon existant. La liste ne modifie aucun contrôle ou pont et ne prouve aucune connexion matérielle. La photo déclarative compilée n'est affichée que dans les états de présentation `native` ou `ready` ; ces états désignent toujours le banc fictif, **pas l'admission Synapse**. Toute autre phase purge les lignes ; une défaillance du panneau le masque et ne doit pas toucher la peinture d'origine. La CSP reste fermée au réseau, avec hachage du nouveau script. Aucune requête App Engine, aucun accès clavier, aucun téléchargement automatique et aucune autorité réelle.

## Recette

Après génération du host PORTAGE jetable et du HTML GUI initial comme dans la recette COMPANION :

```sh
python3 -I -B COMPANION/test_multidevice_companion.py "$host" "$router_path"
```

12 tests communs : entrée bornée et strictement parsée, refus des pins modifiés, unicité des modèles, rôles du rapport Python exact sur identifiants synthétiques, delta du DOM et CSP, et recette Node sur DOM doublé (10 états de peinture directs, erreur de pont CLOSED réellement livrée au renderer, comparaison de contrôles et canvas, purge, défaillance du panneau masquée). Aucun rendu navigateur ou WKWebView n'a été qualifié. Ni les requêtes synthétiques ni leur résultat n'attestent un clavier BlackWidow ou Ornata.

La validation exploratoire a reconstruit en mémoire le renderer exact du compagnon et son HTML depuis les sources publiques ; leurs hashes correspondent à PR 13. Elle a exécuté les douze tests de `run_tests` avec Python 3.12.16 et Node 24.24.0 dans le cloud, avec deux graines de hachage distinctes. L'entrée de checkout sur copie réelle et l'assemblage macOS restent à rejouer lorsque disponibles. Empreintes du résultat synthétique généré (non distribué) :

- renderer : `2ba328fb23c4ef0ca905ef2664063da74f9a12fafae87fb3d1103fa4da0d0434`
- HTML : `6e248ce9e6cba1b6a23b203254c91cabda04bef4f63019d476602110977fa884`

Correction V2 : le générateur du compagnon de référence et son module QA imbriqué sont désormais compilés directement depuis les octets vérifiés, sans relire le chemin ni accepter le cache pyc d'un importlib loader. Les trois tests ajoutés simulent une mutation après lecture, une mutation avant exécution et l'interdiction de tout path loader pour les deux sources réelles. Le résultat HTML et JS reste identique. La confiance repose toujours sur les empreintes épinglées et la copie privée ; ces tests ne qualifient pas un scénario réel de course de fichier sur disque.

Les trois fichiers source sont originaux avec en-têtes GPL-3.0-or-later ; la note est originale. Vérification et autorisation de publication de ce lot restent séparées.
