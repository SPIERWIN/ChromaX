#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Synthetic home folder only: no real service, no Razer, no download."""
import contextlib, io, json, os, plistlib, shutil, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT/'Native/Experiments'/n) for n in ('Companion', 'SameRuntime')] + [str(ROOT/'Installer')]
import chromax_setup as setup
service, base, runtime = setup.service, setup.base, setup.runtime

class Test(unittest.TestCase):
    def setUp(self):
        self.addCleanup(os.umask, os.umask(0o077))
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup); top = Path(folder.name).resolve()
        self.home = top/'home'; package = top/'package'; self.places = service.Places(self.home); self.db = base.paths(self.home)[4]
        self.db.mkdir(parents=True); (self.db/'CURRENT').write_text('MANIFEST-1\n')
        for name in ('Companion', 'Showcase', 'SameRuntime'):
            shutil.copytree(ROOT/'Native/Experiments'/name, package/'source'/name, ignore=shutil.ignore_patterns('node_modules', '__pycache__'))
        shutil.copytree(ROOT/'Native/hid542_live', package/'source/hid542_live')
        (package/'python/bin').mkdir(parents=True); (package/'python/bin/ChromaX').symlink_to(sys.executable); (package/'python-version.txt').write_text('test\n')
        self.services = set(); self.compat = []; self.answer = 'installed'; self.fail = False; self.model = b'model'
        def cmd(args, **_):
            args = [str(a) for a in args]
            if args[-1] == '--check' or '--build' in args or '--module-dir' in args: return
            if args[1] == 'bootout': return self.services.discard(args[2].split('/')[-1])
            if self.fail: raise RuntimeError('refus de launchd')
            self.services.add(plistlib.loads(Path(args[3]).read_bytes())['Label'])
        def compat(declaration, action):
            self.compat.append(action)
            if action == 'apply' and self.answer == 'installed': declaration.journal.write_text(json.dumps({'inode': str(self.db.stat().st_ino)}))
            if action == 'undo': declaration.journal.unlink()
            return self.answer if action == 'apply' else 'removed'
        hashes = {**runtime.HASHES, 'model.json': base.hashlib.sha256(b'model').hexdigest()}
        for target, name, value in ((setup, 'HERE', package), (setup, 'SOURCE', package/'source'), (base, 'cmd', cmd), (service, 'loaded', lambda label: label in self.services),
                                    (setup, 'check', lambda *_: None), (setup, 'close_razer', lambda: None), (setup, 'fetch', lambda url, target: target.write_bytes(self.model)),
                                    (setup.Declaration, 'run', compat), (runtime, 'HASHES', hashes)):
            patcher = patch.object(target, name, value); patcher.start(); self.addCleanup(patcher.stop)
        quiet = contextlib.redirect_stdout(io.StringIO()); quiet.__enter__(); self.addCleanup(quiet.__exit__, None, None, None)
    def install(self): setup.install(self.places, self.db)
    def files(self): return sorted(p.name for p in self.places.root.iterdir() if not p.name.endswith('.lock'))
    def test_new_mac(self):
        self.install(); p = self.places
        self.assertEqual(self.services, {service.LABEL}); self.assertEqual(self.compat, ['apply'])
        arguments = plistlib.loads(p.plist.read_bytes())['ProgramArguments']
        self.assertEqual(arguments, [str(p.root/'Python-test/bin/ChromaX'), '-B', str(p.directory/'Companion/companion.py'), '--watch', '--module-dir', str(p.directory/'hid542_live')])
        self.assertEqual({f.name for f in (p.directory/'hid542_live').iterdir()}, set(runtime.HASHES))
        self.assertEqual(self.files(), ['ChromaX', 'Python-test', 'same-runtime-compat-542.json']); self.assertEqual(setup.status(p), service.version(setup.SOURCE))
        setup.uninstall(p, self.db)
        self.assertEqual(self.compat, ['apply', 'undo']); self.assertFalse(self.services); self.assertFalse(p.root.exists()); self.assertFalse(p.plist.exists()); self.assertTrue((self.db/'CURRENT').exists())
    def test_twice_keeps_the_previous_version(self):
        self.install(); self.model = b'never downloaded again'; self.answer = 'already-installed'; self.install()
        self.assertEqual(len(list(self.places.root.glob('ChromaX.ancien-*'))), 1); self.assertEqual(self.services, {service.LABEL})
        setup.uninstall(self.places, self.db); self.assertFalse(self.places.root.exists())
    def test_failure_leaves_nothing_active(self):
        self.fail = True
        with self.assertRaisesRegex(RuntimeError, 'launchd'): self.install()
        self.assertFalse(self.services); self.assertFalse(self.places.plist.exists()); self.assertEqual(self.compat, ['apply', 'undo'])
        self.assertNotIn('same-runtime-compat-542.json', self.files())
        shutil.rmtree(self.places.directory, ignore_errors=True); self.fail = False; self.install(); self.assertEqual(self.services, {service.LABEL})
    def test_unknown_model_refused(self):
        self.model = b'other'
        with self.assertRaisesRegex(setup.Refusal, 'description du clavier'): self.install()
        self.assertFalse(self.services); self.assertEqual(self.files(), [])
    def test_foreign_files_survive_uninstall(self):
        self.install(); (self.places.root/'studio-guest').mkdir(); setup.uninstall(self.places, self.db); self.assertEqual(self.files(), ['studio-guest'])
    def test_modified_installation_is_not_erased(self):
        self.install(); (self.places.directory/'Companion/companion.py').write_text('autre')
        with self.assertRaisesRegex(RuntimeError, 'modifiée'): setup.uninstall(self.places, self.db)
        self.assertEqual(self.services, {service.LABEL}); self.assertEqual(setup.status(self.places), 'inconnu')
    def test_razer_reinstalled(self):
        self.install(); journal = self.places.root/'same-runtime-compat-542.json'; journal.write_text('{"inode": "1"}'); self.install()
        self.assertEqual(len(list(self.places.root.glob('same-runtime-compat-542.ancien-*'))), 1); self.assertEqual(self.compat, ['apply', 'apply'])
    def test_undo_without_an_older_service(self):
        self.install(); service.undo(self.places); self.assertFalse(self.services); self.assertFalse(self.places.plist.exists())

if __name__ == '__main__': unittest.main()
