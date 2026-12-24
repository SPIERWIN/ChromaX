#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""Check only reviewed, independent fixtures in a disposable tree; no publishing."""
from __future__ import annotations

import argparse
import hashlib
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import tempfile

HERE = Path(__file__).absolute().parent
ROOT = HERE.parents[3]
BASE = 'Native/Experiments/InputConfigurator'
GEOMETRY = f'{BASE}/geometry-v1'
PLANNER = f'{BASE}/clean-room'
MEASUREMENT = f'{GEOMETRY}/manual-measurement'
SOURCES = (
    'LICENSE',
    *(f'{GEOMETRY}/{f}' for f in (
        'README.fr.md', 'geometry.mjs', 'fixture.json', 'export.mjs', 'test_geometry.mjs',
    )),
    *(f'{MEASUREMENT}/{f}' for f in (
        'README.fr.md', 'measurements.mjs', 'collect.mjs', 'fixture-measurement.json', 'test_measurements.mjs',
    )),
    *(f'{PLANNER}/{f}' for f in (
        'README.fr.md', 'bindings.fixture.json', 'planner.mjs', 'template.html',
        'interface.js', 'style.css', 'build.mjs', 'test_planner.mjs', 'test_artifact.mjs',
        'SHA256SUMS',
    )),
)
# The generated original HTML is *not* an input; it is regenerated in temp and verified.
GENERATED_HTML_SHA = '1af6ad9e42d03ea605be15b81e73ca62a620352de0fe02a1758f649e5831ade9'
GEOMETRY_JSON_SHA = 'cd8764d5da16d7b1b37d8f65602f9d129ef1244e23248e07a7296ea8a7234041'
GEOMETRY_SVG_SHA = '7ac5d9cf17595e3c9f00eebba0e6b517216bd9edb4855063b3692459863fa81e'
MEASURE_VALIDATE_SHA = 'ebc510dda49496c7035a37fc87eb0220af5b4f197e799de3cfd20005992925e6'
MEASURE_NORMALIZE_SHA = 'b97ee9b30d29d4fe47a5f601d374fdab929af0dcb37cac90e1bf75c38f732819'
MEASURE_TEMPLATE_SHA = 'b4a7e0dc5342ee7577b53f718ce0a4a3cbede94bb3158c31191d0ddac33fc846'
CI_PATHS = ('check.py', 'test_check.py', 'allowlist.sha256', 'README.fr.md', 'NOTICE-source-only.md', 'workflow.yml.example')
RECIPE = f'{BASE}/ci-source-only'
MAX_FILE_SIZE = 1024 * 1024


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_reviewed(root: Path, rel: str) -> bytes:
    p = PurePosixPath(rel)
    require(not p.is_absolute() and p.parts and all(x not in ('', '.', '..') for x in p.parts), 'invalid relative path')
    require(rel == p.as_posix(), 'non-canonical relative path')
    current = root
    require(not current.is_symlink() and current.is_dir(), 'root must be a real directory')
    for i, part in enumerate(p.parts):
        current = current / part
        mode = current.lstat().st_mode
        last = i == len(p.parts) - 1
        require(not stat.S_ISLNK(mode), f'symlink refused: {rel}')
        require(stat.S_ISREG(mode) if last else stat.S_ISDIR(mode), f'unexpected file type: {rel}')
    require(current.stat().st_size <= MAX_FILE_SIZE, f'oversize input: {rel}')
    with current.open('rb') as f:
        data = f.read(MAX_FILE_SIZE + 1)
    require(len(data) <= MAX_FILE_SIZE, f'oversize input: {rel}')
    return data


def read_pins() -> dict[str, str]:
    pins: dict[str, str] = {}
    for line in read_reviewed(HERE, 'allowlist.sha256').decode('ascii').splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  ([A-Za-z0-9_./-]+)', line)
        require(match is not None, 'invalid allowlist manifest line')
        assert match is not None
        value, rel = match.groups()
        require(rel in SOURCES and rel not in pins, f'unexpected or duplicate pin: {rel}')
        pins[rel] = value
    require(set(pins) == set(SOURCES), 'manifest and source allowlist differ')
    return pins


def stage(root: Path, dst: Path, pins: dict[str, str]) -> None:
    require(set(pins) == set(SOURCES), 'manifest and source allowlist differ')
    for rel in SOURCES:  # no globbing, no repository walk, no archive
        data = read_reviewed(root, rel)
        require(digest(data) == pins[rel], f'reviewed hash mismatch: {rel}')
        target = dst / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open('xb') as f:
            f.write(data)


