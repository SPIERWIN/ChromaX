# SPDX-License-Identifier: GPL-3.0-or-later
"""Synthetic fixtures only; no claim about physical device or current catalogue."""
import copy
import unittest
from compatibility_report import report, VERSION, DEPENDENCIES

K542 = {"product_id":542,"usb_vid":"1532","usb_pid":"021E"}
KMAC = {"product_id":1200,"usb_vid":"1234","usb_pid":"9A01"}
KNEW = {"product_id":1201,"usb_vid":"1234","usb_pid":"9A02"}
KUNKNOWN = {"product_id":1202,"usb_vid":"1234","usb_pid":"9A03"}
# Only K542's declarative registry values are historical. All catalogue and
# evidence entries below are invented fixtures rather than live catalogues.
def registry(key, verified=False):
    return dict(key, name="Razer Ornata Chroma (original)" if verified else "Fictional keyboard",
                status="local-verified" if verified else "candidate",
                module="Native/hid542_live" if verified else None,
                evidence="VALIDATION.md" if verified else None,
                official_connected="not-validated")

def catalog(key, mac, windows):
    return {"identity":key.copy(), "mac":mac,
            "mac_ref":"a"*64 if mac in ("listed","unlisted") else None,
            "windows":windows,
            "windows_ref":"b"*64 if windows=="public-reference" else None}

def receipt(key, cap, role="target", state="current"):
    return {"identity":key.copy(),"capability":cap,"role":role,"state":state,"receipt":"c"*64}

def req(key=K542):
    return {"version":VERSION,"identity":key.copy(),
            "registry":[registry(K542,True),registry(KMAC),registry(KNEW)],
            "catalogue":[catalog(K542,"unlisted","public-reference"),
                         catalog(KMAC,"listed","refused"),
                         catalog(KNEW,"unlisted","unknown")],
            "evidence":[]}

