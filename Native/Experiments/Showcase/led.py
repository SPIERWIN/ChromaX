#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Builds and calls « ChromaX LED », the small program that alone may drive the lights at the top of the Ornata.
macOS gives its permission to a program and to what it starts: called plainly, it would count as this Python."""
from __future__ import annotations
import ctypes, hashlib, os, plistlib, shutil, signal, subprocess, sys, tempfile, time
from pathlib import Path
SOURCE = Path(__file__).resolve().with_name('chromax-led.c')
APP = Path.home()/'Library/Application Support/OrnataChroma/ChromaX LED.app'
IDENTIFIER = 'local.chromax.led'
LIGHTS = ('1', 'S', 'M', 'G')
OK, NO_PERMISSION, NO_LIGHT, FAILED, MISSING = 'ok', 'no-permission', 'no-light', 'failed', 'missing'
ANSWERS = {0: OK, 10: NO_PERMISSION, 11: NO_LIGHT}

def program(app=None): return (app or APP)/'Contents/MacOS/chromax-led'

def details():
    return {'CFBundleIdentifier': IDENTIFIER, 'CFBundleName': 'ChromaX LED', 'CFBundleExecutable': 'chromax-led', 'CFBundlePackageType': 'APPL',
            'CFBundleShortVersionString': '1', 'CFBundleVersion': '1', 'LSUIElement': True, 'ChromaXSource': hashlib.sha256(SOURCE.read_bytes()).hexdigest()}

def build(app=None, run=subprocess.run):
    """Compiles and signs it on this Mac. An unchanged one stays: a new one would have to be allowed again."""
    app = app or APP
    try:
        if plistlib.loads((app/'Contents/Info.plist').read_bytes()) == details() and program(app).is_file(): return False
    except (OSError, ValueError): pass
    work = Path(tempfile.mkdtemp(prefix='.chromax-led-', dir=app.parent))
    try:
        made = work/app.name; program(made).parent.mkdir(parents=True)
        (made/'Contents/Info.plist').write_bytes(plistlib.dumps(details()))
        for command in (['/usr/bin/clang', '-O2', '-Wall', '-Werror', '-framework', 'IOKit', '-framework', 'CoreFoundation', '-o', str(program(made)), str(SOURCE)],
                        ['/usr/bin/codesign', '--force', '--sign', '-', '--identifier', IDENTIFIER, str(made)]):
            run(command, check=True, timeout=120)
        if app.exists(): os.rename(app, work/'before')
        os.rename(made, app)
        return True
    finally: shutil.rmtree(work)

def call(arguments, app=None, patience=10):
    """Exit code of the program, None when it could not run. It answers to macOS for itself, not for this Python."""
    path = str(program(app)); system = ctypes.CDLL(None); attributes, pid = ctypes.c_void_p(), ctypes.c_int()
    words = [path, *arguments]; argv = (ctypes.c_char_p*(len(words) + 1))(*[w.encode() for w in words], None); environment = (ctypes.c_char_p*1)(None)
    if system.posix_spawnattr_init(ctypes.byref(attributes)): return None
    try:
        # Used by LLDB and Qt Creator too, but not documented by Apple: without it, the lights stay off.
        if system.responsibility_spawnattrs_setdisclaim(ctypes.byref(attributes), 1): return None
        if system.posix_spawn(ctypes.byref(pid), path.encode(), None, ctypes.byref(attributes), argv, environment): return None
    finally: system.posix_spawnattr_destroy(ctypes.byref(attributes))
    end = time.monotonic() + patience
    while True:
        done, status = os.waitpid(pid.value, os.WNOHANG)
        if done: return os.waitstatus_to_exitcode(status)
        if time.monotonic() > end: os.kill(pid.value, signal.SIGKILL); os.waitpid(pid.value, 0); return None
        time.sleep(.01)

def set_lights(wanted, app=None, call=call):
    """Sets { light: on }. Returns one of the words above, never raises."""
    if not program(app).is_file(): return MISSING
    try: return ANSWERS.get(call([f'{name}={int(on)}' for name, on in wanted.items()], app), FAILED)
    except (OSError, AttributeError): return FAILED

if __name__ == '__main__':
    if sys.argv[1:] != ['--build']: raise SystemExit('led.py --build')
    print('ChromaX LED construit : à autoriser une fois dans macOS.' if build() else 'ChromaX LED déjà à jour.')
