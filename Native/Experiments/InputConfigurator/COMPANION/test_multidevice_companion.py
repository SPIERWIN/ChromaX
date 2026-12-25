# SPDX-License-Identifier: GPL-3.0-or-later
"""Common checkout recipe; exact Python router, generated HTML and Node DOM double.

Invocation: python3 -I -B test_multidevice_companion.py BASE ROUTER_PATH
BASE is the existing disposable PORTAGE host with the original QA HTML.
No application launch, no physical input, no network, no native qualification.
"""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import unittest
import stat
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent

def requests():
    # Invented product ids and digest tokens: not evidence of any Razer device.
    ids = [{'product_id': 1200, 'usb_vid': 'F123', 'usb_pid': '0001'},
           {'product_id': 1201, 'usb_vid': 'F123', 'usb_pid': '0002'}]
    registry = [dict(x, name='Synthetic diagnostic fixture', status='candidate',
                     module=None, evidence=None, official_connected='not-validated') for x in ids]
    catalogue = [{'identity': ids[0], 'mac': 'listed', 'mac_ref': 'a'*64,
                  'windows': 'unknown', 'windows_ref': None},
                 {'identity': ids[1], 'mac': 'unlisted', 'mac_ref': 'b'*64,
                  'windows': 'public-reference', 'windows_ref': 'c'*64}]
    evidence = [{'identity': ids[0], 'role': 'witness', 'capability': 'chromax_view',
                 'state': 'historical', 'receipt': 'd'*64},
                {'identity': ids[1], 'role': 'fixture', 'capability': 'usb_identity',
                 'state': 'synthetic', 'receipt': 'e'*64}]
    return [{'version': 'chromax.compatibility-report.v1', 'identity': i,
             'registry': registry, 'catalogue': catalogue, 'evidence': evidence} for i in ids]

