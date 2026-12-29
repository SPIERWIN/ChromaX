// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { openMacroTab, NAME, PAGE } from './macro-tab.mjs';
const setup = (windows, works = true) => {
  const opened = [], front = [];
  const api = { getWindowServiceClients: async () => JSON.stringify(windows), activateWindowServiceClient: async n => { front.push(n); } };
  return { opened, front, go: () => openMacroTab(api, (...a) => { opened.push(a); if (works) windows.push({ windowName: a[1] }); }, async () => {}) };
};
test('the MACRO tab is brought forward, or opened once', async () => {
  const there = setup([{ windowName: 'synapse' }, { windowName: NAME }]);
  assert.equal(await there.go(), true); assert.deepEqual([there.opened, there.front], [[], [NAME]]);
  const absent = setup([]);
  assert.equal(await absent.go(), true); assert.deepEqual([absent.opened.map(a => a[0]), absent.front], [[PAGE], [NAME]]);
});
test('a refusal is told, never guessed', async () => {
  const no = setup([], false); assert.equal(await no.go(), false); assert.equal(no.opened.length, 1);
  assert.equal(await openMacroTab(undefined), false); assert.equal(await openMacroTab({}), false);
});
