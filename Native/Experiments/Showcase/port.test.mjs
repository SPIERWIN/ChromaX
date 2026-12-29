// SPDX-License-Identifier: GPL-3.0-or-later
// Offline tests of the Windows page port: no Razer file, no keyboard, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { convert, HID } from './convert.mjs';
import { Middleware } from './middleware.mjs';
import { Choice } from './landing.mjs';
const item = (inputID, outputType, more = {}) => ({ inputType: 'KeyInput', isHyperShift: false, inputID, outputType, ...more });
const letter = (from, to, more = {}) => item(from, 'keyboardGroup', { keyboardGroup: { keyGroup: 0, key: to, modifiers: [], ...more } });
globalThis.fetch = async () => ({ ok: true });
const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
class Channel { static sent = []; constructor(name) { this.name = name; } postMessage(m) { Channel.sent.push(m); } close() { this.closed = true; } }
const fakeEngine = (ok = true) => ({ puts: [], undone: 0, async put(_, m) { this.puts.push(m); return ok ? { ok } : { ok, reason: 'non', undone: true }; }, paused: 0, async pause() { this.paused++; }, async undo() { this.undone++; return { ok: true }; } });

test('key positions', () => {
  assert.equal(new Set(HID.values()).size >= 104, true);
  for (const [name, usage] of [['KEY_A', 4], ['KEY_Q', 20], ['KEY_0', 39], ['KEY_F1', 58], ['KEY_F12', 69], ['KEY_UP_ARROW', 82], ['KEY_NUMPAD_PERIOD', 99], ['KEY_NON_US_BACKSLASH', 100], ['KEY_RIGHT_GUI', 231]])
    assert.equal(HID.get(name), usage, name);
});
test('letters, shortcuts, media and disabled keys', () => {
  const { mappings, refused } = convert([letter('KEY_B', 'KEY_N'), letter('KEY_C', 'KEY_V', { modifiers: ['KEY_LEFT_GUI'] }),
    item('KEY_F1', 'multimediaGroup', { multimediaGroup: { multimediaAssignment: 'VolumeUp', useTurbo: true } }), item('KEY_X', 'disableGroup')]);
  assert.equal(refused.length, 0); assert.equal(mappings.length, 8);
  assert.deepEqual(mappings[0], { input: { type: 'keyboard', page: 7, id: 5, hypershift: false, flag: 1, modifiers: 0 }, output: { type: 'keyboard', page: 7, id: 17, flag: 1 } });
  assert.deepEqual(mappings[2].output.outputs.map(o => o.id), [227, 25]);
  assert.deepEqual(mappings[3].output.outputs.map(o => [o.id, o.flag]), [[25, 0], [227, 0]]);
  assert.deepEqual([mappings[4].output.page, mappings[4].output.id], [12, 233]);
  assert.deepEqual(mappings[6].output, { type: 'disabled' });
});
test('what is not carried over is refused, never guessed', () => {
  const bad = [{ ...letter('KEY_B', 'KEY_N'), isHyperShift: true }, letter('KEY_B', 'KEY_N', { turboMode: 1 }), letter('KEY_B', 'KEY_WHAT'), letter('KEY_WHAT', 'KEY_B'), item('KEY_B', 'macroGroup'), null];
  for (const b of bad) assert.deepEqual([convert([b]).refused.length, convert([b]).mappings.length], [1, 0]);
  assert.equal(convert([letter('KEY_B', 'KEY_N'), letter('KEY_B', 'KEY_C')]).refused.length, 1);
  assert.deepEqual(convert(undefined), { mappings: [], refused: [] });
  assert.deepEqual(convert([letter('KEY_B', 'KEY_B')]), { mappings: [], refused: [] });
});
test('middleware saves, restores, and goes back when refused', async () => {
  Channel.sent = [];
  const storage = memory(), engine = fakeEngine(), one = new Middleware(engine, {}, { storage, Channel });
  one.receive({ msgName: 'uiRequest', msgData: 'runtimeData' });
  assert.deepEqual(Channel.sent[0].msgData.map(x => x.type), ['device/editionLayoutId', 'device/productName', 'MW_SET_PROFILE_TO_UI', 'MW_SET_MAPPING_TO_UI', 'deviceSetup/setupStatus']);
  const list = [letter('KEY_B', 'KEY_N')];
  await one.receive({ msgName: 'userCommand', msgData: { type: 'ON_SET_KEYMAPPING', payload: { mappingList: list } } });
  assert.equal(engine.puts.length, 1);
  await one.save([...list, item('KEY_C', 'macroGroup')]);
  assert.equal(engine.puts.length, 1); assert.deepEqual(one.list, list);
  await one.receive({ chromaxRecording: true }); assert.equal(engine.paused, 1);
  await one.receive({ chromaxRecording: false }); assert.equal(engine.puts.length, 2); assert.deepEqual(engine.puts[1], engine.puts[0]);
  const again = fakeEngine(), two = new Middleware(again, {}, { storage, Channel });
  await two.restore(); assert.equal(again.puts[0].length, 2);
  const broken = new Middleware(fakeEngine(false), {}, { storage, Channel });
  await broken.save([letter('KEY_C', 'KEY_V')]); assert.deepEqual(broken.list, list);
  assert.deepEqual(new Middleware(engine, {}, { storage: memory({ 'chromax-542-mappings': '{oops' }), Channel }).list, []);
});
test('profiles', async () => {
  const storage = memory({ 'chromax-542-mappings': JSON.stringify([letter('KEY_B', 'KEY_N')]) }), engine = fakeEngine();
  const mw = new Middleware(engine, {}, { storage, Channel }), first = mw.selected, g = n => `00000000-0000-4000-8000-00000000000${n}`;
  const ask = (type, payload) => mw.receive({ msgName: 'userCommand', msgData: { type, payload } }), names = () => mw.profiles.map(p => p.name);
  assert.equal(mw.list.length, 1); // Taken over from the version without profiles.
  await ask('ON_ADD_PROFILE', { newProfile: { guid: g(1), name: 'Jeu' } });
  assert.deepEqual([names(), mw.selected, mw.list], [['ChromaX', 'Jeu'], g(1), []]); assert.equal(engine.puts.at(-1).length, 0);
  await ask('ON_SWITCH_PROFILE', { newActiveProfileGUID: first }); assert.equal(engine.puts.at(-1).length, 2);
  await ask('ON_DUPLICATE_PROFILE', { newProfile: { guid: g(2), name: 'Copie' }, sourceProfileGuid: first });
  await ask('ON_SET_KEYMAPPING', { mappingList: [] });
  assert.deepEqual(mw.profiles.map(p => p.mappings.length), [1, 0, 0]);
  await ask('ON_RENAME_PROFILE', { newName: ' Bureau ', renameProfileGUID: g(2) });
  assert.deepEqual(new Middleware(engine, {}, { storage, Channel }).current, { guid: g(2), name: 'Bureau', mappings: [] });
  await ask('ON_DELETE_PROFILE', { deletedGUID: g(2), newSelectedProfileGUID: first });
  assert.equal(mw.selected, first); assert.equal(engine.puts.at(-1).length, 2);
  await ask('ON_RESET_PROFILE', { profileGuid: first }); assert.deepEqual(mw.list, []);
  await ask('ON_DELETE_PROFILE', { deletedGUID: g(1) }); await ask('ON_DELETE_PROFILE', { deletedGUID: first });
  await ask('ON_ADD_PROFILE', { newProfile: { guid: 'x', name: 'y' } }); await ask('constructor', {});
  assert.deepEqual(names(), ['ChromaX']);
});
test('a refused profile change leaves the profiles alone', async () => {
  const storage = memory({ 'chromax-542-mappings': JSON.stringify([letter('KEY_B', 'KEY_N')]) }), mw = new Middleware(fakeEngine(false), {}, { storage, Channel });
  await mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_ADD_PROFILE', payload: { newProfile: { guid: '00000000-0000-4000-8000-000000000001', name: 'Jeu' } } } });
  assert.deepEqual(mw.profiles.map(p => p.name), ['ChromaX']);
});
test('choice between the two showcases', async () => {
  const storage = memory(), engine = fakeEngine(), gone = [], made = [];
  const makeMiddleware = () => { const m = { restored: 0, closed: false, async restore() { this.restored++; }, close() { this.closed = true; } }; made.push(m); return m; };
  const choice = new Choice(engine, true, { storage, makeMiddleware, go: p => gone.push(p) });
  await choice.enter({}); assert.equal(choice.name, 'windows');
  assert.equal(await choice.change('windows', {}), false);
  assert.equal(await choice.change('other', {}), false);
  assert.equal(await choice.change('simple', {}), true);
  assert.deepEqual([made[0].closed, engine.undone, gone], [true, 1, ['/showcase.html']]);
  assert.equal(new Choice(engine, true, { storage }).name, 'simple');
  assert.equal(await choice.change('windows', {}), true); assert.equal(made[1].restored, 1);
  const alone = new Choice(engine, false, { storage: memory() });
  assert.equal(alone.name, 'simple'); assert.equal(await alone.change('windows', {}), false);
});
