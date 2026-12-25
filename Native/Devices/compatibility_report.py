# SPDX-License-Identifier: GPL-3.0-or-later
"""Original ChromaX decision/report prototype; data only, never authority.

Inputs are declarations or receipts already reviewed elsewhere. This module
does not authenticate evidence, resolve URLs, download, load adapters, inspect
devices or grant capabilities. A receipt's digest is only a correlation label.
"""
import re

VERSION = "chromax.compatibility-report.v1"
ID_FIELDS = {"product_id", "usb_vid", "usb_pid"}
REG_FIELDS = ID_FIELDS | {"name", "status", "module", "evidence", "official_connected"}
CAT_FIELDS = {"identity", "mac", "mac_ref", "windows", "windows_ref"}
EVID_FIELDS = {"identity", "role", "capability", "state", "receipt"}
DEPENDENCIES = {
    "usb_identity": (),
    "lighting_reference": ("usb_identity",),
    "lighting_adapter": ("lighting_reference",),
    "studio_rgb": ("lighting_adapter",),
    "dashboard_games": ("usb_identity",),
    "ui_reference": ("usb_identity",),
    "layout_verified": ("usb_identity",),
    "host_contract": ("ui_reference",),
    "chromax_view": ("host_contract",),
    "native_view": ("host_contract", "usb_identity"),
    "appengine_from_chromax": ("chromax_view",),
    "appengine_from_native": ("native_view",),
    "input_observation": ("usb_identity", "layout_verified"),
    "macro_selection": ("native_view", "appengine_from_native"),
    "chromax_assignment": ("chromax_view", "input_observation"),
    "native_assignment": ("macro_selection", "layout_verified"),
    "chromax_persistence": ("chromax_assignment",),
    "native_persistence": ("native_assignment",),
}

def need(condition, code):
    if not condition:
        raise ValueError(code)

def fields(x, expected):
    need(type(x) is dict and set(x) == expected, "INVALID_FIELDS")

def identity(x):
    fields(x, ID_FIELDS)
    p = x["product_id"]
    need(type(p) is int and 0 < p <= 2147483647, "INVALID_PRODUCT")
    ids = []
    for name in ("usb_vid", "usb_pid"):
        v = x[name]
        need(type(v) is str and re.fullmatch(r"[0-9a-fA-F]{4}", v) is not None,
             "INVALID_USB")
        ids.append(v.upper())
    return (p, *ids)

def ident_dict(x):
    return dict(zip(("product_id", "usb_vid", "usb_pid"), x))

def get_identity(row):
    return identity({k: row[k] for k in ID_FIELDS})

def digest(x):
    return type(x) is str and re.fullmatch(r"[0-9a-f]{64}", x) is not None

def bounded_text(x):
    return type(x) is str and 0 < len(x.strip()) <= 256 and len(x) <= 256 and x.isprintable()

def rows(x):
    need(type(x) is list and len(x) <= 4096, "INVALID_ROWS")
    return x

def registry_index(registry):
    idx, products, usb = {}, set(), set()
    for row in rows(registry):
        fields(row, REG_FIELDS)
        key = get_identity(row)
        need(key[0] not in products and key[1:] not in usb, "DUPLICATE_REGISTRY_ID")
        need(bounded_text(row["name"]), "INVALID_NAME")
        need(row["status"] in ("candidate", "local-verified") and
             row["official_connected"] == "not-validated", "INVALID_REGISTRY_STATE")
        for name in ("module", "evidence"):
            need(row[name] is None or bounded_text(row[name]), "INVALID_REFERENCE")
        need(row["status"] != "local-verified" or
             (row["module"] is not None and row["evidence"] is not None), "MISSING_REFERENCE")
        if row["status"] == "candidate":
            need(row["module"] is None and row["evidence"] is None, "CANDIDATE_HAS_ADAPTER")
        # Deliberately omit module/evidence strings from output; do not load them.
        idx[key] = row["status"]
        products.add(key[0]); usb.add(key[1:])
    return idx

