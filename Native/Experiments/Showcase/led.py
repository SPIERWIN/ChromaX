# SPDX-License-Identifier: GPL-3.0-or-later
"""The lights at the top of the Ornata, which macOS never drives, except Caps Lock. Public IOKit calls only, nothing is read from the keys.
macOS asks for « Surveillance des entrées » before any program may open a keyboard, even for its lights."""
from __future__ import annotations
import ctypes, time
from ctypes import POINTER, byref, c_char_p, c_int, c_int32, c_long, c_uint32, c_uint64, c_void_p
VENDOR, PRODUCT = 5426, 542
LEDS = 8  # HID usage page.
STANDARD = {'1': 1, 'S': 3}  # HID usages: Num Lock and Scroll Lock. Caps Lock belongs to macOS: never touched.
RAZER = {'M': 7, 'G': 8}     # Known from OpenRazer for this keyboard.
LIGHTS = ('1', 'S', 'M', 'G')
LISTEN, DENIED = 1, 1  # kIOHIDRequestTypeListenEvent, kIOHIDAccessTypeDenied
NOT_PERMITTED, SHARED = 0xE00002E2, 0xE00002C5  # kIOReturnNotPermitted, kIOReturnExclusiveAccess
OK, NO_PERMISSION, NO_LIGHT, FAILED = 'ok', 'no-permission', 'no-light', 'failed'

def frameworks():
    cf = ctypes.CDLL('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation')
    io = ctypes.CDLL('/System/Library/Frameworks/IOKit.framework/IOKit')
    for lib, name, result, *args in (
        (cf, 'CFRelease', None, c_void_p),
        (cf, 'CFStringCreateWithCString', c_void_p, c_void_p, c_char_p, c_uint32),
        (cf, 'CFNumberCreate', c_void_p, c_void_p, c_long, c_void_p),
        (cf, 'CFDictionaryCreate', c_void_p, c_void_p, POINTER(c_void_p), POINTER(c_void_p), c_long, c_void_p, c_void_p),
        (cf, 'CFSetGetCount', c_long, c_void_p), (cf, 'CFSetGetValues', None, c_void_p, POINTER(c_void_p)),
        (cf, 'CFArrayGetCount', c_long, c_void_p), (cf, 'CFArrayGetValueAtIndex', c_void_p, c_void_p, c_long),
        (io, 'IOHIDCheckAccess', c_uint32, c_uint32),
        (io, 'IOHIDManagerCreate', c_void_p, c_void_p, c_uint32),
        (io, 'IOHIDManagerSetDeviceMatching', None, c_void_p, c_void_p),
        (io, 'IOHIDManagerCopyDevices', c_void_p, c_void_p),
        (io, 'IOHIDDeviceCopyMatchingElements', c_void_p, c_void_p, c_void_p, c_uint32),
        (io, 'IOHIDDeviceOpen', c_int, c_void_p, c_uint32), (io, 'IOHIDDeviceClose', c_int, c_void_p, c_uint32),
        (io, 'IOHIDValueCreateWithIntegerValue', c_void_p, c_void_p, c_void_p, c_uint64, c_long),
        (io, 'IOHIDDeviceSetValue', c_int, c_void_p, c_void_p, c_void_p),
        (io, 'IOHIDDeviceGetProperty', c_void_p, c_void_p, c_void_p), (cf, 'CFNumberGetValue', ctypes.c_bool, c_void_p, c_long, c_void_p),
        (io, 'IOHIDDeviceSetReport', c_int, c_void_p, c_uint32, c_long, c_char_p, c_long),
    ): function = getattr(lib, name); function.restype, function.argtypes = result, args
    return cf, io, [byref(c_void_p.in_dll(cf, 'kCFTypeDictionary%sCallBacks' % kind)) for kind in ('Key', 'Value')]

def report(light, on):
    """Razer's « Set LED state » : class 3, command 0, then storage, light and state."""
    data = bytearray(90); data[1] = 0xFF; data[5:11] = 3, 3, 0, 1, light, int(on)
    for b in data[2:88]: data[88] ^= b
    return bytes(data)

