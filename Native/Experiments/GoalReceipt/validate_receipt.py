#!/usr/bin/env python3
"""Check an original declarative receipt for completeness, never authenticity."""
import argparse
import json
import re
import sys
from pathlib import Path

REVIEW = "sufficient-for-human-review"
INCOMPLETE = "incomplete"
WAITING = "native-waiting-claimed-not-complete"
MAX_BYTES = 65536
HEX = re.compile(r"[0-9a-f]{64}")
BUILD = re.compile(r"[0-9]+(?:\.[0-9]+){1,5}")


def digest(value):
    return isinstance(value, str) and HEX.fullmatch(value) is not None and value != "0" * 64


def one_of(*choices):
    return lambda v: isinstance(v, str) and v in choices


def fields(obj, spec):
    if not isinstance(obj, dict):
        return ["record is not an object"]
    errors = ["unexpected field (not retained)" for _ in obj.keys() - spec.keys()]
    for key, check in spec.items():
        if key not in obj:
            errors.append(f"{key}: missing")
        elif not check(obj[key]):
            errors.append(f"{key}: invalid or insufficient")
    return errors


# The hashes identify redacted documents or extracts held by the reviewer.
# They do not prove the documents exist or authenticate the source.
G1 = {
    "host": one_of("synapse-macos"),
    "window_owner": one_of("official-synapse-instance"),
    "surface": one_of("product-configurator", "admitted-companion"),
    "content": one_of("vendor-original", "community-original"),
    "visibility": one_of("user-visible"),
    "render_state": one_of("rendered-product", "detecting-device"),
    "launch_route": one_of("documented-user-route", "vendor-authorized-route"),
    "build": lambda v: isinstance(v, str) and BUILD.fullmatch(v) is not None,
    "instance_ref": digest,
    "opening_ref": digest,
    "capture_ref": digest,
    "owner_observation_ref": digest,
    "launch_contract_ref": digest,
}
G2 = {
    "build": G1["build"],
    "instance_ref": digest,
    "opening_ref": digest,
    "goal1_capture_ref": digest,
    "contract_platform": one_of("macos"),
    "contract_caller": one_of("chroma-x-in-admitted-view"),
    "contract_ref": digest,
    "caller_admission_ref": digest,
    "execution_authorization_ref": digest,
    "operation_scope": one_of("non-sensitive-read-only-state"),
    "operation_contract_ref": digest,
    "request_origin": one_of("admitted-visible-view"),
    "request_destination": one_of("official-appengine-instance"),
    "request_ref": digest,
    "request_correlation_ref": digest,
    "response_origin": one_of("official-appengine-instance"),
    "response_destination": one_of("same-admitted-visible-view"),
    "response_status": one_of("successful-read"),
    "response_freshness": one_of("direct-correlated-response"),
    "response_ref": digest,
    "response_correlation_ref": digest,
    "response_state": lambda v: type(v) is bool,
    "responder_observation_ref": digest,
    "closure_ref": digest,
}


def validate(receipt):
    top = fields(receipt, {
        "schema": one_of("chromax-goal-receipt-v1"),
        "goal1": lambda v: isinstance(v, dict),
        "goal2": lambda v: v is None or isinstance(v, dict),
    })
    if top:
        return {"goal1": INCOMPLETE, "goal2": INCOMPLETE, "issues": top,
                "authenticity_checked": False}
    g1 = receipt["goal1"]
    g2 = receipt["goal2"]
    issues1 = fields(g1, G1)
    result1 = INCOMPLETE
    if not issues1:
        if g1["render_state"] == "detecting-device":
            result1 = WAITING
            issues1.append("native waiting claimed; complete product view not established")
        else:
            result1 = REVIEW
    issues2 = []
    result2 = INCOMPLETE
    if result1 != REVIEW:
        issues2.append("Goal 1 complete-render receipt required")
    if g2 is None:
        issues2.append("Goal 2 receipt absent")
    else:
        issues2 += fields(g2, G2)
        if not fields(g2, G2) and result1 == REVIEW:
            for a, b in (("build", "build"), ("instance_ref", "instance_ref"),
                         ("opening_ref", "opening_ref"),
                         ("goal1_capture_ref", "capture_ref")):
                if g2[a] != g1[b]:
                    issues2.append(f"{a}: not bound to same Goal 1 opening")
            if g2["request_correlation_ref"] != g2["response_correlation_ref"]:
                issues2.append("response not correlated to request")
            if g2["request_ref"] == g2["response_ref"]:
                issues2.append("distinct directional evidence extracts required")
            if not issues2:
                result2 = REVIEW
    return {"goal1": result1, "goal2": result2,
            "issues": ["goal1: " + e for e in issues1] +
                      ["goal2: " + e for e in issues2],
            "authenticity_checked": False}


def unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate key")
        result[key] = value
    return result


def no_constant(_):
    raise ValueError("invalid JSON constant")


def read_receipt(path):
    # The only data read is the file named explicitly by the reviewer.
    with Path(path).open("rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("receipt exceeds size limit")
    return json.loads(data.decode("utf-8"), object_pairs_hook=unique_pairs,
                      parse_constant=no_constant)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", help="explicit local JSON receipt")
    parser.add_argument("--goal", choices=("1", "2"), default="2",
                        help="requested completeness gate (default: 2)")
    args = parser.parse_args(argv)
    try:
        result = validate(read_receipt(args.receipt))
    except (ValueError, OSError, UnicodeError, RecursionError):
        print(json.dumps({"goal1": INCOMPLETE, "goal2": INCOMPLETE,
                          "issues": ["receipt could not be parsed"],
                          "authenticity_checked": False}))
        return 2
    print(json.dumps(result, indent=2))
    return 0 if result["goal" + args.goal] == REVIEW else 1


if __name__ == "__main__":
    sys.exit(main())
