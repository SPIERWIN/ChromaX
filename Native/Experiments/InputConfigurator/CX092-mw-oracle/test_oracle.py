"""Contre-exemples de portée/provenance, sur métadonnées et doubles exclusivement."""
import copy
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

import oracle

HERE = Path(__file__).parent
FIXTURES = HERE.parent
CATALOG_BYTES = (HERE / "catalog.json").read_bytes()
CATALOG = oracle.strict_json(CATALOG_BYTES)
LOCK = (HERE / "catalog.sha256").read_text().strip()
REPORT = oracle.strict_json((HERE / "observations.json").read_bytes())
READ = oracle.fixture_reader(FIXTURES)
SOURCE_BYTES = {pin["ref"]: READ(pin["ref"]) for pin in CATALOG["sources"].values()}


def check(report=None, catalog_bytes=CATALOG_BYTES, lock=LOCK, source_bytes=None, verifier=oracle.verify):
    return verifier(catalog_bytes, lock, REPORT if report is None else report,
                    (SOURCE_BYTES if source_bytes is None else source_bytes).__getitem__)


def changed(cid=0, fact=None, **fields):
    report = copy.deepcopy(REPORT)
    target = report["corpora"][cid]
    if fact is not None:
        target = target["facts"][fact]
    target.update(fields)
    return report


