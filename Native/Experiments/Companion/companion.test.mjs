// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { start, TAB, WINDOW } from './open.mjs';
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
  assert.match(health({ helper: true, colors: 'ready' }, [], catalog).title, /pas détectée/);
  assert.match(health({ helper: true, colors: 'failed' }, [ornata], catalog).title, /couleurs/);
});
test('showcase choice follows the showcase helper', () => {
  const both = showcases({ mode: 'windows' }), one = showcases({ mode: 'simple' });
  assert.deepEqual([chosen(both, null), chosen(both, 'simple'), chosen(one, 'windows'), chosen(showcases({}), 'simple'), chosen(showcases(null), null)], ['windows', 'simple', 'simple', null, null]);
});
test('ChromaX opens once the colours are ready, as a tab first', async () => {
  const run = async ({ states = [{ colors: 'starting' }, { colors: 'ready' }], answers = 'chromax' } = {}) => {
    const said = [], opened = [], channel = {}, next = async () => states.shift() ?? null;
    await start({ channel, state: next, change: next, report: async n => { said.push(n); }, seconds: .03, pause: () => new Promise(r => setTimeout(r, 1)),
      open: (...a) => { opened.push([...a, states.length]); if (a[1] === answers) channel.onmessage({ data: { companion: 'ready' } }); } });
    return { said, opened };
  };
  const tab = ['/companion.html', 'chromax', TAB, 0], own = ['/companion.html', 'chromax_window', WINDOW, 0];
  assert.deepEqual(await run(), { said: ['companion-tab'], opened: [tab] });
  assert.deepEqual(await run({ answers: 'chromax_window' }), { said: ['companion-tab-refused', 'companion-opened'], opened: [tab, own] });
  assert.deepEqual((await run({ answers: null })).said, ['companion-tab-refused', 'companion-refused']);
  for (const states of [[null], [{ colors: 'starting' }, { stopping: true }]]) assert.deepEqual(await run({ states }), { said: [], opened: [] });
});
