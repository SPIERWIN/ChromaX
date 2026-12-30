#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial of the Ornata showcase as a tab of the official Synapse.
Never starts or stops Razer, never modifies its files, only listens on 127.0.0.1:3000."""
from __future__ import annotations
import argparse, fcntl, json, os, queue, re, signal, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE.parent/'SameRuntime'))
import led, razer_macros, relay, runtime
from runtime import log
FILES = {'/': 'landing.html', '/helper': 'landing.html', '/vitrine.mjs': 'landing.mjs', **{'/' + n: n for n in ('landing.mjs', 'helper.mjs', 'engine.mjs', 'hash.mjs', 'convert.mjs', 'middleware.mjs', 'brightness.mjs', 'recorder.mjs', 'numpad.mjs', 'lights.mjs', 'lights-card.mjs', 'ui-bridge.js', 'ui-bridge.css', 'panels.mjs', 'razer-tab.mjs', 'macro-tab.mjs', 'keyboard.mjs', 'showcase.html', 'showcase.css', 'showcase.mjs')}}
KINDS = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8'}
STATUS = {
    'host-ready': 'page du Helper chargée dans le moteur Razer',
    'helper-open': 'fenêtre de service du Helper ouverte, sans mise en veille',
    'helper-refused': 'ATTENTION: fenêtre de service refusée; le Helper sera coupé par Razer après 2 min',
    'helper-failed': 'ECHEC: le Helper de la vitrine s\'est arrêté; quitter puis rouvrir Synapse',
    'no-api': 'ECHEC: la page est ouverte hors du moteur Razer',
    'tab-opened': "ONGLET: la vitrine est ouverte, onglet demandé dans Synapse, encore ouvert après 8 s",
    'tab-lost': "ECHEC: l'onglet s'est refermé tout de suite; voir le journal de Razer",
    'tab-refused': "onglet non ouvert dans Synapse après 15 s; essai dans une fenêtre",
    'window-opened': 'FENETRE: la vitrine est ouverte dans une fenêtre séparée',
    'window-refused': "ECHEC: ni l'onglet ni la fenêtre ne se sont ouverts",
    'keyboard-found': 'Ornata détectée par la vitrine',
    'mapping-on': 'changement de touche demandé',
    'mapping-accepted': 'TOUCHE: changement transmis au moteur, à vérifier en tapant',
    'keyboard-refused': "le moteur refuse l'Ornata",
    'mapping-refused': 'le moteur refuse le changement',
    'mapping-unsupported': 'fonction absente de cette version, clavier inchangé',
    'mapping-off': 'changement de touche annulé',
    'numpad-refused': 'le moteur refuse les touches Ver. Num et Arrêt défil; le reste du clavier est inchangé',
    'recording-refused': 'macro à la volée: enregistrement refusé par le moteur',
    'brightness-refused': "luminosité: le clavier n'a pas confirmé la commande",
    'undo-refused': 'ANNULATION REFUSEE: quitter Synapse',
}
# What the log and the page say when a light stays off.
LIGHT_FAILURES = {
    led.NO_PERMISSION: "VOYANTS: macOS n'autorise pas encore ChromaX LED; Réglages Système, Confidentialité et sécurité, Surveillance des entrées",
    led.BUSY: "VOYANTS: autorisés, mais macOS les refuse pour l'instant (écran verrouillé ?); nouvel essai automatique",
    led.NO_LIGHT: "VOYANTS: introuvables sur l'Ornata",
    led.FAILED: 'VOYANTS: commande refusée par macOS',
    led.MISSING: 'VOYANTS: programme ChromaX LED absent; relancer install.py',
}
RETRY = 15
BLINK = .3
# Seconds after the colours without the helper page, before the log says that the keys are not changed.
SILENT = 60
# Seconds between two looks at the permission: soon while it is missing, so that ChromaX shows the change by itself.
LOOK, LOOK_GRANTED = 3, 60
# Applications a key may open.
APPS = ('/Applications', '/Applications/Utilities', '/System/Applications', '/System/Applications/Utilities', '~/Applications')
def applications():
    found = {str(p) for d in APPS if (folder := Path(d).expanduser()).is_dir() for p in folder.glob('*.app')}
    return sorted(found, key=lambda p: Path(p).stem.casefold())

# The hand-over to the running engine took about 61 s on 2026-12-26 (issue 18).
LAUNCH_TIMEOUT = 120
STOP = False

class State:
    def __init__(self, files, mode='simple'):
        self.files = files; self.mode = mode; self.page = None; self.openings = 0; self.mapping = False; self.stopping = False; self.helper = -1e9; self.alone = None
        self.lit = {}; self.dark = None; self.queue = None; self.access = None; self.look = 0  # Lights that ChromaX changed, and why they stay off.
        self.colors = None  # Set by combined.py: 'starting' or 'ready'.
        self.razer = razer_macros.RazerMacros(log=log) if mode == 'windows' else None
        self.recording = razer_macros.Recording() if mode == 'windows' else None
        self.seen = set(); self.lock = threading.Lock()

    def shine(self, on, blink=''):
        """Lights these ones, makes the others blink, and puts out those that ChromaX had lit."""
        # In order, on its own thread: macOS may show its permission request meanwhile.
        with self.lock:
            if not self.queue:
                self.queue = queue.SimpleQueue()
                threading.Thread(target=self.shine_all, args=(self.queue, ), daemon=True).start()
        self.queue.put((frozenset(on), frozenset(blink)))

    def shine_all(self, wishes):
        on = blink = now = frozenset()
        while True:
            # Once allowed in the settings of macOS, the lights come on by themselves.
            try: on, blink = wishes.get(timeout=RETRY if self.dark in (led.NO_PERMISSION, led.BUSY) else BLINK if blink else None); now = on | blink
            except queue.Empty: now = on if now & blink else on | blink
            self.shine_one(now)

    def shine_one(self, on):
        # A light never used is never touched, and macOS asks for nothing.
        wanted = {name: name in on for name in led.LIGHTS if (name in on) != self.lit.get(name, False)}
        if not wanted: return
        result = led.set_lights(wanted, quiet=True) if self.dark == led.BUSY else led.set_lights(wanted)
        # macOS gives the same refusal without the permission and, with it, while the screen is locked.
        if result == led.NO_PERMISSION and led.access() == led.GRANTED: result = led.BUSY
        if result == led.OK: self.lit.update(wanted)
        elif result != self.dark: log(LIGHT_FAILURES[result])
        self.dark = None if result == led.OK else result
        if result in (led.NO_PERMISSION, led.MISSING): self.look = 0

    def look_access(self):
        """Has the permission read again when it is time, without waiting for the answer."""
        now = time.monotonic()
        if now < self.look: return
        self.look = now + 60  # One at a time.
        def read():
            self.access = led.access(); self.look = time.monotonic() + (LOOK_GRANTED if self.access == led.GRANTED else LOOK)
        threading.Thread(target=read, daemon=True).start()

    def watch(self, colors):
        """Says once in the log that the showcase helper is missing, and when it is back."""
        now = time.monotonic()
        if self.stopping or colors != 'ready': return
        if now - self.helper < HELPER_SILENCE:
            if self.alone == 0: log('Helper de la vitrine revenu')
            self.alone = None
        elif self.alone is None: self.alone = now
        elif self.alone and now - self.alone > SILENT:
            self.alone = 0; log('ATTENTION: le Helper de la vitrine ne répond pas; les touches réattribuées sont inactives')

    def public(self):
        if not self.stopping: self.look_access()
        with self.lock:
            colors = {'colors': self.colors()} if self.colors else {}
            if colors: self.watch(colors['colors'])
            macros = {'macros': self.razer.poll()} if self.razer else {}
            recording = {'recording': self.recording.poll()} if self.recording else {}
            lights = {'lights': self.dark} if self.dark else {}
            return {**colors, **macros, **recording, **lights, 'lightsAccess': self.access, 'caps': led.caps_lock(), 'page': self.page is not None, 'openings': self.openings, 'mapping': self.mapping, 'stopping': self.stopping, 'mode': self.mode,
                    'helper': time.monotonic() - self.helper < HELPER_SILENCE}

# The helper page always has a request waiting, renewed every 15 s.
WAIT, HELPER_SILENCE = 15, 20
def load():
    return {route: (BASE/name).read_bytes() for route, name in FILES.items()}

def handler(state):
    class Handler(BaseHTTPRequestHandler):
        timeout = 30
        def log_message(self, *_): pass
        def reply(self, code, body=b'', kind='text/plain; charset=utf-8', policy=None):
            self.send_response(code)
            for name, value in (('Content-Type', kind), ('Content-Length', str(len(body))), ('Cache-Control', 'no-store'),
                                ('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'no-referrer')):
                self.send_header(name, value)
            if policy: self.send_header('Content-Security-Policy', policy)
            self.end_headers()
            try: self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError): pass
        def do_GET(self):
            url = urlsplit(self.path); path = url.path; query = parse_qs(url.query)
            if self.headers.get('Host') != 'localhost:3000': return self.reply(403)
            if self.headers.get('Origin') not in (None, 'http://localhost:3000'): return self.reply(403)
            # Synapse may open the pages, no other site may drive the helper.
            if self.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site') and path not in ('/', '/showcase.html', relay.PAGE): return self.reply(403)
            if path in state.files: return self.reply(200, state.files[path], KINDS[Path(FILES[path]).suffix])
            if state.mode == 'windows' and path in relay.FRAMES: return self.reply(200, relay.EMPTY, KINDS['.html'], policy="default-src 'none'")
            if state.mode == 'windows' and relay.allowed(path):
                found = relay.fetch(path)
                return self.reply(200, *found, policy=relay.POLICY) if found else self.reply(404)
            if path == '/lights':
                on, blink = (query.get(name, [''])[0] for name in ('on', 'blink'))
                if not set(on + blink) <= set(led.LIGHTS): return self.reply(400)
                if not state.stopping: state.shine(on, blink)
                return self.reply(200, b'OK')
            if path == '/lights/settings': return self.reply(200 if led.open_settings() else 500)
            if path == '/apps': return self.reply(200, json.dumps(applications()).encode(), 'application/json')
            if path == '/razer-macros':
                with state.lock: found = {'stamp': state.razer.poll(), 'macros': state.razer.macros} if state.razer else {'stamp': None, 'macros': []}
                return self.reply(200, json.dumps(found).encode(), 'application/json')
            if path == '/state':
                return self.reply(200, json.dumps(state.public()).encode(), 'application/json')
            if path == '/state/next':
                state.helper = time.monotonic(); before = state.public()
                until(lambda: state.public() != before or state.stopping, WAIT)
                state.helper = time.monotonic()
                return self.reply(200, json.dumps(state.public()).encode(), 'application/json')
            if path in ('/page/open', '/page/close'):
                page = query.get('id', [''])[0]
                if not re.fullmatch(r'[0-9a-f-]{36}', page): return self.reply(400)
                with state.lock:
                    if path == '/page/open':
                        if state.stopping or state.page not in (None, page): return self.reply(409)
                        state.page = page; state.openings += 1
                    elif state.page == page:
                        state.page = None; log('vitrine fermée')
                return self.reply(200, b'OK')
            name = path.removeprefix('/status/')
            if path.startswith('/status/') and name in STATUS:
                with state.lock:
                    if name == 'mapping-on':
                        if state.stopping: return self.reply(409)
                        state.mapping = True
                    repeated = name == 'mapping-off' and not state.mapping
                    if name == 'mapping-off': state.mapping = False
                    state.seen.add(name)
                detail = re.sub(r"[^\w .,:;()'-]", '?', query.get('detail', [''])[0])[:120]
                if not repeated: log(STATUS[name] + (' (' + detail + ')' if detail else ''))
                if name == 'mapping-off': state.shine(())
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

def finish(state, pid, seconds=10):
    """Ask the pages to undo the mapping, then say whether they did."""
    with state.lock: state.stopping = True
    if state.queue: state.shine(())
    if not runtime.alive(pid): return True
    if state.mapping: log('annulation du changement de touche demandée')
    if until(lambda: not state.mapping or not runtime.alive(pid), seconds): return True
    log('ATTENTION: annulation non confirmée; quitter Synapse pour remettre le clavier en état')
    return False

def session(pid, mode):
    state = State(load(), mode)
    try: server = ThreadingHTTPServer(('127.0.0.1', runtime.PORT), handler(state))
    except OSError as e: raise RuntimeError('port 3000 déjà utilisé; arrêter d\'abord le Helper RGB') from e
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        if official() != pid: raise RuntimeError('Synapse a changé; rien n\'a été ouvert')
        child = runtime.native_launch('jstestrzdevice-tab')
        log('ouverture demandée à Synapse; cela peut prendre une minute')
        until(lambda: STOP or child.poll() is not None or not runtime.alive(pid), LAUNCH_TIMEOUT)
        if STOP: return
        if child.poll() is None: raise RuntimeError('le lancement ne se termine pas après %d s' % LAUNCH_TIMEOUT)
        if child.returncode: raise RuntimeError('lancement refusé: %s' % child.returncode)
        if not until(lambda: STOP or state.seen or not runtime.alive(pid), 30): raise RuntimeError('Synapse n\'a pas chargé la page du Helper')
        log('vitrine en service; Ctrl-C pour tout annuler et arrêter')
        while not STOP and runtime.alive(pid): time.sleep(.5)
    finally:
        finish(state, pid)
        # Let the pages read the stop once before the server goes away.
        if runtime.alive(pid): time.sleep(2.5)
        server.shutdown(); server.server_close()
        log('serveur local arrêté')

def stop(*_):
    global STOP; STOP = True

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='vérifier le moteur Razer sans rien ouvrir')
    parser.add_argument('--wait', type=int, default=300, help='durée max de l\'attente de Synapse, en secondes')
    parser.add_argument('--simple', action='store_true', help='vitrine maison, sans la page Windows de Razer')
    args = parser.parse_args()
    runtime.check_engine()
    log('moteur Razer connu et signature valide')
    if args.check: return
    mode = 'simple'
    if not args.simple:
        if relay.fetch(relay.PAGE): mode = 'windows'
        else: log('page Windows de Razer indisponible; vitrine maison utilisée')
    with helper_lock():
        log('attente de Synapse; l\'ouvrir normalement')
        until(lambda: STOP or official(), args.wait)
        pid = official()
        if STOP: return
        if not pid: raise RuntimeError('Synapse absent, ou autre instance Razer ouverte')
        # Synapse needs its window before a tab can join it.
        until(lambda: STOP, 7)
        if not STOP: session(pid, mode)

def helper_lock():
    """Same lock as the RGB helper: both use port 3000 and the same native window."""
    runtime.ROOT.mkdir(parents=True, exist_ok=True)
    guard = runtime.ROOT/'runtime.lock'
    if guard.is_symlink(): raise RuntimeError('verrou inattendu')
    lock = guard.open('a')
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as e:
        lock.close()
        raise RuntimeError('le Helper RGB est en marche; l\'arrêter avant cet essai') from e
    return lock

if __name__ == '__main__':
    os.umask(0o077)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(sig, stop)
    try: main()
    except Exception as e: log('STOP: ' + str(e)); raise SystemExit(1)
