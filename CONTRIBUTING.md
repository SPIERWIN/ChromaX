# Contribuer à ChromaX

Merci de votre aide. Un rapport d'essai, une correction de texte ou un nouveau clavier comptent autant.

## Signaler un problème ou un essai

[Ouvrez un ticket](https://github.com/SPIERWIN/ChromaX/issues) avec votre modèle de clavier, vos versions de macOS, Synapse et ChromaX, ce que vous avez fait et ce que vous avez vu. Retirez les numéros de série, noms de compte, contenus de macros et journaux bruts.

## Proposer un changement

1. Créez une branche, puis une pull request courte sur un seul sujet.
2. Lancez les [tests sans clavier](VALIDATION.md#tests-sans-clavier).
3. Dites ce que vous avez essayé sur un vrai clavier, et ce qui ne l'a pas été.
4. Si l'application change, augmentez `Native/Experiments/Companion/version.json` et complétez [VERSIONS.md](Native/Experiments/Companion/VERSIONS.md).

Votre contribution est distribuée sous la licence de ChromaX, [GPL-3.0 ou ultérieure avec clause de citation](NOTICE.md).

## Porter un autre clavier

1. Lisez [Porter un nouveau clavier](Wiki/13-portage-nouveau-produit.md) et l'[architecture](Wiki/01-architecture.md).
2. Déclarez le modèle comme candidat dans le [registre](Native/Devices/README.md).
3. Écrivez un module à part, sans modifier celui de l'Ornata, avec des tests sans matériel.
4. Remplissez le [modèle de rapport](Native/Devices/templates/REPORT.md) après chaque essai réel.

## Règles

- N'ajoutez aucun fichier de Razer : ni page web, ni bibliothèque, ni image, ni manifeste. Donnez l'adresse publique et l'empreinte. Une capture d'écran de la vitrine Portage est possible dans les guides, avec la mention de Razer.
- N'écrivez jamais dans le micrologiciel d'un clavier, et ne désactivez aucune protection du Mac.
- N'annoncez un modèle compatible qu'après un essai sur le vrai clavier.

## English

Bug reports, test results and new keyboards are welcome, in French or English. Read the [porting walkthrough](Wiki/13-portage-nouveau-produit.md) (French), register the model as a candidate, write a separate module with synthetic tests, then report what you observed on real hardware. Never commit Razer files, serial numbers or raw logs. Contributions are released under GPL-3.0-or-later with the [attribution terms](NOTICE.md).
