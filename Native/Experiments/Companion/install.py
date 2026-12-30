#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Installs ChromaX (colours, showcases and its tab) as the per-user service that waits for Synapse.
It takes the place of the colours-only service of SameRuntime, if there is one: kept, it comes back with « undo ».
The public installer (Installer/chromax_setup.py) brings its own Python, keyboard module and « ChromaX LED ».
Never starts or stops Razer, never touches its files or its settings."""
from __future__ import annotations
import argparse, json, os, plistlib, shutil, subprocess, sys, tempfile, time
from pathlib import Path
SOURCE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SOURCE/'SameRuntime'))
import install_helper as base
from install_helper import abort, digest, regular
LABEL = 'local.chromax.helper'
KINDS = {'.c', '.py', '.mjs', '.js', '.css', '.html', '.json', '.svg'}
MARKER = 'installed.json'
MODULE = 'hid542_live'

def wanted(source):
    """Relative paths needed at run time: the three folders keep their places beside each other."""
    names = ['SameRuntime/' + n for n in ('runtime.py', 'landing.html', 'landing.mjs')]
    for folder in ('Showcase', 'Companion'):
        names += [f'{folder}/{p.name}' for p in sorted((source/folder).iterdir())
                  if p.suffix in KINDS and '.test.' not in p.name and not p.name.startswith('test_') and p.name != 'install.py']
    return names

def version(source):
    return json.loads((source/'Companion/version.json').read_text())['version']

class Places:
    def __init__(self, home):
        self.root, self.old_directory, _, self.old_plist, _ = base.paths(home)
        self.directory = self.root/'ChromaX'
        self.plist = self.old_plist.with_name(LABEL + '.plist')
        self.kept = self.root/'service-avant-chromax.plist'

def plist_bytes(directory, python, open_chroma):
    args = [str(python), '-B', str(directory/'Companion/companion.py'), '--watch']
    if (directory/MODULE).is_dir(): args += ['--module-dir', str(directory/MODULE)]
    if open_chroma: args.append('--open-chroma-after-ready')
    log = str(directory/'helper.log')
    # Stopping gives the keys back first, then waits for the keyboard module: up to 20 s, the default limit of launchd.
    return plistlib.dumps({'Label': LABEL, 'ProgramArguments': args, 'RunAtLoad': True, 'KeepAlive': False, 'ProcessType': 'Background',
                           'ExitTimeOut': 45, 'StandardOutPath': log, 'StandardErrorPath': log, 'WorkingDirectory': str(directory)}, sort_keys=True)

def loaded(label):
    p = subprocess.run(['/bin/launchctl', 'print', f'gui/{os.getuid()}/{label}'], capture_output=True, text=True, timeout=10)
    if p.returncode == 0: return True
    if p.returncode == 113 and 'Could not find service' in p.stderr: return False
    abort('État launchd non vérifiable; aucun changement.')

def load(plist, label):
    base.cmd(['/bin/launchctl', 'bootstrap', f'gui/{os.getuid()}', plist])
    if not loaded(label): abort('Le service n’a pas été chargé : ' + label)

def unload(label):
    if not loaded(label): return
    base.cmd(['/bin/launchctl', 'bootout', f'gui/{os.getuid()}/{label}'])
    deadline = time.monotonic() + 50
    while loaded(label):
        if time.monotonic() > deadline: abort('Service toujours chargé : ' + label)
        time.sleep(.5)

def owned(directory):
    """Record of our own, unmodified installation."""
    base.private_dir(directory); regular(directory/MARKER)
    record = json.loads((directory/MARKER).read_text())
    if not isinstance(record, dict) or set(record) != {'schema', 'files', 'python', 'open_chroma'} or record['schema'] != 1: abort('Dossier ChromaX inconnu.')
    for name, value in record['files'].items():
        regular(directory/name)
        if digest(directory/name) != value: abort('Installation modifiée : ' + name)
    return record

def own_plist(places, record):
    regular(places.plist)
    if places.plist.read_bytes() != plist_bytes(places.directory, record['python'], record['open_chroma']): abort('LaunchAgent ChromaX inconnu; ne pas le modifier.')

def old_plist(path, places):
    """Content and options of the colours-only service, after checking that it is ours."""
    record = base.owned_stage(places.old_directory, interpreters=())
    data = base.own_plist(path, places.old_directory, record)
    return data, '--open-chroma-after-ready' in plistlib.loads(data)['ProgramArguments']

def base_module_names(module):
    """Files of the keyboard module that the helper serves, each with its known digest."""
    sys.path.insert(0, str(SOURCE/'SameRuntime')); import runtime
    for name, value in runtime.HASHES.items():
        regular(module/name)
        if digest(module/name) != value: abort('Module du clavier inconnu : ' + name)
    return list(runtime.HASHES)

def stage(places, source, python, open_chroma, module=None):
    names = wanted(source)
    for name in names: regular(source/name)
    extra = base_module_names(module) if module else []
    work = Path(tempfile.mkdtemp(prefix='.chromax-stage-', dir=places.root))
    try:
        for name in names:
            (work/name).parent.mkdir(exist_ok=True); shutil.copyfile(source/name, work/name)
        for name in extra:
            (work/MODULE).mkdir(exist_ok=True); shutil.copyfile(module/name, work/MODULE/name)
        names += [f'{MODULE}/{name}' for name in extra]
        record = {'schema': 1, 'files': {n: digest(work/n) for n in names}, 'python': str(python), 'open_chroma': open_chroma}
        (work/MARKER).write_text(json.dumps(record) + '\n'); (work/'helper.log').touch()
        base.cmd([python, '-B', work/'Companion/companion.py', '--check', *(['--module-dir', work/MODULE] if module else [])])
        return work, record
    except BaseException:
        shutil.rmtree(work); raise

def build_lights(work, python, ready=None):
    """« ChromaX LED », apart from the versions: allowed once, it stays allowed. Without it, only the lights are missing."""
    try: base.cmd([python, '-B', work/'Showcase/led.py', '--build', *([ready] if ready else [])])
    except (OSError, subprocess.SubprocessError) as e: print('ATTENTION : ChromaX LED non construit, les voyants (LED) du haut resteront éteints (' + type(e).__name__ + ').', file=sys.stderr)

def install(places, source=SOURCE, python=None, module=None, lights=None, declare=None):
    """python, module, lights: those of the public installer, which needs no earlier installation.
    declare: called once Razer can no longer be used by a helper, returns how to take it back (or None)."""
    base.private_dir(places.root); base.launch_dir(places.plist.parent)
    with base.lock_file(places.root/'same-runtime-install.lock'):
        update = places.plist.exists() or places.plist.is_symlink()
        if update:
            before = owned(places.directory); own_plist(places, before); open_chroma = before['open_chroma']
            if places.kept.exists(): old_plist(places.kept, places)
        else:
            if loaded(LABEL): abort('Service ChromaX chargé sans plist; intervention manuelle requise.')
            if places.old_plist.exists(): old, open_chroma = old_plist(places.old_plist, places)
            elif not module: abort('Service des couleurs absent : utiliser l’installateur de ChromaX.')
            elif loaded(base.LABEL): abort('Service des couleurs chargé sans plist; intervention manuelle requise.')
            else: old, open_chroma = None, False
            if old and places.kept.exists() and places.kept.read_bytes() != old: abort('Autre copie de service déjà gardée : ' + str(places.kept))
        python = python or base.service_python()
        work, record = stage(places, source, python, open_chroma, module)
        previous = take_back = None
        try:
            build_lights(work, python, lights)
            unload(LABEL if update else base.LABEL)
            # Taken by any running helper, also one started by hand.
            with base.lock_file(places.root/'runtime.lock'):
                if declare: take_back = declare()
                if places.directory.exists():
                    owned(places.directory)
                    previous = places.root/time.strftime('ChromaX.ancien-%Y%m%d-%H%M%S'); os.rename(places.directory, previous)
                os.rename(work, places.directory)
                if update: places.plist.unlink()
                elif old:
                    if not places.kept.exists(): base.write_new_file(places.kept, old)
                    places.old_plist.unlink()
                base.write_new_file(places.plist, plist_bytes(places.directory, python, open_chroma))
            load(places.plist, LABEL)
        except BaseException:
            restore(places, previous, update)
            if take_back: take_back()
            raise
        finally:
            if work.exists(): shutil.rmtree(work)
    print(f'ChromaX {version(source)} installé. Il attend Synapse, ouvert comme d’habitude.')

def restore(places, previous, update):
    """Back to the service that ran before this installation."""
    unload(LABEL)
    if previous:
        if places.directory.exists(): shutil.rmtree(places.directory)
        os.rename(previous, places.directory)
    if update:
        record = owned(places.directory)
        places.plist.unlink(missing_ok=True)
        base.write_new_file(places.plist, plist_bytes(places.directory, record['python'], record['open_chroma']))
        load(places.plist, LABEL)
    else:
        places.plist.unlink(missing_ok=True); bring_back(places)

def bring_back(places):
    if not places.old_plist.exists() and not places.kept.exists(): return  # First installation: nothing before it.
    if not places.old_plist.exists():
        data, _ = old_plist(places.kept, places)
        base.write_new_file(places.old_plist, data)
    if not loaded(base.LABEL): load(places.old_plist, base.LABEL)

def undo(places):
    base.private_dir(places.root)
    with base.lock_file(places.root/'same-runtime-install.lock'):
        if places.plist.exists():
            own_plist(places, owned(places.directory))
            if places.kept.exists(): old_plist(places.kept, places)
            unload(LABEL); places.plist.unlink()
        bring_back(places); places.kept.unlink(missing_ok=True)
        back = places.old_plist.exists()
    print('Service des couleurs remis.' if back else 'Service ChromaX retiré.', 'Les fichiers ChromaX restent en place.')

def main(argv=None):
    os.umask(0o077)
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('action', choices=('install', 'undo')); p.add_argument('--confirm', action='store_true', help='sans cette option, rien n’est écrit')
    args = p.parse_args(argv); places = Places(Path.home().resolve())
    if not args.confirm:
        print(f'Plan (aucune écriture) : {args.action}\nVersion : {version(SOURCE)}\nDossier : {places.directory}\nService : {LABEL}, à la place de {base.LABEL} (gardé)\nFichiers : {len(wanted(SOURCE))}')
        return
    (install if args.action == 'install' else undo)(places)

if __name__ == '__main__':
    try: main()
    except Exception as e: print('REFUS : ' + str(e), file=sys.stderr); sys.exit(1)
