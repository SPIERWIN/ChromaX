"""Cas originaux synthétiques du classificateur documentaire CX-091, sans réseau."""
from pathlib import Path
import runpy
import unittest

etage = runpy.run_path(str(Path(__file__).with_name("comparer-local.py")))["etage"]


class Categories(unittest.TestCase):
    def test_known_paths(self):
        cases = {
            "/synapse/assets/js/runtime.js": "assets-partages",
            "/synapse/products/647/ui/PluginImages/device.avif": "images",
            "/synapse/products/688/ui/PluginImages/device.png": "images",
            "/synapse/products/647/ui/favicon.svg": "images",
            "/synapse/products/647/ui/icon.ico": "images",
            "/synapse/products/647/mw/lighting-manifests/DeviceManifest_647_0.json": "eclairage",
            "/synapse/lighting-engine/manifest/DeviceManifest_688_128.json": "eclairage",
            "/synapse/products/647/mw/installer-manifest.json": "installateur",
            "/synapse/products/647/mw/manifests/manifest-1.0.0.json": "installateur",
            "https://apps-mac.razer.com/synapse/assets/js/runtime.js": "assets-partages",
            "/synapse/products/647/ui/main.js": "strict",
        }
        for path, expected in cases.items():
            with self.subTest(path=path):
                self.assertEqual(etage(path), expected)

    def test_unknown_paths_do_not_become_soft(self):
        for path in (
            "/synapse/assets-old/js/runtime.js",
            "/other/PluginImages/device.png",
            "/PluginImages/products/device.png",
            "/synapse/products/647/ui/PluginImagesFake/device.png",
            "/synapse/products/647/ui/PluginImages/device.gif",
            "/synapse/products/647/ui/favicon.js",
            "/synapse/products/647/ui/myfavicon.svg",
            "/synapse/products/647/mw/DeviceManifest_647_0.json",
            "/synapse/products/647/mw/lighting-manifests/DeviceManifest_abc_0.json",
            "/synapse/products/647/mw/lighting-manifests/DeviceManifest_647_0_extra.json",
            "/synapse/products/647/mw/manifests/manifest-1.json",
            "/synapse/products/647/mw/manifests/manifest-1..0.json",
            "/synapse/products/647/mw/not-installer-manifest.json",
            "/synapse/products/647/mw/installer-manifest.json.bak",
            "/synapse/assets/../other.js",
            "/synapse/assets//runtime.js",
            "/synapse/assets/runtime.js?unknown=true",
            "https://example.invalid/synapse/assets/runtime.js",
            "https://[malformed",
            "synapse/assets/runtime.js",
        ):
            with self.subTest(path=path):
                self.assertEqual(etage(path), "strict")


if __name__ == "__main__":
    unittest.main()
