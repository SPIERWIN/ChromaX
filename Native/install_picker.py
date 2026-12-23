#!/usr/bin/env python3
"""Menu multi-mode. No official-profile patch or native binary modification."""
from pathlib import Path
import argparse, sys, os, subprocess, hashlib, json, shutil, tempfile, urllib.request, plistlib
ROOT=Path(__file__).resolve().parent
HOME=Path.home()
DEST=HOME/'Library/Application Support/OrnataChroma'
MOD=HOME/'Library/Application Support/OrnataChromaModules'
BRIDGE=HOME/'Library/Application Support/OrnataChromaBridge'
LABEL='local.ornata.chroma'
APP=HOME/'Library/Razer/RazerAppEngine/Razer.app'
PROFILE=HOME/'Library/Application Support/Razer/RazerAppEngine/User Data'
LAUNCH=HOME/'Library/LaunchAgents'/f'{LABEL}.plist'
WRAPPER=HOME/'Applications/Chroma Ornata.app'
MODEL='synapse/lighting-engine/manifest/DeviceManifest_542_0.json'
MODEL_HASH='774c380d0edf4e11106f42e9032ef4932853d1c22d3705b47b01f7d40db75104'
CHOICES={
'1':('Mode local natif','VALIDÉ','Prépare les ressources, installe le lanceur local invité. Démarrage choisi séparément.'),
'2':('Ressources seules','VALIDÉ HORS LIGNE','Télécharge et vérifie la banque publique + module, aucun lanceur ni démarrage.'),
'3':('Module 542 seul','PRÉPARATION','Exporte le module, mapping FR et manifeste vérifié dans un dossier séparé ; aucune inscription Razer.'),
'4':('Bridge : sources et compilation','COMPILATION VALIDÉE','Copie et compile les helpers, installe ws épinglé, ne lance pas le Bridge.'),
'5':('Cache local AIO — préparer','EXPÉRIMENTAL VALIDÉ EN LOCAL','Installe les scripts du banc cache, sans démarrer Razer.'),
'6':('AIO — paquet de préinstallation','EXPÉRIMENTAL VALIDÉ EN LOCAL','Prépare une capsule invitée locale sans cookies ni IndexedDB, dans un dossier privé ; ne touche pas à /Applications ni au profil officiel.'),
'7':('Greffe directe / brute officielle','DIAGNOSTIC SEUL','Vérifie les préconditions. Aucune injection dans le cache officiel, profil ou binaire ; fonctionnalité non livrée.'),
'8':('Bibliothèques natives — vérifier','LECTURE SEULE','Vérifie les bibliothèques officielles installées et le build exact (elles ne sont pas redistribuées).'),
'9':('Démarrage local / autodémarrage','OPTIONNEL','Activer et démarrer le service local invité déjà installé ; Razer officiel doit être fermé.'),
'10':('Suspendre le démarrage local','RÉVERSIBLE','Désactive uniquement le LaunchAgent local, sans supprimer les profils. Quitter Razer d’abord.'),
'11':('Test hors ligne / retour au réseau','GUIDE','Explique la procédure à suivre, aucun changement réseau automatique.'),
'12':('Cache local : 1/seed','EXPÉRIMENTAL','Lance le banc invité et prépare une unique entrée 542.'),
'13':('Cache local : 2/persist','EXPÉRIMENTAL','Relance l’invité sans écrire la liste, test de persistance.'),
'14':('Cache local : 3/cache-only','EXPÉRIMENTAL','Relance de lecture seule avec neuf routes retirées.'),
'15':('Cache local : récupération','RÉVERSIBLE','Restaure le profil original si une session de test a été interrompue.'),
'16':('AIO local : import réel de test','EXPÉRIMENTAL','Importe une capsule locale invitée dans un profil neuf temporaire puis restaure le profil officiel.'),
'17':('AIO local : récupération','RÉVERSIBLE','Restaure le profil officiel si le test AIO a été interrompu.'),
'18':('Session locale : lancement ponctuel','OPTIONNEL','Lance le portage invité une seule fois sans activer le démarrage automatique.'),
'19':('Mise à jour des scripts locaux','RÉVERSIBLE','Met à jour les scripts de notre lanceur à partir d’une version connue, sauvegarde de l’ancien fichier ; aucun profil ou fichier officiel modifié.'),
'20':('Même AppEngine officiel — vérifier','RC 1.3.0 / LECTURE SEULE','Vérifie versions, signature et ressources du helper ; ne démarre rien.'),
'21':('Même AppEngine officiel — installer le helper','RC 1.3.0 / EXPLICITE','Option expérimentale : préparer, déclarer 542 et/ou activer le helper. Le lanceur officiel reste inchangé.'),
'22':('Même AppEngine officiel — désactiver','RC 1.3.0 / RÉVERSIBLE','Désactive le helper ; option d’annulation limitée à sa déclaration 542.'),
'0':('Quitter','','Aucune action.')}
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def confirm(q):return input(q+' [o/N] ').strip().lower() in ('o','oui','y','yes')
def require_darwin():
 if sys.platform!='darwin' or sys.version_info<(3,11):raise RuntimeError('macOS et Python 3.11+ requis')
