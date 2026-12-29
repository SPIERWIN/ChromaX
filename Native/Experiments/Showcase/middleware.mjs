// SPDX-License-Identifier: GPL-3.0-or-later
// Stands in for the Windows middleware: answers the official Ornata page and drives the Mac mapping engine.
// Runs in the helper window, so the keys stay changed when the showcase tab is closed.
import { compile, HID } from './convert.mjs';
import { Brightness } from './brightness.mjs';
import { keyOf } from './keyboard.mjs';
import { NAMES, Recorder } from './recorder.mjs';
import { withLocks, picked, picking, FLY, BRIGHTER, DARKER, GAMING, NUM_LOCK, SCROLL_LOCK } from './numpad.mjs';
import { cleanLights, lit, WORDS } from './lights.mjs';
import { report, razerMacros, shine } from './helper.mjs';
const GUID = 'c4a0a542-0000-4000-8000-000000000542', STORE = 'chromax-542-profiles', OLD_STORE = 'chromax-542-mappings', MACROS = 'chromax-542-macros', RAZER = 'chromax-542-razer-macros', LIGHTS = 'chromax-542-lights';
export const CHANNEL = side => `usb_5426_542__${side}`;
const FRENCH = 4, MOST = 50;
const isGuid = g => typeof g === 'string' && /^[0-9a-f-]{36}$/i.test(g);
const cleanName = n => typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : null;
// Only what the page may send, and nothing that depends on Windows.
const cleanGaming = g => ({ state: g?.state ? 1 : 0, enableInGame: false, ...Object.fromEntries(['isWindowsKeyDisabled', 'isAltTabDisabled', 'isAltF4Disabled']
  .map(k => [k, g?.[k] === undefined ? k === 'isWindowsKeyDisabled' : !!g[k]])), isAltSpaceDisabled: false, isFnSleepEnabled: false });
const cleanSnap = s => ({ isEnabled: !!s?.isEnabled, keyList: (Array.isArray(s?.keyList) ? s.keyList : [{ key1: 'KEY_A', key2: 'KEY_D', id: 1, mode: 'LAST_INPUT' }])
  .slice(0, 10).map(({ key1, key2, id, mode } = {}) => ({ key1, key2, id, mode })) });
// lights: only for a profile that has its own, the others share the same ones.
const settings = p => ({ mappings: p?.mappings ?? [], gaming: cleanGaming(p?.gaming), snap: cleanSnap(p?.snap), ...(p?.lights ? { lights: cleanLights(p.lights) } : {}) });
// Every key pressed in a macro is released at the end, whatever was recorded.
const cleanMacro = m => {
  if (!isGuid(m?.guid) || !cleanName(m.name) || !Array.isArray(m.events)) return null;
  const down = new Map(), events = [];
  for (const e of m.events.slice(0, 1000)) {
    if (Number.isFinite(e?.ms)) { events.push({ ms: Math.min(60000, Math.max(1, Math.round(e.ms))) }); continue; }
    if (!HID.has(e?.key) || !!e.down === down.has(e.key)) continue;
    const one = { key: e.key, down: !!e.down, label: String(e.label ?? '').slice(0, 14) };
    if (one.down) down.set(e.key, one); else down.delete(e.key);
    events.push(one);
  }
  for (const one of [...down.values()].reverse()) events.push({ ms: 10 }, { ...one, down: false });
  return events.some(e => e.key) ? { guid: m.guid, name: cleanName(m.name), events } : null;
};
// A recording left alone, or a macro that waits for its key, ends by itself.
const PATIENCE = 120000;
const parse = text => { try { return JSON.parse(text); } catch { return null; } };

