#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests: no Razer process, no keyboard, random loopback port."""
import threading, unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest import mock
import companion
from companion import showcase

class Test(unittest.TestCase):
    def setUp(self):
        self.lines = []
        patcher = mock.patch.object(showcase, 'log', self.lines.append); patcher.start(); self.addCleanup(patcher.stop)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), showcase.handler(showcase.State(showcase.load())))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close); self.addCleanup(self.server.shutdown)
    def get(self, path, **headers):
        c = HTTPConnection('127.0.0.1', self.server.server_port, timeout=2)
        c.request('GET', path, headers={'Host': 'localhost:3000', **headers})
        r = c.getresponse(); body = r.read(); kind = r.getheader('Content-Type'); c.close()
        return r.status, body, kind
    def test_companion_and_showcase_together(self):
        for route in showcase.FILES: self.assertEqual(self.get(route)[0], 200, route)
        self.assertIn(b'companion-landing.mjs', self.get('/')[1])
        self.assertEqual(self.get('/helper')[1], (showcase.BASE/'landing.html').read_bytes())
        self.assertEqual(self.get('/catalog.json')[2], 'application/json')
    def test_refusals(self):
        self.assertEqual(self.get('/companion.html', Host='evil.example')[0], 403)
        self.assertEqual(self.get('/companion.html', **{'Sec-Fetch-Site': 'cross-site'})[0], 403)
        for path in ('/companion.py', '/../Companion/companion.py', '/README.md'): self.assertEqual(self.get(path)[0], 404, path)
    def test_status(self):
        self.assertEqual(self.get('/status/companion-opened')[0], 200)
        self.assertTrue(self.lines[-1].startswith('COMPAGNON'))

if __name__ == '__main__': unittest.main()
