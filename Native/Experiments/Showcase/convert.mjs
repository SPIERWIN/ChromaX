// SPDX-License-Identifier: GPL-3.0-or-later
// Turns the key assignments sent by the Windows page into entries for the Mac mapping engine.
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

function output(item) {
  if (item.outputType === 'disableGroup') return [{ type: 'disabled' }, { type: 'disabled' }];
  if (item.outputType === 'multimediaGroup') {
    const id = MEDIA[item.multimediaGroup?.multimediaAssignment];
    return id && [key(12, id, 1), key(12, id, 0)];
  }
  if (item.outputType !== 'keyboardGroup') return;
  const { key: name, modifiers = [], turboMode, mouseGroup } = item.keyboardGroup ?? {};
  const id = HID.get(name), held = modifiers.map(m => HID.get(m));
  if (!id || turboMode || mouseGroup || held.includes(undefined)) return;
  if (!held.length) return [key(7, id, 1), key(7, id, 0)];
  return [
    { type: 'multi', outputs: [...held, id].map(k => key(7, k, 1)) },
    { type: 'multi', outputs: [id, ...held.reverse()].map(k => key(7, k, 0)) },
  ];
}
// Returns the engine entries, and the assignments that this version cannot carry out.
export function convert(list) {
  const mappings = [], refused = [], seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const id = HID.get(item?.inputID), out = id && !item.isHyperShift && !seen.has(id) && output(item);
    if (!out) { refused.push(item); continue; }
    seen.add(id);
    if (item.outputType === 'keyboardGroup' && !item.keyboardGroup.modifiers?.length && out[0].id === id) continue; // Unchanged key.
    out.forEach((o, i) => mappings.push({ input: { type: 'keyboard', page: 7, id, hypershift: false, flag: 1 - i, modifiers: 0 }, output: o }));
  }
  return { mappings, refused };
}
