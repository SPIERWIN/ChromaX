// SPDX-License-Identifier: GPL-3.0-or-later
// Stands in for the Windows middleware: answers the official Ornata page and drives the Mac mapping engine.
// Runs in the helper window, so the keys stay changed when the showcase tab is closed.
import { compile } from './convert.mjs';
import { report } from './helper.mjs';
const GUID = 'c4a0a542-0000-4000-8000-000000000542', STORE = 'chromax-542-profiles', OLD_STORE = 'chromax-542-mappings';
export const CHANNEL = side => `usb_5426_542__${side}`;
const FRENCH = 4, MOST = 50;
const isGuid = g => typeof g === 'string' && /^[0-9a-f-]{36}$/i.test(g);
const cleanName = n => typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : null;
// Only what the page may send, and nothing that depends on Windows.
const cleanGaming = g => ({ state: g?.state ? 1 : 0, enableInGame: false, ...Object.fromEntries(['isWindowsKeyDisabled', 'isAltTabDisabled', 'isAltF4Disabled']
  .map(k => [k, g?.[k] === undefined ? k === 'isWindowsKeyDisabled' : !!g[k]])), isAltSpaceDisabled: false, isFnSleepEnabled: false });
const cleanSnap = s => ({ isEnabled: !!s?.isEnabled, keyList: (Array.isArray(s?.keyList) ? s.keyList : [{ key1: 'KEY_A', key2: 'KEY_D', id: 1, mode: 'LAST_INPUT' }])
  .slice(0, 10).map(({ key1, key2, id, mode } = {}) => ({ key1, key2, id, mode })) });
const settings = p => ({ mappings: p?.mappings ?? [], gaming: cleanGaming(p?.gaming), snap: cleanSnap(p?.snap) });
const parse = text => { try { return JSON.parse(text); } catch { return null; } };

export class Middleware {
  constructor(engine, device, { storage = localStorage, Channel = BroadcastChannel } = {}) {
    this.engine = engine; this.device = device; this.storage = storage; this.queue = Promise.resolve();
    this.inbox = new Channel(CHANNEL('mw')); this.outbox = new Channel(CHANNEL('ui'));
    this.load();
    this.inbox.onmessage = ({ data }) => this.receive(data);
    this.hello(); // A page may already be waiting.
  }
  load() {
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
  get list() { return this.current.mappings; }
  send(...updates) { this.outbox.postMessage({ msgName: 'reduxStoreUpdate', msgData: updates.map(([type, payload]) => ({ type, payload })) }); }
  profile() {
    return [['MW_SET_PROFILE_TO_UI', { selectedProfileGuid: this.selected, profiles: this.profiles.map(p => ({
      guid: p.guid, name: p.name, mappings: p.mappings, snapTap: p.snap, switchOffLighting: { isDisplayOn: false, isIdleEnabled: false, idleMinutes: 1 },
      brightness: { isEnabled: true, value: 100 }, quickEffects: { selectedEffectId: 3 }, gamingMode: p.gaming, macro: {},
    })) }], ['MW_SET_MAPPING_TO_UI', this.list], ['MW_INIT_SNAP_TAP', this.current.snap], ['GAME_MODE_INFO', { gamingMode: this.current.gaming }]];
  }
  notice(text, good = true) { this.outbox.postMessage({ chromax: { text, good } }); }
  hello() {
    this.send(['device/editionLayoutId', { editionId: 0, layoutId: FRENCH }], ['device/productName', { en: 'Razer Ornata Chroma' }],
      ...this.profile(), ['deviceSetup/setupStatus', 'ready']);
  }
  receive(message) {
    if (typeof message?.chromaxRecording === 'boolean') return this.record(message.chromaxRecording);
    if (message?.msgName === 'uiRequest' && message.msgData === 'runtimeData') this.hello();
    const command = message?.msgName === 'userCommand' && message.msgData;
    if (!command) return;
    // One change at a time, in the order of the clicks.
    const run = this.queue.then(() => this.handle(command));
    this.queue = run.catch(() => {});
    return run;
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
    this.notice(`Profil actif : ${this.current.name}.`);
  }
  put(profile, made = compile(profile)) { return this.engine.put(this.device, made.mappings, { turbos: made.turbos, gamemode: made.gamemode }); }
  // The page is waiting for a key: the keys write their own letter until it has one.
  async record(on) {
    clearTimeout(this.timer);
    if (!compile(this.current).mappings.length) return;
    if (!on) return void await this.put(this.current);
    // In case the page goes away without a word.
    this.timer = setTimeout(() => this.record(false), 60000);
    await this.engine.pause(this.device);
  }
  // Tries the active profile with this change, and keeps it only if the engine takes it.
  async save(more) {
    const next = { ...this.current, ...more }, made = compile(next);
    if (made.refused.length) {
      await report('mapping-unsupported', made.refused.map(x => x?.inputID).join(' '));
      this.send(...this.profile());
      return this.notice(made.refused.some(x => x?.launchGroup?.url) ? "Cette adresse n'est pas acceptée. Elle doit commencer par https:// et ne pas contenir de &."
        : "Cette fonction n'existe pas encore sur Mac. Rien n'a changé sur le clavier.", false);
    }
    const result = await this.put(next, made);
    if (!result.ok) return this.failed(result);
    this.profiles = this.profiles.map(p => p.guid === this.selected ? next : p);
    this.store();
    const layer = next.mappings.some(m => m.isHyperShift), hyper = next.mappings.some(m => m.outputType === 'hyperShiftGroup');
    this.notice(more.gaming ? `Mode Gaming ${next.gaming.state ? 'activé' : 'désactivé'}.` : more.snap ? `Snap Tap ${next.snap.isEnabled ? 'activé' : 'désactivé'}.`
      : layer && !hyper ? 'Enregistré. Choisis aussi une touche Hypershift : clique sur une touche, puis « Razer Hypershift ».'
      : made.mappings.length ? 'Touches enregistrées. Essaie-les sur le clavier.' : 'Toutes les touches sont revenues à la normale.');
  }
  // What was saved is kept: only the keyboard went back to normal.
  failed(result) {
    this.send(...this.profile());
    this.notice(`Le moteur a refusé (${result.reason}). ${result.undone ? 'Les touches du clavier sont revenues à la normale.' : 'Quitte Synapse pour remettre le clavier en état.'}`, false);
  }
  // Puts back the keys saved last time.
  async restore() { if (compile(this.current).mappings.length) await this.save({}); }
  close() { clearTimeout(this.timer); this.inbox.close(); this.outbox.close(); }
}
