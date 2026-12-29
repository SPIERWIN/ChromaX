// SPDX-License-Identifier: GPL-3.0-or-later
// Trial: does the Ornata hand its Fn key over once it is in « driver mode »? Never installed, always run by hand.
//   fn-trial read          reads the mode, changes nothing
//   fn-trial watch 60      driver mode for 60 s at most, says what Fn sends, then normal mode again
//   fn-trial normal        back to normal mode; unplugging the keyboard should do the same
// Only Razer's own reports (Fn and its kind), F1 to F12 and Pause are ever read or printed: no other key.
#include <IOKit/hid/IOHIDLib.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
enum { VENDOR = 5426, PRODUCT = 542, REPORT = 90, MOST = 16, NORMAL = 0, DRIVER = 3 };
static IOHIDDeviceRef devices[MOST], control;
static CFIndex count;
static int details;
static volatile sig_atomic_t stopped;
static CFAbsoluteTime began;

static int number(IOHIDDeviceRef device, CFStringRef name) {
  int value = 0;
  CFTypeRef found = IOHIDDeviceGetProperty(device, name);
  if (found && CFGetTypeID(found) == CFNumberGetTypeID()) CFNumberGetValue((CFNumberRef)found, kCFNumberIntType, &value);
  return value;
}
static uint8_t check(const uint8_t *data) { uint8_t sum = 0; for (int i = 2; i < 88; i++) sum ^= data[i]; return sum; }
// Class 0, two arguments. answer: filled when the keyboard confirms this very command. Razer talks to it too, hence the tries.
static const uint8_t TRANSACTIONS[] = { 0x3F, 0xFF, 0x02 };
static int ask(uint8_t command, uint8_t argument, uint8_t answer[2]) {
  for (int i = 0; i < 12; i++) {
    uint8_t transaction = TRANSACTIONS[i % 3], data[REPORT] = { 0, transaction, 0, 0, 0, 2, 0, command, argument };
    data[88] = check(data);
    IOReturn sent = IOHIDDeviceSetReport(control, kIOHIDReportTypeFeature, 0, data, REPORT), got = kIOReturnSuccess;
    usleep(30000);
    uint8_t whole[REPORT + 2] = { 0 }; CFIndex size = REPORT + 1;
    if (sent == kIOReturnSuccess) got = IOHIDDeviceGetReport(control, kIOHIDReportTypeFeature, 0, whole, &size);
    // The number of the report, 0, may come first.
    for (int shift = 0; shift < 2 && sent == kIOReturnSuccess && got == kIOReturnSuccess; shift++) {
      const uint8_t *back = whole + shift;
      if (back[0] != 2 || back[1] != transaction || back[6] || back[7] != command || back[88] != check(back)) continue;
      answer[0] = back[8]; answer[1] = back[9];
      return 1;
    }
    if (details) {
      printf("  essai %d, transaction %02x : envoi 0x%08x, lecture 0x%08x, taille %ld :", i + 1, transaction, (unsigned)sent, (unsigned)got, (long)size);
      for (int j = 0; j < 10; j++) printf(" %02x", whole[j]);
      puts("");
    }
    usleep(70000);
  }
  return 0;
}
static int mode(void) { uint8_t answer[2]; return ask(0x84, 0, answer) ? answer[0] : -1; }
static int turn(uint8_t wanted) { uint8_t answer[2]; ask(0x04, wanted, answer); return mode() == wanted; }
static double now(void) { return CFAbsoluteTimeGetCurrent() - began; }

static void report(void *context, IOReturn result, void *sender, IOHIDReportType type, uint32_t id, uint8_t *data, CFIndex size) {
  (void)result; (void)sender; (void)type;
  if (id != 4 && id != 5) return; // The keys that people type come in other reports.
  printf("%6.2f s  interface %d  rapport %u :", now(), (int)(intptr_t)context, id);
  int some = 0;
  for (CFIndex i = 1; i < size; i++) if (data[i]) { printf(" %02x", data[i]); some = 1; }
  puts(some ? "" : " vide"); fflush(stdout);
}
static void value(void *context, IOReturn result, void *sender, IOHIDValueRef changed) {
  (void)result; (void)sender;
  IOHIDElementRef element = IOHIDValueGetElement(changed);
  uint32_t page = IOHIDElementGetUsagePage(element), usage = IOHIDElementGetUsage(element);
  int function = page == kHIDPage_KeyboardOrKeypad && usage >= 58 && usage <= 69, rest = page == kHIDPage_KeyboardOrKeypad && usage == 72;
  if (!function && !rest) return;
  printf("%6.2f s  interface %d  %s%.0d %s\n", now(), (int)(intptr_t)context, function ? "F" : "Pause", function ? (int)usage - 57 : 0, IOHIDValueGetIntegerValue(changed) ? "appuyée" : "relâchée");
  fflush(stdout);
}
static void stop(int s) { (void)s; stopped = 1; }

