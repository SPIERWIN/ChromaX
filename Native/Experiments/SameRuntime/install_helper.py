#!/usr/bin/env python3
"""Explicit, reversible staging and optional per-user launchd agent for SameRuntime."""
from __future__ import annotations
import argparse, contextlib, fcntl, hashlib, json, os, plistlib, shutil, stat, subprocess, sys, tempfile, time
from pathlib import Path

LABEL = 'local.ornata.same-runtime'
SOURCE = Path(__file__).resolve().parent
ITEMS = ('runtime.py', 'landing.html', 'landing.mjs', 'compat.cjs', 'package.json', 'package-lock.json')
MARKER = 'installed.json'

def abort(message): raise RuntimeError(message)
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def regular(p):
    if p.is_symlink() or not p.is_file(): abort('Fichier absent ou redirigé : ' + str(p))
    if p.stat().st_uid != os.getuid(): abort('Fichier hors propriété : ' + str(p))

def private_dir(p):
    if p.is_symlink() or not p.is_dir() or p.resolve() != p or p.stat().st_uid != os.getuid() or p.stat().st_mode & 0o077:
        abort('Dossier privé, réel et existant requis : ' + str(p))

def launch_dir(p):
    if p.is_symlink() or p.resolve() != p or not p.is_dir() or p.stat().st_uid != os.getuid() or p.stat().st_mode & 0o022:
        abort('Dossier LaunchAgents non sûr : ' + str(p))

def paths(home):
    root = home/'Library/Application Support/OrnataChroma'
    return root, root/'SameRuntime', root/'same-runtime-compat-542.json', home/'Library/LaunchAgents'/f'{LABEL}.plist', home/'Library/Application Support/Razer/RazerAppEngine/User Data/Default/Local Storage/leveldb'

def plist_bytes(directory, python, open_chroma):
    args = [str(python), str(directory/'runtime.py'), '--watch']
    if open_chroma: args.append('--open-chroma-after-ready')
    return plistlib.dumps({
        'Label': LABEL, 'ProgramArguments': args, 'RunAtLoad': True,
        'KeepAlive': False, 'ProcessType': 'Background',
        'StandardOutPath': str(directory/'helper.log'),
        'StandardErrorPath': str(directory/'helper.log'),
        'WorkingDirectory': str(directory),
    }, sort_keys=True)

def cmd(args, cwd=None, capture=False, timeout=300):
    return subprocess.run([str(x) for x in args], cwd=cwd, check=True, timeout=timeout,
        stdout=subprocess.PIPE if capture else None, text=True).stdout

SYSTEM_PYTHON = Path('/usr/bin/python3')
def service_python():
    """Interpreter for the agent: the macOS one, whose path survives updates.

    sys.executable is often a versioned Homebrew path that the next update removes.
    Without the developer tools, /usr/bin/python3 only opens an install dialog.
    """
    try:
        subprocess.run(['/usr/bin/xcode-select','-p'],check=True,capture_output=True,timeout=10)
        subprocess.run([str(SYSTEM_PYTHON),'-c','import sys; sys.exit(sys.version_info<(3,9))'],check=True,capture_output=True,timeout=30)
        if not SYSTEM_PYTHON.is_symlink(): return SYSTEM_PYTHON
    except (OSError,subprocess.SubprocessError): pass
    fallback = Path(sys.executable).resolve()
    print(f'Attention : service lié à {fallback} ; une mise à jour de Python pourra exiger une réinstallation.',file=sys.stderr)
    return fallback

def owned_stage(directory, source=None, interpreters=('python','node')):
    private_dir(directory)
    marker = directory/MARKER
    regular(marker)
    if marker.stat().st_mode & 0o077: abort('Marqueur non privé')
    record = json.loads(marker.read_text())
    if not isinstance(record, dict) or set(record)!={'schema','files','python','node'} or record['schema']!=1 or set(record['files'])!=set(ITEMS):
        abort('Répertoire inconnu : aucun remplacement effectué.')
    for name in ITEMS:
        regular(directory/name)
        if digest(directory/name)!=record['files'][name]: abort('Installation modifiée : '+name)
        if source is not None and digest(source/name)!=record['files'][name]: abort('Autre version installée : désactivez-la avant mise à niveau manuelle.')
    deps=directory/'node_modules'
    if deps.is_symlink() or not deps.is_dir() or deps.stat().st_uid!=os.getuid():
        abort('Dépendances absentes ou redirigées.')
    journal=directory/'helper.log'
    if journal.exists() or journal.is_symlink():
        regular(journal)
        if journal.stat().st_mode & 0o077: abort('Journal helper non privé.')
    for name in interpreters:
        executable=Path(record[name])
        if not executable.is_absolute() or not executable.is_file() or executable.is_symlink(): abort('Interpréteur enregistré absent ou redirigé.')
    return record

