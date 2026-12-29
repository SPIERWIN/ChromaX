#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests of the RGB helper and the showcase sharing one server."""
import json, threading, time, unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest import mock
import combined, showcase
from showcase import runtime
class Test(unittest.TestCase):
    def setUp(self):
        self.lines = []
        for owner in (runtime, showcase):
            patcher = mock.patch.object(owner, 'log', self.lines.append); patcher.start(); self.addCleanup(patcher.stop)
        patcher = mock.patch.object(runtime, 'alive', return_value=True); patcher.start(); self.addCleanup(patcher.stop)
        patcher = mock.patch.object(showcase.led, 'access', return_value=None); patcher.start(); self.addCleanup(patcher.stop)  # Never the real program.
        saved = runtime.Session, runtime.HTTPServer
        self.addCleanup(lambda: (setattr(runtime, 'Session', saved[0]), setattr(runtime, 'HTTPServer', saved[1])))
        combined.install()
        data = {name: b'x' for name in (*runtime.HASHES, 'landing.html')}; data['landing.mjs'] = b"'" + runtime.CYCLE_MARK + b"'"
        self.session = runtime.Session(1, data, lambda pid: True)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), self.session.handler())
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close); self.addCleanup(self.server.shutdown)
    def get(self, path, host='localhost:3000', **headers):
        c = HTTPConnection('127.0.0.1', self.server.server_port, timeout=20); c.request('GET', path, headers={'Host': host, **headers})
        r = c.getresponse(); body = r.read(); c.close(); return r.status, body
    def state(self): return json.loads(self.get('/state')[1])
    def ready(self):
        q = '?cycle=' + self.session.cycle; self.session.validated = True
        self.assertEqual(self.get('/status/real-542-hid2-confirmed' + q)[0], 200); self.assertEqual(self.get('/proceed.txt' + q)[0], 200)
        self.assertEqual(self.get(runtime.PREFIX + 'permit-open.txt')[0], 200); self.assertEqual(self.get(runtime.PREFIX + runtime.READY)[0], 200)
    def test_each_side_keeps_its_routes_and_locks(self):
        self.assertTrue(self.get('/')[1].endswith(b'src="/combined.mjs"></script>'))
        self.assertIn(self.session.cycle.encode(), self.get('/landing.mjs')[1])
        self.assertIn(b'/vitrine.mjs', self.get('/helper')[1])
        self.assertEqual(self.get('/proceed.txt?cycle=' + self.session.cycle)[0], 404)
        self.assertEqual(self.get(runtime.PREFIX + 'permit-open.txt')[0], 404)
        self.assertEqual(self.get('/status/api-present')[0], 410)
        for path in ('/', '/state', '/helper'): self.assertEqual(self.get(path, host='evil.example')[0], 403)
        self.assertEqual(self.get('/state', Origin='https://evil.example')[0], 403)
    def test_colours_go_first(self):
        self.assertEqual(self.state()['colors'], 'starting')
        threading.Timer(.3, self.ready).start()
        body = json.loads(self.get('/state/next')[1]); self.assertEqual(body['colors'], 'ready')
        self.assertEqual(self.get(runtime.PREFIX + 'permit-open.txt')[0], 404)
    def test_stop_waits_for_the_keys(self):
        self.ready(); self.get('/status/mapping-on'); self.assertTrue(self.state()['mapping'])
        threading.Timer(.5, lambda: self.get('/status/mapping-off')).start()
        self.assertEqual(self.get('/control-stop.txt')[0], 404)
        begin = time.monotonic(); self.session.stopping = True
        self.assertGreater(time.monotonic() - begin, .4); self.assertFalse(self.session.show.mapping)
        self.assertEqual(self.get('/control-stop.txt')[0], 200)
        self.assertFalse(any('ATTENTION' in x for x in self.lines))
if __name__ == '__main__': unittest.main()
