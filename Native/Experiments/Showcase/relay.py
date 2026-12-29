# SPDX-License-Identifier: GPL-3.0-or-later
"""Reads Razer's public Ornata page, for display on this computer only.
Nothing from Razer is stored in this repository. A copy stays in the user's own cache, so that the page
still opens offline or if Razer withdraws it."""
from __future__ import annotations
import hashlib, os, re, subprocess, tempfile
from pathlib import Path
HOST = 'https://apps.razer.com'
PAGE = '/synapse/products/542/ui/'
PREFIXES = (PAGE, '/synapse/assets/')
CACHE = Path.home()/'Library/Caches/ChromaX/vitrine-542'
KINDS = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
         '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.webp': 'image/webp', '.gif': 'image/gif',
         '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf'}
# Frames of the official page. Empty here, but they must load: Synapse takes one failed frame for a lost
# connection and replaces the whole tab with its own "No internet connection" page.
FRAMES = ('/rz-app-menu/', '/rz-user-profile-menu/', '/synapse/profiles/index.html')
EMPTY = b'<!doctype html><meta charset="utf-8"><title>ChromaX</title>'
# Razer's page refuses to change the Windows key, which is Cmd on a Mac. The Mac engine has no such limit:
# the key is taken out of the page's list of locked keys, and its tooltip shows what it was given.
# If Razer changes these lines, nothing is replaced and the key is locked again.
UNLOCK = ((b'["KEY_WINDOWS","DKM_KB_XBOX","KEY_FN"', b'["DKM_KB_XBOX","KEY_FN"'),
          (b'if("KEY_WINDOWS"===a.buttonKey||"KEY_FN"===a.buttonKey)', b'if("KEY_FN"===a.buttonKey)'))
CURL = '/usr/bin/curl'
LIMIT = 20_000_000
# The official page may only talk to this helper: no account, no statistics, no download.
POLICY = ("default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
          "font-src 'self' data:; media-src 'self'; frame-src 'self'; connect-src 'self'; worker-src 'none'; form-action 'none'; base-uri 'none'")

def allowed(path):
    return path.startswith(PREFIXES) and '..' not in path and '//' not in path and re.fullmatch(r'/[\w./@-]+', path, re.ASCII) is not None \
        and Path(path).name != 'service-worker.js' and (path == PAGE or Path(path).suffix in KINDS)

def download(path):
    """curl uses the system certificates. No redirect, no cookie, no personal header."""
    p = subprocess.run([CURL, '-q', '--silent', '--fail', '--proto', '=https', '--max-time', '25', '--max-filesize', str(LIMIT), HOST + path],
                       stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
    return p.stdout if p.returncode == 0 and 0 < len(p.stdout) <= LIMIT else None

def stored(path): return CACHE/hashlib.sha256(path.encode()).hexdigest()

def raw(path):
    file = stored(path)
    # Names under /static/ change with their content; the entry page is checked again each time.
    if path != PAGE and file.is_file(): return file.read_bytes()
    data = download(path)
    if data is None: return file.read_bytes() if file.is_file() else None
    CACHE.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(dir=CACHE)
    with os.fdopen(fd, 'wb') as f: f.write(data)
    os.replace(name, file)
    return data

def fetch(path):
    """(content, type) ready to serve, or None."""
    if not allowed(path): return None
    data = raw(path)
    if data is None: return None
    suffix = '.html' if path == PAGE else Path(path).suffix
    if suffix == '.html':
        text = data.decode()
        if text.count('<head>') != 1: return None
        data = text.replace('<head>', '<head><script src="/ui-bridge.js"></script><link rel="stylesheet" href="/ui-bridge.css">').encode()
    elif suffix == '.js':
        # The page gets the stand-in of ui-bridge.js instead of the engine.
        data = re.sub(rb'\bapiElectron\b', b'chromaxElectron', data)
        for locked, free in UNLOCK: data = data.replace(locked, free)
    return data, KINDS[suffix]
