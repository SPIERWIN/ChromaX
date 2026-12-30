#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Installs or removes ChromaX for the current user, from the package made by build.py.
Everything stays in the user's own folders. Razer's files, account and profiles are never touched, apart from
one line in Synapse's local list of known keyboards, which « uninstall » takes back."""
from __future__ import annotations
import argparse, hashlib, json, os, platform, plistlib, shutil, signal, subprocess, sys, tempfile, time
from pathlib import Path
HERE = Path(__file__).resolve().parent
SOURCE = HERE/'source'
sys.path[:0] = [str(SOURCE/'Companion'), str(SOURCE/'SameRuntime')]
import install as service, runtime
base = service.base
ENGINE = '/RazerAppEngine/Razer.app/Contents/'
MODEL = 'https://apps-mac.razer.com/synapse/lighting-engine/manifest/DeviceManifest_542_0.json'
RAZER_HELP = 'https://mysupport.razer.com/app/answers/detail/a_id/15229'

class Refusal(RuntimeError):
    """Explained to the user as it is: nothing was changed."""

def say(message): print(message, flush=True)
def version(): return service.version(SOURCE)

def engine_processes():
    listing = subprocess.run(['/bin/ps', '-axo', 'pid=,comm='], capture_output=True, text=True, check=True, timeout=10).stdout
    if not listing.strip(): raise RuntimeError('liste des programmes ouverts indisponible')
    found = [line.split(None, 1) for line in listing.splitlines() if ENGINE in line]
    return [(int(pid), name.strip()) for pid, name in found]

def close_razer(patience=40):
    """Asks Razer to quit, as from its menu. Never forces it."""
    if not engine_processes(): return
    say('Fermeture de Razer Synapse et Chroma…')
    script = ('ObjC.import("AppKit"); const a = $.NSWorkspace.sharedWorkspace.runningApplications;'
              'for (let i = 0; i < a.count; i++) { const x = a.objectAtIndex(i), u = x.bundleURL;'
              'if (!u.isNil() && u.path.js.endsWith("RazerAppEngine/Razer.app")) x.terminate }')
    subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    begin = time.monotonic(); asked = False
    while left := engine_processes():
        waited = time.monotonic() - begin
        if waited > patience: raise Refusal('Razer est encore ouvert. Quittez Synapse et Chroma depuis leur menu, puis relancez l’installateur.')
        if waited > patience/2 and not asked:
            asked = True
            for pid, name in left:
                if name.endswith('/Contents/MacOS/Razer'):
                    try: os.kill(pid, signal.SIGTERM)
                    except ProcessLookupError: pass
        time.sleep(.5)

def engine_version():
    try: return plistlib.loads((runtime.RAZER/'Contents/Info.plist').read_bytes())['CFBundleVersion']
    except (OSError, ValueError, KeyError): return 'inconnue'

def keyboard_connected():
    """Whether the original Ornata Chroma (1532:021E) is plugged in, None when macOS does not say."""
    try: tree = subprocess.run(['/usr/sbin/ioreg', '-p', 'IOUSB', '-l', '-w0'], capture_output=True, text=True, timeout=15, check=True).stdout
    except (OSError, subprocess.SubprocessError): return None
    return '"idProduct" = 542\n' in tree

def check(places, db):
    """Everything that can be known before the first change."""
    if sys.platform != 'darwin' or platform.machine() != 'arm64': raise Refusal('ChromaX demande un Mac avec une puce Apple (M1 ou plus récente).')
    if os.getuid() == 0: raise Refusal('Lancez l’installateur avec votre compte habituel, sans sudo.')
    if not runtime.EXEC.is_file(): raise Refusal('Razer Synapse n’est pas installé. Installez d’abord Synapse et Chroma pour Mac : ' + RAZER_HELP)
    try: runtime.check_engine()
    except RuntimeError as e:
        raise Refusal(f'Cette version du moteur Razer ({engine_version()}) n’est pas encore prise en charge par ChromaX {version()}, prévu pour la 4.4.25.194. '
                      'Rien n’a été installé. Regardez si une version plus récente de ChromaX existe.') from e
    if not (db/'CURRENT').is_file(): raise Refusal('Ouvrez Razer Synapse une première fois, attendez son tableau de bord, puis relancez l’installateur.')
    if any((places.root/n).exists() for n in ('original', 'runtime-state.json')): raise Refusal('Une ancienne restauration du portage local est en attente ; ChromaX ne peut pas être installé par-dessus.')
    if keyboard_connected() is False: say('Note : l’Ornata Chroma d’origine n’est pas branchée. L’installation continue ; branchez-la avant d’ouvrir Synapse.')