class Keyboard:
    """The lights of the Ornata, open until close()."""
    def __init__(self, load=frameworks, wait=time.sleep):
        self.cf, self.io, self.callbacks = load(); self.wait = wait
        self.owned, self.opened = [], {}
        manager = self.keep(self.io.IOHIDManagerCreate(None, 0))
        self.io.IOHIDManagerSetDeviceMatching(manager, self.dictionary({b'VendorID': VENDOR, b'ProductID': PRODUCT}))
        found = self.keep(self.io.IOHIDManagerCopyDevices(manager))
        self.devices = (c_void_p*(self.cf.CFSetGetCount(found) if found else 0))()
        if found: self.cf.CFSetGetValues(found, self.devices)
    def keep(self, ref):
        if ref: self.owned.append(ref)
        return ref
    def text(self, name): return self.keep(self.cf.CFStringCreateWithCString(None, name, 0x08000100))
    def dictionary(self, values):
        array = c_void_p*len(values)
        numbers = [self.keep(self.cf.CFNumberCreate(None, 3, byref(c_int32(v)))) for v in values.values()]
        return self.keep(self.cf.CFDictionaryCreate(None, array(*map(self.text, values)), array(*numbers), len(values), *self.callbacks))
    def number(self, device, name):
        ref, value = self.io.IOHIDDeviceGetProperty(device, self.text(name)), c_int32(-1)
        if ref: self.cf.CFNumberGetValue(ref, 3, byref(value))
        return value.value
    def access(self): return self.io.IOHIDCheckAccess(LISTEN)
    def open(self, device):
        # Razer may hold the keyboard for itself: IOKit then still accepts the lights.
        if device not in self.opened: self.opened[device] = self.io.IOHIDDeviceOpen(device, 0) & 0xFFFFFFFF
        return 0 if self.opened[device] == SHARED else self.opened[device]
    def razer(self, light, on):
        """The interface of the Razer commands is the one with reports of 90 bytes."""
        code = None
        for device in self.devices:
            if self.number(device, b'MaxFeatureReportSize') < 90: continue
            code = self.open(device)
            # The keyboard forgets a command that follows another one too closely, Razer's colours included: said twice.
            for _ in range(2):
                if code == 0: code = self.io.IOHIDDeviceSetReport(device, 2, 0, report(light, on), 90) & 0xFFFFFFFF; self.wait(.03)
            if code == 0: break
        return code
    def standard(self, usage, on):
        code, wanted = None, self.dictionary({b'UsagePage': LEDS, b'Usage': usage})
        for device in self.devices:
            elements = self.keep(self.io.IOHIDDeviceCopyMatchingElements(device, wanted, 0))
            if not elements or not self.cf.CFArrayGetCount(elements): continue
            element, code = self.cf.CFArrayGetValueAtIndex(elements, 0), self.open(device)
            if code == 0: code = self.io.IOHIDDeviceSetValue(device, element, self.keep(self.io.IOHIDValueCreateWithIntegerValue(None, element, 0, int(on)))) & 0xFFFFFFFF
            if code == 0: break
        return code
    def set(self, name, on):
        """0 when macOS took it, None when the light is not found, else the refusal of macOS."""
        return self.razer(RAZER[name], on) if name in RAZER else self.standard(STANDARD[name], on)
    def close(self):
        for device, code in self.opened.items():
            if code in (0, SHARED): self.io.IOHIDDeviceClose(device, 0)
        for ref in reversed(self.owned): self.cf.CFRelease(ref)
        self.owned, self.opened = [], {}

def set_lights(wanted, load=frameworks, wait=time.sleep):
    """Sets { light: on }. Returns one of the words above and the code of macOS, never raises."""
    keyboard = None
    try:
        keyboard = Keyboard(load, wait)
        if keyboard.access() == DENIED: return NO_PERMISSION, 0
        codes = [keyboard.set(name, on) for name, on in wanted.items()]
        wrong = [c for c in codes if c != 0]
        if not wrong: return OK, 0
        if NOT_PERMITTED in wrong or (wrong[0] is None and keyboard.access() != 0): return NO_PERMISSION, 0
        return (NO_LIGHT, 0) if wrong[0] is None else (FAILED, wrong[0])
    except (OSError, AttributeError, ValueError): return FAILED, 0
    finally:
        if keyboard: keyboard.close()
