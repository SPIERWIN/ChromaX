// GPL-2.0-or-later — checksum helper for synthetic protocol validation.
// SPDX-License-Identifier: GPL-2.0-or-later
// Reference: Bridge/source/librazermacos (GPL-2.0), XOR over bytes 2..87.
// This protocol correspondence does not establish independent provenance.
// No serial request, serial decoding, transport or device access is included.
export const checksum = report => Array.from(report).slice(2,88).reduce((a,b)=>a^b,0);
