#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Reads the macros made in the MACRO tab of Synapse, from the logs that Razer writes on this Mac.
Read only. Razer sends its whole list to the engine at each change, and writes it down within about 10 s."""
from __future__ import annotations
import json, os, re, time
from pathlib import Path
FOLDER = Path.home()/'Library/Application Support/Razer/RazerAppEngine/User Data/Logs'
NAMES = ('macro*.log', 'background-manager*.log')
LINE = re.compile(rb'^\[(\d{4}/\d\d/\d\d \d\d:\d\d:\d\d\.\d{3})\] info: RzMappingEngine\.callMappingEngineAction\(\) args: (?=\{)')
GUID = re.compile(r'[0-9a-fA-F-]{36}')
LARGEST = 64 * 1024 * 1024

def parse(line):
    """(date, macros) for a line that sends the list of macros, else None."""
    found = b'synapseMacros' in line and LINE.match(line)
    if not found: return None
    try:
        sent, _ = json.JSONDecoder().raw_decode(line[found.end():].decode('utf-8'))
        if sent['action'] != 'localStorageSetItem' or sent['payload']['key'] != 'synapseMacros': return None
        macros = json.loads(sent['payload']['value'])
    except (ValueError, KeyError, TypeError, RecursionError): return None
    if not isinstance(macros, list): return None
    good = [m for m in macros if isinstance(m, dict) and isinstance(m.get('name'), str) and isinstance(m.get('guid'), str) and GUID.fullmatch(m['guid'])
            and isinstance(m.get('appEngine'), dict) and isinstance(m['appEngine'].get('events'), list) and isinstance(m['appEngine'].get('hash'), str)]
    return found[1].decode(), good

# Written by the engine when a recording of the MACRO tab begins and ends. Nothing else of this log is kept: it may hold keys.
RECORDER = re.compile(rb'^\[[^\]]{1,90}\] macroRecorder(Started|Stopped)CallbackEvent:')

class Recording:
    """Whether a macro is being recorded in the MACRO tab. Only what is written from now on counts."""
    def __init__(self, folder=None):
        self.folder = folder or FOLDER; self.read = {}; self.on = False; self.first = True
    def poll(self):
        try:
            for path in self.folder.glob('mapping_engine*.log'): self.follow(path)
            self.first = False
        except OSError: pass
        return self.on
    def follow(self, path):
        with path.open('rb') as f:
            info = os.fstat(f.fileno()); start = self.read.get(info.st_ino, info.st_size if self.first else 0)
            if info.st_size < start: start = 0
            if info.st_size > start:
                start = max(start, info.st_size - LARGEST); f.seek(start)
                for line in f:
                    if not line.endswith(b'\n'): break
                    start += len(line)
                    found = RECORDER.match(line)
                    if found: self.on = found[1] == b'Started'
            self.read[info.st_ino] = start

class RazerMacros:
    def __init__(self, folder=None, log=lambda _: None, every=1):
        self.folder = folder or FOLDER; self.log = log; self.every = every
        self.read = {}; self.next = 0; self.stamp = None; self.macros = []; self.told = None
    def poll(self):
        """Date of the last list sent by Razer, None while unknown."""
        if time.monotonic() >= self.next:
            before = self.stamp
            try:
                for name in NAMES:
                    for path in self.folder.glob(name): self.follow(path)
                if self.stamp != before: self.tell('macros de Razer lues dans son journal: %d' % len(self.macros))
            except OSError as e: self.tell('macros de Razer illisibles: ' + type(e).__name__)
            self.next = time.monotonic() + self.every
        return self.stamp
    def tell(self, text):
        if text != self.told: self.told = text; self.log(text)
    def follow(self, path):
        # Razer renames its logs: they are recognised by their number on the disk.
        with path.open('rb') as f:
            info = os.fstat(f.fileno()); start = self.read.get(info.st_ino, 0)
            if info.st_size < start: start = 0
            if info.st_size == start: return
            start = max(start, info.st_size - LARGEST); f.seek(start)
            for line in f:
                if not line.endswith(b'\n'): break  # Still being written.
                start += len(line)
                found = parse(line)
                # The date of the line decides, never the name of the file.
                if found and (self.stamp is None or found[0] >= self.stamp): self.stamp, self.macros = found
            self.read[info.st_ino] = start