def run_checks(stage_dir: Path, node: str) -> None:
    # Do not forward the user's HOME, credentials, Node options, or shell init.
    work_env = {'PATH': str(Path(node).parent) + os.pathsep + os.defpath,
                'HOME': str(stage_dir), 'TMPDIR': str(stage_dir),
                'TZ': 'UTC', 'LC_ALL': 'C', 'CI': 'true'}

    def run(cwd: Path, *args: str) -> bytes:
        out = subprocess.run([node, *args], cwd=cwd, env=work_env, stdin=subprocess.DEVNULL,
                             capture_output=True, timeout=30, check=False)
        if out.returncode:
            raise RuntimeError(f'{args[0]} failed ({out.returncode}):\n{out.stdout.decode(errors="replace")}\n{out.stderr.decode(errors="replace")}')
        return out.stdout

    geo, planner = stage_dir / GEOMETRY, stage_dir / PLANNER
    print('Node:', run(stage_dir, '--version').decode().strip())
    print(run(geo, '--test', 'test_geometry.mjs').decode(), end='')
    for fmt, expected in (('json', GEOMETRY_JSON_SHA), ('svg', GEOMETRY_SVG_SHA)):
        one = run(geo, 'export.mjs', fmt, 'fixture.json')
        two = run(geo, 'export.mjs', fmt, 'fixture.json')
        require(one == two and digest(one) == expected, f'{fmt} export not reproducible')
        print(f'PASS deterministic geometry {fmt}: {expected}')
    measure = stage_dir / MEASUREMENT
    print(run(measure, '--test', 'test_measurements.mjs').decode(), end='')
    for cmd, argument, expected in (('validate', 'fixture-measurement.json', MEASURE_VALIDATE_SHA),
                                     ('normalize', 'fixture-measurement.json', MEASURE_NORMALIZE_SHA),
                                     ('template', '3', MEASURE_TEMPLATE_SHA)):
        one = run(measure, 'collect.mjs', cmd, argument)
        two = run(measure, 'collect.mjs', cmd, argument)
        require(one == two and digest(one) == expected, f'{cmd} measurement not reproducible')
        print(f'PASS deterministic measurement {cmd}: {expected}')
    run(planner, 'build.mjs')
    html = read_reviewed(planner, 'Configurator-fixture.html')
    require(digest(html) == GENERATED_HTML_SHA, 'generated HTML hash mismatch')
    run(planner, 'build.mjs')
    require(read_reviewed(planner, 'Configurator-fixture.html') == html, 'HTML rebuild not reproducible')
    # Verify the original component-level pin list too, with an explicit permitted set.
    expected_names = {Path(p).name for p in SOURCES if p.startswith(PLANNER + '/') and not p.endswith('SHA256SUMS')}
    expected_names.add('Configurator-fixture.html')
    observed_names: set[str] = set()
    for line in read_reviewed(planner, 'SHA256SUMS').decode('ascii').splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  ([A-Za-z0-9_.-]+)', line)
        require(match is not None, 'invalid planner pin line')
        assert match is not None
        sha, name = match.groups()
        require(name in expected_names and name not in observed_names, 'unexpected or duplicate planner pin')
        require(digest(read_reviewed(planner, name)) == sha, f'planner pin mismatch: {name}')
        observed_names.add(name)
    require(observed_names == expected_names, 'planner pin list incomplete')
    print(run(planner, 'test_planner.mjs').decode(), end='')
    print(run(planner, 'test_artifact.mjs').decode(), end='')
    print(f'PASS generated HTML: {GENERATED_HTML_SHA}; all {len(observed_names)} component pins verified')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--list', action='store_true', help='print reviewed source and recipe paths, no writes')
    args = parser.parse_args()
    pins = read_pins()
    if args.list:
        print('\n'.join((*SOURCES, *(f'{RECIPE}/{f}' for f in CI_PATHS))))
        return
    node = shutil.which('node')
    require(node is not None, 'Node must be preinstalled (no dependencies downloaded)')
    assert node is not None
    with tempfile.TemporaryDirectory(prefix='ornata-source-qa-') as tmp:
        sandbox = Path(tmp)
        stage(ROOT, sandbox, pins)
        require(not (sandbox / 'Bridge').exists(), 'unexpected Bridge staging input')
        run_checks(sandbox, node)
    print(f'PASS source-only CI: {len(SOURCES)} reviewed inputs, no archive or installation; temporary tree removed.')


if __name__ == '__main__':
    main()