class OracleTests(unittest.TestCase):
    def denied(self, report, reason):
        with self.assertRaisesRegex(oracle.Refusal, reason):
            check(report)

    def test_documentary_baseline(self):
        result = check()
        self.assertEqual(result["verdict"], "documentary-consistent")
        self.assertFalse(result["raw_vendor_bytes_verified"])
        self.assertEqual(len(result["corpora"]), 5)

    def test_missing_is_not_zero(self):
        self.denied(changed(1, 0, state="zero-occurrence", value=0), "fact-assertion")

    def test_missing_cannot_be_absence(self):
        self.denied(changed(1, 0, state="absent", value=[]), "fact-assertion")

    def test_unreported_export_is_not_zero_occurrence(self):
        self.denied(changed(0, 4, state="zero-occurrence", value=0), "fact-assertion")

    def test_windows_mac_same_product(self):
        self.denied(changed(1, identity=REPORT["corpora"][2]["identity"]), "identity-mismatch")

    def test_647_688_substitution(self):
        self.denied(changed(2, identity=REPORT["corpora"][4]["identity"]), "identity-mismatch")

    def test_build_substitution(self):
        identity = dict(REPORT["corpora"][2]["identity"], build="2609301522")
        self.denied(changed(2, identity=identity), "identity-mismatch")

    def test_ui_is_not_mw(self):
        identity = dict(REPORT["corpora"][0]["identity"], layer="ui")
        self.denied(changed(0, identity=identity), "identity-mismatch")

    def test_fact_cross_system(self):
        self.denied(changed(2, 2, identity=REPORT["corpora"][1]["identity"]), "fact-identity")

    def test_fact_wrong_column(self):
        provenance = copy.deepcopy(REPORT["corpora"][2]["facts"][2]["provenance"])
        provenance["locator"]["column"] = 3
        self.denied(changed(2, 2, provenance=provenance), "fact-provenance")

    def test_fact_without_provenance(self):
        self.denied(changed(0, 2, provenance=None), "fact-provenance")

    def test_fact_changed_value(self):
        self.denied(changed(0, 2, value="11 (analogique v2), 4"), "fact-assertion")

    def test_manifest_missing(self):
        self.denied(changed(0, manifest={"state": "not-observed"}), "manifest-mismatch")

    def test_manifest_other_system(self):
        self.denied(changed(2, manifest=REPORT["corpora"][0]["manifest"]), "manifest-mismatch")

    def test_invented_manifest(self):
        self.denied(changed(4, manifest=REPORT["corpora"][2]["manifest"]), "manifest-mismatch")

    def test_manifest_changed_hash(self):
        manifest = copy.deepcopy(REPORT["corpora"][0]["manifest"])
        manifest["record"]["sha256"] = "0" * 64
        self.denied(changed(0, manifest=manifest), "manifest-mismatch")

    def test_names_do_not_prove_capability(self):
        capabilities = dict(REPORT["corpora"][2]["capabilities"], macro="demonstrated")
        self.denied(changed(2, capabilities=capabilities), "capability-not-demonstrated")

    def test_report_count_does_not_prove_analog(self):
        capabilities = dict(REPORT["corpora"][4]["capabilities"], analog="demonstrated")
        self.denied(changed(4, capabilities=capabilities), "capability-not-demonstrated")

    def test_unknown_capability(self):
        capabilities = dict(REPORT["corpora"][0]["capabilities"], invented="not-demonstrated")
        self.denied(changed(0, capabilities=capabilities), "capability-not-demonstrated")

    def test_missing_corpus(self):
        report = copy.deepcopy(REPORT)
        report["corpora"].pop()
        self.denied(report, "corpus-coverage")

    def test_duplicate_corpus(self):
        report = copy.deepcopy(REPORT)
        report["corpora"][1] = report["corpora"][0]
        self.denied(report, "corpus-coverage")

    def test_missing_fact(self):
        report = copy.deepcopy(REPORT)
        report["corpora"][0]["facts"].pop()
        self.denied(report, "fact-coverage")

    def test_duplicate_fact(self):
        report = copy.deepcopy(REPORT)
        report["corpora"][0]["facts"][1] = report["corpora"][0]["facts"][0]
        self.denied(report, "fact-coverage")

    def test_source_changed_hash_same_length(self):
        source_bytes = copy.deepcopy(SOURCE_BYTES)
        ref = CATALOG["sources"]["comparison"]["ref"]
        source_bytes[ref] = source_bytes[ref].replace(b"542", b"543", 1)
        with self.assertRaisesRegex(oracle.Refusal, "source-hash-changed"):
            check(source_bytes=source_bytes)

    def test_catalog_self_repin_refused(self):
        altered = copy.deepcopy(CATALOG)
        altered["corpora"]["W542"]["identity"]["product"] = 543
        with self.assertRaisesRegex(oracle.Refusal, "catalog-hash-changed"):
            check(catalog_bytes=json.dumps(altered).encode())

    def test_duplicate_escaped_json_key(self):
        with self.assertRaisesRegex(oracle.Refusal, "duplicate-json-key"):
            oracle.strict_json('{"build":1,"bu\\u0069ld":2}')

    def test_zero_occurrence_on_pinned_double_only(self):
        catalog = copy.deepcopy(CATALOG)
        report = copy.deepcopy(REPORT)
        data = b"synthetic original witness; no vendor code"
        ref = "double.txt"
        catalog["sources"]["double"] = {"ref": ref, "sha256": oracle.digest(data), "bytes": len(data)}
        fact = {"state": "zero-occurrence", "value": 0,
                "provenance": {"source": "double", "scope": "whole-pinned-file", "literal": "setKeyMapping"}}
        catalog["corpora"]["W542"]["facts"]["Rapports décrits par le modèle"] = fact
        report["corpora"][0]["facts"][2].update(fact)
        payload = json.dumps(catalog).encode()
        sources = dict(SOURCE_BYTES, **{ref: data})
        self.assertEqual(check(report, payload, oracle.digest(payload), sources)["verdict"], "documentary-consistent")
        # Même source/empreinte, occurrence non nulle : refus du faux zéro.
        data += b" setKeyMapping"
        catalog["sources"]["double"].update(sha256=oracle.digest(data), bytes=len(data))
        payload = json.dumps(catalog).encode()
        sources[ref] = data
        with self.assertRaisesRegex(oracle.Refusal, "nonzero-occurrence"):
            check(report, payload, oracle.digest(payload), sources)

    def test_public_fixture_scope_and_states(self):
        result = check()
        self.assertEqual(len(result["corpora"]), 5)
        states = [state for c in result["corpora"] for state in c["facts"].values()]
        self.assertEqual(states.count("reported-document"), 10)
        self.assertEqual(states.count("not-observed"), 20)
        self.assertEqual(sum(len(c["capabilities"]) for c in result["corpora"]), 30)
        self.assertTrue(all(c["manifest"] == "recorded-metadata" for c in result["corpora"]))
        self.assertTrue(all("observed_http" not in c["manifest"]["record"]
                            for c in REPORT["corpora"]))

    def test_reject_path_traversal_and_arbitrary_file(self):
        read = oracle.fixture_reader(FIXTURES)
        for ref in ("../README.md", "/etc/passwd", "CX041-port/../README.fr.md"):
            with self.assertRaisesRegex(oracle.Refusal, "unapproved-fixture-reference"):
                read(ref)

    def test_reject_symlink_fixture(self):
        with tempfile.TemporaryDirectory(prefix="cx092-symlink-") as folder:
            root = Path(folder)
            d = root / "CX041-port"
            d.mkdir()
            (d / "README.fr.md").symlink_to(FIXTURES / "CX041-port" / "README.fr.md")
            with self.assertRaisesRegex(oracle.Refusal, "fixture-path-not-regular"):
                oracle.fixture_reader(root)("CX041-port/README.fr.md")

    def test_inventory_reject_cross_platform_url(self):
        data = SOURCE_BYTES[CATALOG["sources"]["inventory"]["ref"]]
        data = data.replace(b"https://apps.razer.com/", b"https://apps-mac.razer.com/", 1)
        with self.assertRaisesRegex(oracle.Refusal, "inventory-url"):
            oracle.inventory_records(data)

    def test_inventory_reject_incomplete_and_duplicate_roles(self):
        data = SOURCE_BYTES[CATALOG["sources"]["inventory"]["ref"]]
        row = data.splitlines(keepends=True)[1]
        with self.assertRaisesRegex(oracle.Refusal, "inventory-coverage"):
            oracle.inventory_records(data.replace(row, b"", 1))
        with self.assertRaisesRegex(oracle.Refusal, "inventory-role"):
            oracle.inventory_records(data + row)

    def test_inventory_reject_bad_hash_and_role_filename(self):
        data = SOURCE_BYTES[CATALOG["sources"]["inventory"]["ref"]]
        row = data.splitlines()[1].split(b"\t")
        with self.assertRaisesRegex(oracle.Refusal, "inventory-hash"):
            oracle.inventory_records(data.replace(row[4], b"0", 1))
        with self.assertRaisesRegex(oracle.Refusal, "inventory-role-filename"):
            oracle.inventory_records(data.replace(b"/mw/manifest.json", b"/mw/other.json", 1))

    def test_cli_success_and_failure(self):
        command = ["python3", str(HERE / "oracle.py"), "--catalog", str(HERE / "catalog.json"),
                   "--catalog-sha256", LOCK, "--fixtures", str(FIXTURES), "--report"]
        result = subprocess.run(command + [str(HERE / "observations.json")], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["verdict"], "documentary-consistent")
        with tempfile.TemporaryDirectory(prefix="cx092-double-") as folder:
            path = Path(folder) / "invalid.json"
            path.write_text(json.dumps(changed(1, identity=REPORT["corpora"][2]["identity"])))
            result = subprocess.run(command + [str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            self.assertEqual(result.stdout, "")
            self.assertIn("identity-mismatch", result.stderr)


if __name__ == "__main__":
    unittest.main()