def make_folders(places):
    places.root.parent.mkdir(parents=True, exist_ok=True)
    if not places.root.exists(): places.root.mkdir(mode=0o700)
    if not places.plist.parent.exists(): places.plist.parent.mkdir(mode=0o755)

def fetch(url, target, limit=5_000_000):
    """macOS curl, with the certificates of the system. No redirect, no cookie."""
    p = subprocess.run(['/usr/bin/curl', '-q', '--silent', '--fail', '--proto', '=https', '--retry', '2', '--max-time', '60', '--max-filesize', str(limit), '-o', str(target), url], timeout=200)
    if p.returncode: raise Refusal('Le fichier du clavier n’a pas pu être téléchargé chez Razer. Vérifiez la connexion à Internet, puis relancez l’installateur.')

def prepare_module(places, work):
    """The keyboard module of the project, with Razer's public description of the keyboard, downloaded or already here."""
    module = work/'hid542_live'; shutil.copytree(SOURCE/'hid542_live', module)
    for known in (places.directory/'hid542_live/model.json', places.root/'hid542_live/model.json'):
        if known.is_file() and not known.is_symlink() and base.digest(known) == runtime.HASHES['model.json']:
            shutil.copyfile(known, module/'model.json'); return module
    say('Téléchargement de la description du clavier (3 Mo, serveur de Razer)…')
    fetch(MODEL, module/'model.json')
    if base.digest(module/'model.json') != runtime.HASHES['model.json']: raise Refusal('La description du clavier a changé chez Razer. Rien n’a été installé ; signalez-le au projet ChromaX.')
    return module

def place_python(places):
    """Python of the package, one folder per version: an update never pulls it from under the running service."""
    name = (HERE/'python-version.txt').read_text().strip()
    target = places.root/f'Python-{name}'
    if not target.exists():
        work = Path(tempfile.mkdtemp(prefix='.chromax-python-', dir=places.root))
        try: shutil.copytree(HERE/'python', work/'files', symlinks=True); os.rename(work/'files', target)
        finally: shutil.rmtree(work)
    program = target/'bin/ChromaX'
    subprocess.run([str(program), '-c', 'import ctypes, http.server, json, plistlib, ssl'], check=True, timeout=60, env={'PATH': '/usr/bin:/bin'})
    return program

class Declaration:
    """The line « Ornata Chroma » in Synapse's local list, written by compat.cjs with its journal."""
    def __init__(self, places, db): self.places, self.db, self.journal = places, db, places.root/'same-runtime-compat-542.json'
    def run(self, action):
        p = subprocess.run([str(HERE/'node/bin/node'), str(HERE/'compat/compat.cjs'), action, '--db', str(self.db), '--backup', str(self.journal), '--confirm-data-only'],
                           capture_output=True, text=True, timeout=120)
        if p.returncode: raise RuntimeError(p.stderr.strip().splitlines()[-1] if p.stderr.strip() else 'liste de Synapse inaccessible')
        return p.stdout.strip()
    def forget_old_profile(self):
        """After Razer was removed and installed again, the journal speaks of a folder that is gone: set aside, not erased."""
        try: inode = json.loads(self.journal.read_text())['inode']
        except FileNotFoundError: return
        except (ValueError, KeyError, TypeError) as e: raise RuntimeError('journal de compatibilité illisible') from e
        if inode != str(self.db.stat().st_ino): os.rename(self.journal, self.journal.with_name(self.journal.stem + time.strftime('.ancien-%Y%m%d-%H%M%S.json')))
    def apply(self):
        self.forget_old_profile()
        return (lambda: self.run('undo')) if self.run('apply') == 'installed' else None

