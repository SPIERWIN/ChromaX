#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests: no Razer process, no keyboard, random loopback port."""
import json, threading, time, unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from unittest import mock
import showcase
ID = '0' * 8 + '-0000-4000-8000-' + '0' * 12
class Test(unittest.TestCase):
    def setUp(self):
        showcase.STOP = False
        self.lines = []
        patcher = mock.patch.object(showcase, 'log', self.lines.append); patcher.start(); self.addCleanup(patcher.stop)
        self.state = showcase.State(showcase.load())
        self.server = HTTPServer(('127.0.0.1', 0), showcase.handler(self.state))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close); self.addCleanup(self.server.shutdown)
    def get(self, path, **headers):
        c = HTTPConnection('127.0.0.1', self.server.server_port, timeout=2)
        c.request('GET', path, headers={'Host': 'localhost:3000', **headers})
        r = c.getresponse(); body = r.read(); c.close()
        return r.status, body
    def code(self, path, **headers): return self.get(path, **headers)[0]
    def test_files_and_refusals(self):
        for route in showcase.FILES: self.assertEqual(self.code(route), 200, route)
        self.assertEqual(self.code('/', Host='evil.example'), 403)
        self.assertEqual(self.code('/state', Origin='https://evil.example'), 403)
        self.assertEqual(self.code('/status/mapping-on', **{'Sec-Fetch-Site': 'cross-site'}), 403)
        self.assertEqual(self.code('/showcase.html', **{'Sec-Fetch-Site': 'cross-site'}), 200)
        for path in ('/showcase.py', '/../SameRuntime/runtime.py', '/status/other', '/status/'): self.assertEqual(self.code(path), 404, path)
        self.assertFalse(self.state.mapping)
    def test_single_page(self):
        other = ID[:-1] + '1'
        self.assertEqual(self.code('/page/open?id=' + ID), 200)
        self.assertEqual(self.code('/page/open?id=' + other), 409)
        self.assertEqual(self.code('/page/close?id=' + other), 200)
        self.assertTrue(json.loads(self.get('/state')[1])['page'])
        self.assertEqual(self.code('/page/close?id=' + ID), 200)
        self.assertEqual(self.code('/page/open?id=' + other), 200)
        self.assertEqual(self.code('/page/open?id=x'), 400)
        self.assertEqual(json.loads(self.get('/state')[1])['openings'], 2)
    def test_mapping_state_and_log(self):
        self.code('/status/mapping-on'); self.assertTrue(self.state.mapping)
        self.code('/status/keyboard-refused?detail=a%0Ab%1b'); self.assertTrue(self.lines[-1].endswith('(a?b?)'))
        self.code('/status/mapping-off'); self.assertFalse(self.state.mapping)
        count = len(self.lines); self.code('/status/mapping-off'); self.assertEqual(len(self.lines), count)
        self.state.stopping = True
        self.assertEqual(self.code('/status/mapping-on'), 409); self.assertFalse(self.state.mapping)
    def test_finish(self):
        with mock.patch.object(showcase.runtime, 'alive', return_value=True):
            self.state.mapping = True
            threading.Timer(.3, lambda: self.code('/status/mapping-off')).start()
            self.assertTrue(showcase.finish(self.state, 1, 3))
            self.state.mapping = True
            self.assertFalse(showcase.finish(self.state, 1, .3))
            self.assertIn('ATTENTION', self.lines[-1])
    def test_official(self):
        for found, expected in ((([7], []), 7), (([7], [8]), None), (([], []), None), (([7, 8], []), None), (None, None)):
            with mock.patch.object(showcase.runtime, 'processes', return_value=found): self.assertEqual(showcase.official(), expected)
        with mock.patch.object(showcase.runtime, 'processes', side_effect=TimeoutError): self.assertIsNone(showcase.official())
    def test_session_never_launches_when_synapse_changed(self):
        with mock.patch.object(showcase.runtime, 'PORT', 0), mock.patch.object(showcase, 'official', return_value=2), \
             mock.patch.object(showcase.runtime, 'alive', return_value=False), mock.patch.object(showcase.runtime, 'native_launch') as launch:
            with self.assertRaises(RuntimeError): showcase.session(1)
            launch.assert_not_called()
if __name__ == '__main__': unittest.main()
