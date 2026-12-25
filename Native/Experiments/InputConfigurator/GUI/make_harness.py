#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Generate an original local HTML shell for the **exact PR12 renderer**.

Input must be a disposable PORTAGE assembly. Never touches Razer, hardware,
accounts or original PORTAGE files. No bridge emulation; Swift is still needed.
"""
import argparse
import base64
import hashlib
from pathlib import Path
from html.parser import HTMLParser
import re

HOST_SHA = "e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f"
RENDERER_SHA = "30b4c0265fd9b395000fe303fc325020bacd1908d4907ebfe9bc53e710b45983"
BUTTON_IDS = frozenset("""
native community open-local select deselect refresh initialize proposal
bridge-prepare bridge-confirm undo-owned reconcile-read profile-create
profile-clone clear-overrides macro-create-one macro-create-two text-create-symbols
text-create-sample inherit
""".split())
LIST_IDS = frozenset("""
capabilities profile-list source-list destination-list macro-list text-list assignment-list
""".split())
HIDDEN_IDS = frozenset("""
workspace product-tabs editor canvas-block contract-details diagnostic initialize
""".split())
REQUIRED_IDS = BUTTON_IDS | LIST_IDS | HIDDEN_IDS | frozenset("""
startup-state event status-panel badge title detail fixture-name scope-caps
contract-state selected host-lifecycle reconciliation bridge-state identity-state
draft local-state canvas active-profile source-label current-assignment
""".split())

CSS = """*{box-sizing:border-box}
[hidden]{display:none!important}
html{background:#171a20;color:#e9edf4;font:14px/1.55 system-ui,sans-serif}
body{max-width:1180px;margin:0 auto;padding:24px}
header,section,aside{border:1px solid #4b5563;border-radius:8px;padding:14px;margin:12px 0;background:#222832}
h1,h2,h3{margin:0 0 10px;line-height:1.25}
p{margin:8px 0}
button{border:1px solid #7794b4;border-radius:5px;background:#303b49;color:#f5f8fc;padding:8px 11px;margin:3px;cursor:pointer}
button:focus-visible{outline:3px solid #f7c55e}
button[aria-pressed=true]{background:#345e77;border-color:#a5d8ff}
button:disabled{opacity:.52;cursor:not-allowed}
.badge{display:inline-block;padding:2px 9px;border:1px solid #a5d8ff;border-radius:999px}
svg{display:block;width:100%;height:auto;background:#171a20}
svg text{font-size:2.1px;fill:#edf2f8;pointer-events:none}
svg .unknown{fill:#454d57;stroke:#8290a0;stroke-width:.35}
svg .known{fill:#24556e;stroke:#a5d8ff;stroke-width:.5}
svg .active{stroke:#f7c55e;stroke-width:1.1}
svg .assigned{fill:#61784b}
svg .clickable{cursor:pointer}
ul{padding-left:22px;margin:5px 0}
#source-list,#destination-list{padding:0;list-style:none}
#scope-caps,#startup-state,#event{overflow-wrap:anywhere}
.note{border-left:3px solid #f7c55e;padding-left:10px}
"""

# Deliberately original, no vendor branding or historical layout. All controls
# begin disabled and hidden until the exact existing renderer proves readiness.
BODY = """<header>
<h1>ChromaX — banc fictif autonome</h1>
<p class="note">Grille arbitraire de 105 cellules. Aucun lien physique avec l’Ornata, aucune frappe observée, aucun effet matériel ou Synapse.</p>
<nav aria-label="Choix du banc">
<button type="button" id="native" disabled aria-pressed="false">Référence catalogue Mac</button>
<button type="button" id="community" disabled aria-pressed="false">Fixture communautaire</button>
<button type="button" id="open-local" disabled>Ouvrir la personnalisation fictive</button>
</nav>
<p id="startup-state" role="status">Attente du moteur fictif.</p>
</header>
<section id="status-panel" data-state="waiting" aria-label="État du configurateur">
<p><span id="badge" class="badge">En attente</span></p>
<h2 id="title">En attente du configurateur</h2>
<p id="detail">Initialisation du moteur de test exclusivement.</p>
<p id="fixture-name">Aucun nom de fixture confirmé</p>
<p id="scope-caps">Capacités matérielles non confirmées</p>
<p id="contract-state"></p>
<p id="selected"></p>
<div>
<button type="button" id="select" disabled>Sélectionner la fixture</button>
<button type="button" id="deselect" disabled>Désélectionner</button>
<button type="button" id="refresh" disabled>Relire</button>
<button type="button" id="initialize" disabled hidden>Initialiser le profil fictif</button>
</div>
<p id="event" role="status"></p>
</section>
<section id="workspace" hidden aria-label="Personnalisation fictive">
<h2 id="product-tabs" hidden>Personnalisation des cellules fictives</h2>
<div id="canvas-block" hidden><svg id="canvas" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Grille de démonstration arbitraire, pas un clavier physique"></svg></div>
<div id="editor" hidden>
<h3>Profils</h3>
<p id="active-profile"></p><p id="local-state"></p>
<button type="button" id="profile-create" disabled>Créer un profil</button>
<button type="button" id="profile-clone" disabled>Cloner le profil</button>
<ul id="profile-list"></ul>
<h3>Positions et intentions locales</h3>
<p id="source-label"></p><p id="current-assignment"></p>
<div id="source-list" role="group" aria-label="Associations fictives de départ"></div>
<div id="destination-list" role="group" aria-label="Associations fictives de destination"></div>
<button type="button" id="inherit" disabled>Hériter</button>
<button type="button" id="clear-overrides" disabled>Effacer les surcharges fictives</button>
<ul id="assignment-list"></ul>
<h3>Macros inertes</h3>
<button type="button" id="macro-create-one" disabled>Créer exemple 1</button>
<button type="button" id="macro-create-two" disabled>Créer exemple 2</button>
<ul id="macro-list"></ul>
<h3>Textes fictifs</h3>
<button type="button" id="text-create-symbols" disabled>Créer exemple symboles</button>
<button type="button" id="text-create-sample" disabled>Créer texte exemple</button>
<ul id="text-list"></ul>
<button type="button" id="undo-owned" disabled>Annuler la dernière intention locale possédée</button>
<button type="button" id="reconcile-read" disabled>Relire sans écriture</button>
<p id="reconciliation"></p>
</div>
</section>
<aside id="diagnostic" hidden aria-label="Diagnostic du contrat fictif">
<h2>Contrat de test</h2>
<p id="host-lifecycle"></p>
<div id="contract-details" hidden>
<p id="identity-state"></p><ul id="capabilities"></ul>
<button type="button" id="proposal" disabled>Préparer un brouillon</button>
<p id="draft"></p>
<button type="button" id="bridge-prepare" disabled>Préparer conversion fictive</button>
<button type="button" id="bridge-confirm" disabled>Confirmer intention locale</button>
<p id="bridge-state"></p>
</div>
</aside>"""


def sha(data):
    return hashlib.sha256(data).hexdigest()


def csp_hash(raw):
    return base64.b64encode(hashlib.sha256(raw).digest()).decode("ascii")


class Document(HTMLParser):
    """Small structure check on this closed markup, never a browser claim."""
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.ids = {}
        self.code = {"script": [], "style": []}
        self.in_block = None
        self.csp = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if len(a) != len(attrs):
            self.errors.append("duplicate attribute")
        if tag in {"iframe", "frame", "object", "embed", "link", "base", "form", "img", "input", "textarea"}:
            self.errors.append("unexpected tag")
        if any(key.lower().startswith("on") or key in {"src", "href", "action", "style"} for key in a):
            self.errors.append("unexpected attribute")
        if "id" in a:
            if a["id"] in self.ids:
                self.errors.append("duplicate id")
            self.ids[a["id"]] = (tag, a)
        if tag in self.code:
            if self.in_block is not None or self.code[tag]:
                self.errors.append("duplicate or nested inline block")
            self.in_block = tag
        if tag == "meta" and a.get("http-equiv", "").lower() == "content-security-policy":
            self.csp.append(a.get("content", ""))

    def handle_endtag(self, tag):
        if self.in_block == tag:
            self.in_block = None

    def handle_data(self, data):
        if self.in_block:
            self.code[self.in_block].append(data)


def validate_document(html, renderer):
    d = Document()
    d.feed(html)
    d.close()
    if d.errors or set(d.ids) != REQUIRED_IDS:
        raise ValueError("DOM_ID_OR_STRUCTURE_MISMATCH")
    for id in BUTTON_IDS:
        tag, attrs = d.ids[id]
        if tag != "button" or attrs.get("type") != "button" or "disabled" not in attrs:
            raise ValueError("INITIAL_CONTROL_STATE")
    if any("hidden" not in d.ids[id][1] for id in HIDDEN_IDS):
        raise ValueError("INITIAL_HIDDEN_STATE")
    if d.ids["canvas"][0] != "svg" or d.ids["canvas"][1].get("xmlns") != "http://www.w3.org/2000/svg":
        raise ValueError("CANVAS_TYPE")
    if len(d.code["script"]) != 1 or d.code["script"][0].encode() != renderer:
        raise ValueError("INLINE_RENDERER_MISMATCH")
    if len(d.code["style"]) != 1 or d.code["style"][0] != CSS:
        raise ValueError("INLINE_STYLE_MISMATCH")
    expected = policy(renderer)
    if d.csp != [expected]:
        raise ValueError("CSP_MISMATCH")
    # Direct lookups/bind calls must exist, even when renderer tests use DOM auto-creation.
    direct = set(re.findall(r"""(?:\$\(|getElementById\(|bind\()\s*['"]([a-z-]+)['"]""", renderer.decode()))
    if not direct <= REQUIRED_IDS:
        raise ValueError("UNBOUND_RENDERER_IDS")


def policy(renderer):
    return ("default-src 'none'; "
            f"script-src 'sha256-{csp_hash(renderer)}'; "
            f"style-src 'sha256-{csp_hash(CSS.encode())}'; "
            "connect-src 'none'; img-src 'none'; media-src 'none'; "
            "object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'")


def render(renderer):
    if sha(renderer) != RENDERER_SHA or re.search(br"</script", renderer, re.I):
        raise ValueError("RENDERER_PIN_OR_UNSAFE_EMBEDDING")
    html = ('<!doctype html>\n<html lang="fr"><head><meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f'<meta http-equiv="Content-Security-Policy" content="{policy(renderer)}">\n'
            '<title>ChromaX — banc fictif autonome</title>'
            f'<style>{CSS}</style></head><body>{BODY}'
            f'<script>{renderer.decode("utf-8")}</script></body></html>\n')
    validate_document(html, renderer)
    return html.encode("utf-8")


def generate(host):
    if host.is_symlink() or not host.is_dir():
        raise ValueError("ASSEMBLY_DIRECTORY_REQUIRED")
    for name, expected in [("main.swift", HOST_SHA), ("renderer.js", RENDERER_SHA)]:
        p = host / name
        if p.is_symlink() or not p.is_file() or sha(p.read_bytes()) != expected:
            raise ValueError("ASSEMBLY_PIN_MISMATCH")
    html = render((host / "renderer.js").read_bytes())
    output = host / "Harness.html"
    with output.open("xb") as f:
        f.write(html)
    return sha(html)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("host", type=Path)
    print("HARNESS_STRUCTURE_PASS", generate(parser.parse_args().host))

