# Préparation des ressources publiques (build vérifié 2026-12-23)
Ce dossier ne redistribue aucune ressource propriétaire Razer, aucun manifeste matériel brut ni aucune bibliothèque native. Le manifeste resources.json épingle 1032 URLs publiques HTTPS, tailles et SHA-256, et deux insertions ciblées, dont le résultat est épinglé. Une copie locale de votre version installée de Razer est nécessaire à tout usage ultérieur : ce bootstrap n'installe, ne modifie et ne lance pas Razer.
Depuis Native :
```sh
python3 bootstrap/install.py /chemin/nouveau/dossier
node /chemin/nouveau/dossier/hid542_live/verify.mjs
```
Le dossier cible doit être nouveau. Les fichiers sont téléchargés sans redirection ; toute différence de taille ou SHA, tout échec HTTP, arrête et nettoie la préparation. Un changement de version chez le fournisseur nécessite une nouvelle vérification indépendante, pas un contournement du hash.
Pour une reconstruction hors ligne à partir des ressources locales du banc :
```sh
python3 bootstrap/install.py /chemin/nouveau/dossier --fixture /chemin/reprise
```
Vérification réelle sur le banc : reconstruction de 1032 ressources épinglées, 49 340 393 octets avant patch, diff récursif identique à public/, modèles 542 dupliqués à partir du fichier officiel vérifié. Les tests Node sont hors ligne, sans appels HID. La carte FR dérivée conserve les coordonnées et sept correspondances observées au diagnostic USB. Le script local-installed-resources.js ne contient que les descripteurs des bibliothèques authentiques d'une installation compatible (RzLightingEngineApi 4.0.56, lighting_driver 1.9.11, RzAudioCapture 1.0.1, RzSystemCommon et RzSystemService 1.0.8, ChromaStudioNative 0.0.4). Aucune de ces bibliothèques n'est livrée. Une installation/version différente doit être validée avant lancement.
Aucune inscription au catalogue officiel, aucune promesse de support constructeur, aucune modification persistante de l'app officielle : le catalogue adapté et les deux modifications sont exclusivement locaux. Le bootstrap n'exécute pas le module matériel ; les tests ne valident pas la compatibilité des versions futures.
