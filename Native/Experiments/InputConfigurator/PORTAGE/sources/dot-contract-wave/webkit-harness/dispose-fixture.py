#!/usr/bin/env python3
"""Explicit test-owner disposal. Never called by UI or child process.
Requires owner to have closed all writers and reviewed exact last mark.
"""
import importlib.util
import os
import sys
from pathlib import Path
src=Path(__file__).resolve().parent.parent.parent/'durable-fixture-108/repository.py'
spec=importlib.util.spec_from_file_location('fixture_repository',src)
repo=importlib.util.module_from_spec(spec);spec.loader.exec_module(repo)
if len(sys.argv)!=4 or sys.argv[1]!='confirm-dispose':
    raise SystemExit('usage: python3 -B dispose-fixture.py confirm-dispose ROOT MARK')
root,expected=sys.argv[2:]
with repo.locked(root) as directory:
    if os.listdir(directory)!=[repo.STATE] or repo.read_at(directory)['mark']!=expected:
        raise SystemExit('DISPOSAL_REFUSED')
    # Cooperating writers must already have exited. Unlink only validated state file.
    os.unlink(repo.STATE,dir_fd=directory)
    os.fsync(directory)
    os.rmdir(root)
print('DURABLE_TEMPORARY_FIXTURE_DISPOSED')
