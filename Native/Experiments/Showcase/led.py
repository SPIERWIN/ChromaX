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
BUSY = 'busy'  # Allowed, but refused for now by macOS: seen while the screen was locked.
GRANTED, DENIED, UNKNOWN = 'granted', 'denied', 'unknown'
SETTINGS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent'
ANSWERS = {0: OK, 10: NO_PERMISSION, 11: NO_LIGHT}

def program(app=None): return (app or APP)/'Contents/MacOS/chromax-led'

def details():
    return {'CFBundleIdentifier': IDENTIFIER, 'CFBundleName': 'ChromaX LED', 'CFBundleExecutable': 'chromax-led', 'CFBundlePackageType': 'APPL',
            'CFBundleShortVersionString': '1', 'CFBundleVersion': '1', 'LSUIElement': True, 'ChromaXSource': hashlib.sha256(SOURCE.read_bytes()).hexdigest()}

def build(app=None, run=subprocess.run, ready=None):
    """Compiles and signs it on this Mac, or copies the one of the installer (ready), made from the same source.
    An unchanged one stays: a new one would have to be allowed again."""
    app = app or APP
    try:
        if plistlib.loads((app/'Contents/Info.plist').read_bytes()) == details() and program(app).is_file(): return False
    except (OSError, ValueError): pass
    work = Path(tempfile.mkdtemp(prefix='.chromax-led-', dir=app.parent))
    try:
        made = work/app.name
        if ready:
            if plistlib.loads((ready/'Contents/Info.plist').read_bytes()) != details(): raise ValueError('ChromaX LED fourni pour une autre version')
            shutil.copytree(ready, made)
            run(['/usr/bin/codesign', '--verify', '--strict', str(made)], check=True, timeout=120)
            if app.exists(): os.rename(app, work/'before')
            os.rename(made, app)
            return True
        program(made).parent.mkdir(parents=True)
        (made/'Contents/Info.plist').write_bytes(plistlib.dumps(details()))
        for command in (['/usr/bin/clang', '-O2', '-Wall', '-Werror', '-framework', 'IOKit', '-framework', 'CoreFoundation', '-o', str(program(made)), str(SOURCE)],
                        ['/usr/bin/codesign', '--force', '--sign', '-', '--identifier', IDENTIFIER, str(made)]):
            run(command, check=True, timeout=120)
        if app.exists(): os.rename(app, work/'before')
        os.rename(made, app)
        return True
    finally: shutil.rmtree(work)

def call(arguments, app=None, patience=10, output=None, errors=None):
    """Exit code of the program, None when it could not run. output and errors: files that receive what it prints. It answers to macOS for itself, not for this Python."""
    path = str(program(app)); system = ctypes.CDLL(None); attributes, pid = ctypes.create_string_buffer(512), ctypes.c_int()  # Larger than on any system.
    words = [path, *arguments]; argv = (ctypes.c_char_p*(len(words) + 1))(*[w.encode() for w in words], None); environment = (ctypes.c_char_p*1)(None)
    actions = ctypes.create_string_buffer(256) if output or errors else None  # Larger than on any system.
    if system.posix_spawnattr_init(ctypes.byref(attributes)): return None
    try:
        if actions and system.posix_spawn_file_actions_init(ctypes.byref(actions)): return None
        for file, number in ((output, 1), (errors, 2)):
            if file and system.posix_spawn_file_actions_adddup2(ctypes.byref(actions), file.fileno(), number): return None
        # Used by LLDB and Qt Creator too, but not documented by Apple: without it, the lights stay off.
        if system.responsibility_spawnattrs_setdisclaim(ctypes.byref(attributes), 1): return None
        if system.posix_spawn(ctypes.byref(pid), path.encode(), ctypes.byref(actions) if actions else None, ctypes.byref(attributes), argv, environment): return None
    finally:
        system.posix_spawnattr_destroy(ctypes.byref(attributes))
        if actions: system.posix_spawn_file_actions_destroy(ctypes.byref(actions))
    end = time.monotonic() + patience
    while True:
        done, status = os.waitpid(pid.value, os.WNOHANG)
        if done: return os.waitstatus_to_exitcode(status)
        if time.monotonic() > end: os.kill(pid.value, signal.SIGKILL); os.waitpid(pid.value, 0); return None
        time.sleep(.01)

def set_lights(wanted, app=None, call=call, quiet=False):
    """Sets { light: on }. Returns one of the words above, never raises. quiet: keeps a repeated refusal out of the log."""
    if not program(app).is_file(): return MISSING
    lights = [f'{name}={int(on)}' for name, on in wanted.items()]
    try:
        if not quiet: return ANSWERS.get(call(lights, app), FAILED)
        with open(os.devnull, 'wb') as nothing: return ANSWERS.get(call(lights, app, errors=nothing), FAILED)
    except (OSError, AttributeError): return FAILED

def access(app=None, call=call):
    """What macOS answers for this program: granted, denied or unknown (not asked yet). missing without it, None when unread. Never asks for the permission."""
    if not program(app).is_file(): return MISSING
    try:
        with tempfile.TemporaryFile() as said:
            if call(['--access'], app, output=said) != 0: return None
            said.seek(0); word = said.read(20).decode('ascii', 'replace').strip()
            return word if word in (GRANTED, DENIED, UNKNOWN) else None
    except (OSError, AttributeError): return None

def caps_lock(library='/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices'):
    """Whether capitals are locked, None when unknown. Reads one state of macOS, never a key."""
    try: flags = ctypes.CDLL(library).CGEventSourceFlagsState
    except (OSError, AttributeError): return None
    flags.restype, flags.argtypes = ctypes.c_uint64, [ctypes.c_int32]
    return bool(flags(1) & 0x10000)  # kCGEventSourceStateHIDSystemState, kCGEventFlagMaskAlphaShift.

def open_settings(run=subprocess.run):
    """Opens « Surveillance des entrées » in the settings of macOS. The choice stays with the user."""
    try: return run(['/usr/bin/open', SETTINGS], timeout=10).returncode == 0
    except (OSError, subprocess.SubprocessError): return False

if __name__ == '__main__':
    if sys.argv[1:2] != ['--build'] or len(sys.argv) > 3: raise SystemExit('led.py --build [ChromaX LED.app]')
    print('ChromaX LED prêt : à autoriser une fois dans macOS.' if build(ready=Path(sys.argv[2]) if sys.argv[2:] else None) else 'ChromaX LED déjà à jour.')