def install(places, db):
    say(f'ChromaX {version()} : vérifications…')
    check(places, db); close_razer(); make_folders(places); base.private_dir(places.root)
    with tempfile.TemporaryDirectory(prefix='.chromax-setup-', dir=places.root) as work:
        module = prepare_module(places, Path(work))
        say('Installation…')
        service.install(places, SOURCE, python=place_python(places), module=module, lights=HERE/'ChromaX LED.app', declare=Declaration(places, db).apply)
    say('Terminé. Ouvrez Razer Synapse en premier, attendez l’onglet ChromaX (moins d’une minute en général), puis ouvrez Chroma.')

def uninstall(places, db):
    if not places.directory.exists() and not places.plist.exists(): raise Refusal('ChromaX n’est pas installé pour ce compte.')
    close_razer()
    with base.lock_file(places.root/'same-runtime-install.lock'):
        if places.plist.exists() or places.plist.is_symlink(): service.own_plist(places, service.owned(places.directory))
        elif service.loaded(service.LABEL): raise RuntimeError('service ChromaX chargé sans fichier ; redémarrez le Mac, puis recommencez')
        service.unload(service.LABEL)
        with base.lock_file(places.root/'runtime.lock'):
            declaration = Declaration(places, db)
            if declaration.journal.exists() and (db/'CURRENT').is_file():
                say('Retrait de l’Ornata de la liste de Synapse…'); declaration.forget_old_profile(); declaration.run('undo')
            places.plist.unlink(missing_ok=True)
            app = places.root/'ChromaX LED.app'
            if app.exists(): subprocess.run(['/usr/bin/tccutil', 'reset', 'ListenEvent', 'local.chromax.led'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
            # Only what ChromaX created. The rest of the folder, if any, belongs to older trials.
            for folder in (places.directory, app, *places.root.glob('ChromaX.ancien-*'), *places.root.glob('Python-*'), places.root.parent.parent/'Caches/ChromaX'):
                if folder.is_dir() and not folder.is_symlink(): shutil.rmtree(folder)
            places.kept.unlink(missing_ok=True)
    left = {p.name for p in places.root.iterdir()} - {'same-runtime-install.lock', 'runtime.lock', '.DS_Store'}
    if not left: shutil.rmtree(places.root)
    say('ChromaX est retiré. Synapse, Chroma et vos profils restent en place.')
    if left: say('Le dossier « OrnataChroma » garde des fichiers d’anciens essais, que ChromaX n’a pas touchés.')

def status(places):
    if not places.plist.exists(): return 'absent'
    try: service.owned(places.directory); return service.version(places.directory)
    except (OSError, ValueError, KeyError, RuntimeError): return 'inconnu'

def confirm(question):
    """Also works when the script itself comes through a pipe."""
    with open('/dev/tty', 'r+b', buffering=0) as tty:
        tty.write((question + ' [o/N] ').encode()); return tty.readline().decode('utf-8', 'replace').strip().lower() in ('o', 'oui', 'y', 'yes')

def main(argv=None):
    os.umask(0o077)
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('action', choices=('install', 'uninstall', 'status', 'check')); p.add_argument('--yes', action='store_true', help='ne pas demander de confirmation')
    args = p.parse_args(argv); home = Path.home().resolve(); places = service.Places(home); db = base.paths(home)[4]
    if args.action == 'status': return say(status(places))
    if args.action == 'check': check(places, db); return say('Tout est prêt pour ChromaX ' + version() + '.')
    if not args.yes:
        if engine_processes(): say('Razer est ouvert : enregistrez votre scène Chroma, il va être fermé.')
        if not confirm(('Installer ChromaX ' + version() if args.action == 'install' else 'Retirer ChromaX') + ' ?'): return say('Rien n’a été changé.')
    (install if args.action == 'install' else uninstall)(places, db)

if __name__ == '__main__':
    try: main()
    except Refusal as e: print(e, file=sys.stderr); sys.exit(2)
    except Exception as e: print('Échec : ' + str(e), file=sys.stderr); sys.exit(1)
