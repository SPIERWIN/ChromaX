# SPDX-License-Identifier: GPL-3.0-or-later
"""Bundle structure and source adaptation tests; no GUI launch."""
import os
import importlib.util
from pathlib import Path
import plistlib
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("package_app",here/"package_app.py")
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
resources_only = "--resources-only" in sys.argv
if resources_only:
    sys.argv.remove("--resources-only")
host=Path(sys.argv.pop(1))
bundle=None if resources_only else Path(sys.argv.pop(1))


class BundleTests(unittest.TestCase):
    def test_source_copy(self):
        self.assertEqual(len(p.snapshot(host)),28)
        self.assertEqual(p.snapshot(host),p.snapshot(bundle/"Contents/Resources"/p.HOST_REL))
        self.assertEqual(p.siblings(bundle/"Contents/Resources"/p.HOST_REL),p.SIBLING_PINS)
        self.assertEqual(len(p.SIBLING_PINS),9)
        p.verify_resources(bundle/"Contents/Resources",p.snapshot(host))

    def test_single_adaptation(self):
        original=(host/"main.swift").read_bytes()
        modified=p.bundle_host(original)
        self.assertEqual(p.digest(modified),"b51c3305d67d1df990472da0d714f775228d25faef34b9f20e6fc1413404fb2c")
        old_lines=original.splitlines(); new_lines=modified.splitlines()
        self.assertEqual(len(old_lines),len(new_lines))
        diff=[(a,b) for a,b in zip(old_lines,new_lines) if a!=b]
        self.assertEqual(len(diff),1)
        self.assertIn(b"CommandLine.arguments[0]",diff[0][0])
        self.assertIn(b"Bundle.main.resourceURL",diff[0][1])

    def test_source_mutation(self):
        with self.assertRaisesRegex(ValueError,"HOST_PIN"):
            p.bundle_host((host/"main.swift").read_bytes()+b" ")

    def test_plist_no_extra_features(self):
        data=plistlib.loads((bundle/"Contents/Info.plist").read_bytes())
        self.assertEqual(data,p.INFO)
        self.assertEqual(data["CFBundlePackageType"],"APPL")
        self.assertEqual(data["CFBundleIdentifier"],"com.chromax.fixture.pr12")
        self.assertTrue(set(data)<={
            "CFBundleInfoDictionaryVersion","CFBundleDevelopmentRegion",
            "CFBundleIdentifier","CFBundleExecutable","CFBundleName","CFBundleDisplayName",
            "CFBundlePackageType","CFBundleVersion","CFBundleShortVersionString",
            "NSHighResolutionCapable"})

    def test_only_own_executable(self):
        self.assertEqual([x.name for x in (bundle/"Contents/MacOS").iterdir()],["ChromaXFixture"])

    def test_signature(self):
        p.run(["/usr/bin/codesign","--verify","--strict","--deep",bundle])
        self.assertEqual(p.run(["/usr/bin/codesign","-d","--entitlements","-",bundle]),"")

    def test_refuse_existing_bundle(self):
        with self.assertRaisesRegex(ValueError,"FRESH_FIXTURE"):
            p.check_output(host,bundle)

    def test_refuse_wrong_name(self):
        with self.assertRaisesRegex(ValueError,"FRESH_FIXTURE"):
            p.check_output(host,bundle.parent/"Unrelated.app")

    def test_reject_asset_mutation(self):
        with tempfile.TemporaryDirectory() as root:
            dest=Path(root)/"source"
            shutil.copytree(host,dest)
            (dest/"extra.txt").write_text("extra")
            with self.assertRaisesRegex(ValueError,"UNEXPECTED_RESOURCE_SET"):
                p.snapshot(dest)

    def test_reject_resource_link(self):
        with tempfile.TemporaryDirectory() as root:
            dest=Path(root)/"source"
            shutil.copytree(host,dest)
            (dest/"link").symlink_to(dest/"main.swift")
            with self.assertRaisesRegex(ValueError,"UNEXPECTED_RESOURCE_SET"):
                p.snapshot(dest)

    def test_reject_sibling_mutation(self):
        with tempfile.TemporaryDirectory() as root:
            top=Path(root)/"copy"
            shutil.copytree(host.parent.parent,top)
            (top/"serial_probe.mjs").write_text("unrelated")
            with self.assertRaisesRegex(ValueError,"RESOURCE_PIN_MISMATCH"):
                p.siblings(top/"dot-contract-wave/webkit-harness")

    def test_no_flattened_paths(self):
        copy=bundle/"Contents/Resources"/p.HOST_REL
        for name in p.SIBLING_PINS:
            self.assertTrue((copy/"../.."/name).is_file())
        self.assertFalse((bundle/"Contents/Resources"/"Harness.html").exists())


