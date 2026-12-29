#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial of the lights at the top of the Ornata, one after the other. Installs nothing, reads no key, leaves them off.
« ChromaX LED » must be built, and allowed in « Surveillance des entrées » : macOS asks at the first try."""
from __future__ import annotations
import argparse, signal, sys, time
import led
WORDS = {led.OK: 'transmis', led.NO_PERMISSION: 'pas encore autorisé par macOS', led.NO_LIGHT: 'introuvable', led.FAILED: 'refusé', led.MISSING: 'ChromaX LED absent : led.py --build'}

def trial(names, seconds, rounds, wait=time.sleep, say=print):
    """True when macOS took everything, lights off included."""
    good = True
    try:
        for turn in range(rounds):
            for name in names:
                answer = led.set_lights({name: True})
                if turn == 0 or answer != led.OK: say(f'LED {name} : {WORDS[answer]}')
                if answer != led.OK: return False
                wait(seconds)
                good &= led.set_lights({name: False}) == led.OK
        return good
    finally:
        answer = led.set_lights(dict.fromkeys(names, False)); say('Extinction : ' + WORDS[answer])

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seconds', type=float, default=4); parser.add_argument('--rounds', type=int, default=3)
    args = parser.parse_args()
    for sig in (signal.SIGTERM, signal.SIGHUP): signal.signal(sig, lambda *_: sys.exit(1))
    raise SystemExit(0 if trial(led.LIGHTS, args.seconds, args.rounds) else 1)
