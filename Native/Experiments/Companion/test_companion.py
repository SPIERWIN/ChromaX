#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests: no Razer process, no keyboard, random loopback port."""
import json, threading, unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from unittest import mock
import companion

class Test(unittest.TestCase):
    def setUp(self):
        self.lines = []
        patcher = mock.patch.object(companion, 'log', self.lines.append); patcher.start(); self.addCleanup(patcher.stop)
        self.state = companion.State()
        self.server = HTTPServer(('127.0.0.1', 0), companion.handler(self.state))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close); self.addCleanup(self.server.shutdown)
    def get(self, path, **headers):
        c = HTTPConnection('127.0.0.1', self.server.server_port, timeout=2)
        c.request('GET', path, headers={'Host': 'localhost:3000', **headers})
        r = c.getresponse(); body = r.read(); c.close()
        return r.status, body
    def test_files_and_refusals(self):
        for route in companion.FILES: self.assertEqual(self.get(route)[0], 200, route)
        self.assertEqual(self.get('/', Host='evil.example')[0], 403)
        self.assertEqual(self.get('/state', Origin='https://evil.example')[0], 403)
        self.assertEqual(self.get('/state', **{'Sec-Fetch-Site': 'cross-site'})[0], 403)
        self.assertEqual(self.get('/companion.html', **{'Sec-Fetch-Site': 'cross-site'})[0], 200)
        for path in ('/companion.py', '/../SameRuntime/runtime.py', '/status/', '/status/autre'): self.assertEqual(self.get(path)[0], 404, path)
    def test_opened_and_status(self):
        self.assertFalse(json.loads(self.get('/state')[1])['opened'])
        self.get('/companion.html'); self.get('/status/window-opened'); self.get('/status/window-opened')
        self.assertTrue(json.loads(self.get('/state')[1])['opened'])
        self.assertEqual(len(self.lines), 1)

if __name__ == '__main__': unittest.main()
