// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { RazerTab, PLAIN } from './razer-tab.mjs';
const NAME = 'usb_5426_542_box_ui', MISSING = { windowName: NAME, url: 'https://apps-mac.razer.com/synapse/products/542/ui/index.html?containerId=box' };
function setup(windows, closes = true) {
  const closed = [], heard = [], clock = { now: 0 }; let tell;
  const api = {
    getWindowServiceClients: async () => JSON.stringify(windows),
    doElectronAction: async a => { if (a.action === 'closeWindow') { closed.push(a.windowName); if (closes) windows.splice(windows.findIndex(w => w.windowName === a.windowName), 1); } return true; },
    response: (_, f) => { tell = f; },
  };
  return { closed, heard, clock, windows, tell: e => tell(e), tab: new RazerTab(api, { deviceContainerId: 'box' }, { origin: 'http://localhost:3000', wait: async () => {}, now: () => clock.now, onWindow: e => heard.push(e.windowName) }) };
}
const settle = () => new Promise(r => setTimeout(r, 5));
test('the missing page is closed and its name is reused', async () => {
  const s = setup([{ windowName: 'synapse', url: 'x' }, { ...MISSING }]);
  assert.equal(await s.tab.free(), NAME); assert.deepEqual(s.closed, [NAME]);
  assert.equal(await s.tab.free(), NAME); assert.equal(s.closed.length, 1);
});
test('our own page is never closed, and a refusal falls back to our name', async () => {
  const mine = setup([{ windowName: NAME, url: 'http://localhost:3000/synapse/products/542/ui/' }]);
  assert.equal(await mine.tab.free(), NAME); assert.deepEqual(mine.closed, []);
  assert.equal(await setup([{ ...MISSING }], false).tab.free(), PLAIN);
  assert.equal(await new RazerTab({}, { deviceContainerId: 'box' }, { origin: 'x' }).free(), PLAIN);
});
test('a page opened again by Synapse is replaced, a few times at most', async () => {
  const s = setup([]), opened = [];
  await s.tab.watch(name => opened.push(name)); assert.deepEqual(opened, []);
  for (let i = 0; i < 8; i++) { s.windows.push({ ...MISSING }); s.tell({ action: 'create', windowName: NAME }); await settle(); s.windows.length = 0; }
  assert.deepEqual(opened, Array(5).fill(NAME));
  s.clock.now = 61000; s.windows.push({ ...MISSING }); s.tell({ action: 'create', windowName: NAME }); await settle(); assert.equal(opened.length, 6); // Synapse reopened later.
  s.tell({ action: 'create', windowName: 'other' }); assert.equal(s.heard.at(-1), 'other');
});
