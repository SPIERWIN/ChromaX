#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""ChromaX as a tab of Synapse, or else as its own window like Chroma, with the colours and both showcases.
Same options as runtime.py. Never starts or stops Razer, never modifies its files, only listens on 127.0.0.1:3000."""
import os, signal, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent/'Showcase'))
import combined, showcase
# Same helper, same safeguards as combined.py: the showcase no longer opens by itself, ChromaX does.
showcase.FILES.update({'/combined.mjs': '../Companion/landing.mjs', '/helper': '../Companion/helper.html',
                       **{'/' + n: '../Companion/' + n for n in ('open.mjs', 'companion.html', 'companion.css', 'companion.mjs', 'model.mjs', 'catalog.json', 'version.json', 'icon.svg')}})
showcase.KINDS.update({'.json': 'application/json', '.svg': 'image/svg+xml'})
showcase.STATUS.update({
    'companion-tab': "COMPAGNON: ChromaX est chargé, onglet demandé dans Synapse; son emplacement se vérifie à l'œil",
    'companion-tab-refused': "onglet ChromaX non ouvert après 15 s; essai dans une fenêtre",
    'companion-opened': 'COMPAGNON: ChromaX est chargé dans une fenêtre séparée',
    'companion-back': 'COMPAGNON: fenêtre de Synapse rouverte; onglet ChromaX redemandé',
    'companion-refused': "ECHEC: ChromaX ne s'est pas ouvert",
})

if __name__ == '__main__':
    os.umask(0o077)
    for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(sig, combined.runtime.stop)
    try: combined.main()
    except Exception as e: combined.runtime.log('STOP: ' + str(e)); raise SystemExit(1)
