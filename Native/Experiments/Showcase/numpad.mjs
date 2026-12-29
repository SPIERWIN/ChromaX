// SPDX-License-Identifier: GPL-3.0-or-later
// Num Lock, which macOS does not have: with it off, the numeric keypad moves the cursor as on Windows.
// The engine hands the key back as a change of profile with this reserved id, and the middleware switches the keypad.
export const NUM_LOCK = 'c4a0a542-0000-4000-8000-000000000053', SCROLL_LOCK = 'c4a0a542-0000-4000-8000-000000000047';
// Hypershift + F10, as on Windows, where Fn is the Hypershift key.
export const GAMING = 'c4a0a542-0000-4000-8000-000000000067';
// 0 to 9 and the decimal key: Insert, End, Down, Page Down, Left, nothing, Right, Home, Up, Page Up, Delete.
const MOVES = new Map([[98, 73], [89, 77], [90, 81], [91, 78], [92, 80], [93, null], [94, 79], [95, 74], [96, 82], [97, 75], [99, 76]]);
const entry = (id, flag, output, hypershift = false) => ({ input: { type: 'keyboard', page: 7, id, hypershift, flag, modifiers: 0 }, output });
// Adds Num Lock, and Scroll Lock when it is used, to what a profile asks.
// Keys chosen by the user always win: a changed Num Lock key turns the keypad switch off.
export function withLocks(made, { arrows = false, scroll = false } = {}) {
  const taken = new Set(made.mappings.filter(m => !m.input.hypershift).map(m => m.input.id));
  const handed = (id, guid) => taken.has(id) ? [] : [entry(id, 1, { type: 'disable' }), entry(id, 0, { type: 'switchProfile', guid })];
  const numpad = !taken.has(83), extra = [...handed(83, NUM_LOCK), ...(scroll ? handed(71, SCROLL_LOCK) : [])];
  if (!made.mappings.some(m => m.input.hypershift && m.input.id === 67)) extra.push(entry(67, 1, { type: 'disable' }, true), entry(67, 0, { type: 'switchProfile', guid: GAMING }, true));
  if (arrows && numpad) for (const [id, to] of MOVES) if (!taken.has(id))
    for (const flag of [1, 0]) extra.push(entry(id, flag, to ? { type: 'keyboard', page: 7, id: to, flag } : { type: 'disabled' }));
  return extra.length ? { ...made, mappings: [...made.mappings, ...extra], listen: true, numpad, locks: true } : { ...made, numpad };
}
