// SPDX-License-Identifier: GPL-2.0-or-later
import {open542} from './port542.mjs';
import {takeFixture542} from './fixture-source.mjs';
export {makeFixtureSource542} from './fixture-source.mjs';

const fail = code => { throw Object.assign(new Error(code), {code}); };
const usedCycles = new WeakSet();
const isAborted = Object.getOwnPropertyDescriptor(AbortSignal.prototype, 'aborted').get;
function checkSignal(signal) {
  let aborted;
  try { aborted = isAborted.call(signal); } catch { fail('HOST_CYCLE_REQUIRED'); }
  if (aborted) fail('CLOSED');
}

function capabilities(port) {
  const cap = (state, evidence) => ({state, evidence});
  return {
    inventory: cap('fixture-only', 'fixture-inventory/open542'),
    identity: cap('fixture-only', 'fixture-reads/firmware-edition-mode'),
    report4: cap('declared-only', 'fixture-declaration/interface-1/report-4'),
    report5: cap('declared-only', 'fixture-declaration/interface-1/report-5'),
    rgbPreview: cap('unavailable', 'fixture-only/FR4-reference-unqualified'),
    rgbOutput: cap('unavailable', 'adapter-v1/no-output-transport'),
    mapping: cap('unavailable', 'adapter-v1/no-input-executor'),
    appEngine: cap('unavailable', 'fixture-only/appengine-unavailable'),
  };
}

// This synchronous port is injected into the local host, not into its wire payload.
// The host owns its AbortController, reconnect policy, storage and domain state.
function open(route, source, signal) {
  if (route === 'appengine-unavailable') fail('NATIVE_ADAPTER_UNAVAILABLE');
  if (route !== 'community-mock') fail('UNSUPPORTED_ROUTE');
  checkSignal(signal);
  if (usedCycles.has(signal)) fail('CYCLE_USED');
  const io = takeFixture542(source);
  usedCycles.add(signal);
  const inventory = io.inventory();
  const instanceRef = inventory.container;
  const port = open542('source-only', inventory);
  try {
    for (let req; (req = port.nextRead()) !== null;) {
      // Only the symbolic kind reaches the in-memory reader; no outgoing HID body.
      port.acceptRead(req.ticket, io.read(req.kind));
    }
    const cycle = Symbol('fixture-opening');
    function check() { checkSignal(signal); }
    function close() {
      port.close();
      EventTarget.prototype.removeEventListener.call(signal, 'abort', close);
    }
    EventTarget.prototype.addEventListener.call(signal, 'abort', close, {once: true});
    return Object.freeze({
      cycle,
      identity() {
        check();
        return {...port.identity(), authority: 'fixture-only', nativeEffect: false,
          deviceRef: 'fixture-ornata-542', instanceRef, vendorId: 5426, productId: 542};
      },
      capabilities() { check(); return capabilities(port); },
      declaredReports() {
        check();
        return [4, 5].map(reportId => ({interfaceNumber: 1, direction: 'input', reportId,
          ...port.describeReport(1, 'input', reportId)}));
      },
      rgb: Object.freeze({
        state() {
          check();
          return {qualified: false, previewPrepared: false, hardware: 'unobserved'};
        },
        preview(pixels) {
          check();
          return port.previewRgb(pixels);
        },
      }),
      close,
    });
  } catch (error) {
    port.close();
    throw error;
  }
}

export const productAdapter542 = Object.freeze({contract: 'chromax.product-hid.fixture.v1', open});