def check_closed():
 listing=subprocess.check_output(['/bin/ps','-axo','comm='],text=True)
 if any(z.strip().startswith(str(APP)+'/Contents/') for z in listing.splitlines()):raise RuntimeError('Quittez Razer entièrement avant de poursuivre')
 if (DEST/'experiments/cache-trial/aio-import-test/recovery-state.json').exists():raise RuntimeError('Récupération AIO attendue ; option 17')
 for d in (DEST,DEST/'experiments/cache-trial'):
  for x in ('original','runtime-state.json'):
   if (d/x).exists():raise RuntimeError('Restauration attendue, consulter le guide ; aucun changement')
def check_native():
 require_darwin()
 run(sys.executable,ROOT/'setup_launch.py','--check')
def check_bank(bank):
 p=bank/'public'
 expected=json.loads((bank/'assets-integrity.json').read_text())
 if len(expected)!=1033:raise RuntimeError('Banque incomplète')
 files={str(f.relative_to(p)):f for f in p.rglob('*') if f.is_file() and not f.is_symlink()}
 if set(files)!=set(expected) or any(sha(f)!=expected[k] for k,f in files.items()):raise RuntimeError('Banque locale non vérifiée, ne pas écraser')
def resources():
 check_native();check_closed()
 if DEST.exists():
  check_bank(DEST);print('Banque déjà présente et vérifiée ; aucun remplacement.');return
 if not confirm('Télécharger les 1 032 ressources publiques épinglées (~50 Mo), sans lancer Razer ?'):return
 run(sys.executable,ROOT/'bootstrap/install.py',DEST)
 shutil.copy2(ROOT/'runtime.py',DEST/'runtime.py')
 print('Ressources prêtes :',DEST)
def install_local():
 resources()
 if not DEST.is_dir():return
 check_bank(DEST)
 if not (DEST/'runtime.py').is_file():raise RuntimeError('runtime.py manquant')
 if LAUNCH.exists() or WRAPPER.exists():
  if not (LAUNCH.is_file() and WRAPPER.is_dir()):raise RuntimeError('Lanceur partiellement installé : ne pas écraser')
  print('Lanceur déjà présent ; aucun changement. Option 9 pour le démarrage local.');return
 if confirm('Créer le lanceur Chroma Ornata et son service utilisateur ? Ils ne seront pas démarrés maintenant.'):
  run(sys.executable,ROOT/'setup_launch.py','--destination',DEST)
  # Fresh launcher is opt-in. Disable registration until option 9.
  run('/bin/launchctl','disable',f'gui/{os.getuid()}/{LABEL}')
