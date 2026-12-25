#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Verify the exact review packet, including packaging, notices and source pins."""
import hashlib
import importlib.util
from pathlib import Path
import os
import stat

HERE = Path(__file__).resolve().parent


def audit():
    expected = {}
    for line in (HERE/'FILES.sha256').read_text().splitlines():
        sha, name = line.split('  ', 1)
        path = Path(name)
        if path.is_absolute() or '..' in path.parts or name in expected:
            raise ValueError('INVALID_ALLOWLIST')
        expected[name] = sha
    actual = set()
    for folder, dirs, files in os.walk(HERE, followlinks=False):
        for name in dirs + files:
            p = Path(folder)/name
            if p.is_symlink():
                raise ValueError('LINK_NOT_ALLOWED')
        for name in files:
            p = Path(folder)/name
            info = p.lstat()
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise ValueError('REGULAR_PRIVATE_FILE_REQUIRED')
            actual.add(p.relative_to(HERE).as_posix())
    if actual != set(expected) | {'FILES.sha256'}:
        raise ValueError('FILE_SET_MISMATCH')
    if actual != set((HERE/'INVENTAIRE.txt').read_text().splitlines()):
        raise ValueError('INVENTORY_MISMATCH')
    for name, sha in expected.items():
        if hashlib.sha256((HERE/name).read_bytes()).hexdigest() != sha:
            raise ValueError('HASH_MISMATCH: ' + name)
    spec = importlib.util.spec_from_file_location('portable_recipe', HERE/'recipe.py')
    recipe = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(recipe)
    recipe.verify_sources()
    print(f'EXACT_PACKET_PASS {len(actual)} files; 32 pinned sources; PORTAGE GPL-3.0-or-later per scoped NOTICE-LICENCE.fr.md; not a third-party rights audit or publication approval')


if __name__ == '__main__':
    audit()
