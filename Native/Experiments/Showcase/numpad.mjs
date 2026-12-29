// SPDX-License-Identifier: GPL-3.0-or-later
// Num Lock, which macOS does not have: with it off, the numeric keypad moves the cursor as on Windows.
// The engine hands the key back as a change of profile with this reserved id, and the middleware switches the keypad.
export const NUM_LOCK = 'c4a0a542-0000-4000-8000-000000000053', SCROLL_LOCK = 'c4a0a542-0000-4000-8000-000000000047';
// Hypershift + F10, as on Windows, where Fn is the Hypershift key.
export const GAMING = 'c4a0a542-0000-4000-8000-000000000067';
// Hypershift + F11 and F12.
export const DARKER = 'c4a0a542-0000-4000-8000-000000000068', BRIGHTER = 'c4a0a542-0000-4000-8000-000000000069';
// Hypershift + F9: a macro recorded on the fly.
export const FLY = 'c4a0a542-0000-4000-8000-000000000066';
// While the key that will play it is chosen, each key hands its own number back and writes nothing.
// The digit before the number: 1 alone, 2 held with Fn, and 3 or 4 for the same at the press, since Fn may be released before the key.
const PICKED = /^c4a0a542-0000-4000-8000-000000000([1-4])([0-9a-f]{2})$/;
export const picked = guid => { const [, how, id] = PICKED.exec(guid) ?? []; return how ? { id: parseInt(id, 16), fn: how % 2 === 0, press: how > 2 } : null; };
const handBack = (id, fn, press) => ({ type: 'switchProfile', guid: `c4a0a542-0000-4000-8000-000000000${(press ? 3 : 1) + fn}${id.toString(16).padStart(2, '0')}` });
// Neither Caps Lock, Num Lock nor Shift, Ctrl, Alt and Windows.
const NOT_PICKED = new Set([57, 83, 224, 225, 226, 227, 228, 229, 230, 231]);
export const picking = ids => ({ mappings: [...new Set(ids)].filter(id => !NOT_PICKED.has(id)).flatMap(id => (id === 66 ? [false] : [false, true]) // Fn + F9 stays there to give up.
  .flatMap(fn => [1, 0].map(flag => entry(id, flag, handBack(id, fn, !!flag), fn)))) });
// Fn: with Synapse open, the Ornata is in « driver mode », says when Fn is pressed and no longer acts on it by itself.
// Declared as Razer's pages do. Both layers: when Fn is released, the Hypershift layer is still on.
const FN = [false, true].flatMap(hypershift => [1, 0].map(flag => ({ input: { type: 'razerKey', key: 1, hypershift, flag }, output: { type: 'hypershift', flag } })));
// What is printed on the keys: F1 mute, F2 and F3 volume, F5 previous, F6 play, F7 next.
const PRINTED = new Map([[58, 226], [59, 234], [60, 233], [62, 182], [63, 205], [64, 181]]);
// 0 to 9 and the decimal key: Insert, End, Down, Page Down, Left, nothing, Right, Home, Up, Page Up, Delete.
const MOVES = new Map([[98, 73], [89, 77], [90, 81], [91, 78], [92, 80], [93, null], [94, 79], [95, 74], [96, 82], [97, 75], [99, 76]]);
const entry = (id, flag, output, hypershift = false) => ({ input: { type: 'keyboard', page: 7, id, hypershift, flag, modifiers: 0 }, output });
// Adds Num Lock, and Scroll Lock when it is used, to what a profile asks.
// Keys chosen by the user always win: a changed Num Lock key turns the keypad switch off.
export function withLocks(made, { arrows = false, scroll = false } = {}) {
  const taken = new Set(made.mappings.filter(m => !m.input.hypershift).map(m => m.input.id));
  const handed = (id, guid) => taken.has(id) ? [] : [entry(id, 1, { type: 'disable' }), entry(id, 0, { type: 'switchProfile', guid })];
  const free = id => !made.mappings.some(m => m.input.hypershift && m.input.id === id);
  const numpad = !taken.has(83), extra = [...FN, ...handed(83, NUM_LOCK), ...(scroll ? handed(71, SCROLL_LOCK) : [])];
  for (const [id, guid] of [[66, FLY], [67, GAMING], [68, DARKER], [69, BRIGHTER]])
    if (free(id)) extra.push(entry(id, 1, { type: 'disable' }, true), entry(id, 0, { type: 'switchProfile', guid }, true));
  for (const [id, media] of PRINTED) if (free(id)) for (const flag of [1, 0]) extra.push(entry(id, flag, { type: 'keyboard', page: 12, id: media, flag }, true));
  if (arrows && numpad) for (const [id, to] of MOVES) if (!taken.has(id))
    for (const flag of [1, 0]) extra.push(entry(id, flag, to ? { type: 'keyboard', page: 7, id: to, flag } : { type: 'disabled' }));
  return extra.length ? { ...made, mappings: [...made.mappings, ...extra], listen: true, numpad, locks: true } : { ...made, numpad };
}