def fsync_dir(directory):
    fd=os.open(directory,os.O_RDONLY)
    try: os.fsync(fd)
    finally: os.close(fd)

def stage(root, directory, source, python, node, npm):
    for name in ITEMS: regular(source/name)
    if directory.exists() or directory.is_symlink(): return owned_stage(directory,source)
    work=Path(tempfile.mkdtemp(prefix='.same-runtime-stage-',dir=root))
    try:
        for name in ITEMS: shutil.copyfile(source/name,work/name)
        cmd([npm,'ci','--no-audit','--no-fund'],cwd=work)
        record={'schema':1,'files':{name:digest(work/name) for name in ITEMS},'python':str(python),'node':str(node)}
        (work/MARKER).write_text(json.dumps(record)+'\n')
        # A cooperative lock serializes our installers; no overwrite of a competing path.
        if directory.exists() or directory.is_symlink(): abort('La destination est apparue pendant la préparation.')
        os.rename(work,directory); fsync_dir(root)
        return record
    finally:
        if work.exists(): shutil.rmtree(work)

@contextlib.contextmanager
def lock_file(p):
    fd=os.open(p,os.O_RDWR|os.O_CREAT|os.O_NOFOLLOW,0o600)
    try:
        s=os.fstat(fd)
        if not stat.S_ISREG(s.st_mode) or s.st_uid!=os.getuid() or s.st_mode&0o077: abort('Verrou non sûr')
        try: fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError: abort('Une installation ou le helper est actif; arrêtez-le avant toute modification.')
        yield
    finally: os.close(fd)

def compatible(directory, record, action, db, backup):
    return cmd([record['node'],directory/'compat.cjs',action,'--db',db,'--backup',backup,'--confirm-data-only'],capture=True).strip()

def service_status():
    p=subprocess.run(['/bin/launchctl','print',f'gui/{os.getuid()}/{LABEL}'],capture_output=True,text=True,timeout=10)
    if p.returncode==0: return True
    if p.returncode==113 and 'Could not find service' in p.stderr: return False
    abort('État launchd non vérifiable; aucun changement destructif.')

def write_new_file(path, data):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    try:
        with os.fdopen(fd,'wb',closefd=False) as out: out.write(data); out.flush(); os.fsync(fd)
    finally: os.close(fd)
    fsync_dir(path.parent)

def own_plist(plist, directory, record):
    regular(plist)
    if plist.stat().st_mode & 0o077: abort('Plist non privé.')
    existing=plist.read_bytes()
    if existing not in (plist_bytes(directory,Path(record['python']),False),plist_bytes(directory,Path(record['python']),True)):
        abort('LaunchAgent inconnu; ne pas le modifier.')
    return existing

def disable_agent(plist, directory, record):
    if plist.exists() or plist.is_symlink():
        own_plist(plist,directory,record)
        if service_status():
            cmd(['/bin/launchctl','bootout',f'gui/{os.getuid()}/{LABEL}'])
        # bootout returns while the helper still closes its server and module.
        deadline=time.monotonic()+15
        while service_status() and time.monotonic()<deadline: time.sleep(.5)
        if service_status(): abort('Helper toujours chargé; désactivation à reprendre.')
        plist.unlink(); fsync_dir(plist.parent)
    elif service_status():
        abort('Service chargé sans plist vérifiable; intervention manuelle requise.')

