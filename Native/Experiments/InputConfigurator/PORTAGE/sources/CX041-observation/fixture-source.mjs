// SPDX-License-Identifier: GPL-2.0-or-later
// Only this module can mint a source. No provider callbacks, raw packets, paths
// or serial numbers are accepted; the two scripts contain only synthetic rows.
import {checksum} from '../serial_probe.mjs';

const sources = new WeakMap();
const fail = () => { throw Object.assign(new Error('INVALID_FIXTURE'), {code: 'INVALID_FIXTURE'}); };
const byte = n => Number.isInteger(n) && n >= 0 && n <= 255;
const unitRef = n => `fixture:unit-${n}`;
const pathRef = n => `fixture:path-${n}`;
const specs = new Map([['firmware', [0, 0x81, 2]], ['edition', [1, 0x86, 3]], ['mode', [2, 0x84, 2]]]);

function rows(raw, max) {
  if (typeof raw !== 'string' || raw.length > 4096) fail();
  let parsed;
  try { parsed = JSON.parse(raw); } catch { fail(); }
  if (!Array.isArray(parsed) || parsed.length > max || !parsed.every(Array.isArray)) fail();
  return parsed;
}

export function makeFixtureSource542(unit, inventoryJson, repliesJson) {
  if (!byte(unit)) fail();
  const usbRows = [], hidRows = [];
  for (const row of rows(inventoryJson, 32)) {
    const [kind, id, pid, number, path] = row;
    if (!byte(id) || !Number.isInteger(pid) || pid < 0 || pid > 65535 || !byte(number)) fail();
    const device = {vendorId: 5426, productId: pid, deviceContainerId: unitRef(id)};
    if (kind === 'usb' && row.length === 4) usbRows.push({...device, deviceAddress: number});
    else if (kind === 'hid' && row.length === 5 && byte(path))
      hidRows.push({...device, interface: number, path: pathRef(path)});
    else fail();
  }
  const replies = rows(repliesJson, 3);
  if (replies.length !== 3) fail();
  for (const [kind, unit, path, ...data] of replies) {
    if (!specs.has(kind) || !byte(unit) || !byte(path) ||
        data.length !== specs.get(kind)[2] || !data.every(byte)) fail();
  }
  let cursor = 0;
  const source = Object.freeze({});
  sources.set(source, {
    inventory: () => ({container: unitRef(unit), usbRows, hidRows}),
    read(expectedKind) {
      const [kind, id, path, ...data] = replies[cursor++];
      if (kind !== expectedKind) fail();
      const [transaction, command, size] = specs.get(kind);
      const body = new Uint8Array(90);
      body.set([2, transaction, 0, 0, 0, size, 0, command, ...data]);
      body[88] = checksum(body);
      return {deviceContainerId: unitRef(id), path: pathRef(path), interfaceNumber: 2, reportId: 0, body};
    },
  });
  return source;
}

// Internal to the adapter: a failed attempt consumes the source too.
export function takeFixture542(source) {
  const io = sources.get(source);
  if (!sources.delete(source)) fail();
  return io;
}
