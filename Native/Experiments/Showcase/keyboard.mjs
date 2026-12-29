// SPDX-License-Identifier: GPL-3.0-or-later
// Original drawing data for a 105-key ISO keyboard with French AZERTY legends.
// Positions are in key units; usage is the USB HID keyboard usage (page 7) of the position.
const row = (y, x, keys) => keys.map(([label, usage, w = 1, h = 1]) => {
  const key = { label, usage, x, y, w, h };
  x += w;
  return key;
});
const F = 1.4;
export const KEYS = [
  ...row(0, 0, [['Échap', 41]]),
  ...row(0, 2, [['F1', 58], ['F2', 59], ['F3', 60], ['F4', 61]]),
  ...row(0, 6.5, [['F5', 62], ['F6', 63], ['F7', 64], ['F8', 65]]),
  ...row(0, 11, [['F9', 66], ['F10', 67], ['F11', 68], ['F12', 69]]),
  ...row(0, 15.25, [['Impr', 70], ['Arrêt', 71], ['Pause', 72]]),
  ...row(F, 0, [['²', 53], ['& 1', 30], ['é 2', 31], ['" 3', 32], ["' 4", 33], ['( 5', 34], ['- 6', 35], ['è 7', 36],
    ['_ 8', 37], ['ç 9', 38], ['à 0', 39], [') °', 45], ['= +', 46], ['Retour', 42, 2]]),
  ...row(F, 15.25, [['Inser', 73], ['Début', 74], ['Pg ↑', 75]]),
  ...row(F, 18.5, [['Verr', 83], ['/', 84], ['*', 85], ['−', 86]]),
  ...row(F + 1, 0, [['Tab', 43, 1.5], ['A', 20], ['Z', 26], ['E', 8], ['R', 21], ['T', 23], ['Y', 28], ['U', 24], ['I', 12],
    ['O', 18], ['P', 19], ['^', 47], ['$', 48]]),
  ...row(F + 1, 13.75, [['Entrée', 40, 1.25, 2]]),
  ...row(F + 1, 15.25, [['Suppr', 76], ['Fin', 77], ['Pg ↓', 78]]),
  ...row(F + 1, 18.5, [['7', 95], ['8', 96], ['9', 97], ['+', 87, 1, 2]]),
  ...row(F + 2, 0, [['Verr Maj', 57, 1.75], ['Q', 4], ['S', 22], ['D', 7], ['F', 9], ['G', 10], ['H', 11], ['J', 13], ['K', 14],
    ['L', 15], ['M', 51], ['ù', 52], ['*', 50]]),
  ...row(F + 2, 18.5, [['4', 92], ['5', 93], ['6', 94]]),
  ...row(F + 3, 0, [['Maj', 225, 1.25], ['<', 100], ['W', 29], ['X', 27], ['C', 6], ['V', 25], ['B', 5], ['N', 17], [', ?', 16],
    ['; .', 54], [': /', 55], ['! §', 56], ['Maj', 229, 2.75]]),
  ...row(F + 3, 16.25, [['↑', 82]]),
  ...row(F + 3, 18.5, [['1', 89], ['2', 90], ['3', 91], ['Entr', 88, 1, 2]]),
  ...row(F + 4, 0, [['Ctrl', 224, 1.25], ['⌘', 227, 1.25], ['Alt', 226, 1.25], ['Espace', 44, 6.25], ['Alt Gr', 230, 1.25],
    ['Fn', null, 1.25], ['Menu', 101, 1.25], ['Ctrl', 228, 1.25]]),
  ...row(F + 4, 15.25, [['←', 80], ['↓', 81], ['→', 79]]),
  ...row(F + 4, 18.5, [['0', 98, 2], ['.', 99]]),
];
export const SIZE = { width: 22.5, height: F + 5 };

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// Left out on purpose: modifiers, Fn, the numeric pad, and the positions macOS numbers
// differently on ISO keyboards (53, 100, 50).
export const SOURCES = new Set([...range(4, 39), 51, 54, 55, 56, ...range(58, 82)]);
export const TARGETS = new Set([...SOURCES, 40, 41, 42, 43, 44]);
export const keyOf = usage => KEYS.find(k => k.usage === usage);