def install(args, home):
    root, directory, backup, plist, db=paths(home)
    if args.open_chroma_after_ready and not args.enable: abort('Option Chroma réservée à l’agent explicitement activé.')
    if args.enable and not args.apply_compat: abort('L’activation exige le choix explicite de la déclaration de compatibilité.')
    if args.dry_run:
        print(f'Plan (aucune écriture): {directory}\nDéclaration 542: {args.apply_compat}; LaunchAgent: {args.enable}')
        return
    if not args.confirm: abort('Utilisez --confirm après avoir relu le plan.')
    private_dir(root)
    with lock_file(root/'same-runtime-install.lock'):
        if plist.exists() or plist.is_symlink() or service_status():
            record=owned_stage(directory,SOURCE)
            if args.enable and plist.exists() and own_plist(plist,directory,record)==plist_bytes(directory,Path(record['python']),args.open_chroma_after_ready) and service_status():
                print('Installation identique déjà active.')
                return
            abort('Agent déjà présent ou chargé : désactivez-le explicitement avant réinstallation.')
        python=service_python()
        node=Path(shutil.which('node') or '/nonexistent').resolve()
        npm=shutil.which('npm')
        if not node.is_file() or not npm: abort('Node/npm non disponibles.')
        cmd([python,SOURCE/'runtime.py','--check'])
        if args.enable:
            if not plist.parent.exists() and not plist.parent.is_symlink():
                plist.parent.mkdir(mode=0o700)
            launch_dir(plist.parent)
        result=None
        with lock_file(root/'runtime.lock'):
            if any((root/n).exists() for n in ('original','runtime-state.json')): abort('Restauration du portage local en attente.')
            record=stage(root,directory,SOURCE,python,node,npm)
            cmd([record['python'],directory/'runtime.py','--check'])
            if args.apply_compat:
                result=compatible(directory,record,'apply',db,backup)
                if result not in ('installed','already-installed','already-present-unowned'): abort('Résultat de compatibilité inattendu.')
        if args.enable:
            made=False
            try:
                if not (directory/'helper.log').exists(): write_new_file(directory/'helper.log',b'')
                write_new_file(plist,plist_bytes(directory,Path(record['python']),args.open_chroma_after_ready)); made=True
                cmd(['/bin/launchctl','bootstrap',f'gui/{os.getuid()}',plist])
                if not service_status(): abort('Le service n’a pas été chargé.')
            except BaseException:
                # A partially written or loaded plist is treated as unknown, never overwritten.
                if made: disable_agent(plist,directory,record)
                elif plist.exists(): abort('Plist concurrent ou incomplet : conservez le journal et vérifiez-le avant annulation.')
                if result=='installed':
                    with lock_file(root/'runtime.lock'):
                        compatible(directory,record,'undo',db,backup)
                raise
        print('Préparation terminée. Synapse reste lancé exclusivement par son lanceur habituel.')

def disable(args, home):
    root, directory, backup, plist, db=paths(home)
    if args.dry_run:
        print(f'Plan (aucune écriture): désactiver {LABEL}; annulation de notre déclaration: {args.undo_compat}.')
        return
    if not args.confirm: abort('Utilisez --confirm après avoir relu le plan.')
    private_dir(root)
    with lock_file(root/'same-runtime-install.lock'):
        # Python may be gone after an update: stopping must still work.
        record=owned_stage(directory,interpreters=('node',) if args.undo_compat else ())
        disable_agent(plist,directory,record)
        if args.undo_compat:
            with lock_file(root/'runtime.lock'):
                print(compatible(directory,record,'undo',db,backup))
    print('Helper désactivé. Les profils et les modules installés restent en place.')

def main(argv=None):
    os.umask(0o077)
    p=argparse.ArgumentParser(description=__doc__)
    actions=p.add_subparsers(dest='action',required=True)
    for name in ('install','disable'):
        s=actions.add_parser(name); s.add_argument('--confirm',action='store_true'); s.add_argument('--dry-run',action='store_true')
        if name=='install':
            s.add_argument('--apply-compat',action='store_true'); s.add_argument('--enable',action='store_true')
            s.add_argument('--open-chroma-after-ready',action='store_true')
        else: s.add_argument('--undo-compat',action='store_true')
    args=p.parse_args(argv)
    (install if args.action=='install' else disable)(args,Path.home().resolve())

if __name__=='__main__':
    try: main()
    except Exception as e: print('REFUS : '+str(e),file=sys.stderr); sys.exit(1)
