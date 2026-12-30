// SPDX-License-Identifier: GPL-3.0-or-later
// Offline tests of the Windows page port: no Razer file, no keyboard, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { convert, compile, HID } from './convert.mjs';
import { Middleware } from './middleware.mjs';
import { trouble } from './lights-card.mjs';
import { Choice, turn } from './landing.mjs';
const item = (inputID, outputType, more = {}) => ({ inputType: 'KeyInput', isHyperShift: false, inputID, outputType, ...more });
const letter = (from, to, more = {}) => item(from, 'keyboardGroup', { keyboardGroup: { keyGroup: 0, key: to, modifiers: [], ...more } });
globalThis.fetch = async () => ({ ok: true });
const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
class Channel { static sent = []; constructor(name) { this.name = name; } postMessage(m) { Channel.sent.push(m); } close() { this.closed = true; } }
const fakeEngine = (ok = true) => ({ puts: [], undone: 0, async put(_, m, more) { this.puts.push(m); this.more = more; return ok ? { ok } : { ok, reason: 'non', undone: true }; }, paused: 0, async pause() { this.paused++; }, async undo() { this.undone++; return { ok: true }; } });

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
  const bad = [letter('KEY_B', 'KEY_N', { turboMode: 1 }), item('KEY_B', 'win8ShortcutsGroup', { win8ShortcutsGroup: { windowsShortcutAssignment: 'toString' } }),
    ...['javascript:1', 'https://a.fr/;ls', 'https://a.fr/$(ls)', 'file:///x', 'https://a.fr/ b'].map(url => item('KEY_B', 'launchGroup', { launchGroup: { url } })), item('KEY_B', 'launchGroup', { launchGroup: { path: '/x' } }), item('KEY_B', 'launchGroup', { launchGroup: { path: '/Applications/a$(x).app' } }), item('KEY_B', 'launchGroup', { launchGroup: { path: '/Applications/../x.app' } }), item('KEY_B', 'macroGroup', { macroGroup: { guid: 'x', macroPlaybackOption: 'Once' } }), letter('KEY_B', 'KEY_WHAT'), letter('KEY_WHAT', 'KEY_B'), item('KEY_B', 'macroGroup'), null];
  for (const b of bad) assert.deepEqual([convert([b]).refused.length, convert([b]).mappings.length], [1, 0]);
  assert.equal(convert([letter('KEY_B', 'KEY_N'), letter('KEY_B', 'KEY_C')]).refused.length, 1);
  assert.deepEqual(convert(undefined), { mappings: [], refused: [], turbos: [], macros: [] });
  assert.deepEqual(convert([letter('KEY_B', 'KEY_B')]), { mappings: [], refused: [], turbos: [], macros: [] });
});
test('turbo, mouse, text, web, Mac shortcuts and Hypershift', () => {
  const { mappings: m, turbos, refused } = convert([letter('KEY_B', 'KEY_N', { modifiers: ['KEY_LEFT_SHIFT'], turboMode: { isTurbo: true, keysPerSecond: 7 } }),
    item('KEY_C', 'mouseGroup', { mouseGroup: { mouseAssignment: 'Menu' } }), item('KEY_D', 'textBlockGroup', { textBlockGroup: { text: 'é "x"' } }),
    item('KEY_E', 'launchGroup', { launchGroup: { url: 'https://example.org/a?b=1' } }), item('KEY_F', 'win8ShortcutsGroup', { win8ShortcutsGroup: { windowsShortcutAssignment: 'CloseApp' } }),
    item('KEY_G', 'hyperShiftGroup'), { ...letter('KEY_G', 'KEY_G'), isHyperShift: true }]);
  assert.equal(refused.length, 0); assert.equal(turbos.length, 1);
  assert.deepEqual(turbos[0].appEngine.events.map(e => [e.id, e.flag]), [[225, 1], [17, 1], [17, 0], [225, 0]]);
  assert.match(turbos[0].guid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual([m[0].output, m[1].output], [{ type: 'turbo', guid: turbos[0].guid, flag: 0, delay: 143 }, { type: 'turbo', guid: turbos[0].guid, flag: 1 }]);
  assert.deepEqual([m[2].output, m[3].output], [{ type: 'mouse', id: 4 }, { type: 'mouse', id: 8 }]);
  assert.deepEqual(m[4].output, { type: 'clipboard', id: 'text', text: 'é "x"' });
  assert.equal(m[6].output.path, 'open "https://example.org/a?b=1"');
  assert.deepEqual(m[8].output.outputs.map(o => o.id), [227, 4]); // Q on a French keyboard.
  assert.deepEqual([m[10].output, m[11].output], [{ type: 'hypershift', flag: 0 }, { type: 'hypershift', flag: 1 }]);
  assert.equal(m[12].input.hypershift, true);
});
test('gaming mode and Snap Tap keep the keys already changed', () => {
  const list = [letter('KEY_A', 'KEY_N')], snap = { isEnabled: true, keyList: [{ key1: 'KEY_A', key2: 'KEY_D', id: 1 }] };
  const only = compile({ mappings: list, snap });
  assert.equal(only.gamemode, false); assert.deepEqual(only.mappings.map(m => [m.input.id, m.input.snaptapId, m.output.id]), [[4, 1, 17], [4, 1, 17], [7, 1, 7], [7, 1, 7]]);
  const { mappings: m, gamemode } = compile({ mappings: list, snap, gaming: { state: 1, isWindowsKeyDisabled: true, isAltTabDisabled: true, isAltF4Disabled: true } });
  assert.equal(gamemode, true);
  const at = (id, flag) => m.filter(x => x.input.id === id && x.input.flag === flag);
  for (const id of [227, 231, 101]) assert.deepEqual(at(id, 1).map(x => x.output), [{ type: 'disabled' }]);
  assert.equal(at(4, 1).length, 1); assert.equal(at(4, 1)[0].input.snaptapId, 1);
  assert.deepEqual(at(4, 0)[0].output.cascade.map(c => c.output), [{ type: 'disabled' }, { type: 'disabled' }, { type: 'keyboard', page: 7, id: 17, flag: 0 }]);
  assert.equal(at(43, 1)[0].output.cascade[2].output.id, 43);
  assert.deepEqual(compile({ gaming: { state: 0, isWindowsKeyDisabled: true }, snap: { isEnabled: false } }).mappings, []);
});
test('applications and profile keys', async () => {
  const app = path => convert([item('KEY_B', 'launchGroup', { launchGroup: { path } })]).mappings[0].output;
  assert.deepEqual(app('/System/Applications/Utilities/Terminal.app'), { type: 'launch', path: 'open "/System/Applications/Utilities/Terminal.app"', pathToCheck: '/System/Applications/Utilities/Terminal.app' });
  const engine = fakeEngine(), mw = new Middleware(engine, {}, { storage: memory(), Channel }), first = mw.selected, g = '00000000-0000-4000-8000-000000000001';
  const go = name => item('KEY_B', 'profileNavigationGroup', { profileNavigationGroup: { profileNavigationAssignment: name } });
  await mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_ADD_PROFILE', payload: { newProfile: { guid: g, name: 'Jeu' } } } });
  await mw.save({ mappings: [go('NextProfile')] });
  assert.equal(engine.more.listen, true); assert.deepEqual(engine.puts.at(-1).map(m => m.output.type), ['disable', 'navigateProfile']);
  await engine.onAction({ type: 'navigateProfile', name: 'NextProfile' }); assert.equal(mw.selected, g); // Already the last one.
  await engine.onAction({ type: 'navigateProfile', name: 'CycleUp' }); assert.equal(mw.selected, first);
  await engine.onAction({ type: 'switchProfile', guid: g }); assert.equal(mw.selected, g);
  await engine.onAction({ type: 'switchProfile', guid: 'x' }); assert.equal(mw.selected, g);
});
test('the Windows key is changed like any other, and gaming mode still blocks it', () => {
  const list = [letter('KEY_WINDOWS', 'KEY_LEFT_ALT'), letter('KEY_LEFT_ALT', 'KEY_LEFT_GUI')], cmd = m => m.input.id === 227;
  const usual = compile({ mappings: list });
  assert.equal(usual.refused.length, 0); assert.deepEqual(usual.mappings.map(m => [m.input.id, m.output.id, m.output.flag]), [[227, 226, 1], [227, 226, 0], [226, 227, 1], [226, 227, 0]]);
  const game = isWindowsKeyDisabled => compile({ mappings: list, gaming: { state: 1, isWindowsKeyDisabled } }).mappings.filter(cmd);
  assert.deepEqual(game(true).filter(m => m.input.gamemode).map(m => m.output), [{ type: 'disabled' }, { type: 'disabled' }]);
  assert.deepEqual(game(false).filter(m => m.input.gamemode).map(m => [m.output.id, m.output.flag]), [[226, 1], [226, 0]]);
});
test("Razer's macros are offered, and sent along with ours", async () => {
  const one = '22222222-2222-4222-8222-222222222222', ours = '33333333-3333-4333-8333-333333333333', none = '44444444-4444-4444-8444-444444444444';
  const razer = (guid, ...events) => ({ guid, name: 'Macro 1', appEngine: { mouseMoveType: 'none', events, hash: 'h' }, mmt: 0 });
  const click = { type: 'mouse', id: 1 }, storage = memory(), engine = fakeEngine(), mw = new Middleware(engine, {}, { storage, Channel }), before = globalThis.fetch;
  let sent = { stamp: '1', macros: [razer(one, click), razer(none)] };
  globalThis.fetch = async path => ({ ok: true, json: async () => path === '/razer-macros' ? sent : {} });
  try {
    await mw.follow(); assert.equal(engine.puts.length, 0); // No key needs a macro.
    assert.match(Channel.sent.at(-1).chromax.text, /onglet MACRO/);
    assert.deepEqual(Channel.sent.at(-2).msgData[0].payload.map(m => m.name), ['Macro 1 (Razer)']);
    const use = (key, guid) => item(key, 'macroGroup', { macroGroup: { guid, macroPlaybackOption: 'Once' } });
    await mw.receive({ chromaxMacros: [{ guid: ours, name: 'A', events: [{ key: 'KEY_B', down: true }] }] });
    await mw.save({ mappings: [use('KEY_N', one), use('KEY_B', ours)] });
    assert.deepEqual(engine.more.macros.map(m => m.guid).sort(), [one, ours, none].sort());
    assert.deepEqual(engine.more.macros.find(m => m.guid === one), sent.macros[0]); // Untouched.
    const count = engine.puts.length;
    await mw.follow(); assert.equal(engine.puts.length, count); // Nothing new.
    await mw.record(true); sent = { stamp: '2', macros: [] }; await mw.follow(); assert.equal(engine.puts.length, count);
    await mw.record(false); assert.deepEqual([engine.puts.at(-1).length, engine.more.macros.map(m => m.guid)], [2, [ours]]);
    assert.equal(mw.list.length, 2); // The key waits for its macro.
    sent = { stamp: '3', macros: [razer(one, click)] }; await mw.follow(); assert.equal(engine.puts.at(-1).length, 4);
    const again = new Middleware(engine, {}, { storage, Channel }); sent = null; await again.restore(); assert.equal(engine.puts.at(-1).length, 4);
  } finally { globalThis.fetch = before; }
});
test('macros are cleaned, sent, kept, and removed with their keys', async () => {
  const storage = memory(), engine = fakeEngine(), mw = new Middleware(engine, {}, { storage, Channel }), guid = '00000000-0000-4000-8000-000000000009';
  await mw.receive({ chromaxMacros: [{ guid, name: 'Salut', events: [{ key: 'KEY_LEFT_SHIFT', down: true }, { ms: 12.4 }, { key: 'KEY_B', down: true }, { key: 'KEY_B', down: false }, { key: 'KEY_X', down: false }, { key: 'nope', down: true }] }, { guid: 'x' }] });
  assert.deepEqual(mw.macros.map(m => m.events.map(e => e.ms ?? `${e.key} ${e.down}`)), [['KEY_LEFT_SHIFT true', 12, 'KEY_B true', 'KEY_B false', 10, 'KEY_LEFT_SHIFT false']]);
  const use = (how, more) => item('KEY_N', 'macroGroup', { macroGroup: { guid, name: 'Salut', macroPlaybackOption: how, ...more } });
  await mw.save({ mappings: [use('NTimes', { repeatCount: 3 })] });
  assert.deepEqual(engine.puts.at(-1).map(m => m.output), [{ type: 'macro', guid, flag: 0, repeat: 3, toggle: 0 }, { type: 'disabled' }]);
  assert.deepEqual(engine.more.macros[0].appEngine.events[1], { type: 'delay', ms: 12 });
  assert.deepEqual(convert([use('ContinuousHeld')], mw.macros).mappings[1].output, { type: 'macro', guid, flag: 1 });
  assert.equal(new Middleware(engine, {}, { storage, Channel }).macros.length, 1);
  await mw.receive({ chromaxMacros: [] }); assert.deepEqual([mw.list, engine.puts.at(-1)], [[], []]);
});
test('gaming mode and Snap Tap belong to a profile', async () => {
  const storage = memory(), engine = fakeEngine(), mw = new Middleware(engine, {}, { storage, Channel });
  const ask = (type, payload) => mw.receive({ msgName: 'userCommand', msgData: { type, payload } });
  await ask('ON_SET_GAME_MODE', { gamingMode: { state: 2, enableInGame: true, isWindowsKeyDisabled: true } });
  assert.equal(engine.more.gamemode, true); assert.equal(mw.current.gaming.state, 1);
  await ask('ON_SET_SNAP_TAP', { isEnabled: true, keyList: [{ key1: 'KEY_Q', key2: 'KEY_D', id: 1, mode: 'LAST_INPUT' }], pressedKeys: [] });
  const again = new Middleware(engine, {}, { storage, Channel });
  assert.equal(again.current.snap.keyList[0].key1, 'KEY_Q'); assert.equal(again.current.gaming.isWindowsKeyDisabled, true);
  await ask('ON_ADD_PROFILE', { newProfile: { guid: '00000000-0000-4000-8000-000000000001', name: 'Vide' } });
  assert.deepEqual([engine.puts.at(-1), engine.more.gamemode], [[], false]);
});
test('middleware saves, restores, and goes back when refused', async () => {
  Channel.sent = [];
  const storage = memory(), engine = fakeEngine(), one = new Middleware(engine, {}, { storage, Channel });
  one.receive({ msgName: 'uiRequest', msgData: 'runtimeData' });
  assert.deepEqual(Channel.sent[0].msgData.map(x => x.type), ['device/editionLayoutId', 'device/productName', 'MW_SET_PROFILE_TO_UI', 'MW_SET_MAPPING_TO_UI', 'MW_INIT_SNAP_TAP', 'GAME_MODE_INFO', 'MACRO_LIST', 'deviceSetup/setupStatus']);
  const list = [letter('KEY_B', 'KEY_N')];
  await one.receive({ msgName: 'userCommand', msgData: { type: 'ON_SET_KEYMAPPING', payload: { mappingList: list } } });
  assert.equal(engine.puts.length, 1);
  await one.save({ mappings: [...list, item('KEY_C', 'macroGroup')] });
  assert.equal(engine.puts.length, 1); assert.deepEqual(one.list, list);
  await one.receive({ chromaxRecording: true }); assert.equal(engine.paused, 1);
  await one.receive({ chromaxRecording: false }); assert.equal(engine.puts.length, 2); assert.deepEqual(engine.puts[1], engine.puts[0]);
  const again = fakeEngine(), two = new Middleware(again, {}, { storage, Channel });
  await two.restore(); assert.equal(again.puts[0].length, 2);
  const broken = new Middleware(fakeEngine(false), {}, { storage, Channel });
  await broken.save({ mappings: [letter('KEY_C', 'KEY_V')] }); assert.deepEqual(broken.list, list);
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
  const { guid, name, mappings } = new Middleware(engine, {}, { storage, Channel }).current;
  assert.deepEqual([guid, name, mappings], [g(2), 'Bureau', []]);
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
const lamps = async run => {
  const seen = [], usual = globalThis.fetch;
  globalThis.fetch = async path => { if (path.startsWith('/lights')) seen.push(path.slice(path.indexOf('=') + 1)); return { ok: true, json: async () => null }; };
  try { await run(seen); } finally { globalThis.fetch = usual; }
};
test('Num Lock switches the keypad and its light, and the keys of the user win', () => lamps(async seen => {
  const engine = fakeEngine(), mw = new Middleware(engine, {}, { storage: memory({ 'chromax-542-lights': '{"key":"none"}' }), Channel, locks: true });
  const keys = () => new Map(engine.puts.at(-1).filter(m => m.input.flag && m.input.id && !m.input.hypershift).map(m => [m.input.id, m.output.id ?? m.output.type]));
  const press = () => engine.onAction(engine.puts.at(-1).find(m => m.input.id === 83 && !m.input.flag).output);
  await mw.restore(); assert.deepEqual([...keys()], [[83, 'disable']]); assert.equal(engine.more.listen, true); assert.equal(seen.at(-1), '1');
  await press(); assert.deepEqual([...keys()].slice(1), [[98, 73], [89, 77], [90, 81], [91, 78], [92, 80], [93, 'disabled'], [94, 79], [95, 74], [96, 82], [97, 75], [99, 76]]);
  assert.equal(seen.at(-1), '');
  await mw.save({ mappings: [letter('KEY_NUMPAD_8', 'KEY_B')] }); assert.equal(keys().get(96), 5); assert.equal(keys().get(90), 81);
  assert.equal(engine.puts.at(-1).filter(m => m.input.id === 96).length, 2);
  await press(); assert.deepEqual([...keys()], [[96, 5], [83, 'disable']]); assert.equal(seen.at(-1), '1');
  await Promise.all([press(), press(), press()]); assert.equal(mw.arrows, true); // Quick presses are all counted.
  await mw.save({ mappings: [letter('KEY_NUMPAD_NUM_LOCK', 'KEY_B')] }); assert.deepEqual([...keys()], [[83, 5]]); assert.equal(mw.arrows, false); assert.equal(seen.at(-1), '1');
}));
test('the lights follow gaming mode, recording and Scroll Lock, with roles of their own', () => lamps(async seen => {
  const storage = memory(), engine = fakeEngine(), mw = new Middleware(engine, {}, { storage, Channel, locks: true });
  const scroll = () => engine.onAction(engine.puts.at(-1).find(m => m.input.id === 71 && !m.input.flag).output);
  await mw.restore(); assert.equal(seen.at(-1), '1');
  await scroll(); assert.equal(seen.at(-1), '1S'); await scroll(); assert.equal(seen.at(-1), '1');
  await mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_SET_GAME_MODE', payload: { gamingMode: { state: 1 } } } }); assert.equal(seen.at(-1), '1G');
  await mw.receive({ chromaxRecording: true }); assert.equal(seen.at(-1), '1MG'); await mw.receive({ chromaxRecording: false }); assert.equal(seen.at(-1), '1G');
  const tell = more => mw.receive({ chromaxLights: { guid: mw.selected, own: false, ...more } });
  await tell({ roles: { 1: 'off', S: 'profile', M: 'on', G: 'constructor' }, key: 'gaming' });
  assert.deepEqual(mw.lights, { roles: { 1: 'digits', S: 'profile', M: 'on', G: 'gaming' }, key: 'gaming' }); assert.equal(seen.at(-1), '1MG');
  await scroll(); assert.equal(mw.current.gaming.state, 0); assert.equal(seen.at(-1), '1M');
  await mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_ADD_PROFILE', payload: { newProfile: { guid: '00000000-0000-4000-8000-000000000001', name: 'Jeu' } } } }); assert.equal(seen.at(-1), '1SM');
  assert.deepEqual(new Middleware(engine, {}, { storage, Channel, locks: true }).lights, mw.lights);
  // Roles of one profile only: the others keep the shared ones, also after a restart.
  const shared = mw.lights, first = mw.profiles[0].guid, second = mw.selected, go = guid => mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_SWITCH_PROFILE', payload: { newActiveProfileGUID: guid } } });
  await tell({ own: true, roles: { S: 'off', M: 'off', G: 'on' }, key: 'none' }); assert.equal(seen.at(-1), '1G'); assert.equal(engine.puts.at(-1).some(m => m.input.id === 71), false);
  assert.deepEqual(Channel.sent.findLast(m => m.chromaxLights).chromaxLights, { ...mw.lights, own: true, profile: { guid: second, name: 'Jeu' }, lit: ['1', 'G'], caps: null, ready: true });
  await mw.receive({ chromaxLights: { guid: first, own: false, roles: {}, key: 'none' } }); assert.deepEqual(mw.common, shared); // Another profile was on screen.
  await go(first); assert.deepEqual(mw.lights, shared); assert.equal(seen.at(-1), '1M'); assert.equal(engine.puts.at(-1).some(m => m.input.id === 71), true);
  await go(second); assert.equal(seen.at(-1), '1G');
  assert.equal(new Middleware(engine, {}, { storage, Channel, locks: true }).lights.roles.G, 'on');
  await tell({}); assert.deepEqual(mw.lights, shared); assert.equal(mw.current.lights, undefined); assert.equal(seen.at(-1), '1SM');
}));
test('Hypershift + F10, Caps Lock and a macro of Razer', () => lamps(async seen => {
  const engine = fakeEngine(), mw = new Middleware(engine, {}, { storage: memory(), Channel, locks: true }), f10 = () => engine.puts.at(-1).filter(m => m.input.id === 67 && m.input.hypershift);
  const told = () => Channel.sent.findLast(m => m.chromaxLights).chromaxLights;
  await mw.restore(); assert.deepEqual(f10().map(m => m.output.type), ['disable', 'switchProfile']);
  await engine.onAction(f10()[1].output); assert.equal(mw.current.gaming.state, 1); assert.equal(seen.at(-1), '1G');
  await engine.onAction(f10()[1].output); assert.equal(mw.current.gaming.state, 0); assert.equal(seen.at(-1), '1');
  const count = seen.length; await mw.saw({ caps: true }); assert.equal(told().caps, true); assert.equal(seen.length, count); // macOS drives this light.
  await mw.saw({ caps: true, recording: true }); assert.equal(seen.at(-1), '1M'); await mw.saw({ caps: false, recording: false }); assert.equal(seen.at(-1), '1'); assert.equal(told().caps, false);
  await mw.save({ mappings: [letter('KEY_F10', 'KEY_B', {})].map(m => ({ ...m, isHyperShift: true })) }); assert.deepEqual(f10().map(m => m.output.id), [5, 5]); // The key of the user wins.
}));
test('the frame says why it is not usable', () => {
  const good = { helper: true, colors: 'ready', lightsAccess: 'granted' }, lights = { ready: true };
  assert.equal(trouble(good, lights), null); assert.equal(trouble({ ...good, colors: undefined }, lights), null);
  assert.equal(trouble({ ...good, lightsAccess: 'denied' }, lights).ask, true); assert.equal(trouble({ ...good, lights: 'no-permission' }, lights).ask, true);
  assert.match(trouble({ ...good, lights: 'busy' }, lights).text, /automatique/); assert.ok(!trouble({ ...good, lights: 'busy' }, lights).ask);
  for (const [state, said] of [[null, lights], [{ ...good, helper: false }, lights], [{ ...good, colors: 'starting' }, lights], [{ ...good, lights: 'no-light' }, lights], [{ ...good, lightsAccess: 'missing' }, lights], [good, null], [good, { ready: false }]]) {
    const wrong = trouble(state, said); assert.ok(wrong.text); assert.equal(!!wrong.ask, false);
  }
});
test('an engine that refuses Num Lock keeps the other keys', async () => {
  const engine = fakeEngine(), put = engine.put; engine.put = function (d, m, more) { return more.listen ? { ok: false, reason: 'non', undone: true } : put.call(this, d, m, more); };
  const mw = new Middleware(engine, {}, { storage: memory(), Channel, locks: true });
  await mw.save({ mappings: [letter('KEY_B', 'KEY_N')] });
  assert.equal(mw.locks, false); assert.equal(mw.list.length, 1); assert.deepEqual(engine.puts.at(-1).map(m => m.input.id), [5, 5]);
  const broken = new Middleware(fakeEngine(false), {}, { storage: memory(), Channel, locks: true });
  await broken.restore(); assert.equal(broken.locks, true);
});

test('the helper takes its turn and never gives up silently', async () => {
  const run = (states, next = []) => turn({ state: async () => states.length > 1 ? states.shift() : states[0], change: async () => next.shift() ?? null, pause: async () => {} });
  const ready = { colors: 'ready' };
  assert.equal(await run([ready]), ready);
  assert.equal(await run([{ helper: true }, { helper: true }, ready]), ready); // Another one leaves.
  assert.equal(await run([null, null, ready]), ready); // Requests that fail.
  assert.equal(await run([{ colors: 'starting' }, ready], [{ colors: 'starting' }, null]), ready);
  assert.equal(await run([{ colors: 'starting' }], [{ colors: 'starting', stopping: true }]), null);
  assert.equal(await run([null]), null);
});

test('Fn is the Hypershift key, with what is printed on the keys', async () => {
  const { withLocks } = await import('./numpad.mjs');
  const made = withLocks(convert([{ ...letter('KEY_F2', 'KEY_B'), isHyperShift: true }]));
  const fn = made.mappings.filter(m => m.input.type === 'razerKey');
  assert.deepEqual(fn.map(m => [m.input.key, m.input.hypershift, m.input.flag, m.output.type, m.output.flag]),
    [[1, false, 1, 'hypershift', 1], [1, false, 0, 'hypershift', 0], [1, true, 1, 'hypershift', 1], [1, true, 0, 'hypershift', 0]]);
  const on = id => made.mappings.filter(m => m.input.hypershift && m.input.id === id).map(m => [m.output.page, m.output.id, m.output.flag]);
  assert.deepEqual(on(60), [[12, 233, 1], [12, 233, 0]]);
  assert.deepEqual(on(59), [[7, 5, 1], [7, 5, 0]]); // The user's own choice wins.
});

test('gaming mode by the keyboard blocks the Windows key, as the button of the page does', async () => {
  const engine = fakeEngine(), mw = new Middleware(engine, {}, { storage: memory(), Channel, locks: true });
  const blocked = () => engine.puts.at(-1).some(m => m.input.gamemode && m.input.id === 227 && m.output.type === 'disabled');
  await mw.restore();
  // The page leaves the Windows key free when it turns the mode off.
  await mw.receive({ msgName: 'userCommand', msgData: { type: 'ON_SET_GAME_MODE', payload: { gamingMode: { state: 0, isWindowsKeyDisabled: false } } } });
  await mw.toggleGaming(); assert.equal(mw.current.gaming.state, 1); assert.equal(blocked(), true);
  await mw.toggleGaming(); assert.equal(mw.current.gaming.state, 0); assert.equal(blocked(), false);
});

test('Hypershift + F11 and F12 change the brightness of the whole keyboard', async () => {
  const { Brightness, reportFor } = await import('./brightness.mjs');
  let light = 255, sent, locked = 0; const seen = [];
  const api = { async doRzDeviceAction({ action, payload }) {
    seen.push(action);
    if (action === 'hid.sendFeatureReportMutex') { locked++; sent = payload.dataSend; if (sent[7] === 4) light = sent[10]; return 91; }
    if (action === 'hid.releaseMutex') { locked--; return true; }
    const back = [...sent]; back[0] = 2; back[10] = light; back[88] = back.slice(2, 88).reduce((a, b) => a ^ b, 0); return back;
  } };
  const b = new Brightness(api, { deviceContainerId: 'c' }, async () => {});
  assert.deepEqual(reportFor(4, 5, 127).slice(5, 11), [3, 15, 4, 1, 5, 127]);
  assert.deepEqual([await b.move(true), await b.move(false), light, await b.move(false), light], [100, 90, 229, 80, 204]);
  light = 0; assert.equal(await b.move(false), 0); assert.equal(await b.move(true), 10);
  assert.equal(locked, 0); assert.ok(!seen.some(a => /open|remove/.test(a)));
  const silent = new Brightness({ doRzDeviceAction: async () => undefined }, { deviceContainerId: 'c' }, async () => {});
  assert.equal(await silent.move(true), null);
});

const recording = (more = {}) => {
  const engine = Object.assign(fakeEngine(), { calls: [], heard: {}, mode: null }, more);
  engine.call = async (action, payload) => { engine.calls.push(action);
    if (action === 'startMacroRecording') { if (engine.refuse) return { ok: false, reason: 'non' }; engine.mode = payload.mode; }
    if (action === 'stopMacroRecording') { engine.mode = null; engine.heard.macrorecordingstopped?.({}); } return { ok: true, reason: '' }; };
  engine.api = { response: (name, f) => { engine.heard[name] = f; }, doMappingEngineAction: async ({ action }) => action === 'hasMacroRecordingStarted' ? { result: !!engine.mode } : { result: !!engine.mode, mode: engine.mode } };
  engine.type = (...items) => engine.heard.macroitem({ macroItem: JSON.stringify(items.map(([action, keycode, time]) => ({ action, keycode, time }))) });
  return engine;
};
const FLY = { type: 'switchProfile', guid: 'c4a0a542-0000-4000-8000-000000000066' }, pick = id => ({ type: 'switchProfile', guid: 'c4a0a542-0000-4000-8000-0000000001' + id.toString(16).padStart(2, '0') });
test('steps of a recorded macro', async () => {
  const { steps, USB } = await import('./recorder.mjs');
  assert.deepEqual([USB.get(0), USB.get(29), USB.get(42), USB.get(41), USB.get(126), USB.get(65), USB.get(54)], [4, 39, 49, 51, 82, 99, 231]);
  assert.equal(USB.size, 105);
  assert.deepEqual(steps([['keyup', 36, 0], ['keydown', 11, 900000], ['keydown', 11, 400000], ['mousemove', undefined, 50000], ['keyup', 11, 50400], ['keydown', 999, 2000], ['keydown', 45, 3000]].map(([action, keycode, time]) => ({ action, keycode, time }))),
    [{ key: 'KEY_B', down: true }, { ms: 500 }, { key: 'KEY_B', down: false }, { ms: 5 }, { key: 'KEY_N', down: true }]);
});
test('Hypershift + F9 records a macro, then gives it to the next key', () => lamps(async seen => {
  const engine = recording(), storage = memory(), mw = new Middleware(engine, {}, { storage, Channel, locks: true });
  await mw.save({ mappings: [letter('KEY_B', 'KEY_N')] });
  await engine.onAction(FLY); assert.equal(engine.mode, 'kOTFM'); assert.equal(seen.at(-1), '1M');
  const last = () => engine.puts.at(-1), of = (id, h = false) => last().filter(m => m.input.id === id && m.input.hypershift === h);
  assert.deepEqual([of(5).length, of(66, true).length], [0, 2]); // Its own letter, and the way to stop.
  engine.type(['keydown', 11, 0], ['keyup', 11, 80000]);
  await engine.onAction(FLY); assert.equal(engine.mode, null); assert.equal(seen.at(-1), '1&blink=M');
  assert.deepEqual(of(4).map(m => m.output.type), ['switchProfile', 'switchProfile']); assert.equal(of(225).length, 0);
  await engine.onAction(pick(5)); assert.equal(seen.at(-1), '1');
  assert.deepEqual(mw.macros[0].events.map(e => e.ms ?? [e.key, e.down, e.label]), [['KEY_B', true, 'B'], 80, ['KEY_B', false, 'B']]);
  assert.deepEqual(of(5).map(m => m.output.type), ['macro', 'disabled']); assert.equal(of(4).length, 0); assert.equal(mw.list.length, 1);
  assert.equal(new Middleware(engine, {}, { storage, Channel, locks: true }).macros.length, 1); mw.close();
}));
test('a macro on the fly given up leaves the keys as they were', () => lamps(async seen => {
  const engine = recording(), mw = new Middleware(engine, {}, { storage: memory(), Channel, locks: true }), keys = () => engine.puts.at(-1);
  await mw.restore(); const usual = keys();
  const same = () => { assert.deepEqual(keys(), usual); assert.deepEqual([engine.mode, mw.fly, mw.macros.length, seen.at(-1)], [null, null, 0, '1']); };
  await engine.onAction(FLY); await engine.onAction(FLY); same(); // Nothing typed.
  for (const end of [pick(41), FLY]) { await engine.onAction(FLY); engine.type(['keydown', 11, 0]); await engine.onAction(FLY); await engine.onAction(end); same(); }
  await engine.onAction(FLY); engine.mode = null; engine.heard.macrorecordingstopped({}); await mw.queue; same(); // By the MACRO tab.
  await engine.onAction(FLY); await engine.onClear(); assert.equal(engine.mode, null); await mw.ground('x'); same(); // ChromaX stops.
  await engine.onAction(FLY); await mw.record(true); assert.equal(engine.mode, null); await mw.record(false); same();
  engine.refuse = true; await engine.onAction(FLY); same(); engine.refuse = false;
  engine.calls = []; engine.mode = 'kSoftware'; await engine.onAction(FLY); assert.equal(engine.mode, 'kSoftware'); assert.deepEqual(engine.calls, []); engine.mode = null; same();
  mw.close();
}));
test('a recording left by a lost page is stopped by the next one, never that of the MACRO tab', async () => {
  for (const [mode, after] of [['kOTFM', null], ['kSoftware', 'kSoftware']]) {
    const engine = recording({ mode }), mw = new Middleware(engine, {}, { storage: memory({ 'chromax-542-recording': '1' }), Channel });
    await mw.restore(); assert.equal(engine.mode, after); mw.close();
  }
});
test('a macro on the fly for a key held with Fn', () => lamps(async () => {
  const engine = recording(), mw = new Middleware(engine, {}, { storage: memory(), Channel, locks: true });
  const back = (id, fn, flag) => engine.puts.at(-1).find(m => m.input.id === id && m.input.hypershift === fn && m.input.flag === flag && m.input.type === 'keyboard').output;
  const fly = async () => { await engine.onAction(FLY); engine.type(['keydown', 11, 0], ['keyup', 11, 80000]); await engine.onAction(FLY); };
  await mw.save({ mappings: [letter('KEY_F8', 'KEY_N')] });
  await fly(); assert.deepEqual(back(66, true, 0), FLY);
  engine.onAction(back(65, true, 1)); await engine.onAction(back(65, false, 0)); // Fn released before F8.
  assert.deepEqual(mw.list.map(m => [m.inputID, m.isHyperShift, m.outputType]), [['KEY_F8', false, 'keyboardGroup'], ['KEY_F8', true, 'macroGroup']]);
  assert.match(mw.macros[0].name, /touche Fn \+ F8$/); assert.equal(back(65, true, 1).type, 'macro');
  await fly(); await engine.onAction(back(58, true, 0)); // Only the release came. What is printed on F1 gives way.
  assert.equal(mw.list.length, 3); assert.equal(back(58, true, 1).type, 'macro'); assert.equal(back(59, true, 1).page, 12);
  await fly(); await engine.onAction(back(65, false, 0)); assert.deepEqual(mw.list.map(m => m.isHyperShift), [true, true, false]);
  mw.close();
}));
