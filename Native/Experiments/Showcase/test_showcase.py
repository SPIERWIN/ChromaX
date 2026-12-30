#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests: no Razer process, no keyboard, random loopback port."""
import json, sys, tempfile, threading, time, unittest
from http.client import HTTPConnection
from http.server import HTTPServer
from pathlib import Path
from unittest import mock
import essai_led, led, razer_macros, relay, showcase
ID = '0' * 8 + '-0000-4000-8000-' + '0' * 12
class Test(unittest.TestCase):
    def setUp(self):
        showcase.STOP = False
        self.lines = []
        patcher = mock.patch.object(showcase, 'log', self.lines.append); patcher.start(); self.addCleanup(patcher.stop)
        # Never the real program: on a Mac, its answer would arrive in the middle of a test.
        patcher = mock.patch.object(led, 'access', return_value=None); patcher.start(); self.addCleanup(patcher.stop)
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
    def test_applications(self):
        with tempfile.TemporaryDirectory() as d:
            for name in ('zed.app', 'Alpha.app', 'notes.txt'): (Path(d)/name).mkdir()
            with mock.patch.object(showcase, 'APPS', (d, d + '/none')): found = json.loads(self.get('/apps')[1])
        self.assertEqual([Path(p).name for p in found], ['Alpha.app', 'zed.app'])
        self.assertEqual(self.code('/apps', **{'Sec-Fetch-Site': 'cross-site'}), 403)
    def test_razer_macros(self):
        guid = '0' * 8 + '-0000-0000-0000-' + '0' * 12
        def line(date, *names, key='synapseMacros', end='\n'):
            value = json.dumps([{'name': n, 'guid': guid, 'appEngine': {'events': [{'type': 'delay', 'ms': 4}], 'hash': 'h'}} for n in names])
            return '[2026/12/29 %s] info: RzMappingEngine.callMappingEngineAction() args: %s , r:{"result":1},  {"result":1}%s' % (
                date, json.dumps({'action': 'localStorageSetItem', 'payload': {'key': key, 'value': value}}), end)
        with tempfile.TemporaryDirectory() as d:
            d = Path(d); lines = []; reader = razer_macros.RazerMacros(d, lines.append, every=0)
            names = lambda: (reader.poll(), [m['name'] for m in reader.macros])
            self.assertEqual(names(), (None, []))
            (d/'background-manager.log').write_text(line('10:00:00.000', 'old') + 'noise synapseMacros\n' + line('12:00:00.000', 'x', key='synapseTurbos'))
            (d/'macro.log').write_text(line('11:00:00.000', 'é "a"', end='\r\n'))
            self.assertEqual(names(), ('2026/12/29 11:00:00.000', ['é "a"']))
            # A line being written waits; a renamed log is not read twice.
            whole = line('11:30:00.000')
            with (d/'macro.log').open('a') as f: f.write(whole[:80])
            self.assertEqual(names()[0], '2026/12/29 11:00:00.000')
            (d/'macro.log').rename(d/'macro1.log')
            with (d/'macro1.log').open('a') as f: f.write(whole[80:])
            self.assertEqual(names(), ('2026/12/29 11:30:00.000', []))
            (d/'background-manager.log').write_text(line('11:40:00.000', 'b'))
            self.assertEqual(names()[1], ['b'])
            self.assertFalse([l for l in lines if 'é' in l])  # Never what the macros hold.
            self.state.razer = reader
            self.assertEqual(json.loads(self.get('/razer-macros')[1])['stamp'], '2026/12/29 11:40:00.000')
            self.assertEqual(json.loads(self.get('/state')[1])['macros'], '2026/12/29 11:40:00.000')
        for bad in (b'', b'[2026/12/29 11:00:00.000] info: RzMappingEngine.callMappingEngineAction() args: {"action":"localStorageSetItem","payload":{"key":"synapseMacros","value":"[1]"', b'synapseMacros'): self.assertIsNone(razer_macros.parse(bad))
        self.assertEqual(self.code('/razer-macros', **{'Sec-Fetch-Site': 'cross-site'}), 403)
    def test_macro_recording_in_razer(self):
        line = lambda what: '[106243:1229/174800.701707:INFO:mapping_engine_dylib.cc(3851)] macroRecorder%sCallbackEvent: callback[0x1] mode[kSoftware] event[x]\n' % what
        with tempfile.TemporaryDirectory() as d:
            log = Path(d)/'mapping_engine.log'; log.write_text(line('Started')); reader = razer_macros.Recording(Path(d))
            self.assertFalse(reader.poll())  # Before our start.
            def add(text):
                with log.open('a') as f: f.write(text)
            add('macro item macroRecorderStartedCallbackEvent:\n'); self.assertFalse(reader.poll())
            add(line('Started')[:-9]); self.assertFalse(reader.poll()); add(line('Started')[-9:]); self.assertTrue(reader.poll()); self.assertTrue(reader.poll())
            log.rename(Path(d)/'mapping_engine1.log'); log.write_text(line('Stopped')); self.assertFalse(reader.poll())
            self.assertNotIn('recording', self.state.public()); self.state.recording = reader; self.assertIs(self.state.public()['recording'], False)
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
    def test_helper_window_is_told_at_once(self):
        self.assertFalse(json.loads(self.get('/state')[1])['helper'])
        threading.Timer(.4, lambda: setattr(self.state, 'stopping', True)).start()
        start = time.monotonic(); body = json.loads(self.get('/state/next')[1])
        self.assertTrue(body['stopping'] and body['helper']); self.assertLess(time.monotonic() - start, 1.5)
        with mock.patch.object(showcase, 'HELPER_SILENCE', 0): self.assertFalse(self.state.public()['helper'])
    def test_missing_helper_is_told_once(self):
        self.state.colors = lambda: 'ready'
        with mock.patch.object(showcase, 'SILENT', -1):
            for _ in range(4): self.assertFalse(self.state.public()['helper'])
            self.assertEqual(len([x for x in self.lines if x.startswith('ATTENTION')]), 1)
            self.state.helper = time.monotonic(); self.state.public(); self.assertIn('revenu', self.lines[-1])
    def test_mapping_state_and_log(self):
        self.code('/status/mapping-on'); self.assertTrue(self.state.mapping)
        self.code('/status/keyboard-refused?detail=a%0Ab%1b'); self.assertTrue(self.lines[-1].endswith('(a?b?)'))
        self.code('/status/mapping-off'); self.assertFalse(self.state.mapping)
        count = len(self.lines); self.code('/status/mapping-off'); self.assertEqual(len(self.lines), count)
        self.state.stopping = True
        self.assertEqual(self.code('/status/mapping-on'), 409); self.assertFalse(self.state.mapping)
    def test_lights(self):
        asked, answer = [], [led.OK]
        def lights(wanted, quiet=False): asked.append(wanted); return answer[0]
        def settled(count): self.assertTrue(showcase.until(lambda: len(asked) == count, 2)); time.sleep(.05); self.assertEqual(len(asked), count)
        with mock.patch.object(led, 'set_lights', lights), mock.patch.object(showcase, 'RETRY', .6):
            self.code('/status/mapping-off'); self.code('/lights?on='); settled(0)  # Never used: nothing is asked of macOS.
            self.assertEqual(self.code('/lights?on=A'), 400)
            self.assertEqual(self.code('/lights?on=1', **{'Sec-Fetch-Site': 'cross-site'}), 403)
            for on in ('1', '1', '1G', 'G'): self.assertEqual(self.code('/lights?on=' + on), 200)
            with mock.patch.object(showcase, 'BLINK', .2):
                self.code('/lights?on=1&blink=M'); self.assertTrue(showcase.until(lambda: len(asked) >= 7, 3))
                self.code('/lights?on='); time.sleep(.5); self.assertEqual([a['M'] for a in asked if 'M' in a][:4], [True, False, True, False])
                self.assertFalse(any(self.state.lit.values())); self.assertEqual(self.code('/lights?on=1&blink=X'), 400)
            asked.clear()
            for on in ('1', '1', '1G', 'G'): self.code('/lights?on=' + on)
            self.code('/status/mapping-off'); settled(4); self.assertEqual(asked, [{'1': True}, {'G': True}, {'1': False}, {'G': False}])
            answer[:] = led.NO_PERMISSION,
            for _ in range(2): self.code('/lights?on=M')
            settled(6); self.assertEqual(sum('Surveillance des entrées' in line for line in self.lines), 1)
            self.assertEqual(json.loads(self.get('/state')[1])['lights'], led.NO_PERMISSION)
            with mock.patch.object(led, 'access', return_value=led.GRANTED):  # Allowed: the screen is locked, no need to ask again.
                self.assertTrue(showcase.until(lambda: json.loads(self.get('/state')[1])['lights'] == led.BUSY, 2))
                count = len(asked); self.assertTrue(showcase.until(lambda: len(asked) >= count + 2, 3)); self.assertEqual(sum('écran verrouillé' in line for line in self.lines), 1)
            asked[7:] = []; answer[:] = led.OK, ; self.assertTrue(showcase.until(lambda: self.state.dark is None, 2)); asked[7:] = []; self.assertNotIn('lights', json.loads(self.get('/state')[1]))
            with mock.patch.object(showcase.runtime, 'alive', return_value=False): showcase.finish(self.state, 1)
            settled(8); self.assertEqual(asked[-1], {'M': False}); self.code('/lights?on=M'); settled(8)
    def test_permission_of_the_lights(self):
        answer = [led.DENIED]
        seen = lambda: json.loads(self.get('/state')[1])['lightsAccess']
        with mock.patch.object(led, 'access', lambda: answer[0]), mock.patch.object(showcase, 'LOOK', .2):
            self.state.look = 0; self.assertTrue(showcase.until(lambda: seen() == led.DENIED, 2))
            answer[:] = led.GRANTED, ; self.assertTrue(showcase.until(lambda: seen() == led.GRANTED, 2))
            answer[:] = led.DENIED, ; time.sleep(.4); self.assertEqual(seen(), led.GRANTED)  # Seldom read once allowed.
        with mock.patch.object(led, 'open_settings', side_effect=[True, False]) as settings:
            self.assertEqual(self.code('/lights/settings', **{'Sec-Fetch-Site': 'cross-site'}), 403); settings.assert_not_called()
            self.assertEqual([self.code('/lights/settings') for _ in range(2)], [200, 500])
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
            with self.assertRaises(RuntimeError): showcase.session(1, 'simple')
            launch.assert_not_called()
