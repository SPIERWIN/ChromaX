// SPDX-License-Identifier: GPL-3.0-or-later
// Stands in for the Windows middleware: answers the official Ornata page and drives the Mac mapping engine.
// Runs in the helper window, so the keys stay changed when the showcase tab is closed.
import { convert } from './convert.mjs';
import { report } from './helper.mjs';
const GUID = 'c4a0a542-0000-4000-8000-000000000542', STORE = 'chromax-542-profiles', OLD_STORE = 'chromax-542-mappings';
export const CHANNEL = side => `usb_5426_542__${side}`;
const FRENCH = 4, MOST = 50;
const isGuid = g => typeof g === 'string' && /^[0-9a-f-]{36}$/i.test(g);
const cleanName = n => typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : null;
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
      .filter(p => isGuid(p?.guid) && cleanName(p.name) && Array.isArray(p.mappings)).map(({ guid, name, mappings }) => ({ guid, name, mappings }));
    if (!this.profiles.length) {
      const old = parse(this.storage.getItem(OLD_STORE)); // Before profiles existed.
      this.profiles = [{ guid: GUID, name: 'ChromaX', mappings: Array.isArray(old) ? old : [] }];
    }
    this.selected = this.profiles.some(p => p.guid === saved?.selected) ? saved.selected : this.profiles[0].guid;
  }
  store() { this.storage.setItem(STORE, JSON.stringify({ selected: this.selected, profiles: this.profiles })); }
  get current() { return this.profiles.find(p => p.guid === this.selected); }
  get list() { return this.current.mappings; }
  send(...updates) { this.outbox.postMessage({ msgName: 'reduxStoreUpdate', msgData: updates.map(([type, payload]) => ({ type, payload })) }); }
  profile() {
    return [['MW_SET_PROFILE_TO_UI', { selectedProfileGuid: this.selected, profiles: this.profiles.map(p => ({
      ...p, switchOffLighting: { isDisplayOn: false, isIdleEnabled: false, idleMinutes: 1 },
      brightness: { isEnabled: true, value: 100 }, quickEffects: { selectedEffectId: 3 }, gamingMode: { state: 0 }, macro: {},
    })) }], ['MW_SET_MAPPING_TO_UI', this.list]];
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
    const run = this.queue.then(() => command.type === 'ON_SET_KEYMAPPING' ? this.save(command.payload?.mappingList) : this.change(command));
    this.queue = run.catch(() => {});
    return run;
  }
  // Add, copy, rename, delete, reset or choose a profile.
  async change({ type, payload = {} }) {
    const before = { profiles: this.profiles, selected: this.selected }, find = guid => this.profiles.find(p => p.guid === guid);
    const add = (made, mappings) => {
      const guid = made?.guid, name = cleanName(made?.name);
      if (!isGuid(guid) || find(guid) || !name || this.profiles.length >= MOST) return false;
      this.profiles = [...this.profiles, { guid, name, mappings }]; this.selected = guid;
      return true;
    };
    const edit = (guid, more) => {
      if (!find(guid)) return false;
      this.profiles = this.profiles.map(p => p.guid === guid ? { ...p, ...more } : p);
      return true;
    };
    const actions = {
      ON_ADD_PROFILE: () => add(payload.newProfile, []),
      ON_DUPLICATE_PROFILE: () => !!find(payload.sourceProfileGuid) && add(payload.newProfile, find(payload.sourceProfileGuid).mappings),
      ON_RENAME_PROFILE: () => !!cleanName(payload.newName) && edit(payload.renameProfileGUID, { name: cleanName(payload.newName) }),
      ON_RESET_PROFILE: () => edit(payload.profileGuid, { mappings: [] }),
      ON_SWITCH_PROFILE: () => !!find(payload.newActiveProfileGUID) && ((this.selected = payload.newActiveProfileGUID), true),
      ON_DELETE_PROFILE: () => {
        if (!find(payload.deletedGUID) || this.profiles.length < 2) return false;
        this.profiles = this.profiles.filter(p => p.guid !== payload.deletedGUID);
        if (!find(this.selected)) this.selected = (find(payload.newSelectedProfileGUID) ?? this.profiles[0]).guid;
        return true;
      },
    };
    if (!Object.hasOwn(actions, type)) return;
    const was = JSON.stringify(this.list);
    if (!actions[type]()) { this.send(...this.profile()); return this.notice("Le profil n'a pas été modifié.", false); }
    if (JSON.stringify(this.list) !== was) {
      const result = await this.engine.put(this.device, convert(this.list).mappings);
      if (!result.ok) { Object.assign(this, before); return this.failed(result); }
    }
    this.store(); this.send(...this.profile());
    this.notice(`Profil actif : ${this.current.name}.`);
  }
  // The page is waiting for a key: the keys write their own letter until it has one.
  async record(on) {
    clearTimeout(this.timer);
    if (!this.list.length) return;
    if (!on) return void await this.engine.put(this.device, convert(this.list).mappings);
    // In case the page goes away without a word.
    this.timer = setTimeout(() => this.record(false), 60000);
    await this.engine.pause(this.device);
  }
  async save(list) {
    const { mappings, refused } = convert(list);
    if (refused.length) {
      await report('mapping-unsupported', refused.map(x => x?.inputID).join(' '));
      this.send(...this.profile());
      return this.notice("Cette fonction n'existe pas encore sur Mac. Rien n'a changé sur le clavier.", false);
    }
    const result = await this.engine.put(this.device, mappings);
    if (!result.ok) return this.failed(result);
    this.profiles = this.profiles.map(p => p.guid === this.selected ? { ...p, mappings: list } : p);
    this.store();
    this.notice(mappings.length ? 'Touches enregistrées. Essaie-les sur le clavier.' : 'Toutes les touches sont revenues à la normale.');
  }
  // What was saved is kept: only the keyboard went back to normal.
  failed(result) {
    this.send(...this.profile());
    this.notice(`Le moteur a refusé (${result.reason}). ${result.undone ? 'Les touches du clavier sont revenues à la normale.' : 'Quitte Synapse pour remettre le clavier en état.'}`, false);
  }
  // Puts back the keys saved last time.
  async restore() { if (this.list.length) await this.save(this.list); }
  close() { clearTimeout(this.timer); this.inbox.close(); this.outbox.close(); }
}
