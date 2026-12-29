// SPDX-License-Identifier: GPL-3.0-or-later
// Offline: a fake engine stands in for Razer AppEngine, no keyboard and no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Engine, mappingsFor, record, storageKey } from './engine.mjs';
import { md5, stable } from './hash.mjs';
import { KEYS, SIZE, SOURCES, TARGETS } from './keyboard.mjs';
const usb = { vendorId: 5426, productId: 542, deviceContainerId: 'box' };
function fake({ refuse = {}, devices = [usb], permission = true, yes = 1 } = {}) {
  const calls = [], store = new Map(), reports = [];
  const api = {
    doRzDeviceAction: async () => devices,
    doSystemPermissionAction: async () => permission,
    doMappingEngineAction: async ({ action, payload }) => {
      calls.push(action);
      if (refuse[action]) return { result: false, reason: refuse[action] };
      if (action === 'localStorageSetItem') store.set(payload.key, JSON.parse(payload.value));
      if (action === 'localStorageDeleteItem') store.delete(payload.key);
      return { result: yes, reason: '' };
    },
  };
  const engine = new Engine(api, async name => { reports.push(name); return true; }, () => 1000);
  return { engine, calls, store, reports, api };
}
test('keyboard drawing: 105 distinct keys, inside the frame, without overlap', () => {
  assert.equal(KEYS.length, 105);
  assert.equal(new Set(KEYS.map(k => k.usage)).size, 105);
  for (const k of KEYS) assert.ok(k.x >= 0 && k.x + k.w <= SIZE.width && k.y + k.h <= SIZE.height, k.label);
  for (const [i, a] of KEYS.entries()) for (const b of KEYS.slice(i + 1))
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.label + ' / ' + b.label);
  for (const u of TARGETS) assert.ok(KEYS.some(k => k.usage === u));
});
test('mapping: press and release, and refused choices', () => {
  assert.deepEqual(mappingsFor(20, 5).map(m => [m.input.id, m.input.flag, m.output.id, m.output.flag]), [[20, 1, 5, 1], [20, 0, 5, 0]]);
  for (const [a, b] of [[20, 20], [225, 5], [20, 225], [null, 5], ['20', 5]]) assert.throws(() => mappingsFor(a, b));
});
test('hash: MD5 of the content with sorted keys', () => {
  for (const n of [0, 1, 3, 55, 56, 63, 64, 65, 119, 120, 500]) {
    const text = 'aé²'.repeat(n).slice(0, n);
    assert.equal(md5(text), createHash('md5').update(text).digest('hex'), n);
  }
  assert.equal(stable({ b: [{ d: 1, c: 'x' }], a: false }), '{"a":false,"b":[{"c":"x","d":1}]}');
  // Known value for an empty list, seen in the engine's own default record.
  assert.equal(record([], 1).defaultMappings.appEngine.hash, 'de2ccb2014607a84df08306567cd96f0');
  const list = mappingsFor(66, 5);
  const text = '{"mappings":[' + [1, 0].map(f => `{"input":{"flag":${f},"hypershift":false,"id":66,"modifiers":0,"page":7,"type":"keyboard"},"output":{"flag":${f},"id":5,"page":7,"type":"keyboard"}}`).join() + ']}';
  assert.equal(record(list, 1).profiles[0].appEngine.hash, createHash('md5').update(text).digest('hex'));
});
test('engine answers: 1 and true are accepted, the rest is refused', async () => {
  for (const yes of [1, true]) assert.equal((await fake({ yes }).engine.apply(usb, 20, 5)).ok, true);
  for (const yes of [0, false, null, -1, '1']) assert.equal((await fake({ yes }).engine.apply(usb, 20, 5)).ok, false);
});
test('swap: both keys, both ways, and undone together', async () => {
  assert.deepEqual(mappingsFor(5, 17, true).map(m => [m.input.id, m.input.flag, m.output.id, m.output.flag]),
    [[5, 1, 17, 1], [5, 0, 17, 0], [17, 1, 5, 1], [17, 0, 5, 0]]);
  assert.throws(() => mappingsFor(5, 40, true)); // Enter may be a target, never a source.
  const f = fake();
  assert.equal((await f.engine.apply(usb, 5, 17, true)).ok, true);
  assert.equal(f.store.get(storageKey('box')).profiles[0].appEngine.mappings.length, 4);
  await f.engine.undo(usb); assert.equal(f.store.size, 0);
});
test('apply then undo leaves nothing behind', async () => {
  const f = fake();
  assert.deepEqual(await f.engine.apply(usb, 20, 5), { ok: true });
  const saved = f.store.get(storageKey('box'));
  assert.equal(saved.profiles[0].guid, saved.activeProfile);
  assert.equal(saved.profiles[0].appEngine.mappings.length, 2);
  assert.equal((await f.engine.undo(usb)).ok, true);
  assert.equal(f.store.size, 0);
  assert.deepEqual(f.calls, ['addUsbDevice', 'localStorageSetItem', 'localStorageSetItem', 'localStorageDeleteItem', 'removeUsbDevice']);
  assert.deepEqual(f.reports, ['mapping-on', 'mapping-accepted', 'mapping-off']);
});
test('every write is newer than the previous one', async () => {
  const f = fake(), stamps = [];
  const original = f.api.doMappingEngineAction;
  f.api.doMappingEngineAction = a => { if (a.action === 'localStorageSetItem') stamps.push(JSON.parse(a.payload.value).version); return original(a); };
  await f.engine.apply(usb, 20, 5); await f.engine.undo(usb);
  assert.ok(stamps[1] > stamps[0]);
});
test('keyboard refused: reason kept, mapping never written, state cleaned', async () => {
  const f = fake({ refuse: { addUsbDevice: 'not supported' } });
  assert.deepEqual(await f.engine.apply(usb, 20, 5), { ok: false, step: 'keyboard', reason: 'not supported', undone: true });
  assert.equal(f.store.size, 0);
  assert.deepEqual(f.reports, ['mapping-on', 'keyboard-refused', 'mapping-off']);
});
test('helper gone: the engine is not touched', async () => {
  const f = fake(); f.engine.report = async () => false;
  assert.equal((await f.engine.apply(usb, 20, 5)).step, 'helper');
  assert.deepEqual(f.calls, []);
});
test('undo: one of the two ways is enough, both refused is reported', async () => {
  assert.equal((await fake({ refuse: { localStorageDeleteItem: 'no' } }).engine.undo(usb)).ok, true);
  const f = fake({ refuse: { localStorageDeleteItem: 'no', localStorageSetItem: 'no' } });
  assert.equal((await f.engine.undo(usb)).ok, false);
  assert.deepEqual(f.reports, ['undo-refused']);
});
test('an undo asked during an apply runs after it', async () => {
  const f = fake();
  await Promise.all([f.engine.apply(usb, 20, 5), f.engine.undo(usb)]);
  assert.equal(f.store.size, 0);
  assert.equal(f.reports.at(-1), 'mapping-off');
});
test('keyboard search', async () => {
  const state = async devices => (await fake({ devices }).engine.keyboard()).state;
  assert.equal(await state([usb, { ...usb }]), 'ready');
  assert.equal(await state([usb, { ...usb, deviceContainerId: 'other' }]), 'several-keyboards');
  assert.equal(await state([{ ...usb, productId: 647 }]), 'no-keyboard');
  assert.equal(await state(null), 'no-keyboard');
  assert.equal((await new Engine(undefined).keyboard()).state, 'no-api');
});
test('permissions: only an explicit refusal counts', async () => {
  assert.equal((await fake({ permission: false }).engine.missingPermissions()).length, 2);
  assert.equal((await fake({ permission: undefined }).engine.missingPermissions()).length, 0);
});
test('profile keys come back from the engine', async () => {
  const sent = [], got = []; let tell;
  const api = { doMappingEngineAction: async a => { sent.push(a.action); return { result: 1 }; }, response: (name, f) => { assert.equal(name, 'unsupportedmapping'); assert.equal(tell, undefined); tell = f; } };
  const engine = new Engine(api, async () => true), device = { deviceContainerId: 'x' }; engine.onAction = a => got.push(a);
  for (let i = 0; i < 2; i++) await engine.put(device, mappingsFor(5, 17), { listen: true, macros: [{ guid: 'g' }] });
  tell({ productId: 542, output: '{"type":"navigateProfile"}' }); tell({ productId: 1, output: '{}' }); tell({ productId: 542, output: '{' });
  assert.deepEqual(got, [{ type: 'navigateProfile' }]);
  await engine.undo(device);
  assert.deepEqual(sent.slice(-5), ['stopRunningTurbosAndMacros', 'localStorageSetItem', 'localStorageDeleteItem', 'unregisterUnsupportedMapping', 'removeUsbDevice']);
});
test('turbo sequences go first, and gaming mode stays out of the hash', async () => {
  const sent = [], api = { doMappingEngineAction: async a => { sent.push(a); return { result: 1 }; } };
  const engine = new Engine(api, async () => true), m = mappingsFor(5, 17);
  assert.equal((await engine.put({ deviceContainerId: 'x' }, m, { turbos: [{ guid: 'g' }], gamemode: true })).ok, true);
  assert.deepEqual(sent.map(a => a.payload.key), [undefined, 'synapseTurbos', 'synapse_542_x']);
  const { gamemode, hash } = JSON.parse(sent[2].payload.value).profiles[0].appEngine;
  assert.equal(gamemode, true); assert.equal(hash, record(m, 1).profiles[0].appEngine.hash);
});
