# SPDX-License-Identifier: GPL-3.0-or-later
import importlib.util
import json
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent


class Sources(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='chromax-portage-negative-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)/'packet'
        shutil.copytree(HERE, self.root)
        spec = importlib.util.spec_from_file_location('mutated_recipe', self.root/'recipe.py')
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)

    def test_valid(self):
        self.assertEqual(len(self.module.verify_sources()), 32)

    def test_extra(self):
        (self.root/'sources/unlisted.txt').write_text('unlisted')
        with self.assertRaisesRegex(ValueError, 'SOURCE_SET_MISMATCH'):
            self.module.verify_sources()

    def test_changed(self):
        (self.root/'sources/CX088/entry.mjs').write_text('altered')
        with self.assertRaisesRegex(ValueError, 'SOURCE_PIN_MISMATCH'):
            self.module.verify_sources()

    def test_link(self):
        (self.root/'sources/unlisted-link').symlink_to(self.root/'SOURCES.json')
        with self.assertRaisesRegex(ValueError, 'SOURCE_LINK'):
            self.module.verify_sources()

    def test_missing(self):
        (self.root/'sources/CX088/entry.mjs').rename(self.root/'held.mjs')
        with self.assertRaisesRegex(ValueError, 'SOURCE_SET_MISMATCH'):
            self.module.verify_sources()

    def test_source_root_link(self):
        (self.root/'sources').rename(self.root/'held')
        (self.root/'sources').symlink_to(self.root/'held', target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'SOURCE_LINK'):
            self.module.verify_sources()

    def test_minimal_child_environment(self):
        preload = self.root/'sentinel.cjs'
        marker = self.root/'preload-ran'
        preload.write_text("require('node:fs').writeFileSync(" +
                           json.dumps(str(marker)) + ", 'fictitious');\n")
        poison = {'NODE_OPTIONS': '--require=' + str(preload),
                  'PORTAGE_FAKE_SECRET': 'fictitious-sentinel-only',
                  'GITHUB_TOKEN': 'fictitious-token',
                  'AWS_SECRET_ACCESS_KEY': 'fictitious-key'}
        with patch.dict(os.environ, poison):
            for host in [None, self.root/'host']:
                output = self.module.run(['node', '-e',
                    'process.stdout.write(JSON.stringify(process.env))'], host=host)
                observed = json.loads(output)
                # CoreFoundation adds this on macOS after exec; not inherited.
                observed.pop('__CF_USER_TEXT_ENCODING', None)
                self.assertEqual(observed, self.module.child_env(host))
        self.assertFalse(marker.exists(), 'NODE_OPTIONS executed in child')


class Assembled(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix='chromax-portage-mutations-')
        cls.addClassCleanup(cls.temp.cleanup)
        spec = importlib.util.spec_from_file_location('checked_recipe', HERE/'recipe.py')
        cls.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.module)
        cls.host = cls.module.assemble(Path(cls.temp.name))
        cls.original = (cls.host/'main.swift').read_text()

    def tearDown(self):
        (self.host/'main.swift').write_text(self.original)

    def test_swift_window_close_mutations(self):
        path = self.host/'main.swift'
        self.module.check_close_barrier(path)
        anchor = 'closingWindow === window else{return}\n   terminating=true'
        self.assertEqual(self.original.count(anchor), 1)
        for replacement in ['closingWindow === window else{return}\n   terminating=false',
                            'closingWindow === window else{return}\n   // terminating=true',
                            'closingWindow === window else{return}\n   terminating=true;terminating=false']:
            with self.subTest(replacement=replacement):
                path.write_text(self.original.replace(anchor, replacement))
                with self.assertRaisesRegex(ValueError, 'SWIFT_CLOSE_BARRIER_MISMATCH'):
                    self.module.check_close_barrier(path)

    def test_swift_typecheck_and_invalid_mutation(self):
        compiler = self.module.swift_compiler()
        if compiler is None:
            self.skipTest('Swift toolchain unavailable; no syntax qualification')
        path = self.host/'main.swift'
        self.module.typecheck_swift(path, compiler)
        path.write_text(self.original + '\n@@@ not swift @@@\n')
        with self.assertRaisesRegex(ValueError, 'SWIFT_TYPECHECK_FAILED'):
            self.module.typecheck_swift(path, compiler)

    def test_actual_descendants_reject_sentinels(self):
        # Instrument only a disposable assembled copy. Fail inside real Python
        # grandchildren if an environment secret or NODE_OPTIONS gets through.
        paths = [self.host/'dispose-fixture.py', self.host/'package'/self.module.PREFIX/
                 'durable-fixture-108/repository.py']
        originals = {p:p.read_bytes() for p in paths}
        probe = ("import os\nassert not any(k in os.environ for k in "
                 "['PORTAGE_FAKE_SECRET','GITHUB_TOKEN','AWS_SECRET_ACCESS_KEY','NODE_OPTIONS'])\n")
        tests = Path(self.temp.name)/'tests'
        tests.mkdir()
        for name in ['harness.mjs', 'test-portage.mjs']:
            shutil.copy(HERE/name, tests/name)
        try:
            for p in paths:
                p.write_text(probe + originals[p].decode())
            with patch.dict(os.environ, {'PORTAGE_FAKE_SECRET':'fictitious-sentinel-only',
                                         'NODE_OPTIONS':'--require=/nonexistent-portage-preload.cjs'}):
                self.module.run(['node','--test','--test-name-pattern=children discard',
                                 tests/'test-portage.mjs'], host=self.host)
        finally:
            for p, raw in originals.items():
                p.write_bytes(raw)


if __name__ == '__main__':
    unittest.main()
