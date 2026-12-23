# Guide de contribution — porter un nouveau périphérique Razer sur Mac

**Ce document est le point d'entrée de tout nouveau contributeur.** Il décrit une démarche de développement et de validation, pas une liste de périphériques automatiquement compatibles. Le seul adaptateur matériel éprouvé est l'Ornata Chroma original, produit 542 (USB 1532:021E), dans le build AppEngine étudié. Une contribution peut simplement documenter un échec utile.

1. Lire [README](README.md), [les conditions de provenance](NOTICE.md) et [le guide pas à pas](Wiki/13-portage-nouveau-produit.md).
2. Déclarer le modèle comme candidat dans le [registre](Native/Devices/README.md).
3. Relever les sources publiques, identifier le périphérique et définir le périmètre de l'adaptateur sans réutiliser les fichiers propriétaires.
4. Construire un module indépendant, avec fixtures synthétiques et règles de refus ; aucune activation automatique.
5. Suivre la [progression des validations](Wiki/13-portage-nouveau-produit.md#7-validation-par-paliers), renseigner le [rapport modèle](Native/Devices/templates/REPORT.md), documenter les limites et soumettre une proposition de changement.

## Gestion des contributions

- Travailler dans une branche dédiée, par exemple `feat/device-1234-candidate` ; des commits séparés pour la fiche, l'adaptateur, les tests et la documentation sont préférables.
- Ne pas modifier le 542 pour faire fonctionner un autre produit ; aucun changement de PID d'un périphérique réel ou d'une fiche existante.
- Un résultat candidat ne doit pas être inscrit dans le menu matériel, le helper, la liste des modules actifs, ni annoncé compatible.
- Ne fournir que code original ou dûment licencié, métadonnées publiques, preuves synthétiques, descriptions factuelles, références et empreintes. Pas de fichiers web/dylib Razer ni profil, secret, numéro de série, données de session, événement de frappe brut.
- Aucun script de contributeur n'est exécuté automatiquement. Relecture humaine et tests isolés avant tout accès HID ou environnement connecté.
- Les mises à jour de la version cible et la synchronisation cloud nécessitent leurs propres tests. Ne jamais présenter l'absence de preuve comme une réussite.
- Le projet n'est pas officiel. Aucune licence générale du code original ni publication n'est décidée à cette date : voir [NOTICE](NOTICE.md). L'autorisation de publier une contribution n'est pas donnée par ce ZIP.

## English contributor orientation

See [porting walkthrough (FR)](Wiki/13-portage-nouveau-produit.md) and [evidence template](Native/Devices/templates/REPORT.md). Start with a candidate registry entry; use public references, independently identify USB HID and LED geometry, build a model-specific adapter rather than renaming 542. Do not copy vendor middleware or override identity/security protections. Test synthetic protocol frames first, then a single real device on an isolated environment; preserve the user's profiles and use explicit permissions for input events. Record the observed results separately for local lighting, official Studio, reconnect/relaunch, offline, connected account, reboot and synchronization. Only Ornata 542 has hardware evidence in this release; the registry does not enable devices. Review and licensing remain mandatory before public distribution.
