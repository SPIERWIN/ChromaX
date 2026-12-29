#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests: no Razer process, no keyboard. Runs the tests of combined.py again with ChromaX added."""
import json, sys, unittest
import companion
from companion import combined, showcase
import test_combined

class Test(test_combined.Test):
    def test_companion_beside_the_colours(self):
        for route in showcase.FILES:
            if route not in ('/', '/landing.mjs'): self.assertEqual(self.get(route)[0], 200, route)
        self.assertIn(b"'?attach#open'", self.get('/combined.mjs')[1])
        self.assertIn(b'/open.mjs', self.get('/helper')[1])
        self.assertTrue(json.loads(self.get('/catalog.json')[1])['keyboards'])
        number = json.loads(self.get('/version.json')[1])['version']
        journal = (showcase.BASE.parent/'Companion/VERSIONS.md').read_text()
        self.assertEqual(journal.split('\n## ')[1].split(' ')[0], number)
        self.assertEqual(self.get('/companion.html', host='evil.example')[0], 403)
        self.assertEqual(self.get('/companion.html', **{'Sec-Fetch-Site': 'cross-site'})[0], 403)
        for path in ('/companion.py', '/../Companion/companion.py', '/README.md'): self.assertEqual(self.get(path)[0], 404, path)
        self.assertEqual(self.get('/status/companion-tab')[0], 200)
        self.assertTrue(self.lines[-1].startswith('COMPAGNON'))

if __name__ == '__main__': unittest.main(argv=[sys.argv[0], 'Test'])
