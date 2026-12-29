// SPDX-License-Identifier: GPL-3.0-or-later
// Turns the choices sent by the Windows page into entries for the Mac mapping engine.
import { md5, stable } from './hash.mjs';
// HID usages of the 105 keys, by physical position. Position names are the US ones used by the page.
const row = (first, names) => names.split(' ').map((n, i) => ['KEY_' + n, first + i]);
export const HID = new Map([
  ...row(4, 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z 1 2 3 4 5 6 7 8 9 0 ENTER ESC BACKSPACE TAB SPACEBAR HYPEN EQUAL OPEN_SQUARE_BRACKET CLOSE_SQUARE_BRACKET'),
  ...row(50, 'NON_US_POUND SEMICOLON APOSTROPHE TILDE COMMA PERIOD SLASH CAPS_LOCK F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PRINT_SCREEN SCROLL_LOCK PAUSE INSERT HOME PAGE_UP DELETE END PAGE_DOWN RIGHT_ARROW LEFT_ARROW DOWN_ARROW UP_ARROW'),
  ...row(83, 'NUMPAD_NUM_LOCK NUMPAD_SLASH NUMPAD_ASTERISK NUMPAD_DASH NUMPAD_PLUS NUMPAD_ENTER NUMPAD_1 NUMPAD_2 NUMPAD_3 NUMPAD_4 NUMPAD_5 NUMPAD_6 NUMPAD_7 NUMPAD_8 NUMPAD_9 NUMPAD_0 NUMPAD_PERIOD NON_US_BACKSLASH APPLICATION'),
  ...row(224, 'LEFT_CTRL LEFT_SHIFT LEFT_ALT LEFT_GUI RIGHT_CTRL RIGHT_SHIFT RIGHT_ALT RIGHT_GUI'),
  ['KEY_BACKSLASH', 49], ['KEY_WINDOWS', 227],
]);
// Consumer page usages.
const MEDIA = { VolumeUp: 233, VolumeDown: 234, MuteVolume: 226, Play: 205, NextTrack: 181, PrevTrack: 182 };
const key = (page, id, flag) => ({ type: 'keyboard', page, id, flag });

const CMD = 227, RIGHT_CMD = 231, SHIFT = 225, CTRL = 224, TAB = 43, MENU = 101;
// The key that writes Q, on the French keyboard: the physical position the page calls KEY_A.
const LETTER_Q = 4;
// Mouse button codes of the Mac engine: [press, release]. A wheel notch has no release.
const MOUSE = { Click: [1, 2], Menu: [4, 8], ScrollButton: [16, 32], ScrollUp: [201326592], ScrollDown: [218103808], ScrollLeft: [167772160], ScrollRight: [184549376] };
// Windows shortcuts that have an equivalent on a Mac: keys, or something to open.
const SHORTCUT = {
  Cut: [CMD, 27], Copy: [CMD, 6], Paste: [CMD, 25], Refresh: [CMD, 21], CloseApp: [CMD, LETTER_Q], CycleApps: [CMD, TAB],
  LockComputer: [CTRL, CMD, LETTER_Q], ShowDesktop: [68], Snipping_Tool: [CMD, SHIFT, 34], WindowsZoomIn: [CMD, 87], WindowsZoomOut: [CMD, 86],
  Calculator: 'open -a Calculator', Notepad: 'open -a TextEdit', Mail: 'open -a Mail', File_Explorer: 'open -a Finder',
  LaunchTaskManager: 'open -b com.apple.ActivityMonitor', PowerUserMenu: 'open -b com.apple.systempreferences',
};
// The engine may hand this to a shell: nothing that a shell could read as a command.
const WEB = /^https?:\/\/[\w.~:/?#@%+,=-]{1,500}$/i;
const NONE = { type: 'disabled' };
const press = ids => ids.map(id => key(7, id, 1)), release = ids => [...ids].reverse().map(id => key(7, id, 0));
const chord = ids => ids.length === 1 ? [key(7, ids[0], 1), key(7, ids[0], 0)] : [{ type: 'multi', outputs: press(ids) }, { type: 'multi', outputs: release(ids) }];
const click = name => MOUSE[name]?.map(id => ({ type: 'mouse', id }));

// Turbo: the engine keeps a list of short sequences, and a key only says which one to repeat.
function turbo(events, mode, turbos) {
  const rate = Number(mode.keysPerSecond);
  if (!events || !(rate >= 1 && rate <= 20)) return;
  const h = md5(stable(events)), guid = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`;
  turbos.set(guid, { name: 'ChromaX ' + h.slice(0, 6), guid, appEngine: { events, hash: md5(stable({ events })) } });
  return [{ type: 'turbo', guid, flag: 0, delay: Math.round(1000 / rate) }, { type: 'turbo', guid, flag: 1 }];
}
function output(item, turbos) {
  switch (item.outputType) {
    case 'disableGroup': return [NONE, NONE];
    case 'hyperShiftGroup': return [{ type: 'hypershift', flag: 0 }, { type: 'hypershift', flag: 1 }];
    case 'multimediaGroup': {
      const id = MEDIA[item.multimediaGroup?.multimediaAssignment];
      return id && [key(12, id, 1), key(12, id, 0)];
    }
    case 'textBlockGroup': {
      const text = item.textBlockGroup?.text;
      return typeof text === 'string' && text && text.length <= 250 ? [{ type: 'clipboard', id: 'text', text }, NONE] : undefined;
    }
    case 'launchGroup': {
      const { url, path } = item.launchGroup ?? {};
      return !path && WEB.test(url) ? [{ type: 'launch', path: 'open ' + url }, NONE] : undefined;
    }
    case 'win8ShortcutsGroup': {
      const name = item.win8ShortcutsGroup?.windowsShortcutAssignment, to = Object.hasOwn(SHORTCUT, name) && SHORTCUT[name];
      return typeof to === 'string' ? [{ type: 'launch', path: to }, NONE] : to ? chord(to) : undefined;
    }
    case 'mouseGroup': {
      const { mouseAssignment: name, turboMode } = item.mouseGroup ?? {}, one = click('Click');
      if (name === 'Previous' || name === 'Next') return turboMode ? undefined : chord([CMD, name === 'Next' ? 48 : 47]);
      if (name === 'DoubleClick') return turboMode ? turbo([...one, ...one], turboMode, turbos)
        : [{ type: 'multi', outputs: [...one, { type: 'delay', ms: 10 }, ...one] }, NONE];
      const [down, up = NONE] = click(name) ?? [];
      return down && (turboMode ? turbo(click(name), turboMode, turbos) : [down, up]);
    }
    case 'keyboardGroup': {
      const { key: name, modifiers = [], turboMode, mouseGroup } = item.keyboardGroup ?? {}, ids = [...modifiers, name].map(k => HID.get(k));
      if (mouseGroup || ids.includes(undefined)) return;
      return turboMode ? turbo([...press(ids), ...release(ids)], turboMode, turbos) : chord(ids);
    }
  }
}
// Returns the engine entries, their turbo sequences, and the assignments that this version cannot carry out.
export function convert(list) {
  const mappings = [], refused = [], seen = new Set(), turbos = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    const id = HID.get(item?.inputID), hypershift = !!item?.isHyperShift, slot = `${id} ${hypershift}`;
    const out = id && !seen.has(slot) && output(item, turbos);
    if (!out) { refused.push(item); continue; }
    seen.add(slot);
    if (!hypershift && out[0].type === 'keyboard' && out[0].page === 7 && out[0].id === id) continue; // Unchanged key.
    out.forEach((o, i) => mappings.push({ input: { type: 'keyboard', page: 7, id, hypershift, flag: 1 - i, modifiers: 0 }, output: o }));
  }
  return { mappings, refused, turbos: [...turbos.values()] };
}
const is = (id, flag) => m => m.input.id === id && !m.input.hypershift && !m.input.gamemode && (flag === undefined || m.input.flag === flag);
const plain = (id, flag, more) => ({ input: { type: 'keyboard', page: 7, id, hypershift: false, flag, modifiers: 0, ...more }, output: key(7, id, flag) });
// Snap Tap: two keys share a number, and the last one pressed releases the other.
function snapTap(mappings, snap) {
  if (!snap?.isEnabled) return;
  for (const { key1, key2, id: snaptapId } of Array.isArray(snap.keyList) ? snap.keyList : []) {
    const pair = [HID.get(key1), HID.get(key2)];
    if (pair.includes(undefined) || pair[0] === pair[1]) continue;
    for (const id of pair) {
      if (!mappings.some(is(id))) mappings.push(plain(id, 1), plain(id, 0));
      for (const m of mappings.filter(is(id))) m.input.snaptapId = snaptapId;
    }
  }
}
// Gaming mode. Windows becomes Cmd, Alt + Tab becomes Cmd + Tab, Alt + F4 becomes Cmd + Q.
function gamingMode(mappings, mode) {
  if (!mode?.state) return false;
  const usual = (id, flag) => mappings.find(is(id, flag)) ?? plain(id, flag);
  const extra = [];
  for (const flag of [1, 0]) {
    for (const id of [CMD, RIGHT_CMD]) {
      const { input, output } = usual(id, flag);
      extra.push({ input: { ...input, gamemode: true }, output: mode.isWindowsKeyDisabled ? NONE : output });
    }
    if (mode.isWindowsKeyDisabled) extra.push({ input: { ...plain(MENU, flag).input, gamemode: true }, output: NONE });
    for (const [on, id] of [[mode.isAltTabDisabled, TAB], [mode.isAltF4Disabled, LETTER_Q]]) {
      if (!on) continue;
      const { input, output } = usual(id, flag), held = cmd => ({ input: key(7, cmd, 1), output: NONE });
      extra.push({ input: { ...input, gamemode: true }, output: { type: 'cascade', cascade: [held(CMD), held(RIGHT_CMD), { output }] } });
      const old = mappings.findIndex(is(id, flag));
      if (old >= 0) mappings.splice(old, 1);
    }
  }
  mappings.push(...extra);
  return true;
}
// Everything a profile asks of the engine.
export function compile({ mappings: list, gaming, snap } = {}) {
  const { mappings, refused, turbos } = convert(list);
  snapTap(mappings, snap);
  return { mappings, refused, turbos, gamemode: gamingMode(mappings, gaming) };
}
