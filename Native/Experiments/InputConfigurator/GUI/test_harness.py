# SPDX-License-Identifier: GPL-3.0-or-later
"""Structural/mutation tests only; no Mac or browser claim."""
import importlib.util
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("make_harness", ROOT/"make_harness.py")
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)
host = Path(sys.argv.pop(1))
renderer = (host/"renderer.js").read_bytes()
good = h.render(renderer).decode()


class Shell(unittest.TestCase):
    def mutate(self, old, new, error):
        self.assertEqual(good.count(old), 1)
        with self.assertRaisesRegex(ValueError, error):
            h.validate_document(good.replace(old, new), renderer)

    def test_exact(self):
        h.validate_document(good, renderer)
        d = h.Document()
        d.feed(good)
        self.assertEqual(set(d.ids), h.REQUIRED_IDS)
        self.assertEqual(len(d.ids), 53)

    def test_missing(self):
        self.mutate('id="canvas"', 'id="unbound"', "DOM_ID_OR_STRUCTURE")

    def test_duplicate(self):
        self.mutate('<p id="selected">', '<p id="detail">', "DOM_ID_OR_STRUCTURE")

    def test_enabled(self):
        self.mutate('id="open-local" disabled', 'id="open-local"', "INITIAL_CONTROL")

    def test_hidden(self):
        self.mutate('id="workspace" hidden', 'id="workspace"', "INITIAL_HIDDEN")

    def test_svg(self):
        self.mutate('xmlns="http://www.w3.org/2000/svg"', 'xmlns="urn:wrong"', "CANVAS_TYPE")

    def test_csp(self):
        self.mutate("connect-src 'none'", "connect-src *", "CSP_MISMATCH")

    def test_script(self):
        self.mutate('<script>const Selector=', '<script> const Selector=', "INLINE_RENDERER_MISMATCH")

    def test_external(self):
        self.mutate('<header>', '<header><img src="http://example.invalid">', "DOM_ID_OR_STRUCTURE")

    def test_renderer_wrong_pin(self):
        with self.assertRaisesRegex(ValueError, "RENDERER_PIN"):
            h.render(renderer+b" ")

    def test_create_and_refuse_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            for name in ["main.swift", "renderer.js"]:
                shutil.copyfile(host/name, path/name)
            self.assertEqual(h.generate(path), h.sha(good.encode()))
            with self.assertRaises(FileExistsError):
                h.generate(path)
            self.assertEqual((path/"Harness.html").read_bytes(), good.encode())

    def test_reject_unpinned_host(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            (path/"main.swift").write_text("unrelated")
            shutil.copyfile(host/"renderer.js", path/"renderer.js")
            with self.assertRaisesRegex(ValueError, "ASSEMBLY_PIN"):
                h.generate(path)
            self.assertFalse((path/"Harness.html").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)