class Routes(unittest.TestCase):
    def check(self, q, route):
        saved=copy.deepcopy(q)
        r=report(q)
        self.assertEqual(r["route"],route)
        self.assertEqual(q,saved)
        self.assertFalse(r["evidence_authenticated"])
        self.assertFalse(any(r["authority"].values()))
        return r

    def test_mac_prefers_native_even_windows_refused(self):
        self.check(req(KMAC),"native-reference-only")

    def test_windows_reference_never_means_install(self):
        r=self.check(req(),"candidate-windows-reference-review")
        self.assertEqual(r["registry_status"],"local-verified")
        self.assertEqual(set(r["missing_capability_receipts"]),set(DEPENDENCIES))

    def test_candidate_source_missing(self):
        self.check(req(KNEW),"candidate-reference-missing")

    def test_unknown_registry(self):
        q=req(KUNKNOWN); q["catalogue"].append(catalog(KUNKNOWN,"listed","public-reference"))
        q["evidence"].append(receipt(KUNKNOWN,"usb_identity"))
        r=self.check(q,"registry-candidate-required")
        self.assertEqual(r["capabilities"]["usb_identity"]["state"],"not-attested")

    def test_same_product_wrong_usb(self):
        q=req(dict(K542,usb_pid="BEEF"))
        self.check(q,"identity-conflict")

    def test_same_usb_wrong_product(self):
        self.check(req(dict(K542,product_id=9000)),"identity-conflict")

    def test_catalogue_conflict(self):
        q=req();q["catalogue"][0]=catalog(dict(K542,usb_pid="BEEF"),"listed","unknown")
        r=self.check(q,"identity-conflict")
        self.assertIsNone(r["catalogue"])

    def test_evidence_conflict(self):
        q=req();q["evidence"]=[receipt(dict(K542,usb_pid="BEEF"),"usb_identity")]
        self.check(q,"identity-conflict")

    def test_mac_unknown_no_windows_fallback(self):
        q=req();q["catalogue"][0]=catalog(K542,"unknown","public-reference")
        self.check(q,"catalogue-review-needed")

    def test_mac_refused_never_windows_fallback(self):
        q=req();q["catalogue"][0]=catalog(K542,"refused","public-reference")
        self.check(q,"mac-access-refused")

    def test_windows_refused(self):
        q=req();q["catalogue"][0]=catalog(K542,"unlisted","refused")
        self.check(q,"windows-reference-refused")

    def test_no_catalogue(self):
        q=req();q["catalogue"]=[]
        self.check(q,"catalogue-review-needed")

    def test_case_normalized_usb(self):
        self.check(req(dict(K542,usb_pid="021e")),"candidate-windows-reference-review")

    def test_no_inheritance(self):
        q=req(KNEW);q["evidence"]=[receipt(K542,"usb_identity"),receipt(K542,"studio_rgb")]
        r=self.check(q,"candidate-reference-missing")
        self.assertTrue(all(v["state"]=="not-attested" for v in r["capabilities"].values()))

    def test_historical_rgb_does_not_promote_native_or_current(self):
        q=req();q["evidence"]=[receipt(K542,"studio_rgb",state="historical")]
        r=self.check(q,"candidate-windows-reference-review")
        self.assertEqual(r["capabilities"]["studio_rgb"]["state"],"historical")
        self.assertIn("studio_rgb",r["missing_capability_receipts"])
        self.assertEqual(r["capabilities"]["native_view"]["state"],"not-attested")

    def test_fixture_and_witness_never_current(self):
        q=req();q["evidence"]=[receipt(K542,"usb_identity",role="fixture",state="synthetic"),
                              receipt(K542,"chromax_view",role="witness")]
        r=self.check(q,"candidate-windows-reference-review")
        self.assertEqual(r["capabilities"]["usb_identity"]["state"],"synthetic")
        self.assertEqual(r["capabilities"]["chromax_view"]["state"],"reference-only")
        self.assertEqual(set(r["missing_capability_receipts"]),set(DEPENDENCIES))

    def test_current_receipt_requires_dependencies(self):
        q=req();q["evidence"]=[receipt(K542,"native_assignment")]
        r=self.check(q,"candidate-windows-reference-review")
        self.assertEqual(r["capabilities"]["native_assignment"]["state"],"receipt-incomplete")
        self.assertEqual(r["capabilities"]["native_assignment"]["missing_prerequisites"],
                         ["macro_selection","layout_verified"])

    def test_valid_chain_does_not_grant_any_authority(self):
        q=req();q["evidence"]=[receipt(K542,cap) for cap in DEPENDENCIES]
        r=self.check(q,"candidate-windows-reference-review")
        self.assertEqual(r["missing_capability_receipts"],[])
        self.assertTrue(all(v["state"]=="receipt-current" for v in r["capabilities"].values()))

    def test_refusal_kept_separate(self):
        q=req();q["evidence"]=[receipt(K542,"macro_selection",state="refused"),
                              receipt(K542,"macro_selection",role="fixture",state="synthetic")]
        r=self.check(q,"candidate-windows-reference-review")
        self.assertEqual(r["capabilities"]["macro_selection"]["state"],"refused")

    def test_duplicate_registry_product(self):
        q=req();q["registry"].append(registry(dict(K542,usb_pid="BEEF")))
        with self.assertRaisesRegex(ValueError,"DUPLICATE_REGISTRY_ID"): report(q)

    def test_duplicate_registry_usb(self):
        q=req();q["registry"].append(registry(dict(K542,product_id=8000)))
        with self.assertRaisesRegex(ValueError,"DUPLICATE_REGISTRY_ID"): report(q)

    def test_duplicate_catalogue(self):
        q=req();q["catalogue"].append(copy.deepcopy(q["catalogue"][0]))
        with self.assertRaisesRegex(ValueError,"DUPLICATE_CATALOGUE_ID"): report(q)

    def test_duplicate_evidence(self):
        q=req();q["evidence"]=[receipt(K542,"usb_identity")]*2
        with self.assertRaisesRegex(ValueError,"DUPLICATE_EVIDENCE"): report(q)

    def test_reject_fake_identity_or_serial_field(self):
        q=req();q["identity"]["serial"]="synthetic"
        with self.assertRaisesRegex(ValueError,"INVALID_FIELDS"): report(q)

    def test_reject_bool_product(self):
        q=req(dict(K542,product_id=True))
        with self.assertRaisesRegex(ValueError,"INVALID_PRODUCT"): report(q)

    def test_reject_invalid_usb(self):
        q=req(dict(K542,usb_pid="0x21e"))
        with self.assertRaisesRegex(ValueError,"INVALID_USB"): report(q)

    def test_reject_unpinned_mac(self):
        q=req();q["catalogue"][0]["mac_ref"]=None
        with self.assertRaisesRegex(ValueError,"INVALID_MAC_REFERENCE"): report(q)

    def test_reject_unpinned_windows(self):
        q=req();q["catalogue"][0]["windows_ref"]="invalid"
        with self.assertRaisesRegex(ValueError,"INVALID_WINDOWS_REFERENCE"): report(q)

    def test_reject_fixture_current(self):
        q=req();q["evidence"]=[receipt(K542,"usb_identity",role="fixture",state="current")]
        with self.assertRaisesRegex(ValueError,"INVALID_EVIDENCE_STATE"): report(q)

    def test_reject_unvalidated_role(self):
        q=req();q["evidence"]=[receipt(K542,"usb_identity",role="admin")]
        with self.assertRaisesRegex(ValueError,"INVALID_ROLE"): report(q)

    def test_reject_version(self):
        q=req();q["version"]="v2"
        with self.assertRaisesRegex(ValueError,"INVALID_VERSION"): report(q)

    def test_reject_candidate_with_adapter(self):
        q=req(KNEW);q["registry"][2]["module"]="not/a/qualified/adapter"
        with self.assertRaisesRegex(ValueError,"CANDIDATE_HAS_ADAPTER"): report(q)

    def test_reject_native_inferred_registry_status(self):
        q=req();q["registry"][0]["official_connected"]="validated"
        with self.assertRaisesRegex(ValueError,"INVALID_REGISTRY_STATE"): report(q)

    def test_reject_receipt_cross_capability_marker(self):
        q=req();q["evidence"]=[receipt(K542,"assume-everything")]
        with self.assertRaisesRegex(ValueError,"INVALID_CAPABILITY"): report(q)

if __name__=="__main__":
    unittest.main(verbosity=2)
