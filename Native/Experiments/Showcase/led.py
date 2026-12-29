# SPDX-License-Identifier: GPL-3.0-or-later
"""The Num Lock light of the Ornata, which macOS never drives. Public IOKit calls only, nothing is read from the keys.
macOS asks for « Surveillance des entrées » before any program may open a keyboard, even for its lights."""
from __future__ import annotations
import ctypes, threading
from ctypes import POINTER, byref, c_char_p, c_int, c_int32, c_long, c_uint32, c_uint64, c_void_p
VENDOR, PRODUCT = 5426, 542
LEDS, NUM_LOCK = 8, 1  # HID usage page and usage.
LISTEN, DENIED = 1, 1  # kIOHIDRequestTypeListenEvent, kIOHIDAccessTypeDenied
NOT_PERMITTED, SHARED = 0xE00002E2, 0xE00002C5  # kIOReturnNotPermitted, kIOReturnExclusiveAccess
LOCK = threading.Lock()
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

def set_light(on, load=frameworks):
    """Turns the light on or off. Returns one of the words above and the code of macOS, never raises."""
    code = 0
    with LOCK:
        owned = []
        try:
            cf, io, callbacks = load()
            keep = lambda ref: (owned.append(ref) if ref else None, ref)[1]
            def dictionary(values):
                keys, numbers = [], []
                for name, value in values.items():
                    keys.append(keep(cf.CFStringCreateWithCString(None, name, 0x08000100)))
                    numbers.append(keep(cf.CFNumberCreate(None, 3, byref(c_int32(value)))))
                array = c_void_p*len(keys)
                return keep(cf.CFDictionaryCreate(None, array(*keys), array(*numbers), len(keys), *callbacks))
            if io.IOHIDCheckAccess(LISTEN) == DENIED: return NO_PERMISSION, code
            manager = keep(io.IOHIDManagerCreate(None, 0))
            io.IOHIDManagerSetDeviceMatching(manager, dictionary({b'VendorID': VENDOR, b'ProductID': PRODUCT}))
            found = keep(io.IOHIDManagerCopyDevices(manager))
            if not found: return NO_LIGHT, code
            devices = (c_void_p*cf.CFSetGetCount(found))(); cf.CFSetGetValues(found, devices)
            wanted, result = dictionary({b'UsagePage': LEDS, b'Usage': NUM_LOCK}), NO_LIGHT
            # The Ornata shows several devices: only the one with this light is opened, and closed at once.
            for device in devices:
                elements = keep(io.IOHIDDeviceCopyMatchingElements(device, wanted, 0))
                if not elements or not cf.CFArrayGetCount(elements): continue
                code = io.IOHIDDeviceOpen(device, 0) & 0xFFFFFFFF
                # Razer may hold the keyboard for itself: IOKit then still accepts the lights.
                if code not in (0, SHARED): result = NO_PERMISSION if code == NOT_PERMITTED else FAILED; continue
                try:
                    value = keep(io.IOHIDValueCreateWithIntegerValue(None, cf.CFArrayGetValueAtIndex(elements, 0), 0, int(on)))
                    code = io.IOHIDDeviceSetValue(device, cf.CFArrayGetValueAtIndex(elements, 0), value) & 0xFFFFFFFF if value else -1
                    if code == 0: return OK, code
                    result = FAILED
                finally: io.IOHIDDeviceClose(device, 0)
            if result == NO_LIGHT and io.IOHIDCheckAccess(LISTEN) != 0: return NO_PERMISSION, code
            return result, code
        except (OSError, AttributeError, ValueError): return FAILED, code
        finally:
            for ref in reversed(owned): cf.CFRelease(ref)
