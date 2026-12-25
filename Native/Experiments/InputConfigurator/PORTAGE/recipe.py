#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Assemble pinned sources, run Node doubles and typecheck Swift; never run a GUI."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
PREFIX = Path('Native/Experiments/InputConfigurator')
W = Path('dot-contract-wave/webkit-harness')
CHILD_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'


def child_env(host=None):
    # A new environment, never a filtered copy of the caller's environment.
    env = {'PATH': CHILD_PATH, 'LC_ALL': 'C', 'PYTHONDONTWRITEBYTECODE': '1'}
    if host is not None:
        env['CX_STARTUP_TEST_HOST'] = str(host)
    return env


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def verify_sources():
    if (HERE/'sources').is_symlink():
        raise ValueError('SOURCE_LINK')
    rows = json.loads((HERE/'SOURCES.json').read_text())['files']
    expected = {row['path'] for row in rows}
    if len(expected) != len(rows):
        raise ValueError('DUPLICATE_SOURCE')
    actual = set()
    for folder, dirs, files in os.walk(HERE/'sources', followlinks=False):
        for name in dirs + files:
            path = Path(folder)/name
            if path.is_symlink():
                raise ValueError('SOURCE_LINK')
        for name in files:
            actual.add((Path(folder)/name).relative_to(HERE).as_posix())
    if actual != expected:
        raise ValueError('SOURCE_SET_MISMATCH')
    for row in rows:
        relative = Path(row['path'])
        if relative.is_absolute() or '..' in relative.parts or relative.parts[0] != 'sources':
            raise ValueError('SOURCE_PATH')
        path = HERE/row['path']
        info = path.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise ValueError('SOURCE_NOT_PRIVATE_REGULAR')
        raw = path.read_bytes()
        if len(raw) != row['bytes'] or digest(raw) != row['sha256']:
            raise ValueError('SOURCE_PIN_MISMATCH')
    return rows


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run(args, *, host=None):
    result = subprocess.run([str(x) for x in args], text=True,
                            capture_output=True, timeout=60, env=child_env(host))
    if result.returncode:
        raise RuntimeError(result.stdout + result.stderr)
    return result.stdout


def check_close_barrier(path):
    # Deliberately strict body check, not a Swift parser or runtime proof.
    # Comments/whitespace do not count as the assignment. The full function
    # must guard the owning window and set terminating, with no later override.
    text = re.sub(r'//[^\n]*|/\*[\s\S]*?\*/', '', path.read_text())
    compact = re.sub(r'\s+', '', text)
    body = ('funcwindowWillClose(_notification:Notification){'
            'guardletclosingWindow=notification.objectas?NSWindow,'
            'closingWindow===windowelse{return}terminating=true}')
    if compact.count('funcwindowWillClose(') != 1 or body not in compact:
        raise ValueError('SWIFT_CLOSE_BARRIER_MISMATCH')
    for fragment in ['!self.terminating,self.session===s',
                     'replyHandler(nil,"CLOSED");return',
                     'iffinishRequested{return.terminateLater};finishRequested=true']:
        if fragment not in compact:
            raise ValueError('SWIFT_CLOSE_BARRIER_MISMATCH')


def swift_compiler():
    if sys.platform != 'darwin':
        return None
    compiler = shutil.which('swiftc', path=CHILD_PATH)
    if compiler is None:
        return None
    # A macOS launcher without an installed toolchain is unavailable, not PASS.
    probe = subprocess.run([compiler, '--version'], env=child_env(),
                           capture_output=True, text=True, timeout=60)
    return compiler if probe.returncode == 0 else None


def typecheck_swift(path, compiler):
    with tempfile.TemporaryDirectory(prefix='chromax-portage-swift-') as cache:
        # Cache and HOME are disposable; no application is linked or launched.
        env = child_env()
        env.update(HOME=cache, TMPDIR=cache)
        result = subprocess.run([compiler, '-typecheck', '-module-cache-path', cache,
                                 str(path)], env=env, capture_output=True,
                                text=True, timeout=60)
        if result.returncode:
            raise ValueError('SWIFT_TYPECHECK_FAILED\n' + result.stderr)


def verify_swift(host):
    source = host/'main.swift'
    check_close_barrier(source)
    compiler = swift_compiler()
    if compiler is None:
        return 'SKIP_TOOLCHAIN_UNAVAILABLE; CLOSE_BARRIER_PASS'
    typecheck_swift(source, compiler)
    return 'TYPECHECK_AND_CLOSE_BARRIER_PASS'


def snapshot(root):
    return {p.relative_to(root).as_posix(): digest(p.read_bytes())
            for p in sorted(root.rglob('*')) if p.is_file()}