def run_tests(module, base_factory, panel_raw, router_raw, run_node, companion_raw, qa_raw):
    wire = json.dumps(requests(), separators=(',', ':'))
    class Integration(unittest.TestCase):
        def candidate(self, input_wire=wire):
            baseline, document, qa = base_factory()
            final, html, changed = module.decorate(baseline, document, qa, panel_raw, router_raw, input_wire)
            return baseline, document, final, html, changed
        def test_only_presentation_hook(self):
            baseline, document, final, html, qa = self.candidate()
            self.assertTrue(final.endswith(module.once(baseline, module.ANCHOR, module.ANCHOR+module.HOOK)))
            self.assertEqual(final.count(module.HOOK), 1)
            self.assertEqual(module.sha(baseline), module.BASE_RENDERER)
            self.assertEqual(module.sha(document), module.BASE_HTML)
        def test_exact_id_delta_and_csp(self):
            _, document, final, html, qa = self.candidate()
            before, after = qa.Document(), qa.Document()
            before.feed(document.decode())
            after.feed(html.decode())
            self.assertEqual(set(after.ids)-set(before.ids), {module.ID})
            self.assertEqual(set(before.ids)-set(after.ids), set())
            self.assertTrue(all(before.ids[k] == after.ids[k] for k in before.ids))
            self.assertIn("connect-src 'none'", html.decode())
            qa.validate_document(html.decode(), final)
        def test_router_receipts_never_authority(self):
            reports = json.loads(module.snapshot(router_raw, wire))
            self.assertEqual([x['identity']['product_id'] for x in reports], [1200,1201])
            self.assertEqual([x['route'] for x in reports],
                             ['native-reference-only','candidate-windows-reference-review'])
            self.assertEqual(reports[0]['capabilities']['chromax_view']['state'], 'reference-only')
            self.assertEqual(reports[1]['capabilities']['usb_identity']['state'], 'synthetic')
            for row in reports:
                self.assertIs(row['evidence_authenticated'], False)
                self.assertTrue(all(v is False for v in row['authority'].values()))
        def test_refuse_mutated_pin(self):
            baseline, html, h = base_factory()
            for r,p,s in [(baseline+b' ', panel_raw, router_raw), (baseline, panel_raw+b' ', router_raw),
                          (baseline,panel_raw,router_raw+b' ')]:
                with self.assertRaisesRegex(ValueError,'SOURCE_PIN_MISMATCH'):
                    module.decorate(r, html, h, p, s, wire)
        def test_duplicate_report_rejected(self):
            with self.assertRaisesRegex(ValueError, 'DUPLICATE_REPORT_IDENTITY'):
                module.snapshot(router_raw, json.dumps([requests()[0]]*2))
        def test_duplicate_json_rejected(self):
            bad = wire.replace('"version":', '"version":"x","version":',1)
            with self.assertRaisesRegex(ValueError,'DUPLICATE_JSON_KEY'):
                module.snapshot(router_raw,bad)
        def test_empty_snapshot(self):
            self.assertEqual(module.snapshot(router_raw,'[]'),'[]')
        def test_input_bounds(self):
            for bad in ('NaN','{}',' '*1048577):
                with self.assertRaises(ValueError):
                    module.snapshot(router_raw,bad)
        def test_verified_bytes_execute_without_reread(self):
            path = Path('/virtual/pinned_source.py')
            good = b"MARKER = 'verified'\n"
            bad = b"raise AssertionError('unverified source executed')\n"
            st = SimpleNamespace(st_mode=stat.S_IFREG|0o600, st_nlink=1)
            with patch.object(Path,'lstat',return_value=st), \
                 patch.object(Path,'read_bytes',side_effect=[good,bad]) as reads, \
                 patch('importlib.util.spec_from_file_location',side_effect=AssertionError('path import')):
                loaded = module.load_pinned_source(path,module.sha(good),'cx_test')
            self.assertEqual(loaded.MARKER,'verified')
            self.assertEqual(loaded.__file__,str(path))
            self.assertEqual(reads.call_count,1)
        def test_mutated_bytes_rejected_before_execution(self):
            path = Path('/virtual/pinned_source.py')
            good = b"MARKER = 'verified'\n"
            bad = b"raise AssertionError('unverified source executed')\n"
            st = SimpleNamespace(st_mode=stat.S_IFREG|0o600, st_nlink=1)
            with patch.object(Path,'lstat',return_value=st), \
                 patch.object(Path,'read_bytes',return_value=bad) as reads:
                with self.assertRaisesRegex(ValueError,'SOURCE_PIN_MISMATCH'):
                    module.load_pinned_source(path,module.sha(good),'cx_test')
            self.assertEqual(reads.call_count,1)
        def test_companion_and_nested_qa_use_verified_bytes(self):
            # Both real sources are exact, and the nested QA path loader must
            # never be used, even if importlib would accept a stale pyc.
            real_pin = module.sha(qa_raw)
            self.assertEqual(module.sha(companion_raw),module.COMPANION_PIN)
            captured = []
            def read(path,expected):
                captured.append((path.name,expected))
                raw = {'make_companion.py':companion_raw,'make_harness.py':qa_raw}[path.name]
                return module.require_pin(raw,expected)
            with patch.object(module,'read_pinned',side_effect=read), \
                 patch('importlib.util.spec_from_file_location',side_effect=AssertionError('path import')):
                old = module.pinned_companion()
                qa = old.qa_module()
            self.assertEqual(captured,[('make_companion.py',module.COMPANION_PIN),('make_harness.py',real_pin)])
            self.assertIn('status-panel',qa.REQUIRED_IDS)
        def test_dom_double(self):
            base, doc, final, html, _ = self.candidate()
            run_node(json.dumps({'base':base.decode(),'baseHTML':doc.decode(),'final':final.decode(),'finalHTML':html.decode()}))
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Integration))
    if not result.wasSuccessful():
        raise SystemExit(1)

def load(path,name):
    spec = importlib.util.spec_from_file_location(name,path)
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module

if __name__ == '__main__':
    base,router_path = map(Path,sys.argv[1:])
    module = load(ROOT/'multidevice_companion.py','multi')
    original = module.pinned_companion()
    companion_raw = module.read_pinned(ROOT/'make_companion.py', module.COMPANION_PIN)
    qa_raw = module.read_pinned(original.QA, original.QA_PIN)
    panel = module.read_pinned(ROOT/'multidevice-diagnostic-panel.mjs',module.PANEL_PIN)
    router = module.read_pinned(router_path,module.ROUTER_PIN)
    def run_node(payload):
        subprocess.run(['node',str(ROOT/'test-multidevice-integration.mjs')],input=payload,text=True,check=True,timeout=20)
    run_tests(module,lambda:original.candidate(base),panel,router,run_node,companion_raw,qa_raw)
