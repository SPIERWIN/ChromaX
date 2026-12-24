#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""Synthetic tests of staging/exclusion. No real project bytes read."""
import pathlib
import runpy
import tempfile
import unittest

M = runpy.run_path(str(pathlib.Path(__file__).with_name('check.py')))
SOURCES = M['SOURCES']


class StageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='source-qa-test-')
        self.addCleanup(self.temp.cleanup)
        top = pathlib.Path(self.temp.name)
        self.src, self.dst = top / 'source', top / 'stage'
        self.src.mkdir()
        self.dst.mkdir()
        self.pins = {}
        for path in SOURCES:
            p = self.src / path
            p.parent.mkdir(parents=True, exist_ok=True)
            b = ('synthetic fake source ' + path + '\n').encode()
            p.write_bytes(b)
            self.pins[path] = M['digest'](b)

    def test_exact_allowlist_excludes_private_vendor_and_unlisted(self):
        extras = ('Bridge/node_modules/x', 'Native/hid542_live/fr.json', 'Native/hid542_live/model.json',
                  'User Data/Preferences', 'private.log', 'backup.zip', 'unlisted.py',
                  SOURCES[-1] + '.bak', 'Native/Experiments/InputConfigurator/clean-room/Configurator-fixture.html')
        for rel in extras:
            p = self.src / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text('fictional excluded sentinel')
        M['stage'](self.src, self.dst, self.pins)
        staged = {p.relative_to(self.dst).as_posix() for p in self.dst.rglob('*') if p.is_file()}
        self.assertEqual(staged, set(SOURCES))

    def test_rejects_hash_drift(self):
        (self.src / SOURCES[0]).write_text('drift')
        with self.assertRaisesRegex(ValueError, 'hash mismatch'):
            M['stage'](self.src, self.dst, self.pins)

    def test_rejects_extra_pin(self):
        self.pins['private.log'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'allowlist differ'):
            M['stage'](self.src, self.dst, self.pins)

    def test_rejects_symlink_even_when_target_matches_bytes(self):
        p = self.src / SOURCES[0]
        other = self.src / 'innocent-fixture'
        p.rename(other)
        p.symlink_to(other)
        with self.assertRaisesRegex(ValueError, 'symlink refused'):
            M['stage'](self.src, self.dst, self.pins)

    def test_rejects_symlink_parent(self):
        p = self.src / pathlib.Path(SOURCES[1]).parent
        other = self.src / 'fixture-folder'
        p.rename(other)
        p.symlink_to(other, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'symlink refused'):
            M['stage'](self.src, self.dst, self.pins)

    def test_rejects_traversal(self):
        with self.assertRaisesRegex(ValueError, 'invalid relative path'):
            M['read_reviewed'](self.src, '../fictional')

    def test_missing_source_fails(self):
        (self.src / SOURCES[0]).unlink()
        with self.assertRaises(FileNotFoundError):
            M['stage'](self.src, self.dst, self.pins)


if __name__ == '__main__':
    unittest.main(verbosity=2)
