#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Synthetic folders only: no real service, no Razer."""
import contextlib, io, json, os, plistlib, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import install as chromax
base = chromax.base

class Test(unittest.TestCase):
    def setUp(self):
        old = os.umask(0o077); self.addCleanup(os.umask, old)
        temporary = tempfile.TemporaryDirectory(); self.addCleanup(temporary.cleanup)
        self.places = p = chromax.Places(Path(temporary.name).resolve())
        p.old_directory.mkdir(parents=True); p.plist.parent.mkdir(parents=True)
        for name in base.ITEMS: (p.old_directory/name).write_text(name)
        (p.old_directory/'node_modules').mkdir()
        (p.old_directory/base.MARKER).write_text(json.dumps({'schema': 1, 'files': {n: base.digest(p.old_directory/n) for n in base.ITEMS}, 'python': '/usr/bin/python3', 'node': '/usr/bin/node'}))
        p.old_plist.write_bytes(base.plist_bytes(p.old_directory, Path('/usr/bin/python3'), False))
        self.old = p.old_plist.read_bytes(); self.services = {base.LABEL}; self.fail = None; self.checked = []; self.built = []; self.no_lights = False
        def cmd(args, **_):
            args = [str(a) for a in args]
            if args[-1] == '--check': return self.checked.append(args)
            if args[-1] == '--build':
                if self.no_lights: raise subprocess.CalledProcessError(1, args)
                return self.built.append(args)
            if args[1] == 'bootout': return self.services.discard(args[2].split('/')[-1])
            label = plistlib.loads(Path(args[3]).read_bytes())['Label']
            if label == self.fail: self.fail = None; raise RuntimeError('refus de launchd')
            self.services.add(label)
        for target, name, value in ((base, 'cmd', cmd), (chromax, 'loaded', lambda label: label in self.services), (base, 'service_python', lambda: Path(sys.executable).resolve())):
            patcher = patch.object(target, name, value); patcher.start(); self.addCleanup(patcher.stop)
        quiet = contextlib.redirect_stdout(io.StringIO()); quiet.__enter__(); self.addCleanup(quiet.__exit__, None, None, None)
    def before(self):
        self.assertEqual(self.services, {base.LABEL}); self.assertEqual(self.places.old_plist.read_bytes(), self.old); self.assertFalse(self.places.plist.exists())
    def test_install_then_undo(self):
        chromax.install(self.places); p = self.places
        self.assertEqual(self.services, {chromax.LABEL}); self.assertFalse(p.old_plist.exists()); self.assertEqual(p.kept.read_bytes(), self.old)
        service = plistlib.loads(p.plist.read_bytes())
        self.assertEqual(service['ProgramArguments'][1:], ['-B', str(p.directory/'Companion/companion.py'), '--watch'])
        self.assertGreater(service['ExitTimeOut'], 20); self.assertEqual(len(self.checked), 1)
        self.assertEqual([x.name for x in p.root.iterdir() if x.name.startswith('.')], [])
        chromax.undo(p); self.before()
    def test_installed_copy_runs_alone(self):
        chromax.install(self.places)
        code = 'import companion, showcase; print(len(showcase.load()) == len(showcase.FILES), companion.__file__)'
        out = subprocess.run([sys.executable, '-B', '-c', code], cwd=self.places.directory/'Companion', capture_output=True, text=True, check=True, env={'PATH': '/usr/bin'}).stdout
        self.assertTrue(out.startswith('True ' + str(self.places.directory)), out)
        self.assertFalse(list(self.places.directory.rglob('*test*')))
    def test_lights_are_optional(self):
        self.no_lights = True
        with contextlib.redirect_stderr(io.StringIO()) as said: chromax.install(self.places)
        self.assertEqual(self.services, {chromax.LABEL}); self.assertIn('LED', said.getvalue()); self.assertEqual(self.built, [])
        self.no_lights = False; chromax.install(self.places); self.assertTrue(self.built[0][-2].endswith('Showcase/led.py'))
    def test_failed_service_brings_the_old_one_back(self):
        self.fail = chromax.LABEL
        with self.assertRaisesRegex(RuntimeError, 'launchd'): chromax.install(self.places)
        self.before()
    def test_running_helper_refused(self):
        with base.lock_file(self.places.root/'runtime.lock'):
            with self.assertRaisesRegex(RuntimeError, 'actif'): chromax.install(self.places)
        self.before()
    def test_update_and_failed_update(self):
        chromax.install(self.places); chromax.install(self.places)
        self.assertEqual(self.services, {chromax.LABEL}); self.assertEqual(len(list(self.places.root.glob('ChromaX.ancien-*'))), 1)
        self.fail = chromax.LABEL
        with patch.object(chromax.time, 'strftime', return_value='ChromaX.ancien-x'), self.assertRaisesRegex(RuntimeError, 'launchd'): chromax.install(self.places)
        self.assertEqual(self.services, {chromax.LABEL}); chromax.owned(self.places.directory)
        chromax.undo(self.places); self.before()
    def test_unknown_files_refused(self):
        self.places.old_plist.write_bytes(b'inconnu')
        with self.assertRaisesRegex(RuntimeError, 'inconnu'): chromax.install(self.places)
        self.assertEqual(self.services, {base.LABEL}); self.assertFalse(self.places.directory.exists())
    def test_plan_writes_nothing(self):
        with patch.object(chromax.Path, 'home', return_value=self.places.root.parents[2]): chromax.main(['install'])
        self.before()

if __name__ == '__main__': unittest.main()