class Light(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup); self.app = Path(folder.name)/'ChromaX LED.app'; self.commands = []
    def make(self, command, **_):
        self.commands.append(command[0])
        if '-o' in command: Path(command[command.index('-o') + 1]).write_text('x')
    def test_built_once(self):
        self.assertTrue(led.build(self.app, self.make)); self.assertFalse(led.build(self.app, self.make))
        self.assertEqual(self.commands, ['/usr/bin/clang', '/usr/bin/codesign']); self.assertTrue(led.program(self.app).is_file())
        with mock.patch.object(led, 'details', return_value={'other': '1'}):
            def fail(*_, **__): raise OSError
            with self.assertRaises(OSError): led.build(self.app, fail)
            self.assertTrue(led.program(self.app).is_file())  # A failure keeps the previous one.
            self.assertTrue(led.build(self.app, self.make))
        self.assertEqual([p.name for p in self.app.parent.iterdir()], [self.app.name])
    def test_answers(self):
        self.assertEqual(led.set_lights({'1': True}, self.app), led.MISSING); led.build(self.app, self.make)
        for code, word in ((0, led.OK), (10, led.NO_PERMISSION), (11, led.NO_LIGHT), (12, led.FAILED), (None, led.FAILED)):
            call = mock.Mock(return_value=code); self.assertEqual(led.set_lights({'1': True, 'G': False}, self.app, call), word)
            call.assert_called_once_with(['1=1', 'G=0'], self.app)
        self.assertEqual(led.set_lights({'1': True}, self.app, mock.Mock(side_effect=AttributeError)), led.FAILED)
    def test_access(self):
        self.assertEqual(led.access(self.app), led.MISSING); led.build(self.app, self.make)
        for said, code, word in ((b'granted\n', 0, led.GRANTED), (b'denied\n', 0, led.DENIED), (b'unknown\n', 0, led.UNKNOWN), (b'?', 0, None), (b'granted\n', None, None)):
            def call(arguments, app, output): self.assertEqual(arguments, ['--access']); output.write(said); output.flush(); return code
            self.assertEqual(led.access(self.app, call), word)
        self.assertEqual(led.access(self.app), None if sys.platform != 'darwin' else mock.ANY)
        run = mock.Mock(return_value=mock.Mock(returncode=0)); self.assertTrue(led.open_settings(run)); self.assertEqual(run.call_args[0][0][0], '/usr/bin/open')
    def test_trial_ends_dark(self):
        for stop in (None, KeyboardInterrupt):
            with mock.patch.object(led, 'set_lights', return_value=led.OK) as lights:
                try: self.assertTrue(essai_led.trial(['M', '1'], 1, 1, mock.Mock(side_effect=stop), lambda _: None))
                except KeyboardInterrupt: pass
                self.assertEqual(lights.call_args, mock.call({'M': False, '1': False}))
