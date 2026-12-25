#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Create a distinct companion HTML candidate from exact, original PR12 + QA base.
No Razer, device, network, installer, physical input, or native effect."""
import argparse
import hashlib
import importlib.util
from pathlib import Path
import re
import stat

ROOT = Path(__file__).resolve().parent
QA = ROOT.parent/'GUI'/'make_harness.py'
QA_PIN = '2c1f53e00f0a532f126b02d79bd96883be31b6fa45ebb803fa1b6213952bf737'
BASE_HOST = 'e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f'
BASE_RENDERER = '30b4c0265fd9b395000fe303fc325020bacd1908d4907ebfe9bc53e710b45983'
BASE_HTML = '5850673fb81b631ad4d91b78a7f31a626c57561b06407bc44aa54dfb5e29d22c'
PIN_SUMMARY = 'cf928f9aac6d28ad2842bc334c9cb5f511a03dfdf06a6a61b01f57f21d303ae6'
PIN_PANEL = 'a86c876fc15cd292be2e18720820da09791b714cee04379e7161ab7a6ec52e61'
ANCHOR = b'function paintState(state, view) {'
HOOK = b'\n  paintCompanionOverview(document.getElementById(\'companion-overview\'), state);'
MARKUP = '<aside id="companion-overview" aria-label="État des fonctions ChromaX"></aside>\n'
BODY_ANCHOR = '<section id="status-panel"'
ASSEMBLY_SUFFIX = ('Native','Experiments','InputConfigurator','dot-contract-wave','webkit-harness')

def sha(data): return hashlib.sha256(data).hexdigest()

def read_pinned(path, expected):
    info=path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink!=1:
        raise ValueError('REGULAR_FILE_REQUIRED')
    raw=path.read_bytes()
    if sha(raw)!=expected:
        raise ValueError('SOURCE_PIN_MISMATCH')
    return raw

def once(raw, a, b):
    if raw.count(a)!=1: raise ValueError('EXACT_ANCHOR_REQUIRED')
    return raw.replace(a,b,1)

def qa_module():
    read_pinned(QA, QA_PIN)
    spec=importlib.util.spec_from_file_location('qa_harness',QA)
    module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module

def candidate(base):
    if base.is_symlink() or not base.is_dir(): raise ValueError('BASE_DIRECTORY_REQUIRED')
    read_pinned(base/'main.swift',BASE_HOST)
    original=read_pinned(base/'renderer.js',BASE_RENDERER)
    original_html=read_pinned(base/'Harness.html',BASE_HTML)
    h=qa_module()
    if h.render(original)!=original_html: raise ValueError('QA_RECONSTRUCTION_MISMATCH')
    summary=read_pinned(ROOT/'companion-summary.mjs',PIN_SUMMARY)
    panel=read_pinned(ROOT/'companion-panel.mjs',PIN_PANEL)
    summary=once(summary,b'export function companionSummary(',b'function companionSummary(')
    panel=once(panel,b"import {companionSummary} from './companion-summary.mjs';\n",b'')
    panel=once(panel,b'export function paintCompanionOverview(',b'function paintCompanionOverview(')
    renderer=summary+b'\n'+panel+b'\n'+once(original,ANCHOR,ANCHOR+HOOK)
    if re.search(br'</script',renderer,re.I): raise ValueError('UNSAFE_EMBEDDING')
    # Purely derived module state; exact QA source stays unchanged.
    h.BODY=once(h.BODY,BODY_ANCHOR,MARKUP+BODY_ANCHOR)
    h.REQUIRED_IDS=h.REQUIRED_IDS|{'companion-overview'}
    h.RENDERER_SHA=sha(renderer)
    html=h.render(renderer)
    return renderer, html, h

def output_location(base,destination):
    # The entire original assembly, not just its WebKit host, is protected.
    # Resolve parent aliases before checking containment. This also covers a
    # symlink parent redirecting an apparently external output into source.
    if base.is_symlink():
        raise ValueError('BASE_DIRECTORY_REQUIRED')
    canonical_base=base.resolve(strict=True)
    if tuple(canonical_base.parts[-len(ASSEMBLY_SUFFIX):])!=ASSEMBLY_SUFFIX:
        raise ValueError('BASE_ASSEMBLY_PATH_REQUIRED')
    assembly=canonical_base.parents[len(ASSEMBLY_SUFFIX)-1]
    source_roots=[ROOT,ROOT.parent/'PORTAGE',ROOT.parent/'GUI']
    # Protect source trees associated with the supplied assembly as well, if
    # the generator and the original assembly are in different work areas.
    source_roots += [assembly.parent/name for name in ('PORTAGE','GUI','COMPANION')]
    protected=[assembly]+[p.resolve(strict=True) for p in source_roots if p.exists()]
    if destination.name in ('','.','..'):
        raise ValueError('OUTPUT_NAME_REQUIRED')
    parent=destination.parent.resolve(strict=True)
    if not parent.is_dir():
        raise ValueError('OUTPUT_PARENT_DIRECTORY_REQUIRED')
    output=parent/destination.name
    if any(output.is_relative_to(p) for p in protected):
        raise ValueError('OUTPUT_INSIDE_PROTECTED_TREE')
    # Check the final directory itself without following links, including
    # dangling links. Never create via a destination symlink or overwrite.
    if output.is_symlink() or output.exists():
        raise FileExistsError(str(output))
    return output

def generate(base,destination):
    output=output_location(base,destination)
    renderer,html,_=candidate(base)
    # Re-evaluate original path and parent after read-only assembly work;
    # do not follow a parent alias that changed during the generation.
    if output_location(base,destination)!=output:
        raise ValueError('OUTPUT_PARENT_CHANGED')
    output.mkdir(exist_ok=False)
    for name,data in [('renderer.js',renderer),('Harness.html',html)]:
        with (output/name).open('xb') as f: f.write(data)
    return {'rendererSHA256':sha(renderer),'htmlSHA256':sha(html)}

if __name__=='__main__':
    import json
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base',type=Path)
    parser.add_argument('destination',type=Path)
    args=parser.parse_args()
    print(json.dumps(generate(args.base,args.destination),sort_keys=True))
