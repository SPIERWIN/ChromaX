# Déclaration 542 seule — expérience SameRuntime

`compat.cjs` ajoute la déclaration **Ornata Chroma, produit 542** à la liste locale de compatibilité Synapse (origine Mac officielle). Ce script ne charge aucun module, ne lance aucune fenêtre, et ne suffit pas à lui seul pour afficher ou piloter le clavier. Il ne modifie aucun fichier signé et n'accède pas aux cookies, clés d'authentification, profils Studio ou profils synchronisés. Il ne parcourt pas les clés LevelDB. L'ouverture de LevelDB peut actualiser son journal interne, même quand aucune valeur n'est modifiée.

**Non livré :** bases synthétiques jetables et une copie de laboratoire de la base officielle invitée testées, jamais le profil original. Ne pas exécuter sur un profil utile à titre d'essai. Le test du comportement complet dans Synapse, le redémarrage, la persistance après actualisation et la synchronisation sont distincts.

## Préparer puis appliquer (uniquement une base de laboratoire)

- Mac Apple Silicon, Node 20 ou ultérieur et AppEngine 4.4.25.194. La version, l'empreinte du lanceur et celle d'`app.asar` doivent correspondre à la version étudiée.
- Quitter complètement Synapse et Chroma. Ne pas les relancer avant la fin. L'outil vérifie que le processus est arrêté et respecte le verrou natif de la base. Si l'accès à la liste des processus est indisponible, il refuse l'opération.
- Fournir le chemin absolu du dossier existant `Default/Local Storage/leveldb` de la base de laboratoire, et un fichier `.json` dans un dossier privé **en dehors** du profil Chromium. Utiliser des chemins réels, sans alias ni symlink.

```sh
npm ci
PROFILE_LAB="/chemin/absolu/vers/le/profil-de-laboratoire"
BACKUP_DIR="/chemin/absolu/vers/un-dossier-prive-separe"
mkdir -p -m 700 "$BACKUP_DIR"
node compat.cjs apply --db "$PROFILE_LAB/Default/Local Storage/leveldb" \
  --backup "$BACKUP_DIR/ornata-542-compat.json" --confirm-data-only
```

L'option `apply` est idempotente. Une déclaration 542 identique qui existe déjà et n'a pas été créée par cet outil n'est pas adoptée. Une identité différente, un doublon ou un format non reconnu provoque un refus. Le journal contient uniquement la valeur précédente de la clé de compatibilité et les métadonnées nécessaires au retour arrière ; ce **n'est pas** une copie de la base, et il ne doit pas être publié.

## Annuler

Quitter Synapse et Chroma, puis utiliser le même dossier LevelDB et le même journal :

```sh
node compat.cjs undo --db "$PROFILE_LAB/Default/Local Storage/leveldb" \
  --backup "$BACKUP_DIR/ornata-542-compat.json" --confirm-data-only
```

Si la liste n'a pas été modifiée depuis, la valeur précédente est rétablie octet pour octet. Si d'autres entrées compatibles ont changé, seule notre entrée exacte 542 est enlevée. Si une identité 542 différente apparaît, ou si le build a changé, ne pas forcer : l'outil refuse et garde le journal. Ce dernier est supprimé après une annulation réussie. En cas d'interruption, conserver le journal ; relancer l'opération ou annuler avec les mêmes chemins.

## Tests

`npm run test:compat` utilise uniquement des bases temporaires et ne démarre pas Razer. Les gardes du build et des processus sont remplacés par des doubles de test ; la validation d'un vrai profil et de la signature reste hors du périmètre du test.

**Jalon laboratoire 23/12 20 h 26 :** exécution réelle du CLI sur une copie APFS de la base LevelDB du profil officiel invité original, AppEngine arrêté. Résultats installed / already-installed / removed / no-backup, journal supprimé après retour arrière. Le profil original n'a jamais été modifié. Aucun test de cette écriture sur un profil authentifié ne doit être inféré.