export class Middleware {
  constructor(engine, device, { storage = localStorage, Channel = BroadcastChannel, locks = false } = {}) {
    this.locks = locks; this.arrows = false; this.scroll = false; this.caps = null; this.native = false; // The keypad always starts with digits.
    this.engine = engine; this.device = device; this.storage = storage; this.queue = Promise.resolve();
    this.brightness = new Brightness(engine.api, device);
    // Macro on the fly: null, 'record', then 'pick' while its key is chosen.
    this.fly = null; this.recorder = new Recorder(engine, storage);
    this.recorder.onKey = () => this.patience();
    this.recorder.onLost = () => this.ground("Enregistrement interrompu par Synapse. Aucune macro n'a été gardée.");
    engine.onClear = () => this.recorder.stop();
    this.inbox = new Channel(CHANNEL('mw')); this.outbox = new Channel(CHANNEL('ui'));
    this.load();
    engine.onAction = action => this.act(action);
    this.inbox.onmessage = ({ data }) => this.receive(data);
    this.hello(); // A page may already be waiting.
  }
  load() {
    const macros = parse(this.storage.getItem(MACROS));
    this.macros = (Array.isArray(macros) ? macros : []).map(cleanMacro).filter(Boolean);
    // Razer's macros, as last seen: { stamp, macros }.
    const razer = parse(this.storage.getItem(RAZER));
    this.razer = Array.isArray(razer?.macros) ? razer : { stamp: null, macros: [] };
    this.common = cleanLights(parse(this.storage.getItem(LIGHTS)));
    const saved = parse(this.storage.getItem(STORE));
    this.profiles = (Array.isArray(saved?.profiles) ? saved.profiles : [])
      .filter(p => isGuid(p?.guid) && cleanName(p.name) && Array.isArray(p.mappings)).map(p => ({ guid: p.guid, name: p.name, ...settings(p) }));
    if (!this.profiles.length) {
      const old = parse(this.storage.getItem(OLD_STORE)); // Before profiles existed.
      this.profiles = [{ guid: GUID, name: 'ChromaX', ...settings({ mappings: Array.isArray(old) ? old : [] }) }];
    }
    this.selected = this.profiles.some(p => p.guid === saved?.selected) ? saved.selected : this.profiles[0].guid;
  }
  store() { this.storage.setItem(STORE, JSON.stringify({ selected: this.selected, profiles: this.profiles })); }
  get current() { return this.profiles.find(p => p.guid === this.selected); }
  get lights() { return this.current.lights ?? this.common; }
  get list() { return this.current.mappings; }
  send(...updates) { this.outbox.postMessage({ msgName: 'reduxStoreUpdate', msgData: updates.map(([type, payload]) => ({ type, payload })) }); }
  profile() {
    return [['MW_SET_PROFILE_TO_UI', { selectedProfileGuid: this.selected, profiles: this.profiles.map(p => ({
      guid: p.guid, name: p.name, mappings: p.mappings, snapTap: p.snap, switchOffLighting: { isDisplayOn: false, isIdleEnabled: false, idleMinutes: 1 },
      brightness: { isEnabled: true, value: 100 }, quickEffects: { selectedEffectId: 3 }, gamingMode: p.gaming, macro: {},
    })) }], ['MW_SET_MAPPING_TO_UI', this.list], ['MW_INIT_SNAP_TAP', this.current.snap], ['GAME_MODE_INFO', { gamingMode: this.current.gaming }],
      this.macroList()];
  }
  macroList() {
    const one = (guid, name) => ({ guid, name, appEngine: { events: [], hash: '' }, macroEvents: [], deviceList: [] });
    return ['MACRO_LIST', [...this.macros.map(m => one(m.guid, m.name)), ...this.razer.macros.filter(m => m.appEngine.events.length).map(m => one(m.guid, `${m.name} (Razer)`))]];
  }
  // Tells the page whether our editor holds macros.
  own() { this.outbox.postMessage({ chromaxOwnMacros: this.macros.length > 0 }); }
  notice(text, good = true) { this.outbox.postMessage({ chromax: { text, good } }); }
  hello() {
    this.send(['device/editionLayoutId', { editionId: 0, layoutId: FRENCH }], ['device/productName', { en: 'Razer Ornata Chroma' }],
      ...this.profile(), ['deviceSetup/setupStatus', 'ready']);
    this.own();
  }
  receive(message) {
    if (typeof message?.chromaxRecording === 'boolean') return this.record(message.chromaxRecording);
    if (message?.chromaxLights) {
      const run = this.queue.then(() => message.chromaxLights === 'list' ? this.showLights() : this.saveLights(message.chromaxLights));
      this.queue = run.catch(() => {});
      return run;
    }
    if (message?.chromaxMacros) {
      const run = this.queue.then(() => message.chromaxMacros === 'list' ? this.showMacros() : this.saveMacros(message.chromaxMacros));
      this.queue = run.catch(() => {});
      return run;
    }
    if (message?.msgName === 'uiRequest' && message.msgData === 'runtimeData') this.hello();
    const command = message?.msgName === 'userCommand' && message.msgData;
    if (!command) return;
    // One change at a time, in the order of the clicks.
    const run = this.queue.then(() => this.handle(command));
    this.queue = run.catch(() => {});
    return run;
  }
  // Which lights must be on, after what is really going on.
  get lit() {
    return !this.locks ? [] : lit(this.lights, { digits: !this.arrows, arrows: this.arrows, scroll: this.scroll, gaming: !!this.current.gaming.state,
      recording: !!this.recording || this.native || !!this.fly, profile: this.selected !== this.profiles[0].guid });
  }
  showLights() { this.outbox.postMessage({ chromaxLights: { ...this.lights, own: !!this.current.lights, profile: { guid: this.selected, name: this.current.name }, lit: this.lit, caps: this.caps, ready: this.locks } }); }
  async saveLights(wanted) {
    // The keyboard may have changed profile since the panel was drawn.
    if (wanted.guid !== this.selected) return this.showLights();
    const before = { common: this.common, profiles: this.profiles }, { key } = this.lights, { lights: _, ...shared } = this.current;
    // Without roles, the profile goes back to the shared ones.
    if (wanted.roles && !wanted.own) this.common = cleanLights(wanted);
    const next = wanted.own ? { ...shared, lights: cleanLights(wanted) } : shared;
    this.profiles = this.profiles.map(p => p.guid === this.selected ? next : p);
    if (this.locks && key !== this.lights.key) {
      const result = await this.put(this.current);
      if (!result.ok) { Object.assign(this, before); this.showLights(); return this.failed(result); }
    }
    this.storage.setItem(LIGHTS, JSON.stringify(this.common)); this.store();
    await this.shine();
    this.notice(WORDS.saved);
  }
  async shine() {
    this.showLights();
    if (!this.locks) return;
    const blink = this.fly === 'pick' ? this.lit.filter(l => this.lights.roles[l] === 'recording') : [];
    await shine(this.lit.filter(l => !blink.includes(l)), blink);
  }
  // What the helper saw on this Mac: Caps Lock, null when unknown, and a macro being recorded in Razer's own tab.
  async saw({ caps = null, recording = false }) {
    if (caps === this.caps && recording === this.native) return;
    const before = String(this.lit); this.caps = caps; this.native = recording;
    if (String(this.lit) === before) this.showLights(); else await this.shine();
  }
  showMacros() { this.outbox.postMessage({ chromaxMacros: this.macros }); }
  async saveMacros(list) {
    if (!Array.isArray(list)) return;
    const before = { profiles: this.profiles, macros: this.macros };
    this.macros = list.slice(0, 100).map(cleanMacro).filter(Boolean);
    // A key whose macro is gone goes back to normal.
    const kept = new Set(this.macros.map(m => m.guid)), gone = new Set(before.macros.map(m => m.guid).filter(g => !kept.has(g)));
    this.profiles = this.profiles.map(p => ({ ...p, mappings: p.mappings.filter(m => m.outputType !== 'macroGroup' || !gone.has(m.macroGroup?.guid)) }));
    if (before.profiles.some(p => p.guid === this.selected && p.mappings.some(m => m.outputType === 'macroGroup'))) {
      const result = await this.put(this.current);
      if (!result.ok) { Object.assign(this, before); this.showMacros(); return this.failed(result); }
    }
    this.storage.setItem(MACROS, JSON.stringify(this.macros)); this.store();
    this.send(...this.profile()); this.own(); this.showMacros();
    this.notice('Macros enregistrées. Choisis une touche, puis « Macro », pour en utiliser une.');
  }
  // Keeps the list that Razer sent. False when it is already known.
  take(found) {
    if (!found || found.stamp === this.razer.stamp) return false;
    this.razer = found; this.storage.setItem(RAZER, JSON.stringify(found));
    this.send(this.macroList());
    return true;
  }
  // Razer just replaced the macros of the engine by its own: ours are sent again with them.
  follow() {
    const run = this.queue.then(async () => {
      const known = JSON.stringify(this.razer.macros);
      if (!this.take(await razerMacros())) return;
      // The page closes its key menu when the list changes: say why.
      if (this.razer.macros.some(m => m.appEngine.events.length) && JSON.stringify(this.razer.macros) !== known)
        this.notice("Macros de l'onglet MACRO reçues. Clique sur une touche, puis « Macro », pour en choisir une.");
      if (this.recording || !this.list.some(m => m.outputType === 'macroGroup')) return;
      const result = await this.put(this.current);
      if (!result.ok) this.failed(result);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  // A key of the keyboard asked for another profile.
  act(action) {
    if (action?.type === 'switchProfile' && action.guid === NUM_LOCK) return this.toggleNumpad();
    if (action?.type === 'switchProfile' && action.guid === SCROLL_LOCK) return this.toggleScroll();
    if (action?.type === 'switchProfile' && action.guid === GAMING) return this.toggleGaming();
    if (action?.type === 'switchProfile' && [BRIGHTER, DARKER].includes(action.guid)) return this.moveBrightness(action.guid === BRIGHTER);
    if (action?.type === 'switchProfile' && action.guid === FLY) return this.nextFly();
    if (action?.type === 'switchProfile' && picked(action.guid)) return this.choose(picked(action.guid));
    const at = this.profiles.findIndex(p => p.guid === this.selected), many = this.profiles.length;
    const to = action?.type === 'switchProfile' ? this.profiles.findIndex(p => p.guid === action.guid)
      : action?.type === 'navigateProfile' ? { NextProfile: at + 1, PreviousProfile: at - 1, CycleUp: (at + 1) % many, CycleDown: (at + many - 1) % many }[action.name] : -1;
    const guid = this.profiles[to]?.guid;
    if (!guid || guid === this.selected || this.moving) return;
    this.moving = true;
    return this.receive({ msgName: 'userCommand', msgData: { type: 'ON_SWITCH_PROFILE', payload: { newActiveProfileGUID: guid } } })
      .finally(() => { this.moving = false; });
  }
  // Num Lock was pressed.
  toggleNumpad() {
    const run = this.queue.then(async () => {
      if (!this.locks) return;
      this.arrows = !this.arrows;
      const result = await this.put(this.current);
      if (!result.ok) { this.arrows = !this.arrows; return this.failed(result); }
      await this.shine();
      this.notice(this.arrows ? 'Pavé numérique : flèches, Origine, Fin, Page haut et bas.' : 'Pavé numérique : chiffres.');
    });
    this.queue = run.catch(() => {});
    return run;
  }
  // Scroll Lock was pressed.
  toggleScroll() {
    const run = this.queue.then(async () => {
      if (this.lights.key === 'light') { this.scroll = !this.scroll; return this.shine(); }
      if (this.lights.key === 'gaming') await this.turnGaming();
    });
    this.queue = run.catch(() => {});
    return run;
  }
  // Hypershift + F9 was pressed: records, then waits for the key that will play the macro, then gives up.
  nextFly() {
    const run = this.queue.then(async () => {
      if (!this.locks || this.recording) return;
      if (this.fly === 'pick') return this.land('Macro à la volée annulée.');
      if (this.fly === 'record') {
        this.made = await this.recorder.stop();
        if (!this.made.some(e => e.key)) return this.land("Aucune touche enregistrée. Aucune macro n'a été gardée.");
        if (await this.step('pick')) this.notice('Macro enregistrée. Appuie sur la touche qui la jouera, seule ou avec Fn, ou sur Échap pour annuler.');
        return;
      }
      // The keys write their own letter meanwhile, and Hypershift + F9 stays there to stop.
      if (!await this.step('record')) return;
      const why = await this.recorder.start();
      if (!why) return this.notice('Macro à la volée : tape-la, puis Hypershift + F9 pour finir.');
      if (why !== 'busy') await report('recording-refused', why);
      await this.land(why === 'busy' ? "L'onglet MACRO de Synapse enregistre déjà une macro. Arrête-le d'abord." : "Le moteur de Razer a refusé d'enregistrer.", false);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async step(step) {
    this.fly = step;
    const result = await this.put(this.current);
    if (!result.ok) { await this.recorder.stop(); this.fly = null; this.made = null; clearTimeout(this.waiting); await this.shine(); this.failed(result); return false; }
    this.patience(); await this.shine();
    return true;
  }
  patience() {
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => this.ground("Macro à la volée abandonnée : rien depuis deux minutes."), PATIENCE);
  }
  ground(text) {
    const run = this.queue.then(() => this.fly ? this.land(text) : undefined);
    this.queue = run.catch(() => {});
    return run;
  }
  // The keys come back as they were.
  async land(text, good = true) {
    clearTimeout(this.waiting); await this.recorder.stop(); this.fly = null; this.made = null;
    const result = await this.put(this.current);
    await this.shine();
    if (!result.ok) return this.failed(result);
    this.notice(text, good);
  }
  // The key that will play the macro, alone or held with Fn: chosen when it is released, for what it was when pressed.
  choose({ id, fn, press }) {
    if (press) { if (this.fly === 'pick') this.pressed = { id, fn }; return; }
    const isHyperShift = this.pressed?.id === id ? this.pressed.fn : fn;
    const run = this.queue.then(async () => {
      this.pressed = null;
      if (this.fly !== 'pick') return;
      const inputID = NAMES.get(id), label = (isHyperShift ? 'Fn + ' : '') + (keyOf(id)?.label ?? inputID), guid = crypto.randomUUID();
      if (id === HID.get('KEY_ESC') || !inputID) return this.land('Macro à la volée annulée.');
      if (this.macros.length >= 100) return this.land("Il y a déjà 100 macros. Supprimes-en une dans l'éditeur ChromaX.", false);
      const before = this.macros, at = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const made = cleanMacro({ guid, name: `À la volée ${at}, touche ${label}`, events: this.made.map(e => e.key ? { ...e, label: keyOf(HID.get(e.key))?.label } : e) });
      clearTimeout(this.waiting); this.fly = null; this.made = null; this.macros = [...before, made];
      await this.save({ mappings: [...this.list.filter(m => !!m.isHyperShift !== isHyperShift || HID.get(m.inputID) !== id),
        { inputType: 'KeyInput', isHyperShift, inputID, outputType: 'macroGroup', macroGroup: { guid, name: made.name, macroPlaybackOption: 'Once' } }] });
      if (!this.list.some(m => m.macroGroup?.guid === guid)) { this.macros = before; await this.put(this.current); return this.shine(); }
      this.storage.setItem(MACROS, JSON.stringify(this.macros));
      this.send(...this.profile()); this.own(); this.showMacros();
      this.notice(`Macro prête : ${label} la joue. Pour la modifier : « Mes macros ChromaX », dans les voyants d'état.`);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  // Hypershift + F10 was pressed.
  toggleGaming() {
    const run = this.queue.then(() => this.turnGaming());
    this.queue = run.catch(() => {});
    return run;
  }
  // Hypershift + F11 or F12 was pressed. Quick presses follow one another.
  moveBrightness(up) {
    const run = this.queue.then(async () => {
      const percent = await this.brightness.move(up);
      if (percent === null) await report('brightness-refused');
      this.notice(percent === null ? "Le clavier n'a pas confirmé le changement de luminosité." : `Luminosité du clavier : ${percent} %.`, percent !== null);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async turnGaming() {
    const { gaming } = this.current;
    // As the button of the page does: the Windows key follows the mode.
    await this.save({ gaming: cleanGaming({ ...gaming, state: !gaming.state, isWindowsKeyDisabled: !gaming.state }) });
    this.send(...this.profile());
  }
  handle({ type, payload }) {
    if (type === 'ON_SET_KEYMAPPING') return this.save({ mappings: payload?.mappingList });
    const more = type === 'ON_SET_GAME_MODE' ? { gaming: cleanGaming(payload?.gamingMode) } : type === 'ON_SET_SNAP_TAP' ? { snap: cleanSnap(payload) } : null;
    // The page also repeats what it was just told.
    if (more) return Object.keys(more).every(k => JSON.stringify(more[k]) === JSON.stringify(this.current[k])) ? undefined : this.save(more);
    return this.change({ type, payload });
  }
  // Add, copy, rename, delete, reset or choose a profile.
  async change({ type, payload = {} }) {
    const before = { profiles: this.profiles, selected: this.selected }, find = guid => this.profiles.find(p => p.guid === guid);
    const add = (made, from) => {
      const guid = made?.guid, name = cleanName(made?.name);
      if (!isGuid(guid) || find(guid) || !name || this.profiles.length >= MOST) return false;
      this.profiles = [...this.profiles, { guid, name, ...settings(from) }]; this.selected = guid;
      return true;
    };
    const edit = (guid, more) => {
      if (!find(guid)) return false;
      this.profiles = this.profiles.map(p => p.guid === guid ? { ...p, ...more } : p);
      return true;
    };
    const actions = {
      ON_ADD_PROFILE: () => add(payload.newProfile),
      ON_DUPLICATE_PROFILE: () => !!find(payload.sourceProfileGuid) && add(payload.newProfile, find(payload.sourceProfileGuid)),
      ON_RENAME_PROFILE: () => !!cleanName(payload.newName) && edit(payload.renameProfileGUID, { name: cleanName(payload.newName) }),
      ON_RESET_PROFILE: () => edit(payload.profileGuid, settings()),
      ON_SWITCH_PROFILE: () => !!find(payload.newActiveProfileGUID) && ((this.selected = payload.newActiveProfileGUID), true),
      ON_DELETE_PROFILE: () => {
        if (!find(payload.deletedGUID) || this.profiles.length < 2) return false;
        this.profiles = this.profiles.filter(p => p.guid !== payload.deletedGUID);
        if (!find(this.selected)) this.selected = (find(payload.newSelectedProfileGUID) ?? this.profiles[0]).guid;
        return true;
      },
    };
    if (!Object.hasOwn(actions, type)) return;
    const was = JSON.stringify(settings(this.current));
    if (!actions[type]()) { this.send(...this.profile()); return this.notice("Le profil n'a pas été modifié.", false); }
    if (JSON.stringify(settings(this.current)) !== was) {
      const result = await this.put(this.current);
      if (!result.ok) { Object.assign(this, before); return this.failed(result); }
    }
    this.store(); this.send(...this.profile());
    await this.shine();
    this.notice(`Profil actif : ${this.current.name}.`);
  }
  // A key whose Razer macro is gone writes its own letter, and finds its macro again if it comes back.
  // own: how many entries come from the user, Num Lock aside.
  compile(profile) {
    const macros = [...this.macros, ...this.razer.macros], known = new Set(macros.map(m => m.guid));
    const made = compile({ ...profile, mappings: profile.mappings?.filter(m => m?.outputType !== 'macroGroup' || !m.macroGroup?.guid || known.has(m.macroGroup.guid)) }, macros);
    if (this.fly) return { ...withLocks(this.fly === 'pick' ? picking(HID.values()) : { mappings: [] }, { arrows: this.arrows }), refused: made.refused, own: made.mappings.length, numpad: true, locks: false };
    return { ...(this.locks ? withLocks(made, { arrows: this.arrows, scroll: (profile.lights ?? this.common).key !== 'none' }) : made), own: made.mappings.length };
  }
  async put(profile, { mappings, refused, own, numpad, locks, ...more } = this.compile(profile)) {
    const result = await this.engine.put(this.device, mappings, more);
    if (result.ok) {
      if (!numpad) this.arrows = false;
      return result;
    }
    if (!locks) return result;
    // The user's own keys must not suffer from Num Lock and Scroll Lock: once more without them.
    this.locks = false;
    const plain = await this.put(profile);
    if (plain.ok) await report('numpad-refused', result.reason); else this.locks = true;
    return plain;
  }
  // The page is waiting for a key: the keys write their own letter until it has one.
  async record(on) {
    if (on && this.fly) await this.ground('Macro à la volée annulée.');
    clearTimeout(this.timer); this.recording = on; await this.shine();
    if (!this.compile(this.current).mappings.length) return;
    if (!on) return void await this.put(this.current);
    // In case the page goes away without a word.
    this.timer = setTimeout(() => this.record(false), 60000);
    await this.engine.pause(this.device);
  }
  // Tries the active profile with this change, and keeps it only if the engine takes it.
  async save(more) {
    const next = { ...this.current, ...more }, made = this.compile(next);
    if (made.refused.length) {
      await report('mapping-unsupported', made.refused.map(x => x?.inputID).join(' '));
      this.send(...this.profile());
      return this.notice(made.refused.some(x => x?.launchGroup?.url) ? "Cette adresse n'est pas acceptée. Elle doit commencer par https:// et ne contenir ni espace ni accent."
        : "Cette fonction n'existe pas encore sur Mac. Rien n'a changé sur le clavier.", false);
    }
    const result = await this.put(next, made);
    if (!result.ok) return this.failed(result);
    this.profiles = this.profiles.map(p => p.guid === this.selected ? next : p);
    this.store(); await this.shine();
    const layer = next.mappings.some(m => m.isHyperShift), hyper = next.mappings.some(m => m.outputType === 'hyperShiftGroup');
    this.notice(more.gaming ? `Mode Gaming ${next.gaming.state ? 'activé' : 'désactivé'}.` : more.snap ? `Snap Tap ${next.snap.isEnabled ? 'activé' : 'désactivé'}.`
      : layer && !hyper ? 'Enregistré. Choisis aussi une touche Hypershift : clique sur une touche, puis « Razer Hypershift ».'
      : made.own ? 'Touches enregistrées. Essaie-les sur le clavier.' : 'Toutes les touches sont revenues à la normale.');
  }
  // What was saved is kept: only the keyboard went back to normal.
  failed(result) {
    this.send(...this.profile());
    this.notice(`Le moteur a refusé (${result.reason}). ${result.undone ? 'Les touches du clavier sont revenues à la normale.' : 'Quitte Synapse pour remettre le clavier en état.'}`, false);
  }
  // Puts back the keys saved last time.
  async restore() {
    await this.recorder.recover();
    this.take(await razerMacros());
    const made = this.compile(this.current);
    if (made.own) return void await this.save({});
    if (!made.mappings.length) return;
    const result = await this.put(this.current, made);
    if (!result.ok) return this.failed(result);
    await this.shine();
  }
  close() { this.engine.onAction = this.engine.onClear = null; clearTimeout(this.timer); clearTimeout(this.waiting); this.inbox.close(); this.outbox.close(); }
}
