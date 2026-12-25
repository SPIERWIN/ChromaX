// SPDX-License-Identifier: GPL-3.0-or-later
// Même composition que product-observation-host.mjs ; seul le fournisseur du
// runtime change : l'entrée du paquet CX088, qui exige le réseau Node interdit.
// Copié par le banc dans webkit-harness/, à côté du paquet vérifié `package/`.
import {bindDurable542} from '../../CX041-observation/durable-cycle.mjs';
import {makeFixtureSource542} from '../../CX041-observation/product-adapter.mjs';
import {openPackageRuntime} from './package/entry.mjs';
export function createPackageHost(root) {
  let opens = 0;
  return bindDurable542({
    unit: 1,
    createRuntime: () => openPackageRuntime(root),
    nextSource: () => makeFixtureSource542(1, '[["usb",1,542,8],["hid",1,542,2,9]]',
      JSON.stringify([['firmware',1,9,1,++opens],['edition',1,9,4,0,0],['mode',1,9,3,0]])),
  });
}
