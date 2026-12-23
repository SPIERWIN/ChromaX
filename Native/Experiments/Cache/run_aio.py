#!/usr/bin/env python3
"""Actual AIO import test of a local-only guest capsule. Never imports into official origin."""
from pathlib import Path
import os,sys,json,time,fcntl,signal,subprocess,threading,shutil,mimetypes
os.umask(0o077)
HOME=Path.home()
BASE=Path(__file__).resolve().parent
STABLE=HOME/'Library/Application Support/OrnataChroma'
if BASE!=STABLE/'experiments/cache-trial':raise SystemExit('Installer le banc à son emplacement documenté.')
sys.path.insert(0,str(STABLE))
import runtime as core
import runtime_cache as trial
WORK=BASE/'aio-import-test';CAPSULE=STABLE/'experiments/aio-seed'
SRC=Path('/Applications/Razer/RazerAppEngine/User Data');SRC_PARENT=SRC.parent
DATA=core.DATA;PREF=core.PREF;APP=core.APP
MARKER='ornata-aio-test-marker.txt';VALUE=b'Local-only Ornata 542 AIO test, no account'
ORIGINAL=WORK/'original';TEST=WORK/'probe-profile'
STATE=WORK/'recovery-state.json';PREFSAVE=WORK/'prefs.plist'
def log(s):print(time.strftime('%Y-%m-%d %H:%M:%S'),s,flush=True)
def cleanup():
 if SRC.exists():
  marker=SRC/MARKER
  if not marker.is_file() or marker.is_symlink() or marker.read_bytes()!=VALUE:raise RuntimeError('Source AIO non identifiée ; conserver.')
  if any(x.name not in ('Apps','Default','appSetting.json',MARKER) for x in SRC.iterdir()):raise RuntimeError('Contenu AIO inattendu ; conserver.')
  shutil.rmtree(SRC)
 if SRC_PARENT.is_dir() and not any(SRC_PARENT.iterdir()):SRC_PARENT.rmdir()
def restore():
 if core.procs():raise RuntimeError('Razer actif ; arrêter avant récupération.')
 if not STATE.exists():
  if ORIGINAL.exists():raise RuntimeError('Sauvegarde sans état : conserver les données.')
  print('Aucune récupération en attente.');return
 marker=json.loads(STATE.read_text())
 if ORIGINAL.exists():
  if trial.fingerprint(ORIGINAL)!=marker['profile']:raise RuntimeError('Empreinte sauvegarde incorrecte, conserver.')
  if DATA.exists():
   if TEST.exists():raise RuntimeError('Profil essai existant.')
   DATA.rename(TEST)
  ORIGINAL.rename(DATA)
 if trial.fingerprint(DATA)!=marker['profile']:raise RuntimeError('Empreinte restaurée incorrecte.')
 if not PREFSAVE.is_file() or core.sha(PREFSAVE)!=marker['prefs']:raise RuntimeError('Sauvegarde préférences non vérifiée.')
 subprocess.run(['/usr/bin/defaults','import','com.razer.appengine.app',str(PREFSAVE)],check=True,timeout=10)
 cleanup();PREFSAVE.unlink();STATE.unlink();log('Profil officiel restauré et empreinte vérifiée.')
def close():
 allowed={str(core.EXEC),str(APP/'Contents/CommonDylib/RzEngineMon.app/Contents/MacOS/RzEngineMon')}
 for pid,cmd in core.procs():
  if cmd in allowed:
   try:os.kill(pid,signal.SIGTERM)
   except ProcessLookupError:pass
 if not core.wait_quit():raise RuntimeError('Razer actif ; sauvegarde protégée, restauration différée.')
def stage():
 if not CAPSULE.is_dir() or CAPSULE.is_symlink():raise RuntimeError('Préparer la capsule AIO du mode cache invité.')
 expected={'Apps','Default','appSetting.json','ornata-aio-local-seed.txt'}
 if {f.name for f in CAPSULE.iterdir()}!=expected:raise RuntimeError('Capsule non conforme.')
 if {f.name for f in (CAPSULE/'Default').iterdir()}!={'Local Storage','Service Worker'}:raise RuntimeError('Stockage invité inattendu.')
 if any(f.is_symlink() for f in CAPSULE.rglob('*')):raise RuntimeError('Liens symboliques refusés dans la capsule.')
 config=json.loads((CAPSULE/'appSetting.json').read_text())
 if config!={'defaultLaunchVars':{'applicationHost':'localhost:57759','launchApps':'chroma-app'}}:raise RuntimeError('Origine capsule incorrecte.')
 SRC.mkdir(parents=True,mode=0o700,exist_ok=False);SRC.chmod(0o700)
 (SRC/MARKER).write_bytes(VALUE)
 for name in ('Apps','Default'):shutil.copytree(CAPSULE/name,SRC/name)
 shutil.copy2(CAPSULE/'appSetting.json',SRC/'appSetting.json')
