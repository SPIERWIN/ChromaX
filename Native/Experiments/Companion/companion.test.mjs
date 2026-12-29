// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { start, WINDOW } from './landing.mjs';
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
  assert.deepEqual(states(health({ colors: 'ready' }, [ornata], catalog)), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(states(health({}, [ornata], catalog)), ['ok', 'ok', 'ok', 'unknown']);
  assert.deepEqual(states(health(null, null, catalog)), ['bad', 'bad', 'unknown', 'unknown']);
  assert.match(health({ colors: 'ready' }, [], catalog).title, /pas détectée/);
  assert.match(health({ colors: 'failed' }, [ornata], catalog).title, /couleurs/);
});
test('showcase choice follows the showcase helper', () => {
  const both = showcases({ mode: 'windows' }), one = showcases({ mode: 'simple' });
  assert.deepEqual([chosen(both, null), chosen(both, 'simple'), chosen(one, 'windows'), chosen(showcases({}), 'simple'), chosen(showcases(null), null)], ['windows', 'simple', 'simple', null, null]);
});
test('first page: opens the companion, then only it changes the showcase', async () => {
  const run = async ({ state = 'ready', answers = true, seconds = .2 } = {}) => {
    const said = [], opened = [], changed = [], channel = { postMessage() {} };
    let stop; const watching = new Promise(r => { stop = r; });
    class Choice { name = 'windows'; async enter(d) { changed.push(['enter', d]); } change(n, d) { changed.push([n, d]); stop(); } }
    const running = start({ engine: { keyboard: async () => ({ state, device: state === 'ready' ? 'ornata' : undefined }) }, channel, Choice, guard: () => watching,
      open: (...a) => { opened.push(a); if (answers) channel.onmessage({ data: { companion: 'ready' } }); },
      report: async n => said.push(n), state: async () => ({ mode: 'windows' }), pause: () => new Promise(r => setTimeout(r, 1)), text() {}, seconds });
    if (state !== 'no-api') { await new Promise(r => setTimeout(r, 40)); channel.onmessage({ data: { go: '/x' } }); channel.onmessage({ data: { choose: 'simple' } }); }
    await running;
    return { said, opened, changed };
  };
  assert.deepEqual(await run(), { said: ['host-ready', 'companion-opened', 'keyboard-found'], opened: [['/companion.html', 'chromax', WINDOW]], changed: [['enter', 'ornata'], ['simple', 'ornata']] });
  assert.equal((await run({ answers: false })).said[1], 'companion-refused');
  assert.deepEqual(await run({ state: 'no-api' }), { said: ['no-api'], opened: [], changed: [] });
});
