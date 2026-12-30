// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { comeBack, start, TAB, WINDOW } from './open.mjs';
import { GROUPS, chosen, health, plugged, search, showcases } from './model.mjs';
const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url))).keyboards;
const ornata = { vendorId: 5426, productId: 542, deviceContainerId: 'a' };
const states = h => h.chain.map(c => c.state);

test('catalogue', () => {
  assert.equal(new Set(catalog.map(k => k.id)).size, catalog.length);
  assert.ok(catalog.every(k => GROUPS[k.group] && k.name));
  assert.deepEqual(catalog.filter(k => k.group === 'ported').map(k => k.id), [542]);
  assert.deepEqual(search(catalog, 'candidate', ' ornata v3 ten').map(k => k.id), [675]);
});
test('plugged keyboards', () => {
  const other = { vendorId: 1452, productId: 542, deviceContainerId: 'b' };
  assert.equal(plugged([ornata, { ...ornata }, other, null], catalog).length, 1);
  assert.deepEqual(plugged([{ vendorId: 5426, productId: 9999 }], catalog), [{ id: 9999, name: 'Appareil Razer 9999', group: null }]);
  assert.deepEqual(plugged(null, catalog), []);
});
test('health never claims what was not checked', () => {
  assert.deepEqual(states(health({ helper: true, colors: 'ready' }, [ornata], catalog)), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(states(health({ helper: true }, [ornata], catalog)), ['ok', 'ok', 'ok', 'unknown']);
  assert.deepEqual(states(health({ helper: false }, [ornata], catalog)), ['ok', 'wait', 'ok', 'unknown']);
  assert.deepEqual(states(health(null, null, catalog)), ['bad', 'bad', 'unknown', 'unknown']);
  const lights = more => { const h = health({ helper: true, colors: 'ready', ...more }, [ornata], catalog); return [states(h).slice(4), h.allow, h.roles].flat(); };
  assert.deepEqual(lights({}), [false, false]); // A helper that does not drive them.
  assert.deepEqual(lights({ lightsAccess: 'granted' }), ['ok', false, true]);
  for (const more of [{ lightsAccess: 'denied' }, { lightsAccess: 'unknown' }, { lightsAccess: 'granted', lights: 'no-permission' }]) assert.deepEqual(lights(more), ['todo', true, false]);
  assert.deepEqual(lights({ lightsAccess: 'granted', lights: 'busy' }), ['wait', false, false]);
  for (const more of [{ lightsAccess: 'missing' }, { lightsAccess: 'granted', lights: 'no-light' }, { lightsAccess: 'granted', lights: 'failed' }]) assert.deepEqual(lights(more), ['bad', false, false]);
  assert.equal(health({ helper: true, colors: 'ready', lightsAccess: 'denied' }, [], catalog).allow, false); // The keyboard first.
  assert.deepEqual(lights({ lightsAccess: null }), ['unknown', false, false]);
  assert.match(health({ helper: true, colors: 'ready' }, [], catalog).title, /pas détectée/);
  assert.match(health({ helper: true, colors: 'failed' }, [ornata], catalog).title, /LED Chroma/);
});
test('showcase choice follows the showcase helper', () => {
  const both = showcases({ mode: 'windows' }), one = showcases({ mode: 'simple' });
  assert.deepEqual([chosen(both, null), chosen(both, 'simple'), chosen(one, 'windows'), chosen(showcases({}), 'simple'), chosen(showcases(null), null)], ['windows', 'simple', 'simple', null, null]);
});
test('ChromaX opens once the colours are ready, as a tab first', async () => {
  const run = async ({ states = [{ colors: 'starting' }, { colors: 'ready' }], answers = 'chromax' } = {}) => {
    const said = [], opened = [], channel = {}, next = async () => states.shift() ?? null;
    await start({ channel, state: next, change: () => assert.fail('reserved to the showcase helper'), report: async n => { said.push(n); }, seconds: .03, pause: () => new Promise(r => setTimeout(r, 1)),
      open: (...a) => { opened.push([...a, states.length]); if (a[1] === answers) channel.onmessage({ data: { companion: 'ready' } }); } });
    return { said, opened };
  };
  const tab = ['/companion.html', 'chromax', TAB, 0], own = ['/companion.html', 'chromax_window', WINDOW, 0];
  assert.deepEqual(await run(), { said: ['companion-tab'], opened: [tab] });
  assert.deepEqual(await run({ answers: 'chromax_window' }), { said: ['companion-tab-refused', 'companion-opened'], opened: [tab, own] });
  assert.deepEqual((await run({ answers: null })).said, ['companion-tab-refused', 'companion-refused']);
  for (const states of [[null], [{ colors: 'starting' }, { stopping: true }]]) assert.deepEqual(await run({ states }), { said: [], opened: [] });
});
test('ChromaX comes back with the window of Synapse, never after being closed by itself', async () => {
  let windows = ['synapse', 'chromax', 'ornata']; const opened = [], said = [];
  const back = comeBack({ api: { getWindowServiceClients: async () => JSON.stringify(windows.map(windowName => ({ windowName }))) }, open: (...a) => opened.push(a), report: async n => said.push(n), pause: async () => {} });
  windows = ['synapse', 'ornata']; await back({ action: 'destroy', windowName: 'chromax' }); await back({ action: 'update', windowName: 'synapse' }); await back({ action: 'create', windowName: 'ornata' }); assert.equal(opened.length, 0);
  windows = ['chromax_542_mw']; await back({ action: 'destroy', windowName: 'ornata' }); assert.equal(opened.length, 0);
  windows = ['synapse', 'chromax_542_mw']; await back({ action: 'create', windowName: 'ornata' });
  assert.deepEqual(opened, [['/companion.html', 'chromax', TAB]]); assert.deepEqual(said, ['companion-back']);
  windows.push('chromax'); await back({ action: 'create', windowName: 'chromax' }); await back({ action: 'create', windowName: 'synapse' }); assert.equal(opened.length, 1);
  windows = ['synapse', 'chromax_window']; await back({ action: 'create', windowName: 'synapse' }); assert.equal(opened.length, 1);
});