def stage_new(dest,build):
 if dest.exists() or dest.is_symlink():raise RuntimeError('Dossier cible existe déjà : aucun écrasement')
 dest.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='.ornata-stage-',dir=dest.parent) as tmp:
  staging=Path(tmp)/'files';staging.mkdir(mode=0o700)
  build(staging)
  if dest.exists():raise RuntimeError('Destination est apparue, arrêt')
  staging.rename(dest)
 print('Préparé :',dest)
def module_only():
 require_darwin()
 if not confirm('Préparer les sources du module 542 avec le modèle officiel vérifié, sans l’exécuter ?'):return
 def build(target):
  for name in ('hid542_live','dev542'):shutil.copytree(ROOT/name,target/name)
  model=DEST/'public'/MODEL
  if model.is_file() and sha(model)==MODEL_HASH:data=model.read_bytes()
  else:
   class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k):return None
   with urllib.request.build_opener(NoRedirect()).open('https://apps-mac.razer.com/'+MODEL,timeout=20) as r:data=r.read(2_000_001)
   if hashlib.sha256(data).hexdigest()!=MODEL_HASH:raise RuntimeError('Manifeste non conforme')
  for name in ('hid542_live','dev542'):(target/name/'model.json').write_bytes(data)
 stage_new(MOD,build)
def bridge():
 require_darwin()
 if not confirm('Copier les sources Bridge, télécharger ws 8.21.3 et compiler, sans le lancer ?'):return
 def build(stage):
  shutil.copytree(ROOT.parent/'Bridge',stage,dirs_exist_ok=True)
  run('npm','install','--ignore-scripts','--no-audit','--no-fund',cwd=stage)
  run('/bin/sh',stage/'build.sh',cwd=stage)
 stage_new(BRIDGE,build)
def prepare_cache():
 require_darwin();check_closed();check_bank(DEST)
 target=DEST/'experiments/cache-trial'
 if not confirm('Préparer le banc isolé de cache sur localhost:57759, sans ouvrir Razer ?'):return
 def build(stage):
  for name in ('runtime_cache.py','seed-original.js','read-only.js','register-cache.js','sw.js','run-cache.command','test_cache_routes.py','run_aio.py'):
   shutil.copy2(ROOT/'Experiments/Cache'/name,stage/name)
 stage_new(target,build)
 print('Lisez Wiki/03-cache.md avant seed / persist / cache-only.')
def prepare_aio():
 require_darwin();check_closed()
 source=DEST/'experiments/cache-trial/studio-guest'
 if not source.is_dir() or source.is_symlink():raise RuntimeError('Exécuter le banc cache auparavant, en mode invité uniquement, puis quitter Razer')
 config=json.loads((source/'appSetting.json').read_text()).get('defaultLaunchVars',{})
 if config.get('applicationHost')!='localhost:57759':raise RuntimeError('Origine du profil invité incorrecte')
 if not confirm('Le profil cache est-il uniquement invité et sans connexion Razer ID personnelle ?'):return
 target=DEST/'experiments/aio-seed'
 def build(stage):
  for rel in ('Apps','Default/Local Storage','Default/Service Worker'):
   f=source/rel
   if not f.is_dir() or f.is_symlink() or any(q.is_symlink() for q in f.rglob('*')):raise RuntimeError('Dossier invité absent ou lien inattendu')
   (stage/rel).parent.mkdir(parents=True,exist_ok=True)
   shutil.copytree(f,stage/rel)
  (stage/'appSetting.json').write_text(json.dumps({'defaultLaunchVars':{'applicationHost':'localhost:57759','launchApps':'chroma-app'}}))
  (stage/'ornata-aio-local-seed.txt').write_text('Experimental local guest seed; not an official module or account profile.\n')
 stage_new(target,build)
 print('Capsule privée uniquement. Ne pas copier dans un profil connecté ; voir Wiki/07-preinstallation-aio.md.')
