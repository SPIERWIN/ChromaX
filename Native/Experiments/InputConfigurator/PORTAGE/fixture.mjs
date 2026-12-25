// SPDX-License-Identifier: GPL-3.0-or-later
// Rectangular grid invented for this bench. No keyboard layout or measured data.
export const geometry = {positions: Array.from({length:105}, (_, i) => ({
  id: `synthetic-cell-${i+1}`, sourceAlias: `Cell ${i+1}`, reference: 'synthetic',
  bbox: [(i%15)*10, Math.floor(i/15)*10, (i%15)*10+8, Math.floor(i/15)*10+8],
}))};
// Existing domain vocabulary; no correspondence with a physical position.
// Fixture-only status; no physical measurement or historical evidence.
export const known = [4,7,21,22,23,26,44].map((usage,i) => ({
  id:geometry.positions[i].id, sourceAlias:geometry.positions[i].sourceAlias,
  usage, status:'synthetic-arbitrary-association',
}));