static int find(void) {
  IOHIDManagerRef manager = IOHIDManagerCreate(NULL, kIOHIDOptionsTypeNone);
  int ids[] = { VENDOR, PRODUCT };
  CFNumberRef numbers[] = { CFNumberCreate(NULL, kCFNumberIntType, &ids[0]), CFNumberCreate(NULL, kCFNumberIntType, &ids[1]) };
  const void *keys[] = { CFSTR(kIOHIDVendorIDKey), CFSTR(kIOHIDProductIDKey) };
  IOHIDManagerSetDeviceMatching(manager, CFDictionaryCreate(NULL, keys, (const void **)numbers, 2, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks));
  CFSetRef found = IOHIDManagerCopyDevices(manager);
  if (!found || (count = CFSetGetCount(found)) > MOST) return 0;
  CFSetGetValues(found, (const void **)devices);
  for (CFIndex i = 0; i < count; i++) {
    int size = number(devices[i], CFSTR(kIOHIDMaxFeatureReportSizeKey));
    IOReturn code = IOHIDDeviceOpen(devices[i], kIOHIDOptionsTypeNone);
    printf("interface %d : page %d, usage %d, entrée %d, commande %d, ouverture 0x%08x%s\n", (int)i, number(devices[i], CFSTR(kIOHIDPrimaryUsagePageKey)),
           number(devices[i], CFSTR(kIOHIDPrimaryUsageKey)), number(devices[i], CFSTR(kIOHIDMaxInputReportSizeKey)), size, (unsigned)code,
           code == kIOReturnExclusiveAccess ? " (gardée par un autre programme : rien à lire ici)" : "");
    if (size >= REPORT && !control) control = devices[i];
  }
  return control != NULL;
}
int main(int argc, char **argv) {
  int watch = argc == 3 && !strcmp(argv[1], "watch") ? atoi(argv[2]) : 0;
  if (!(watch >= 1 && watch <= 180) && !(argc == 2 && (!strcmp(argv[1], "read") || !strcmp(argv[1], "normal")))) return fputs("fn-trial read | watch 1-180 | normal\n", stderr), 2;
  if (!find()) return fputs("Ornata introuvable\n", stderr), 11;
  details = !strcmp(argv[1], "read");
  int before = mode();
  printf("mode actuel : %d\n", before);
  if (!strcmp(argv[1], "read")) return before < 0 ? 12 : 0;
  if (!strcmp(argv[1], "normal")) { int done = turn(NORMAL); puts(done ? "mode normal : confirmé" : "mode normal : NON confirmé"); return done ? 0 : 12; }
  if (before != NORMAL) return fputs("mode inattendu : rien n'a été changé\n", stderr), 12;
  const int signals[] = { SIGINT, SIGTERM, SIGHUP, SIGPIPE };
  for (size_t i = 0; i < sizeof signals / sizeof *signals; i++) signal(signals[i], stop);
  static uint8_t buffers[MOST][256];
  for (CFIndex i = 0; i < count; i++) {
    IOHIDDeviceRegisterInputReportCallback(devices[i], buffers[i], sizeof buffers[i], report, (void *)(intptr_t)i);
    IOHIDDeviceRegisterInputValueCallback(devices[i], value, (void *)(intptr_t)i);
    IOHIDDeviceScheduleWithRunLoop(devices[i], CFRunLoopGetCurrent(), kCFRunLoopDefaultMode);
  }
  began = CFAbsoluteTimeGetCurrent();
  int driver = turn(DRIVER);
  puts(driver ? "mode pilote : confirmé" : "mode pilote : NON confirmé"); fflush(stdout);
  while (driver && !stopped && now() < watch) CFRunLoopRunInMode(kCFRunLoopDefaultMode, .2, false);
  int done = 0;
  for (int i = 0; i < 5 && !done; i++) done = turn(NORMAL);
  puts(done ? "retour au mode normal : confirmé" : "retour au mode normal : NON confirmé, débrancher et rebrancher le clavier");
  return done ? driver ? 0 : 12 : 13;
}
