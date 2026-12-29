// SPDX-License-Identifier: GPL-3.0-or-later
// « ChromaX LED »: the lights at the top of the Ornata, which macOS never drives, except Caps Lock.
// macOS asks for « Surveillance des entrées » before any program may open a keyboard, even for its lights. This one
// exists so that the permission goes to it alone. It reads no key: it sets the lights it is told, then ends.
//   chromax-led 1=1 S=0 M=0 G=1     chromax-led --access
#include <IOKit/hid/IOHIDLib.h>
#include <IOKit/hidsystem/IOHIDLib.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
enum { DONE = 0, USAGE = 2, NO_PERMISSION = 10, NO_LIGHT = 11, REFUSED = 12 };
enum { VENDOR = 5426, PRODUCT = 542, REPORT = 90, MOST = 16 };
typedef struct { char name; uint32_t standard; uint8_t razer; } Light;
// HID usages of Num Lock and Scroll Lock; numbers known from OpenRazer for the two others.
static const Light LIGHTS[] = { {'1', kHIDUsage_LED_NumLock, 0}, {'S', kHIDUsage_LED_ScrollLock, 0}, {'M', 0, 7}, {'G', 0, 8} };
static IOHIDDeviceRef devices[MOST];
static CFIndex count;

static CFDictionaryRef pair(CFStringRef a, int x, CFStringRef b, int y) {
  CFNumberRef one = CFNumberCreate(NULL, kCFNumberIntType, &x), two = CFNumberCreate(NULL, kCFNumberIntType, &y);
  const void *keys[] = { a, b }, *values[] = { one, two };
  CFDictionaryRef made = CFDictionaryCreate(NULL, keys, values, 2, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
  CFRelease(one); CFRelease(two);
  return made;
}
static IOReturn ready(IOHIDDeviceRef device) {
  IOReturn code = IOHIDDeviceOpen(device, kIOHIDOptionsTypeNone);
  // Razer may hold the keyboard for itself: IOKit then still accepts the lights.
  return code == kIOReturnExclusiveAccess ? kIOReturnSuccess : code;
}
static IOReturn standard(IOHIDDeviceRef device, uint32_t usage, int on) {
  CFDictionaryRef wanted = pair(CFSTR(kIOHIDElementUsagePageKey), kHIDPage_LEDs, CFSTR(kIOHIDElementUsageKey), (int)usage);
  CFArrayRef found = IOHIDDeviceCopyMatchingElements(device, wanted, kIOHIDOptionsTypeNone);
  CFRelease(wanted);
  IOReturn code = kIOReturnNotFound;
  if (found && CFArrayGetCount(found) && (code = ready(device)) == kIOReturnSuccess) {
    IOHIDElementRef element = (IOHIDElementRef)CFArrayGetValueAtIndex(found, 0);
    IOHIDValueRef value = IOHIDValueCreateWithIntegerValue(NULL, element, 0, on);
    code = value ? IOHIDDeviceSetValue(device, element, value) : kIOReturnNoMemory;
    if (value) CFRelease(value);
  }
  if (found) CFRelease(found);
  return code;
}
static IOReturn razer(IOHIDDeviceRef device, uint8_t light, int on) {
  int size = 0;
  CFTypeRef property = IOHIDDeviceGetProperty(device, CFSTR(kIOHIDMaxFeatureReportSizeKey));
  if (property && CFGetTypeID(property) == CFNumberGetTypeID()) CFNumberGetValue((CFNumberRef)property, kCFNumberIntType, &size);
  if (size < REPORT) return kIOReturnNotFound;
  // « Set LED state »: class 3, command 0, then storage, light and state.
  uint8_t data[REPORT] = { 0, 0xFF, 0, 0, 0, 3, 3, 0, 1, light, (uint8_t)on };
  for (int i = 2; i < 88; i++) data[88] ^= data[i];
  IOReturn code = ready(device);
  // The keyboard forgets a command that follows another one too closely, Razer's colours included: said twice.
  for (int i = 0; i < 2 && code == kIOReturnSuccess; i++) {
    code = IOHIDDeviceSetReport(device, kIOHIDReportTypeFeature, 0, data, REPORT);
    usleep(30000);
  }
  return code;
}
static IOReturn set(const Light *light, int on) {
  IOReturn code = kIOReturnNotFound;
  for (CFIndex i = 0; i < count && code != kIOReturnSuccess; i++) {
    IOReturn now = light->razer ? razer(devices[i], light->razer, on) : standard(devices[i], light->standard, on);
    if (now != kIOReturnNotFound) code = now;
  }
  return code;
}
static const Light *named(char name) {
  for (size_t i = 0; i < sizeof LIGHTS / sizeof *LIGHTS; i++) if (LIGHTS[i].name == name) return &LIGHTS[i];
  return NULL;
}
int main(int argc, char **argv) {
  IOHIDAccessType access = IOHIDCheckAccess(kIOHIDRequestTypeListenEvent);
  if (argc == 2 && !strcmp(argv[1], "--access")) return puts(access == kIOHIDAccessTypeGranted ? "granted" : access == kIOHIDAccessTypeDenied ? "denied" : "unknown") < 0;
  if (argc < 2) return USAGE;
  for (int i = 1; i < argc; i++) if (strlen(argv[i]) != 3 || !named(argv[i][0]) || argv[i][1] != '=' || !strchr("01", argv[i][2])) return USAGE;
  // Not asked yet: macOS shows its request. The answer counts for the next time.
  if (access != kIOHIDAccessTypeGranted && !IOHIDRequestAccess(kIOHIDRequestTypeListenEvent)) return NO_PERMISSION;
  IOHIDManagerRef manager = IOHIDManagerCreate(NULL, kIOHIDOptionsTypeNone);
  CFDictionaryRef ornata = pair(CFSTR(kIOHIDVendorIDKey), VENDOR, CFSTR(kIOHIDProductIDKey), PRODUCT);
  IOHIDManagerSetDeviceMatching(manager, ornata);
  CFSetRef found = IOHIDManagerCopyDevices(manager);
  if (found && (count = CFSetGetCount(found)) <= MOST) CFSetGetValues(found, (const void **)devices); else count = 0;
  int result = DONE;
  for (int i = 1; i < argc; i++) {
    IOReturn code = set(named(argv[i][0]), argv[i][2] == '1');
    if (code == kIOReturnSuccess) continue;
    fprintf(stderr, "%s 0x%08x\n", argv[i], (unsigned)code);
    int answer = code == kIOReturnNotFound ? NO_LIGHT : code == kIOReturnNotPermitted ? NO_PERMISSION : REFUSED;
    if (result == DONE) result = answer;
  }
  return result; // The end of the program closes the keyboard.
}
