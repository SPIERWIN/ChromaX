// SPDX-License-Identifier: GPL-2.0-or-later
// Portable part of the product module. No host object, event listener or transport.
import {select} from './select.mjs';
import {checksum} from '../serial_probe.mjs';
// Observation-only fixture: the historical FR4 reference is deliberately
// not imported or reconstructed. Reference-backed RGB is unavailable.

// Read-only feature reports used in the original inspectHid, in its order.
// Each body is 90 bytes. Report ID 0 belongs to the transport, outside the body.
const reads = [
  {name: 'firmware', command: 0x81, size: 2},
  {name: 'edition', command: 0x86, size: 3},
  {name: 'mode', command: 0x84, size: 2},
];

function refuse(code) { throw Object.assign(new Error(code), {code}); }

function readBody({size, command}, transaction) {
  const b = new Uint8Array(90);
  b[1] = transaction;
  b.set([size, 0, command], 5);
  b[88] = checksum(b);
  return b;
}

function readPayload(body, {size, command}, transaction) {
  if (!(body instanceof Uint8Array) || body.length !== 90) refuse('REPORT_LENGTH');
  const b = Uint8Array.from(body);
  if (b[0] !== 2 || b[1] !== transaction || b[2] || b[3] || b[4] ||
      b[5] !== size || b[6] || b[7] !== command || b[88] !== checksum(b) || b[89])
    refuse('REPORT_MISMATCH');
  return Array.from(b.subarray(8, 8 + size));
}

// Static HID declarations, not input decoders. The table has no report listener.
const inputs = [
  ['boot-keyboard'],
  [null, 'keyboard', 'consumer', 'system', 'declared-4', 'declared-5'],
  ['pointer-vendor'],
];

// Pure counterpart of the inventory checks in attach / inspectHid. A duplicate
// USB listing must describe the same endpoint; a repeated HID path must not
// also belong to another interface. Never return a path or a serial as identity.
function target({container, usbRows, hidRows}) {
  if (typeof container !== 'string' || !container.trim() ||
      !Array.isArray(usbRows) || !Array.isArray(hidRows)) refuse('INVENTORY_REQUIRED');
  const hits = usbRows.filter(r => r?.deviceContainerId === container);
  if (!hits.length || hits.some(r => r.vendorId !== 5426 || r.productId !== 542)) refuse('no-match');
  const usb = hits[0];
  if (hits.some(r => ['locationId', 'deviceAddress', 'serialNumber'].some(k => r[k] !== usb[k])))
    refuse('usb-ambiguous-distinct');
  let match = select(usb, hidRows);
  if (match.state === 'hid-duplicate-identical') {
    const isTarget = r => r?.vendorId === 5426 && r.productId === 542 &&
      r.deviceContainerId === container && r.interface === 2;
    match = select(usb, [hidRows.find(isTarget), ...hidRows.filter(r => !isTarget(r))]);
  }
  if (match.state !== 'hid2-stop') refuse(match.state);
  return {container, path: match.path};
}

// An explicit local opening, never a plugin registration or a fallback route.
export function open542(route, inventory) {
  if (route === 'appengine-unavailable') refuse('NATIVE_ADAPTER_UNAVAILABLE');
  if (route !== 'source-only') refuse('UNSUPPORTED_ROUTE');
  if (!inventory) refuse('INVENTORY_REQUIRED');
  const {container, path} = target(inventory);
  let stage = 0, ticket = {}, closed = false;
  const values = [];
  function checkOpen() { if (closed) refuse('CLOSED'); }
  function identity() {
    checkOpen();
    if (stage !== reads.length) refuse('INCOMPLETE_READS');
    const [fw, edition, mode] = values;
    return {scope: 'source-only', firmware: fw.join('.'), layoutId: edition[0],
      editionId: edition[1], modeBytes: [...mode]};
  }
  return Object.freeze({
    nextRead() {
      checkOpen();
      if (stage === reads.length) return null;
      return {ticket, kind: reads[stage].name, interfaceNumber: 2, reportId: 0,
        body: readBody(reads[stage], stage)};
    },
    acceptRead(expected, envelope) {
      checkOpen();
      if (stage === reads.length || expected !== ticket) refuse('STALE_READ');
      if (envelope?.deviceContainerId !== container || envelope.path !== path ||
          envelope.interfaceNumber !== 2 || envelope.reportId !== 0) refuse('WRONG_CHANNEL');
      values.push(readPayload(envelope.body, reads[stage], stage));
      stage++;
      ticket = {};
    },
    identity,
    describeReport(interfaceNumber, direction, reportId) {
      checkOpen();
      if (!Number.isInteger(interfaceNumber) || !Number.isInteger(reportId)) return null;
      if (direction === 'feature' && interfaceNumber === 2 && reportId === 0)
        return {family: 'vendor-feature', payloadBytes: 90};
      const family = direction === 'input' && inputs[interfaceNumber]?.[reportId];
      return family ? {family, decoded: false} : null;
    },
    // No external reference is authorized in this mode. Keep the existing
    // host-only method as a hard refusal, never invent offsets or a frame.
    previewRgb() {
      identity();
      refuse('FR4_REFERENCE_UNQUALIFIED');
    },
    close() {
      closed = true;
      ticket = null;
      values.length = 0;
    },
  });
}