class Relay(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup)
        patcher = mock.patch.object(relay, 'CACHE', Path(folder.name)/'cache'); patcher.start(); self.addCleanup(patcher.stop)
    def test_only_the_ornata_page(self):
        for path in (relay.PAGE, relay.PAGE + 'static/js/main.abc.js', '/synapse/assets/a@2x.png'): self.assertTrue(relay.allowed(path), path)
        for path in ('/', '/synapse/products/647/ui/', relay.PAGE + '../../x.js', relay.PAGE + '/x.js', relay.PAGE + 'service-worker.js', relay.PAGE + 'a.exe', relay.PAGE + 'a%2e.js', relay.PAGE + 'a.js\n'):
            self.assertFalse(relay.allowed(path), path)
            with mock.patch.object(relay, 'download') as download: self.assertIsNone(relay.fetch(path)); download.assert_not_called()
    def test_stand_in_replaces_the_engine(self):
        with mock.patch.object(relay, 'download', return_value=b'window.apiElectron.x;myapiElectrons'):
            self.assertEqual(relay.fetch(relay.PAGE + 'a.js')[0], b'window.chromaxElectron.x;myapiElectrons')
        with mock.patch.object(relay, 'download', return_value=b'K=["KEY_WINDOWS","DKM_KB_XBOX","KEY_FN","X"];o=["KEY_APPLICATION","KEY_WINDOWS"]'):
            self.assertEqual(relay.fetch(relay.PAGE + 'keys.js')[0], b'K=["DKM_KB_XBOX","KEY_FN","X"];o=["KEY_APPLICATION","KEY_WINDOWS"]')
        with mock.patch.object(relay, 'download', return_value=b'<html><head><title>x</title>'):
            self.assertIn(b'<head><script src="/ui-bridge.js">', relay.fetch(relay.PAGE)[0])
        with mock.patch.object(relay, 'download', return_value=b'<html>'): self.assertIsNone(relay.fetch(relay.PAGE))
    def test_frames_load(self):
        self.assertIn("frame-src 'self'", relay.POLICY)
        with mock.patch.object(showcase, 'log'):
            server = HTTPServer(('127.0.0.1', 0), showcase.handler(showcase.State(showcase.load(), 'windows')))
            threading.Thread(target=server.serve_forever, daemon=True).start(); self.addCleanup(server.server_close); self.addCleanup(server.shutdown)
            for path in relay.FRAMES:
                c = HTTPConnection('127.0.0.1', server.server_port, timeout=2); c.request('GET', path, headers={'Host': 'localhost:3000'})
                r = c.getresponse(); self.assertEqual((r.status, r.read()), (200, relay.EMPTY)); c.close()
    def test_cache_and_offline(self):
        with mock.patch.object(relay, 'download', return_value=b'<head>') as download:
            relay.fetch(relay.PAGE); relay.fetch(relay.PAGE + 'a.css'); relay.fetch(relay.PAGE + 'a.css')
            self.assertEqual(download.call_count, 2)
        with mock.patch.object(relay, 'download', return_value=None):
            self.assertIsNotNone(relay.fetch(relay.PAGE)); self.assertIsNone(relay.fetch(relay.PAGE + 'b.css'))
if __name__ == '__main__': unittest.main()