def catalogue_index(catalogue):
    out, products, usb = {}, set(), set()
    for row in rows(catalogue):
        fields(row, CAT_FIELDS)
        key = identity(row["identity"])
        need(key[0] not in products and key[1:] not in usb, "DUPLICATE_CATALOGUE_ID")
        need(row["mac"] in ("listed", "unlisted", "unknown", "refused"), "INVALID_MAC_STATE")
        need(row["windows"] in ("public-reference", "unknown", "unavailable", "refused"),
             "INVALID_WINDOWS_STATE")
        need(digest(row["mac_ref"]) if row["mac"] in ("listed", "unlisted")
             else row["mac_ref"] is None, "INVALID_MAC_REFERENCE")
        need(digest(row["windows_ref"]) if row["windows"] == "public-reference"
             else row["windows_ref"] is None, "INVALID_WINDOWS_REFERENCE")
        out[key] = row.copy()
        products.add(key[0]); usb.add(key[1:])
    return out

def evidence_index(evidence):
    out = {}
    for row in rows(evidence):
        fields(row, EVID_FIELDS)
        key = identity(row["identity"])
        cap, role, state = (row["capability"], row["role"], row["state"])
        need(type(cap) is str and cap in DEPENDENCIES, "INVALID_CAPABILITY")
        need(role in ("target", "witness", "fixture"), "INVALID_ROLE")
        need(state in ("historical", "current", "refused") if role != "fixture"
             else state == "synthetic", "INVALID_EVIDENCE_STATE")
        need(digest(row["receipt"]), "INVALID_RECEIPT")
        k = (key, cap, role)
        need(k not in out, "DUPLICATE_EVIDENCE")
        out[k] = {"role": role, "state": state, "receipt": row["receipt"]}
    return out

def collides(key, index):
    return any(k != key and (k[0] == key[0] or k[1:] == key[1:]) for k in index)

def matrix(key, evidence, admitted):
    out = {}
    for cap, deps in DEPENDENCIES.items():
        facts = [evidence[(key,cap,r)] for r in ("target","witness","fixture")
                 if admitted and (key,cap,r) in evidence]
        target = next((f for f in facts if f["role"] == "target"), None)
        missing = [d for d in deps if out[d]["state"] != "receipt-current"]
        if target is not None:
            state = target["state"]
            if state == "current":
                status = "receipt-current" if not missing else "receipt-incomplete"
            else:
                status = state
        elif any(f["role"] == "witness" for f in facts):
            status = "reference-only"
        elif facts:
            status = "synthetic"
        else:
            status = "not-attested"
        out[cap] = {"state": status, "requires": list(deps),
                    "missing_prerequisites": missing, "reported_receipts": facts}
    return out

def report(request):
    """Return a descriptive plan and evidence gaps; no side effects or authority."""
    fields(request, {"version","identity","registry","catalogue","evidence"})
    need(request["version"] == VERSION, "INVALID_VERSION")
    key = identity(request["identity"])
    reg = registry_index(request["registry"])
    cat = catalogue_index(request["catalogue"])
    ev = evidence_index(request["evidence"])
    # Conflicting product or USB identities are not silently normalized.
    conflict = (collides(key, reg) or collides(key, cat)
                or collides(key, {e[0] for e in ev}))
    known = key in reg and not conflict
    ref = cat.get(key) if known else None
    if conflict:
        route = "identity-conflict"
    elif not known:
        route = "registry-candidate-required"
    elif ref is None or ref["mac"] == "unknown":
        route = "catalogue-review-needed"
    elif ref["mac"] == "refused":
        route = "mac-access-refused"
    elif ref["mac"] == "listed":
        route = "native-reference-only"
    elif ref["windows"] == "refused":
        route = "windows-reference-refused"
    elif ref["windows"] == "public-reference":
        route = "candidate-windows-reference-review"
    else:
        route = "candidate-reference-missing"
    m = matrix(key, ev, known)
    return {
        "version": VERSION,
        "identity": ident_dict(key),
        "registry_status": reg.get(key) if known else None,
        "route": route,
        "catalogue": None if ref is None else {k: ref[k] for k in CAT_FIELDS - {"identity"}},
        "capabilities": m,
        "missing_capability_receipts": [k for k,v in m.items() if v["state"] != "receipt-current"],
        "evidence_authenticated": False,
        "authority": {"download": False, "install": False, "hardware_access": False,
                      "native_admission": False, "configuration_write": False},
    }
