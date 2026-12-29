// SPDX-License-Identifier: GPL-3.0-or-later
// Original adapter between the ChromaX page and the mapping engine already running in Razer AppEngine.
import { SOURCES, TARGETS } from './keyboard.mjs';
import { md5, stable } from './hash.mjs';
export const VENDOR = 5426, PRODUCT = 542;
const wait = (promise, ms = 8000) => {
  let timer;
  return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(Error('délai dépassé')), ms); })])
    .finally(() => clearTimeout(timer));
};
export const storageKey = container => `synapse_${PRODUCT}_${container}`;

export function mappingsFor(source, target, swap = false) {
  if (!SOURCES.has(source) || !TARGETS.has(target) || source === target) throw Error('Choix de touches refusé');
  if (swap) return [...mappingsFor(source, target), ...mappingsFor(target, source)];
  // One entry for the press (flag 1), one for the release (flag 0).
  return [1, 0].map(flag => ({
    input: { type: 'keyboard', page: 7, id: source, hypershift: false, flag, modifiers: 0 },
    output: { type: 'keyboard', page: 7, id: target, flag },
  }));
}
export function record(mappings, stamp, gamemode = false) {
  const guid = 'c4a0a542-0000-4000-8000-000000000542';
  // The engine drops the whole record, without telling the caller, when the hash does not match the content.
  const engine = list => ({ mappings: list, hash: md5(stable({ mappings: list })) });
  return {
    version: stamp, vendorId: VENDOR, productId: PRODUCT, category: 'KEYBOARD',
    reportIDs: { 4: 'razerKeyReportID', 5: 'hardwareEventReportID' },
    activeProfile: guid, defaultMappings: { appEngine: engine([]) },
    profiles: [{ guid, name: 'ChromaX', appEngine: { ...engine(mappings), ...(gamemode && { gamemode }) } }],
  };
}

export class Engine {
  // report(name, detail) must resolve to true once the helper has written the state down.
  constructor(api, report, now = Date.now) {
    this.api = api; this.report = report; this.now = now; this.stamp = 0; this.queue = Promise.resolve();
  }
  // Apply and undo never overlap.
  serial(job) { const run = this.queue.then(job); this.queue = run.catch(() => {}); return run; }
  async call(action, payload) {
    try {
      const reply = await wait(this.api.doMappingEngineAction(payload ? { action, payload } : { action }));
      // The Mac engine answers 1, and only means that the request arrived.
      if ([true, 1].includes(reply?.result ?? reply)) return { ok: true, reason: String(reply?.reason ?? '') };
      return { ok: false, reason: String(reply?.reason || 'refus sans explication') };
    } catch (e) { return { ok: false, reason: String(e?.message ?? e) }; }
  }
  async keyboard() {
    if (typeof this.api?.doMappingEngineAction !== 'function' || typeof this.api?.doRzDeviceAction !== 'function')
      return { state: 'no-api' };
    let list;
    try { list = await wait(this.api.doRzDeviceAction({ action: 'usb.getDevices' })); } catch { return { state: 'no-keyboard' }; }
    const mine = (Array.isArray(list) ? list : []).filter(d => d?.vendorId === VENDOR && d.productId === PRODUCT
      && typeof d.deviceContainerId === 'string' && d.deviceContainerId);
    const ids = new Set(mine.map(d => d.deviceContainerId));
    if (ids.size !== 1) return { state: ids.size ? 'several-keyboards' : 'no-keyboard' };
    return { state: 'ready', device: mine[0] };
  }
  // Only an explicit false is a refusal; anything else is unknown.
  async missingPermissions() {
    if (typeof this.api?.doSystemPermissionAction !== 'function') return [];
    const checks = [['GetIsAllowInputMonitoringAccess', 'Surveillance des entrées'], ['GetIsAllowAccessibilityAccess', 'Accessibilité']];
    const missing = [];
    for (const [action, label] of checks) {
      try { if (await wait(this.api.doSystemPermissionAction({ action }), 3000) === false) missing.push(label); } catch {}
    }
    return missing;
  }
  write(device, mappings, gamemode) {
    this.stamp = Math.max(this.now(), this.stamp + 1);
    return this.call('localStorageSetItem', { key: storageKey(device.deviceContainerId), value: JSON.stringify(record(mappings, this.stamp, gamemode)) });
  }
  apply(device, source, target, swap = false) { return this.put(device, mappingsFor(source, target, swap)); }
  // Replaces everything that was mapped before.
  put(device, mappings, { turbos = [], gamemode = false } = {}) {
    return this.serial(async () => {
      if (!mappings.length) { const { ok, reason } = await this.clear(device); return { ok, step: 'undo', reason, undone: ok }; }
      // Written down first, so a page that dies midway is still cleaned up.
      if (await this.report('mapping-on') !== true) return { ok: false, step: 'helper', reason: 'le Helper ne répond pas', undone: true };
      let step = 'keyboard', result = await this.call('addUsbDevice', { usbDevice: device });
      // The whole list of the engine, shared by all keyboards, is replaced: only sent when a key needs it.
      if (result.ok && turbos.length) { step = 'mapping'; result = await this.call('localStorageSetItem', { key: 'synapseTurbos', value: JSON.stringify(turbos) }); }
      if (result.ok) { step = 'mapping'; result = await this.write(device, mappings, gamemode); }
      if (result.ok) { await this.report('mapping-accepted'); return { ok: true }; }
      await this.report(`${step}-refused`, result.reason);
      return { ok: false, step, reason: result.reason, undone: (await this.clear(device)).ok };
    });
  }
  // Empties the list for a moment; the helper still knows that a change is under way.
  pause(device) { return this.serial(() => this.write(device, [])); }
  undo(device) { return this.serial(() => this.clear(device)); }
  async clear(device) {
    // An empty list neutralises the mapping even if the deletion is refused, and the reverse.
    const emptied = await this.write(device, []);
    const removed = await this.call('localStorageDeleteItem', { key: storageKey(device.deviceContainerId) });
    await this.call('removeUsbDevice', { usbDevice: device });
    const ok = emptied.ok || removed.ok;
    await this.report(ok ? 'mapping-off' : 'undo-refused', ok ? undefined : emptied.reason);
    return { ok, reason: emptied.reason };
  }
}
