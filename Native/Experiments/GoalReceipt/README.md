# Goal receipt check — documentary completeness only

Original, offline, dependency-free Python 3 validator. It neither launches nor
contacts Synapse/App Engine, inspects processes, checks files named by hashes,
reads a device, sends a request, nor stages an integration. It does not replace
PreviewWitness's inert visibility server or establish any new admission path.
The input is a **declared** report supplied by a reviewer, not a sensor.

```sh
python3 validate_receipt.py incomplete.example.json --goal 1
python3 -m unittest -v test_validate_receipt.py
```

The example is intentionally incomplete and exits 1. Exit 0 means the selected
goal is structurally **sufficient for human review**, not accepted or
authenticated. Exit 1 means evidence incomplete; 2 means invalid/unreadable
input. The validator always outputs `authenticity_checked: false`. There is no
"goal achieved" status. A person must check the actual redacted evidence,
its provenance, the supported launch/authorization contract, and the same
opening binding. Never fabricate a digest or use this as a runtime capability
check.

## Goal 1

Required fields are defined in the `G1` schema. The visible product
configurator or admitted companion must be owned by the real official Synapse
instance on macOS, reached by a documented or vendor-authorized route.
`build` is the observed version string, and the references are SHA-256 digests
of redacted evidence/extracts under the reviewer's control. Capture, observation
of ownership, launch contract and instance/opening evidence must actually be
reviewed. A claimed native waiting state is **intermediate only**, explicitly
not complete; a standalone or hidden waiting surface is incomplete even as
a native waiting claim. Generic settings (including the official Global Shortcut page), 403, browser
views, diagnostic windows, raw HTTP successes and mounted-content events
with unknown visibility cannot qualify. They can be separately recorded as
intermediate observations without promoting the goal.

## Goal 2

Required fields are defined in `G2`. Goal 1 full render is prerequisite.
The same build, instance, opening and capture references must match. The
authorized contract must describe a non-sensitive read-only Boolean state
operation on Mac, available to ChromaX from the admitted view. Evidence must
document the contract, caller admission, execution authorization, operation,
the request and its direct response observed in the view, official responder
attribution, and closure. An opaque correlation digest binds request and
response; distinct SHA-256 references identify directional evidence extracts,
even when those extracts came from a common recording. A real successful
read returning false is not itself an error. Cached observations, unrelated
runtime replies, inbound page fetches, acknowledgements and denials are not
successful reads. The report never requests a mapping or device identity.

Store no account data, PID, serial, raw tokens, local paths, private endpoints,
or vendor binaries in a receipt. Use only declared enums and digests, with
original evidence retained privately; the validator cannot verify that
the actual evidence is redacted. Synthetic positive fixtures in the tests
are fabricated by design and not proof of any real capability.
