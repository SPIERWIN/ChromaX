#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Read-only diagnostic extension of the existing original companion candidate.

No transport change, report upload, hardware, native admission or Razer action.
A report is a declarative build snapshot, not a runtime discovery or permission.
"""
import hashlib
import types
import json
from pathlib import Path
import re
import stat

ROOT = Path(__file__).resolve().parent
COMPANION_PIN = '061d72596d19573347b37b63b57fd41c5a01a8c75615f7419d72008150d43eff'
ROUTER_PIN = '00f2114b9ec7802044bd6f40c48e0fd34069335c6b5b8793ec299aa76e27ac0a'
PANEL_PIN = 'acdbf3847ed12faeab00a4713a4dfc77e9e9fb7de88b34f50a21ef6f09f97e13'
BASE_RENDERER = 'b02b29e46d1e71537ca6a65f84e35e65aea63a8b5d3425947ee7040f8ce235c8'
BASE_HTML = 'a26cbab85893a6847d4fd6d93dc174c89c56903bcd47ac878835a5134a14c837'
ID = 'multidevice-diagnostics'
MARKUP = '<aside id="multidevice-diagnostics" aria-label="Diagnostic du catalogue par modèle"></aside>\n'
ANCHOR = b"  paintCompanionOverview(document.getElementById('companion-overview'), state);"
HOOK = b"\n  cxRefreshDiagnostic(state);"
LIMIT = 1048576

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def require_pin(raw, expected):
    if sha(raw) != expected:
        raise ValueError('SOURCE_PIN_MISMATCH')
    return raw

def read_pinned(path, expected):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError('REGULAR_FILE_REQUIRED')
    return require_pin(path.read_bytes(), expected)

def once(raw, a, b):
    if raw.count(a) != 1:
        raise ValueError('EXACT_ANCHOR_REQUIRED')
    return raw.replace(a, b, 1)

def strict_pairs(pairs):
    out = {}
    for key, value in pairs:
        if key in out:
            raise ValueError('DUPLICATE_JSON_KEY')
        out[key] = value
    return out

def reject_constant(_):
    raise ValueError('INVALID_JSON_CONSTANT')

def snapshot(router_raw, request_wire):
    """Derive only router-produced reports from a bounded declarative input."""
    require_pin(router_raw, ROUTER_PIN)
    if type(request_wire) is not str or len(request_wire) > LIMIT:
        raise ValueError('REQUEST_LIMIT')
    requests = json.loads(request_wire, object_pairs_hook=strict_pairs,
                          parse_constant=reject_constant)
    if type(requests) is not list or len(requests) > 64:
        raise ValueError('REQUEST_SHAPE')
    ns = {'__name__': 'chromax_readonly_report'}
    exec(compile(router_raw, 'compatibility_report.py', 'exec'), ns)
    reports = [ns['report'](request) for request in requests]
    identities = [row['identity'] for row in reports]
    if (len({x['product_id'] for x in identities}) != len(identities)
        or len({(x['usb_vid'], x['usb_pid']) for x in identities}) != len(identities)):
        raise ValueError('DUPLICATE_REPORT_IDENTITY')
    wire = json.dumps(reports, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
    if len(wire) > LIMIT:
        raise ValueError('REPORT_LIMIT')
    return wire

def decorate(renderer, html, qa, panel_raw, router_raw, request_wire):
    """Pure candidate extension; the exact prior renderer is otherwise unchanged."""
    require_pin(renderer, BASE_RENDERER)
    require_pin(html, BASE_HTML)
    require_pin(panel_raw, PANEL_PIN)
    if qa.render(renderer) != html:
        raise ValueError('COMPANION_RECONSTRUCTION_MISMATCH')
    wire = snapshot(router_raw, request_wire)
    # Encode the snapshot as an inert JS string. Escaping < prevents even
    # a future report field from introducing an HTML script closing sequence.
    literal = json.dumps(wire, ensure_ascii=True).replace('<', '\\u003c')
    panel = once(panel_raw, b'export const VERSION', b'const VERSION')
    panel = once(panel, b'export function paintMultiDeviceDiagnostics(', b'function paintMultiDeviceDiagnostics(')
    prefix = (b'const cxDiagnosticSnapshot = '+literal.encode('ascii')+b';\n'
              b'const cxPaintMultiDevice = (()=>{\n'+panel+
              b'\nreturn paintMultiDeviceDiagnostics;\n})();\n'
              b"function cxRefreshDiagnostic(state){let target;try{target=document.getElementById('multidevice-diagnostics');if(!target)return;target.hidden=true;cxPaintMultiDevice(target,state==='ready'||state==='native'?cxDiagnosticSnapshot:'[]');target.hidden=false;}catch{if(target){try{target.replaceChildren();}catch{}}}}\n")
    final = prefix + once(renderer, ANCHOR, ANCHOR + HOOK)
    if re.search(br'</script', final, re.I):
        raise ValueError('UNSAFE_EMBEDDING')
    qa.BODY = once(qa.BODY, '<section id="status-panel"', MARKUP + '<section id="status-panel"')
    qa.REQUIRED_IDS = qa.REQUIRED_IDS | {ID}
    qa.RENDERER_SHA = sha(final)
    return final, qa.render(final), qa

def load_pinned_source(path, expected, name):
    """Compile the verified bytes, never import/re-read the path or a pyc."""
    raw = read_pinned(path, expected)
    module = types.ModuleType(name)
    module.__file__ = str(path.absolute())
    exec(compile(raw, module.__file__, 'exec'), module.__dict__)
    return module

def pinned_companion():
    module = load_pinned_source(ROOT/'make_companion.py', COMPANION_PIN, 'cx_pinned_companion')
    # The published companion also uses a path loader for its pinned QA source.
    # Keep its source bytes and candidate logic unchanged, but use the same
    # verified-bytes loader for that one dependency in this derived instance.
    module.qa_module = lambda: load_pinned_source(module.QA, module.QA_PIN, 'cx_pinned_qa')
    return module

def candidate(base, router_path, request_wire):
    """Use original companion preflight and source pin, never the installed app."""
    renderer, html, qa = pinned_companion().candidate(base)
    return decorate(renderer, html, qa, read_pinned(ROOT/'multidevice-diagnostic-panel.mjs', PANEL_PIN),
                    read_pinned(router_path, ROUTER_PIN), request_wire)