class ResourceGuards(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.before=p.snapshot(host)
        cls.expected=p.resource_expected(cls.before)
        files=p.read_tree(host,p.host_expected())
        sibling=p.read_tree(host.parent.parent,p.SIBLING_PINS,exact=False)
        cls.data={str(p.HOST_REL/name):raw for name,raw in files.items()}
        cls.data.update({str(p.HOST_REL.parent.parent/name):raw for name,raw in sibling.items()})

    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix="chromax-resource-guards-")
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.resources=self.root/"Resources"
        self.outside=self.root/"synthetic-outside"
        self.outside.mkdir()
        (self.outside/"fictitious.txt").write_text("synthetic sentinel only")
        p.write_verified_tree(self.resources,self.data,self.expected)

    def preflight_reject(self,resource_root=None,reason="UNEXPECTED_RESOURCE_SET"):
        real_open=p.os.open
        file_opens=[]
        def observed_open(name,flags,*args,**kwargs):
            if not flags & os.O_DIRECTORY:
                file_opens.append(str(name))
            return real_open(name,flags,*args,**kwargs)
        with patch.object(p.os,"open",side_effect=observed_open):
            with self.assertRaisesRegex((ValueError,FileNotFoundError),reason):
                p.verify_resources(resource_root or self.resources,self.before)
        self.assertEqual(file_opens,[],"all structure must pass before ANY data file open")

    def test_exact_inventory_and_write(self):
        self.assertEqual(len(self.expected),38)
        self.assertEqual(p.verify_resources(self.resources,self.before),self.resources/p.HOST_REL)
        self.assertEqual(p.read_tree(self.resources,self.expected),self.data)

    def test_extra_directory_symlink(self):
        (self.resources/"unlisted-directory").symlink_to(self.outside,target_is_directory=True)
        self.preflight_reject()

    def test_extra_fifo(self):
        os.mkfifo(self.resources/"unlisted-fifo")
        self.preflight_reject()

    def test_root_symlink(self):
        alias=self.root/"alias"
        alias.symlink_to(self.resources,target_is_directory=True)
        self.preflight_reject(alias,"RESOURCE_ROOT_NOT_DIRECTORY")

    def test_extra_hardlink(self):
        os.link(self.outside/"fictitious.txt",self.resources/"unlisted-hardlink")
        self.preflight_reject()

    def test_known_hardlink(self):
        path=self.resources/p.HOST_REL/"main.swift"
        os.link(path,self.outside/"known-alias")
        self.preflight_reject(reason="RESOURCE_NOT_PRIVATE_REGULAR")

    def test_known_file_symlink(self):
        path=self.resources/p.HOST_REL/"main.swift"
        path.unlink()
        path.symlink_to(self.outside/"fictitious.txt")
        self.preflight_reject(reason="RESOURCE_LINK")

    def test_known_fifo(self):
        path=self.resources/p.HOST_REL/"main.swift"
        path.unlink()
        os.mkfifo(path)
        self.preflight_reject(reason="RESOURCE_NOT_PRIVATE_REGULAR")

    def test_known_directory_symlink(self):
        path=self.resources/p.HOST_REL/"host"
        path.rename(self.outside/"host")
        path.symlink_to(self.outside/"host",target_is_directory=True)
        self.preflight_reject(reason="RESOURCE_LINK")

    def test_extra_regular(self):
        (self.resources/"unlisted-regular").write_text("unlisted")
        self.preflight_reject()

    def test_missing(self):
        (self.resources/p.HOST_REL/"main.swift").unlink()
        self.preflight_reject()

    def test_extra_empty_directory(self):
        (self.resources/"unlisted-empty").mkdir()
        self.preflight_reject()

    def test_pin_mutation(self):
        (self.resources/p.HOST_REL/"main.swift").write_text("changed")
        with self.assertRaisesRegex(ValueError,"RESOURCE_PIN_MISMATCH"):
            p.verify_resources(self.resources,self.before)

    def test_wrong_inventory(self):
        before=dict(self.before);before.pop("main.swift")
        with self.assertRaisesRegex(ValueError,"ASSEMBLY_PIN_INVENTORY_MISMATCH"):
            p.verify_resources(self.resources,before)

    def test_writer_reject_unexpected_data(self):
        target=self.root/"fresh"
        with self.assertRaisesRegex(ValueError,"WRITE_INVENTORY"):
            p.write_verified_tree(target,{**self.data,"unexpected":b"synthetic"},self.expected)
        self.assertFalse(target.exists())

    def test_writer_reject_bad_pin(self):
        target=self.root/"fresh"
        data=dict(self.data);data[str(p.HOST_REL/"main.swift")]=b"changed"
        with self.assertRaisesRegex(ValueError,"WRITE_INVENTORY"):
            p.write_verified_tree(target,data,self.expected)
        self.assertFalse(target.exists())

    def test_writer_refuse_existing_root(self):
        with self.assertRaises(FileExistsError):
            p.write_verified_tree(self.resources,self.data,self.expected)
        self.assertEqual(p.read_tree(self.resources,self.expected),self.data)

    def test_writer_refuse_root_symlink(self):
        target=self.root/"fresh"
        target.symlink_to(self.outside,target_is_directory=True)
        with self.assertRaises(FileExistsError):
            p.write_verified_tree(target,self.data,self.expected)
        self.assertEqual({x.name for x in self.outside.iterdir()},{"fictitious.txt"})

    def test_sibling_subset_does_not_read_unselected(self):
        top=self.resources/p.HOST_REL.parent.parent
        (top/"unrelated").write_text("ignored only by the explicit source-subset verifier")
        self.assertEqual(p.siblings(self.resources/p.HOST_REL),p.SIBLING_PINS)
        self.preflight_reject()

    def test_change_between_preflight_and_read(self):
        real_scan=p._scan
        victim=self.resources/p.HOST_REL/"main.swift"
        changed=False
        def changing_scan(*args,**kwargs):
            nonlocal changed
            result=real_scan(*args,**kwargs)
            if not changed:
                changed=True
                victim.write_bytes(victim.read_bytes()+b" ")
            return result
        with patch.object(p,"_scan",side_effect=changing_scan):
            with self.assertRaisesRegex(ValueError,"RESOURCE_CHANGED_BEFORE_READ"):
                p.verify_resources(self.resources,self.before)


if __name__ == "__main__":
    unittest.main(verbosity=2,defaultTest="ResourceGuards" if resources_only else None)
