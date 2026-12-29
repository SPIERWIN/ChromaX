#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial: ChromaX as a companion window of the running Razer engine, like Chroma.
Never starts or stops Razer, never modifies its files, only listens on 127.0.0.1:3000."""
from __future__ import annotations
import argparse, fcntl, json, os, signal, sys, threading, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit
BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE.parent/'SameRuntime'))
import runtime
from runtime import log
FILES = {'/': 'landing.html', **{'/' + n: n for n in ('landing.mjs', 'companion.html', 'companion.css', 'companion.mjs', 'model.mjs', 'catalog.json')}}
KINDS = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json'}
STATUS = {
    'host-ready': 'page du Helper chargée dans le moteur Razer',
    'no-api': 'ECHEC: la page est ouverte hors du moteur Razer',
    'window-opened': 'COMPAGNON: la page ChromaX est chargée, à vérifier à l\'œil',
    'window-refused': "ECHEC: la fenêtre ChromaX ne s'est pas ouverte",
}
CHOICES = ('portage', 'maison')
# The hand-over to the running engine took about 61 s on 2026-12-26 (issue 18).
LAUNCH_TIMEOUT = 120
STOP = False

class State:
    def __init__(self, choice_file):
        self.files = {route: (BASE/name).read_bytes() for route, name in FILES.items()}
        self.choice_file = choice_file; self.opened = False; self.seen = set()
        try: saved = choice_file.read_text().strip()
        except (OSError, ValueError): saved = ''
        self.choice = saved if saved in CHOICES else CHOICES[0]
    def choose(self, name):
        temporary = self.choice_file.with_suffix('.tmp')
        temporary.write_text(name + '\n'); temporary.replace(self.choice_file)
        self.choice = name
    def view(self):
        # The RGB helper cannot run during this trial (same port); no showcase is served yet.
        return {'opened': self.opened, 'colors': 'paused', 'choice': self.choice, 'showcases': []}

def handler(state):
    class Handler(BaseHTTPRequestHandler):
        timeout = 5 # A silent connection must not block this single-threaded server.
        def log_message(self, *_): pass
        def reply(self, code, body=b'', kind='text/plain; charset=utf-8'):
            self.send_response(code)
            for name, value in (('Content-Type', kind), ('Content-Length', str(len(body))), ('Cache-Control', 'no-store'),
                                ('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'no-referrer')):
                self.send_header(name, value)
            self.end_headers()
            try: self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError): pass
        def do_GET(self):
            path = urlsplit(self.path).path
            if self.headers.get('Host') != 'localhost:3000': return self.reply(403)
            if self.headers.get('Origin') not in (None, 'http://localhost:3000'): return self.reply(403)
            # The engine may open the two pages, no other site may drive the helper.
            if self.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site') and path not in ('/', '/companion.html'): return self.reply(403)
            if path in state.files:
                if path == '/companion.html': state.opened = True
                return self.reply(200, state.files[path], KINDS[Path(FILES[path]).suffix])
            if path == '/state': return self.reply(200, json.dumps(state.view()).encode(), 'application/json')
            if path.startswith('/choice/') and path.removeprefix('/choice/') in CHOICES:
                try: state.choose(path.removeprefix('/choice/'))
                except OSError: return self.reply(500)
                log('vitrine choisie: ' + state.choice)
                return self.reply(200, b'OK')
            name = path.removeprefix('/status/')
            if path.startswith('/status/') and name in STATUS:
                if name not in state.seen: log(STATUS[name])
                state.seen.add(name)
                return self.reply(200, b'OK')
            return self.reply(404)
    return Handler

def official():
    """Pid of the only official engine, else None."""
    try: found = runtime.processes()
    except Exception: return None
    return found[0][0] if found and len(found[0]) == 1 and not found[1] else None

def until(condition, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if condition(): return True
        time.sleep(.25)
    return False

def session(pid):
    state = State(runtime.ROOT/'companion-choice.txt')
    try: server = HTTPServer(('127.0.0.1', runtime.PORT), handler(state))
    except OSError as e: raise RuntimeError('port 3000 déjà utilisé; arrêter d\'abord le Helper RGB ou la vitrine') from e
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        if official() != pid: raise RuntimeError('Synapse a changé; rien n\'a été ouvert')
        child = runtime.native_launch('jstestrzdevice-tab')
        log('ouverture demandée au moteur; cela peut prendre une minute')
        until(lambda: STOP or child.poll() is not None or not runtime.alive(pid), LAUNCH_TIMEOUT)
        if STOP or not runtime.alive(pid): return
        if child.poll() is None: raise RuntimeError('le lancement ne se termine pas après %d s' % LAUNCH_TIMEOUT)
        if child.returncode: raise RuntimeError('lancement refusé: %s' % child.returncode)
        if not until(lambda: STOP or state.seen or not runtime.alive(pid), 30): raise RuntimeError('le moteur n\'a pas chargé la page du Helper')
        log('compagnon en service; Ctrl-C pour arrêter')
        while not STOP and runtime.alive(pid): time.sleep(.5)
    finally:
        server.shutdown(); server.server_close()
        log('serveur local arrêté')

def helper_lock():
    """Same lock as the RGB helper: both use port 3000 and the same native window."""
    runtime.ROOT.mkdir(parents=True, exist_ok=True)
    guard = runtime.ROOT/'runtime.lock'
    if guard.is_symlink(): raise RuntimeError('verrou inattendu')
    lock = guard.open('a')
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as e:
        lock.close()
        raise RuntimeError('le Helper RGB ou la vitrine est en marche; l\'arrêter avant cet essai') from e
    return lock

def stop(*_):
    global STOP; STOP = True

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='vérifier le moteur Razer sans rien ouvrir')
    parser.add_argument('--wait', type=int, default=300, help='durée max de l\'attente de Synapse, en secondes')
    args = parser.parse_args()
    runtime.check_engine()
    log('moteur Razer connu et signature valide')
    if args.check: return
    with helper_lock():
        log('attente de Synapse; l\'ouvrir normalement')
        until(lambda: STOP or official(), args.wait)
        pid = official()
        if STOP: return
        if not pid: raise RuntimeError('Synapse absent, ou autre instance Razer ouverte')
        until(lambda: STOP, 7)
        if not STOP: session(pid)

if __name__ == '__main__':
    os.umask(0o077)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(sig, stop)
    try: main()
    except Exception as e: log('STOP: ' + str(e)); raise SystemExit(1)