def ephemeral(raw):
    # Exact packaging delta already used by CX088. Durable storage is untouched.
    if raw.count(b'fsyncSync(fd);') != 1 or raw.count(b'fsyncSync,') != 1:
        raise ValueError('EPHEMERAL_ANCHOR')
    return raw.replace(b'fsyncSync,', b'').replace(b'fsyncSync(fd);',
        b'/* Ephemeral only: Node permission mode forbids fsync. Durable CX079 repository unchanged. */')


def assemble(work):
    verify_sources()
    top = work/PREFIX
    shutil.copytree(HERE/'sources', top)
    host = top/W
    delta = load('port_host_delta', top/'CX089/host_delta.py')
    main = delta.edit(delta.pinned(host/'main.swift', delta.PINS['main.swift']), delta.TRANSPORT)
    main = delta.edit(main, delta.PAQUET)
    (host/'main.swift').write_text(main)
    fixed_hash = load('port_close_delta', top/'ERW1-130-host-close/apply_delta.py').apply(host)
    if fixed_hash != 'e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f':
        raise ValueError('FIXED_HOST_MISMATCH')
    runner = delta.edit(delta.pinned(host/'host/runner.mjs', delta.PINS['host/runner.mjs']), delta.RUNNER)
    runner = "import {startupFromView} from '../startup.mjs';\n" + runner
    runner = delta.edit(runner, [('JSON.stringify({...obj,view})',
                                 'JSON.stringify({...obj,view,startup:startupFromView(view)})')])
    (host/'host/runner.mjs').write_text(runner)
    shutil.copy(top/'CX089/package-host.mjs', host)
    shutil.copy(top/'CX-PORT-BACKEND/startup.mjs', host)
    package = host/'package'
    # Close the package's import graph using the same bytes, no Git lookup.
    names = [W/n for n in ['runtime-durable.mjs','host/contract/contract.mjs',
             'host/domain/domain.mjs','host/domain/temp-slot.mjs',
             'host/unified/middleware.mjs','dispose-fixture.py']]
    names += [Path('durable-fixture-108')/n for n in ['adapter.mjs','intent-session.mjs','repository.py']]
    for name in names:
        target = package/PREFIX/name
        target.parent.mkdir(parents=True, exist_ok=True)
        raw = (top/name).read_bytes()
        if name == W/'host/domain/temp-slot.mjs':
            raw = ephemeral(raw)
        target.write_bytes(raw)
    shutil.copy(top/'CX088/entry.mjs', package/'entry.mjs')
    (package/'chromax-package.json').write_text(json.dumps({
        'schema':'chromax.portage.synthetic-package.v1', 'vendorAssets':False,
        'nativeEffect':False, 'files':snapshot(package)}, sort_keys=True)+'\n')
    run(['node', HERE/'build-renderer.mjs', host])
    return host


def main():
    if sys.argv[1:] not in ([], ['--verify']):
        raise ValueError('USAGE_recipe.py_[--verify]')
    verify_sources()
    if sys.argv[1:]:
        print('SOURCE_PINS_PASS'); return
    version = run(['node','--version']).strip()
    if int(version[1:].split('.')[0]) < 26:
        raise ValueError('NODE_26_REQUIRED')
    with tempfile.TemporaryDirectory(prefix='chromax-portage-') as temp:
        host = assemble(Path(temp))
        tests = Path(temp)/'tests'
        tests.mkdir()
        for name in ['harness.mjs','test-portage.mjs']:
            shutil.copy(HERE/name, tests/name)
        shutil.copy(HERE/'sources/ERW1-130-front-review/closed.mjs', tests/'closed.mjs')
        before = snapshot(host)
        swift = verify_swift(host)
        print(run(['node','--test','--test-concurrency=1',tests/'test-portage.mjs',
                   tests/'closed.mjs'],host=host), end='')
        if before != snapshot(host):
            raise ValueError('ASSEMBLED_SOURCES_CHANGED')
        print(json.dumps({'verdict':'PASS_SOURCE_ONLY_DOUBLES','node':version,
            'sourceFiles':len(verify_sources()), 'assembledFiles':len(before),
            'assemblySHA256':digest(json.dumps(before,sort_keys=True).encode()),
            'hostSHA256':before['main.swift'], 'runnerSHA256':before['host/runner.mjs'],
            'rendererSHA256':before['renderer.js'], 'nativeRun':False,
            'swift':swift,
            'visualEquivalence':False, 'packageUnchanged':True},sort_keys=True))


if __name__ == '__main__':
    main()
