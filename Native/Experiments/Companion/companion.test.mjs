// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { start, TAB, WINDOW } from './landing.mjs';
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
test('first page: lasting helper first, then the companion', async () => {
  const run = async ({ api = { doMappingEngineAction() {} }, helper = true, answers = 'chromax' } = {}) => {
    const said = [], opened = [], channel = {};
    await start({ api, channel, openHelper: q => opened.push(q), report: async n => said.push(n), state: async () => ({ helper }), text() {}, seconds: .03,
      pause: () => new Promise(r => setTimeout(r, 1)), open: (...a) => { opened.push(a); if (a[1] === answers) channel.onmessage({ data: { companion: 'ready' } }); } });
    return { said, opened };
  };
  assert.deepEqual(await run(), { said: ['host-ready', 'helper-open', 'companion-tab'], opened: ['?attach', ['/companion.html', 'chromax', TAB]] });
  const refused = await run({ answers: 'chromax_window' });
  assert.deepEqual([refused.said.slice(2), refused.opened[2]], [['companion-tab-refused', 'companion-opened'], ['/companion.html', 'chromax_window', WINDOW]]);
  assert.deepEqual((await run({ helper: false, answers: null })).said, ['host-ready', 'helper-refused', 'companion-tab-refused', 'companion-refused']);
  assert.deepEqual(await run({ api: {} }), { said: ['no-api'], opened: [] });
});
