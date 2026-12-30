#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes the ChromaX packages on an Apple silicon Mac with the Apple developer tools:
  ChromaX-<version>.dmg     « Installer ChromaX », to double-click
  ChromaX-<version>.tar.gz  the same package, for install.sh
  install.sh, SHA256SUMS
Python, Node and the npm modules are downloaded from their publishers and checked against pinned digests.
No file of Razer goes into the packages. Nothing is installed on this Mac."""
from __future__ import annotations
import argparse, hashlib, json, os, plistlib, shutil, subprocess, sys, tarfile, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EXPERIMENTS = ROOT/'Native/Experiments'
sys.path[:0] = [str(EXPERIMENTS/'Companion'), str(EXPERIMENTS/'Showcase')]
import install as service, led
PINS = json.loads((HERE/'pins.json').read_text())
MODULE = ('index.html', 'product.mjs', 'layout.mjs', 'hid.mjs', 'fr.json')
# Parts of Python that ChromaX never uses.
UNUSED = ('test', 'idlelib', 'tkinter', 'turtledemo', 'ensurepip', 'lib2to3', 'pydoc_data', 'site-packages')

def run(*args, **options): subprocess.run([str(a) for a in args], check=True, **options)
def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while block := f.read(1 << 20): h.update(block)
    return h.hexdigest()

def download(name, cache):
    pin = PINS[name]; target = cache/pin['url'].rsplit('/', 1)[1].replace('%2B', '+')
    if not target.exists(): run('/usr/bin/curl', '-q', '-fL', '--silent', '--show-error', '--proto', '=https', '-o', target, pin['url'])
    if digest(target) != pin['sha256']: raise SystemExit(f'{name} : empreinte inattendue ({digest(target)})')
    return target

def unpack(archive, folder):
    folder.mkdir()
    with tarfile.open(archive) as t: t.extractall(folder, filter='data') if sys.version_info >= (3, 12) else t.extractall(folder)
    return next(folder.iterdir())

def add_python(package, work, cache):
    python = package/'python'; shutil.move(unpack(download('python', cache), work/'python'), python)
    (package/'python-version.txt').write_text(PINS['python']['version'] + '\n')
    library = next((python/'lib').glob('python3.*'))
    for name in UNUSED: shutil.rmtree(library/name, ignore_errors=True)
    for folder in ('include', 'share'): shutil.rmtree(python/folder, ignore_errors=True)
    for path in [*(python/'lib').glob('tcl*'), *(python/'lib').glob('tk*'), *(python/'lib').glob('itcl*'), *(python/'lib').glob('thread*'), *(python/'lib').glob('libtcl*'), *(python/'lib').glob('libtk*'), *(library/'lib-dynload').glob('_tkinter*')]:
        shutil.rmtree(path) if path.is_dir() else path.unlink()
    # macOS shows this name in « Ouverture » and in its background activity notice.
    real = (python/'bin/python3').resolve(); keep = python/'bin/ChromaX'; os.rename(real, keep)
    for other in (python/'bin').iterdir():
        if other != keep: other.unlink()
    run('/usr/bin/codesign', '--force', '--sign', '-', '--identifier', 'local.chromax.python', keep)
    run(keep, '-c', 'import ctypes, http.server, json, plistlib, ssl')

def add_compat(package, work, cache):
    node = unpack(download('node', cache), work/'node')
    (package/'node/bin').mkdir(parents=True)
    shutil.copy2(node/'bin/node', package/'node/bin/node'); shutil.copy2(node/'LICENSE', package/'node/LICENSE')
    compat = package/'compat'; compat.mkdir()
    for name in ('compat.cjs', 'package.json', 'package-lock.json'): shutil.copyfile(EXPERIMENTS/'SameRuntime'/name, compat/name)
    run(node/'bin/node', node/'lib/node_modules/npm/bin/npm-cli.js', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', cwd=compat)
    level = compat/'node_modules/classic-level'
    for name in ('deps', 'binding.cc', 'binding.gyp'):
        path = level/name; shutil.rmtree(path) if path.is_dir() else path.unlink(missing_ok=True)
    for path in (level/'prebuilds').iterdir():
        if path.name != 'darwin-x64+arm64': shutil.rmtree(path)
    run(package/'node/bin/node', '-e', "require('classic-level')", cwd=compat)

def add_source(package):
    source = package/'source'
    for name in [*service.wanted(EXPERIMENTS), 'Companion/install.py', 'SameRuntime/install_helper.py']:
        (source/name).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(EXPERIMENTS/name, source/name)
    (source/'hid542_live').mkdir()
    for name in MODULE: shutil.copyfile(ROOT/'Native/hid542_live'/name, source/'hid542_live'/name)
    shutil.copyfile(HERE/'chromax_setup.py', package/'chromax_setup.py')
    for name in ('LICENSE', 'NOTICE.md'): shutil.copyfile(ROOT/name, package/name)

def pack(package, target):
    def clean(entry): entry.uid = entry.gid = 0; entry.uname = entry.gname = ''; return entry
    with tarfile.open(target, 'w:gz', compresslevel=9) as t: t.add(package, 'ChromaX', filter=clean)

def make_app(work, archive, version):
    app = work/'image/Installer ChromaX.app'; app.parent.mkdir()
    run('/usr/bin/osacompile', '-o', app, HERE/'installer.applescript')
    shutil.copyfile(archive, app/'Contents/Resources/ChromaX.tar.gz')
    icon = plistlib.loads((app/'Contents/Info.plist').read_bytes())
    shutil.copyfile(HERE/'ChromaX.icns', app/'Contents/Resources/ChromaX.icns')
    (app/'Contents/Resources/Assets.car').unlink(missing_ok=True); icon.pop('CFBundleIconName', None)
    icon.update(CFBundleIconFile='ChromaX', CFBundleIdentifier='local.chromax.installer', CFBundleName='Installer ChromaX', CFBundleShortVersionString=version, CFBundleVersion=version,
                LSMinimumSystemVersion='13.0', LSArchitecturePriority=['arm64'], NSHumanReadableCopyright='Projet communautaire, sans lien avec Razer')
    (app/'Contents/Info.plist').write_bytes(plistlib.dumps(icon))
    run('/usr/bin/xattr', '-cr', app); run('/usr/bin/codesign', '--force', '--sign', '-', app); run('/usr/bin/codesign', '--verify', '--strict', app)
    return app

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('output', type=Path, help='dossier neuf'); p.add_argument('--cache', type=Path, help='garder les téléchargements ici')
    args = p.parse_args(); version = service.version(EXPERIMENTS)
    os.umask(0o022); args.output.mkdir(parents=True)
    with tempfile.TemporaryDirectory(prefix='chromax-build-') as temporary:
        work = Path(temporary).resolve(); cache = args.cache or work/'cache'; cache.mkdir(parents=True, exist_ok=True)
        package = work/'ChromaX'; package.mkdir()
        add_python(package, work, cache); add_compat(package, work, cache); add_source(package)
        led.build(package/'ChromaX LED.app')
        for path in package.rglob('__pycache__'): shutil.rmtree(path)
        archive = args.output/f'ChromaX-{version}.tar.gz'; pack(package, archive)
        make_app(work, archive, version)
        shutil.copyfile(HERE/'LISEZ-MOI.txt', work/'image/LISEZ-MOI.txt'); shutil.copyfile(ROOT/'docs/ChromaX-Guide-utilisateur-FR.pdf', work/'image/Guide ChromaX.pdf')
        run('/usr/bin/hdiutil', 'create', '-quiet', '-volname', f'ChromaX {version}', '-srcfolder', work/'image', '-fs', 'HFS+', '-format', 'UDZO', args.output/f'ChromaX-{version}.dmg')
        script = (HERE/'install.sh').read_text().replace('@VERSION@', version).replace('@SHA256@', digest(archive)); (args.output/'install.sh').write_text(script)
    files = [f'ChromaX-{version}.dmg', f'ChromaX-{version}.tar.gz', 'install.sh']
    (args.output/'SHA256SUMS').write_text(''.join(f'{digest(args.output/n)}  {n}\n' for n in files))
    for name in files: print(name, (args.output/name).stat().st_size, digest(args.output/name))

if __name__ == '__main__': main()
