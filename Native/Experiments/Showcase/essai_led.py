#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Trial of the lights at the top of the Ornata, one after the other. Installs nothing, reads no key, leaves them off.
M and G use the lighting commands of Razer; 1 and S are the standard Num Lock and Scroll Lock lights, which need the
macOS permission « Surveillance des entrées ». Without --keyboard, nothing that could ask for it is opened."""
from __future__ import annotations
import argparse, signal, sys, time
from ctypes import byref, c_char_p, c_int32, c_void_p
import led
STANDARD = {'1': 1, 'S': 3}  # HID usages. The state of Caps Lock belongs to macOS: never touched.
RAZER = {'M': 7, 'G': 8}     # Known from OpenRazer for this keyboard.

def report(light, on):
    """« Set LED state » : class 3, command 0, then storage, light and state."""
    data = bytearray(90); data[1] = 0xFF; data[5:11] = 3, 3, 0, 1, light, int(on)
    for b in data[2:88]: data[88] ^= b
    return bytes(data)

class Keyboard:
    """Everything stays open for the time of the trial."""
    def __init__(self, load=led.frameworks):
        self.cf, self.io, self.callbacks = load()
        self.manager = self.io.IOHIDManagerCreate(None, 0)
        self.io.IOHIDManagerSetDeviceMatching(self.manager, self.dictionary({b'VendorID': led.VENDOR, b'ProductID': led.PRODUCT}))
        found = self.io.IOHIDManagerCopyDevices(self.manager)
        self.devices = (c_void_p*(self.cf.CFSetGetCount(found) if found else 0))()
        if found: self.cf.CFSetGetValues(found, self.devices)
        self.opened = {}
    def text(self, name): return self.cf.CFStringCreateWithCString(None, name, 0x08000100)
    def dictionary(self, values):
        array = c_void_p*len(values)
        numbers = [self.cf.CFNumberCreate(None, 3, byref(c_int32(v))) for v in values.values()]
        return self.cf.CFDictionaryCreate(None, array(*map(self.text, values)), array(*numbers), len(values), *self.callbacks)
    def number(self, device, name):
        ref, value = self.io.IOHIDDeviceGetProperty(device, self.text(name)), c_int32(-1)
        if ref: self.cf.CFNumberGetValue(ref, 3, byref(value))
        return value.value
    def open(self, device):
        if device not in self.opened: self.opened[device] = self.io.IOHIDDeviceOpen(device, 0) & 0xFFFFFFFF
        return self.opened[device] if self.opened[device] != led.SHARED else 0
    def razer(self, light, on):
        """The interface of the lighting commands is the one with reports of 90 bytes."""
        code = None
        for device in self.devices:
            if self.number(device, b'MaxFeatureReportSize') < 90: continue
            code = self.open(device) or self.io.IOHIDDeviceSetReport(device, 2, 0, report(light, on), 90) & 0xFFFFFFFF
            if code == 0: break
        return code
    def standard(self, usage, on):
        code, wanted = None, self.dictionary({b'UsagePage': led.LEDS, b'Usage': usage})
        for device in self.devices:
            elements = self.io.IOHIDDeviceCopyMatchingElements(device, wanted, 0)
            if not elements or not self.cf.CFArrayGetCount(elements): continue
            element = self.cf.CFArrayGetValueAtIndex(elements, 0)
            code = self.open(device) or self.io.IOHIDDeviceSetValue(device, element, self.io.IOHIDValueCreateWithIntegerValue(None, element, 0, int(on))) & 0xFFFFFFFF
            if code == 0: break
        return code
    def set(self, name, on): return self.razer(RAZER[name], on) if name in RAZER else self.standard(STANDARD[name], on)
    def close(self):
        for device in self.opened: self.io.IOHIDDeviceClose(device, 0)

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
    parser.add_argument('--keyboard', action='store_true', help='essayer aussi 1 et S ; macOS peut demander une autorisation')
    parser.add_argument('--list', action='store_true', help='montrer ce que macOS voit, sans rien ouvrir')
    parser.add_argument('--seconds', type=float, default=4); parser.add_argument('--rounds', type=int, default=5)
    args = parser.parse_args()
    for sig in (signal.SIGTERM, signal.SIGHUP): signal.signal(sig, lambda *_: sys.exit(1))
    keyboard = Keyboard()
    print('Surveillance des entrées :', {0: 'accordée', 1: 'refusée'}.get(keyboard.io.IOHIDCheckAccess(led.LISTEN), 'jamais demandée'))
    for d in keyboard.devices:
        print('Interface :', *(f"{n.decode()}={keyboard.number(d, n)}" for n in (b'PrimaryUsagePage', b'PrimaryUsage', b'MaxFeatureReportSize', b'MaxOutputReportSize')))
    if not len(keyboard.devices): raise SystemExit('Ornata introuvable.')
    if not args.list: trial(keyboard, ['M', 'G'] + (['1', 'S'] if args.keyboard else []), args.seconds, args.rounds)

if __name__ == '__main__': main()