def direct_diagnostic():
 require_darwin();check_native()
 source=Path('/Applications/Razer/RazerAppEngine/User Data')
 print('Source AIO préinstallation :', 'présente' if source.exists() else 'absente')
 print('User Data/Apps:', 'présent — import AIO ignoré' if (PROFILE/'Apps').is_dir() else 'absent — condition de première installation')
 print('Greffe brute dans l’origine officielle non livrée : MW et SW ont répondu HTTP 403. Une voie locale dans le même AppEngine est distincte (options 20–22). Aucun changement effectué.')
def start_local():
 require_darwin();check_closed();check_bank(DEST)
 if not LAUNCH.is_file() or not WRAPPER.is_dir():raise RuntimeError('Installez le lanceur (option 1)')
 if not confirm('Activer le démarrage automatique du mode local INVITÉ et le lancer maintenant ? Ce n’est pas Synapse officiel connecté.'):return
 domain=f'gui/{os.getuid()}';job=f'{domain}/{LABEL}'
 run('/bin/launchctl','enable',job)
 if subprocess.run(['/bin/launchctl','print',job],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:
  run('/bin/launchctl','bootstrap',domain,LAUNCH)
 else:run('/bin/launchctl','kickstart',job)
def stop_local():
 require_darwin();check_closed()
 if not confirm('Suspendre le démarrage automatique du mode local ? Aucun profil ne sera supprimé.'):return
 job=f'gui/{os.getuid()}/{LABEL}'
 if not subprocess.run(['/bin/launchctl','print',job],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:run('/bin/launchctl','bootout',job)
 run('/bin/launchctl','disable',job)
 print('Configuration conservée. Le lancement Razer habituel utilise son origine officielle.')
def offline():
 print('''Mode local : préparer banque et profils en ligne ; quitter Razer ; couper le réseau manuellement ; lancer Chroma Ornata ; vérifier le 542 et les effets. Réactiver le réseau sans changer d’origine ; ouvrir le compte officiel dans cette session locale n’est pas validé.
Mode officiel : suspendre le service local, couper le réseau, redémarrer si souhaité, ouvrir Synapse officiel, vérifier compte et profils, puis reconnecter. La reconnaissance du 542 n’est pas acquise ; ne pas choisir d’écrasement de synchro.''')
def cache_phase(phase):
 require_darwin()
 target=DEST/'experiments/cache-trial'
 if not (target/'run-cache.command').is_file():raise RuntimeError('Préparez le banc avec l’option 5')
 if not confirm('Exécuter le banc isolé '+phase+' ? Quittez Chroma/Bridge et ne vous connectez pas au compte Razer dans ce test.'):return
 run('/bin/zsh',target/'run-cache.command',phase)
def aio_phase(phase):
 require_darwin()
 target=DEST/'experiments/cache-trial'
 if not (target/'run_aio.py').is_file():raise RuntimeError('Préparer le banc avec l’option 5 de cette version.')
 if phase=='--test-local' and not confirm('Importer par AIO un profil invité local dans un profil neuf temporaire, puis restaurer le profil officiel ? Quittez tous les contrôleurs RGB. Aucun compte Razer à saisir.'):return
 run(sys.executable,target/'run_aio.py',phase)
def local_once():
 require_darwin();check_closed();check_bank(DEST)
 if not confirm('Lancer maintenant une session locale INVITÉE sans activer le démarrage automatique ?'):return
 run(sys.executable,DEST/'runtime.py')
def upgrade_runtime():
 require_darwin();check_closed();check_bank(DEST)
 file=DEST/'runtime.py';source=ROOT/'runtime.py'
 if not file.is_file() or file.is_symlink():raise RuntimeError('Runtime local absent ou lien inattendu.')
 old=sha(file);new=sha(source)
 if old==new:print('Runtime déjà à jour.');return
 if old not in {'adaa5b0785737e29aa47538c6da08ec32105a22280dedbea9424c097372d50db','d843b29141dd695509a278e0c286ca3455cc38e6a27606617f956ae01a00eddb'}:raise RuntimeError('Version locale inconnue : refuser le remplacement.')
 if not confirm('Mettre à jour uniquement notre runtime local, avec sauvegarde de l’ancienne version ? Aucun lancement.'):return
 backup=DEST/('runtime.py.backup-'+old[:12])
 if not backup.exists():shutil.copy2(file,backup)
 elif sha(backup)!=old:raise RuntimeError('Sauvegarde préexistante non conforme.')
 temp=DEST/'runtime.py.new'
 if temp.exists():raise RuntimeError('Fichier temporaire préexistant.')
 shutil.copy2(source,temp)
 if sha(temp)!=new:raise RuntimeError('Copie non conforme.')
 os.replace(temp,file)
 print('Script local mis à jour. Sauvegarde :',backup)
SAME=ROOT/'Experiments/SameRuntime'
def same_check():
 require_darwin()
 run(sys.executable,SAME/'runtime.py','--check')
def same_install():
 require_darwin();check_closed()
 print('Cette voie RC utilise le module local dans le même AppEngine officiel ; aucune seconde session. L’autodémarrage et le redémarrage intégral restent à valider.')
 print('Préparez les ressources publiques par l’option 2 si nécessaire. Lisez Native/Experiments/SameRuntime/INSTALL.md.')
 args=['install']
 if confirm('Ajouter uniquement la déclaration 542 au profil courant, après fermeture complète de Razer ?'):
  args.append('--apply-compat')
  if confirm('Activer le helper utilisateur au démarrage (optionnel ; il ne lance jamais Synapse seul) ?'):
   args.append('--enable')
   if confirm('Ouvrir Chroma après la disponibilité vérifiée ?'):args.append('--open-chroma-after-ready')
 run(sys.executable,SAME/'install_helper.py',*args,'--dry-run')
 if confirm('Appliquer exactement ce plan ?'):
  run(sys.executable,SAME/'install_helper.py',*args,'--confirm')
def same_disable():
 require_darwin()
 args=['disable']
 if confirm('Annuler aussi la déclaration 542 ajoutée par ce helper (Razer doit être fermé) ?'):
  args.append('--undo-compat')
 run(sys.executable,SAME/'install_helper.py',*args,'--dry-run')
 if confirm('Appliquer exactement ce plan ?'):run(sys.executable,SAME/'install_helper.py',*args,'--confirm')
ACTIONS={'1':install_local,'2':resources,'3':module_only,'4':bridge,'5':prepare_cache,'6':prepare_aio,'7':direct_diagnostic,'8':check_native,'9':start_local,'10':stop_local,'11':offline,'12':lambda:cache_phase('seed'),'13':lambda:cache_phase('persist'),'14':lambda:cache_phase('cache-only'),'15':lambda:cache_phase('recover'),'16':lambda:aio_phase('--test-local'),'17':lambda:aio_phase('--recover-only'),'18':local_once,'19':upgrade_runtime,'20':same_check,'21':same_install,'22':same_disable}
def listing():
 for i,(name,status,info) in CHOICES.items():print(f'{i:>2}. {name} [{status}]\n    {info}')
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--list',action='store_true');ap.add_argument('--plan',choices=CHOICES);ap.add_argument('--mode',choices=CHOICES)
 a=ap.parse_args()
 if a.list:listing();return
 if a.plan:print(' | '.join(CHOICES[a.plan]));return
 if not a.mode:listing()
 mode=a.mode or input('Choisir une action : ').strip()
 if mode=='0':return
 if mode not in ACTIONS:raise RuntimeError('Choix inconnu')
 ACTIONS[mode]()
if __name__=='__main__':
 try:main()
 except (Exception,KeyboardInterrupt) as e:print('ARRÊT :',e,file=sys.stderr);sys.exit(1)
