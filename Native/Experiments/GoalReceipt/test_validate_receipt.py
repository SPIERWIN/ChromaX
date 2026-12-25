"""Synthetic tests: these data deliberately make no claim of native capability."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import validate_receipt as vr


def ref(label):
    return hashlib.sha256(("synthetic:" + label).encode()).hexdigest()


def fixture():
    g1 = {
        "host": "synapse-macos",
        "window_owner": "official-synapse-instance",
        "surface": "product-configurator",
        "content": "vendor-original",
        "visibility": "user-visible",
        "render_state": "rendered-product",
        "launch_route": "documented-user-route",
        "build": "1.2.3.4",
        **{k: ref(k) for k in vr.G1 if k.endswith("_ref")},
    }
    g2 = {
        "contract_platform": "macos",
        "contract_caller": "chroma-x-in-admitted-view",
        "operation_scope": "non-sensitive-read-only-state",
        "request_origin": "admitted-visible-view",
        "request_destination": "official-appengine-instance",
        "response_origin": "official-appengine-instance",
        "response_destination": "same-admitted-visible-view",
        "response_status": "successful-read",
        "response_freshness": "direct-correlated-response",
        "response_state": False,
        **{k: ref(k) for k in vr.G2 if k.endswith("_ref")},
        **{k: g1[k] for k in ("build", "instance_ref", "opening_ref")},
        "goal1_capture_ref": g1["capture_ref"],
    }
    g2["response_correlation_ref"] = g2["request_correlation_ref"]
    return {"schema": "chromax-goal-receipt-v1", "goal1": g1, "goal2": g2}


def cli(raw, goal="2"):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "explicit-receipt.json"
        path.write_text(raw, encoding="utf-8")
        p = subprocess.run(
            [sys.executable, str(Path(vr.__file__)), str(path), "--goal", goal],
            capture_output=True, text=True, check=False,
        )
        return p.returncode, json.loads(p.stdout)


class ReceiptTests(unittest.TestCase):
    def assert_rejected_g1(self, patch):
        candidate = fixture()
        candidate["goal1"].update(patch)
        result = vr.validate(candidate)
        self.assertEqual(result["goal1"], vr.INCOMPLETE)
        self.assertEqual(result["goal2"], vr.INCOMPLETE)
        self.assertFalse(result["authenticity_checked"])

    def assert_rejected_g2(self, patch):
        candidate = fixture()
        candidate["goal2"].update(patch)
        result = vr.validate(candidate)
        self.assertEqual(result["goal1"], vr.REVIEW)
        self.assertEqual(result["goal2"], vr.INCOMPLETE)
        self.assertFalse(result["authenticity_checked"])

    def test_synthetic_complete_only_review_even_false_read(self):
        result = vr.validate(fixture())
        self.assertEqual(result, {"goal1": vr.REVIEW, "goal2": vr.REVIEW,
                                  "issues": [], "authenticity_checked": False})

    def test_standalone(self):
        self.assert_rejected_g1({"host": "standalone-browser"})
        self.assert_rejected_g1({"window_owner": "independent-wkwebview"})

    def test_hidden_diagnostic_same_official_instance(self):
        self.assert_rejected_g1({"visibility": "hidden"})

    def test_generic_settings(self):
        self.assert_rejected_g1({"surface": "settings"})

    def test_global_shortcut_mount_not_product_view(self):
        self.assert_rejected_g1({"surface": "global-shortcut"})
        self.assert_rejected_g1({"visibility": "unknown",
                                 "render_state": "content-mounted"})

    def test_403(self):
        self.assert_rejected_g1({"render_state": "http-403"})

    def test_http_fetch_has_no_visual_evidence(self):
        self.assert_rejected_g1({"render_state": "http-200"})

    def test_unapproved_launch(self):
        self.assert_rejected_g1({"launch_route": "private-flag"})

    def test_native_waiting_does_not_unlock_goal2(self):
        candidate = fixture()
        candidate["goal1"]["render_state"] = "detecting-device"
        result = vr.validate(candidate)
        self.assertEqual(result["goal1"], vr.WAITING)
        self.assertEqual(result["goal2"], vr.INCOMPLETE)

    def test_standalone_waiting_not_native_waiting(self):
        self.assert_rejected_g1({"host": "standalone-browser",
                                 "render_state": "detecting-device"})

    def test_wrong_instance_even_correct_reply(self):
        self.assert_rejected_g2({"instance_ref": ref("other-instance")})

    def test_wrong_opening(self):
        self.assert_rejected_g2({"opening_ref": ref("old-opening")})

    def test_wrong_build(self):
        self.assert_rejected_g2({"build": "1.2.3.5"})

    def test_wrong_capture(self):
        self.assert_rejected_g2({"goal1_capture_ref": ref("old-capture")})

    def test_wrong_contract_platform(self):
        self.assert_rejected_g2({"contract_platform": "windows"})

    def test_wrong_contract_caller(self):
        self.assert_rejected_g2({"contract_caller": "native-cli"})

    def test_incoming_http_fetch_not_engine_read(self):
        self.assert_rejected_g2({
            "request_origin": "official-appengine-instance",
            "request_destination": "local-page-server",
            "response_origin": "local-page-server",
            "response_destination": "official-appengine-instance",
            "response_status": "http-200",
        })

    def test_rgb_reply(self):
        self.assert_rejected_g2({"response_origin": "rgb-helper"})

    def test_ordinary_runtime_reply_not_from_view(self):
        self.assert_rejected_g2({"request_origin": "background-process"})

    def test_stale_or_spontaneous_reply(self):
        self.assert_rejected_g2({"response_freshness": "cached"})
        self.assert_rejected_g2({"response_freshness": "unsolicited-event"})

    def test_ack_or_refusal(self):
        self.assert_rejected_g2({"response_status": "transport-ack"})
        self.assert_rejected_g2({"response_status": "denied"})
        self.assert_rejected_g2({"response_status": "timeout"})

    def test_no_correlation_same_opening(self):
        self.assert_rejected_g2({"response_correlation_ref": ref("other-event")})

    def test_single_direction_not_two_extracts(self):
        self.assert_rejected_g2({"response_ref": fixture()["goal2"]["request_ref"]})

    def test_mutation_not_read(self):
        self.assert_rejected_g2({"operation_scope": "write"})

    def test_bool_only_not_numeric_or_sensitive_string(self):
        for v in (1, 0, "true", None, {}, []):
            self.assert_rejected_g2({"response_state": v})

    def test_missing_every_required_field(self):
        for key in vr.G1:
            with self.subTest(goal=1, key=key):
                candidate = fixture()
                del candidate["goal1"][key]
                self.assertEqual(vr.validate(candidate)["goal1"], vr.INCOMPLETE)
        for key in vr.G2:
            with self.subTest(goal=2, key=key):
                candidate = fixture()
                del candidate["goal2"][key]
                self.assertEqual(vr.validate(candidate)["goal2"], vr.INCOMPLETE)

    def test_references_require_digest_not_raw_identifier(self):
        self.assert_rejected_g2({"caller_admission_ref": "not-a-digest"})
        self.assert_rejected_g1({"instance_ref": "0" * 64})

    def test_extra_keys_never_echo_raw_data(self):
        candidate = fixture()
        candidate["goal2"]["unknown-sensitive-field"] = "dummy-private-value"
        result = vr.validate(candidate)
        self.assertEqual(result["goal2"], vr.INCOMPLETE)
        self.assertNotIn("dummy-private-value", json.dumps(result))
        self.assertNotIn("unknown-sensitive-field", json.dumps(result))

    def test_non_object_and_wrong_schema(self):
        for obj in (None, [], {"schema": "wrong"}):
            self.assertEqual(vr.validate(obj)["goal1"], vr.INCOMPLETE)

    def test_cli_selected_goal_independent_from_absent_goal2(self):
        candidate = fixture()
        candidate["goal2"] = None
        raw = json.dumps(candidate)
        code, result = cli(raw, "1")
        self.assertEqual(code, 0)
        self.assertFalse(result["authenticity_checked"])
        self.assertEqual(result["goal2"], vr.INCOMPLETE)
        self.assertEqual(cli(raw, "2")[0], 1)

    def test_cli_duplicate_fields_nested(self):
        raw = json.dumps(fixture()).replace(
            '"response_state": false', '"response_state": true, "response_state": false'
        )
        code, result = cli(raw)
        self.assertEqual(code, 2)
        self.assertEqual(result["goal2"], vr.INCOMPLETE)

    def test_cli_incomplete_example(self):
        raw = (Path(__file__).parent / "incomplete.example.json").read_text()
        self.assertEqual(cli(raw, "1")[0], 1)

    def test_cli_invalid_json_bounds(self):
        for raw in ('{bad', '{"goal1":NaN}', " " * (vr.MAX_BYTES + 1)):
            self.assertEqual(cli(raw)[0], 2)


if __name__ == "__main__":
    unittest.main()
