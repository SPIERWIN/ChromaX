// SPDX-License-Identifier: GPL-3.0-or-later
// Brightness of the whole keyboard, by the same Razer command as native keyboards: class 15, command 4 to set, 0x84 to read.
// Sent through the keyboard that Razer's colours have already opened. Never open or remove it here: removing it cuts the colours.
import { VENDOR, PRODUCT } from './engine.mjs';
const PROFILE = 1, TRANSACTION = 0x3F, STEP = 10;
// The Ornata answers for both: 5 is the one of OpenRazer, 0 the one of Razer for « all ». Both are set.
const REGIONS = [0, 5];
const pause = ms => new Promise(r => setTimeout(r, ms));
export function reportFor(command, region, value = 0) {
  const data = new Array(90).fill(0);
  data[1] = TRANSACTION; data.splice(5, 6, 3, 15, command, PROFILE, region, value);
  data[88] = data.slice(2, 88).reduce((a, b) => a ^ b, 0);
  return data;
}
// The answer to this very command, null otherwise.
const answer = (reply, command, region) => {
  const b = reply ? Array.from(reply) : [];
  return b.length === 90 && b[0] === 2 && b[1] === TRANSACTION && b[6] === 15 && b[7] === command && b[9] === region
    && b.slice(2, 88).reduce((x, y) => x ^ y, 0) === b[88] ? b[10] : null;
};
export class Brightness {
  constructor(api, device, wait = pause) { this.api = api; this.wait = wait; this.device = { vendorId: VENDOR, productId: PRODUCT, deviceContainerId: device.deviceContainerId, claimInterface: 2 }; }
  // One exchange. The lock of the keyboard, shared with the colours, is always given back.
  async ask(command, region, value) {
    const payload = { ...this.device, protocol: '25', reportId: 0, reportLength: 91 };
    for (let i = 0; i < 4; i++) {
      try {
        if (await this.api.doRzDeviceAction({ action: 'hid.sendFeatureReportMutex', payload: { ...payload, dataSend: reportFor(command, region, value) } }) === 91) {
          await this.wait(10);
          const got = answer(await this.api.doRzDeviceAction({ action: 'hid.getFeatureReport', payload }), command, region);
          if (got !== null) return got;
        }
      } catch {} finally {
        try { await this.api.doRzDeviceAction({ action: 'hid.releaseMutex', payload: this.device }); } catch {}
      }
      await this.wait(30);
    }
    return null;
  }
  // up: true or false. Returns the new percentage, null when the keyboard did not confirm it.
  async move(up) {
    const now = await this.ask(0x84, 5);
    if (now === null) return null;
    const percent = Math.min(100, Math.max(0, (Math.round(now / 2.55 / STEP) + (up ? 1 : -1)) * STEP));
    const done = [];
    for (const region of REGIONS) done.push(await this.ask(4, region, Math.floor(percent * 2.55)));
    return done.includes(null) ? null : percent;
  }
}
