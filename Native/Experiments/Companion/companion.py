#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial: ChromaX as a tab of Synapse, or else as its own window like Chroma, with both showcases.
Never starts or stops Razer, never modifies its files, only listens on 127.0.0.1:3000."""
import os, signal, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent/'Showcase'))
import showcase
# Same server, same safeguards as the showcase: only the first page changes, and the companion is added.
showcase.FILES.update({'/': '../Companion/landing.html', '/companion-landing.mjs': '../Companion/landing.mjs',
                       **{'/' + n: '../Companion/' + n for n in ('companion.html', 'companion.css', 'companion.mjs', 'model.mjs', 'catalog.json', 'icon.svg')}})
showcase.KINDS.update({'.json': 'application/json', '.svg': 'image/svg+xml'})
showcase.STATUS.update({
    'companion-tab': "COMPAGNON: ChromaX est chargé, onglet demandé dans Synapse; son emplacement se vérifie à l'œil",
    'companion-tab-refused': "onglet ChromaX non ouvert après 15 s; essai dans une fenêtre",
    'companion-opened': 'COMPAGNON: ChromaX est chargé dans une fenêtre séparée',
    'companion-refused': "ECHEC: la fenêtre ChromaX ne s'est pas ouverte",
})

if __name__ == '__main__':
    os.umask(0o077)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(sig, showcase.stop)
    try: showcase.main()
    except Exception as e: showcase.log('STOP: ' + str(e)); raise SystemExit(1)
