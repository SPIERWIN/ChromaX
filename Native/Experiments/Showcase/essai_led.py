#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial of the lights at the top of the Ornata, one after the other. Installs nothing, reads no key, leaves them off.
M and G use the commands of Razer; 1 and S are the standard Num Lock and Scroll Lock lights.
All of them need the macOS permission « Surveillance des entrées »."""
from __future__ import annotations
import argparse, signal, sys, time
import led
def word(code): return 'introuvable' if code is None else 'transmis' if code == 0 else 'refusé par macOS (0x%08x)' % code

def trial(keyboard, names, seconds, rounds, wait=time.sleep, say=print):
    try:
        for turn in range(rounds):
            for name in names:
                code = keyboard.set(name, True)
                if turn == 0: say(f'LED {name} : {word(code)}')
                if code == 0: wait(seconds)
                keyboard.set(name, False)
    finally:
        for name in names: keyboard.set(name, False)
        keyboard.close(); say('Toutes les LED essayées sont éteintes.')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--keyboard', action='store_true', help='essayer aussi 1 et S')
    parser.add_argument('--list', action='store_true', help='montrer ce que macOS voit, sans rien ouvrir')
    parser.add_argument('--seconds', type=float, default=4); parser.add_argument('--rounds', type=int, default=5)
    args = parser.parse_args()
    for sig in (signal.SIGTERM, signal.SIGHUP): signal.signal(sig, lambda *_: sys.exit(1))
    keyboard = led.Keyboard()
    print('Surveillance des entrées :', {0: 'accordée', 1: 'refusée'}.get(keyboard.access(), 'jamais demandée'))
    for d in keyboard.devices:
        print('Interface :', *(f"{n.decode()}={keyboard.number(d, n)}" for n in (b'PrimaryUsagePage', b'PrimaryUsage', b'MaxFeatureReportSize', b'MaxOutputReportSize')))
    if not len(keyboard.devices): raise SystemExit('Ornata introuvable.')
    if not args.list: trial(keyboard, ['M', 'G'] + (['1', 'S'] if args.keyboard else []), args.seconds, args.rounds)

if __name__ == '__main__': main()