def main():
 lock=(STABLE/'runtime.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
 if '--recover-only' in sys.argv:restore();return
 if '--test-local' not in sys.argv:raise RuntimeError('Indiquer --test-local ou --recover-only.')
 if core.procs():raise RuntimeError('Quitter Razer et les contrôleurs RGB.')
 if any((d/n).exists() for d in (STABLE,BASE) for n in ('original','runtime-state.json')):raise RuntimeError('Récupération existante attendue.')
 if WORK.exists() or SRC_PARENT.exists():raise RuntimeError('Répertoire de test déjà présent ; ne rien écraser.')
 if not DATA.is_dir() or not (DATA/'Apps').is_dir() or not PREF.exists():raise RuntimeError('Profil officiel ou préférences absent.')
 if core.sha(APP/'Contents/Resources/app.asar')!=trial.ASAR_HASH:raise RuntimeError('Version Razer différente.')
 if not (BASE/'cache-only.flag').is_file():raise RuntimeError('Effectuer seed, persist et cache-only avant ce test.')
 script=(BASE/'ornata-aio-test.js').read_text()
 if 'setItem' in script or 'aio-preserved.txt' not in script:raise RuntimeError('Script non lecture seule.')
 # Refuse the method if the stable runtime lacks the recovery guard for AIO.
 if 'aio-import-test/recovery-state.json' not in (STABLE/'runtime.py').read_text():raise RuntimeError('Installer la version du chargeur stable avec garde AIO ; aucun changement.')
 mimetypes.add_type('text/javascript','.mjs')
 files=trial.routes()
 for name in ('index.html','product.mjs','layout.mjs','hid.mjs','fr.json','model.json','manifest.json','register-cache.js','lighting-manifests/DeviceManifest_542_0.json'):
  if trial.PREFIX+name in files:raise RuntimeError('Neuf routes doivent être absentes.')
 WORK.mkdir(mode=0o700)
 try:
  stage()
  fp=trial.fingerprint(DATA)
  shutil.copy2(PREF,PREFSAVE);core.atomic_json(STATE,{'profile':fp,'prefs':core.sha(PREFSAVE)})
  DATA.rename(ORIGINAL);DATA.mkdir(mode=0o700)
  log('Profil original sauvegardé et isolé.')
  with trial.Server(('127.0.0.1',trial.PORT),trial.Handler) as server:
   server.files=files
   threading.Thread(target=server.serve_forever,daemon=True).start()
   subprocess.run(['/usr/bin/open','-g',str(APP),'--args','--url-params=apps=chroma-app','--application-host=localhost:57759'],check=True,timeout=12)
   log('Choisir Continuer en tant qu’invité si demandé. Ne saisir aucun compte.')
   imported=persisted=native=False
   for n in range(150):
    if not imported and (DATA/MARKER).is_file() and (DATA/MARKER).read_bytes()==VALUE:imported=True;log('PASS AIO réel')
    if not persisted and '/background-manager/aio-preserved.txt' in trial.Handler.seen:persisted=True;log('PASS liste 542 présente, sans réécriture')
    if not native and any('runtime-driver-initialized' in z for z in trial.Handler.seen):native=True;log('PASS initialisation native depuis cache')
    if imported and persisted and native:break
    if n>15 and not core.procs():break
    time.sleep(1)
   log(f'Résultat local uniquement: AIO={imported} liste={persisted} pilote={native}')
   if core.procs():close()
   server.shutdown()
 finally:
  if STATE.exists():
   if core.procs():close()
   restore()
  elif SRC.exists():cleanup()
if __name__=='__main__':
 def stop(*_):raise KeyboardInterrupt
 for sig in (signal.SIGINT,signal.SIGTERM,signal.SIGHUP):signal.signal(sig,stop)
 try:main()
 except (Exception,KeyboardInterrupt) as e:log('ARRÊT : '+str(e));sys.exit(1)
