#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Colours and showcase together: the RGB helper of SameRuntime, with the showcase served beside it.
Same options as runtime.py. The RGB helper keeps all its checks and always goes first."""
from __future__ import annotations
import os, signal
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
import relay, showcase
from showcase import runtime
RgbSession = runtime.Session
MODE = 'windows'

class Session(RgbSession):
    """One cycle of the RGB helper, plus the state of the showcase."""
    def __init__(self, pid, data, valid=runtime.alive):
        self.show = showcase.State(showcase.load(), MODE)
        self.show.colors = lambda: 'ready' if runtime.READY in self.status else 'starting'
        extra = b'<script type="module" src="/combined.mjs"></script>'
        super().__init__(pid, {**data, 'landing.html': data['landing.html'] + extra}, valid)
    @property
    def stopping(self): return self.show.stopping
    @stopping.setter
    def stopping(self, value):
        # The keys go back to normal while the server still answers.
        if value and not self.show.stopping: showcase.finish(self.show, self.pid)
    def handler(self):
        Colours, Showcase = super().handler(), showcase.handler(self.show)
        class Both(Showcase):
            def do_GET(self):
                path = urlsplit(self.path).path
                mine = path not in ('/', '/landing.mjs', '/control-stop.txt', '/proceed.txt') and not path.startswith(runtime.PREFIX) \
                    and path.removeprefix('/status/') not in runtime.STATUS
                return Showcase.do_GET(self) if mine else Colours.do_GET(self)
        return Both

def install():
    if not hasattr(runtime, 'run_session'): raise RuntimeError('version du Helper RGB trop ancienne pour la marche commune')
    showcase.FILES.setdefault('/combined.mjs', 'combined.mjs')
    runtime.Session = Session
    # The showcase keeps one request waiting: one thread per request.
    runtime.HTTPServer = ThreadingHTTPServer

def main():
    global MODE
    install()
    if not relay.fetch(relay.PAGE):
        MODE = 'simple'; runtime.log('page Windows de Razer indisponible; vitrine maison utilisée')
    runtime.main()

if __name__ == '__main__':
    os.umask(0o077)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(sig, runtime.stop)
    try: main()
    except Exception as e: runtime.log('STOP: ' + str(e)); raise SystemExit(1)
