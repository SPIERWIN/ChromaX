// SPDX-License-Identifier: GPL-3.0-or-later
// Stands in for the Windows middleware: answers the official Ornata page and drives the Mac mapping engine.
// Runs in the helper window, so the keys stay changed when the showcase tab is closed.
import { convert } from './convert.mjs';
import { report } from './helper.mjs';
const GUID = 'c4a0a542-0000-4000-8000-000000000542', STORE = 'chromax-542-mappings';
export const CHANNEL = side => `usb_5426_542__${side}`;
const FRENCH = 4;

export class Middleware {
  constructor(engine, device, { storage = localStorage, Channel = BroadcastChannel } = {}) {
    this.engine = engine; this.device = device; this.storage = storage;
    this.inbox = new Channel(CHANNEL('mw')); this.outbox = new Channel(CHANNEL('ui'));
    try { this.list = JSON.parse(storage.getItem(STORE)) ?? []; } catch { this.list = []; }
    if (!Array.isArray(this.list)) this.list = [];
    this.inbox.onmessage = ({ data }) => this.receive(data);
    this.hello(); // A page may already be waiting.
  }
  send(...updates) { this.outbox.postMessage({ msgName: 'reduxStoreUpdate', msgData: updates.map(([type, payload]) => ({ type, payload })) }); }
  profile() {
    return [['MW_SET_PROFILE_TO_UI', { selectedProfileGuid: GUID, profiles: [{
      guid: GUID, name: 'ChromaX', switchOffLighting: { isDisplayOn: false, isIdleEnabled: false, idleMinutes: 1 },
      brightness: { isEnabled: true, value: 100 }, quickEffects: { selectedEffectId: 3 }, gamingMode: { state: 0 },
      macro: {}, mappings: this.list,
    }] }], ['MW_SET_MAPPING_TO_UI', this.list]];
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
    if (command?.type === 'ON_SET_KEYMAPPING') return this.save(command.payload?.mappingList);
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
    if (!result.ok) {
      this.list = []; this.send(...this.profile());
      return this.notice(`Le moteur a refusé (${result.reason}). ${result.undone ? 'Toutes les touches sont revenues à la normale.' : 'Quitte Synapse pour remettre le clavier en état.'}`, false);
    }
    this.list = list; this.storage.setItem(STORE, JSON.stringify(list));
    this.notice(mappings.length ? 'Touches enregistrées. Essaie-les sur le clavier.' : 'Toutes les touches sont revenues à la normale.');
  }
  // Puts back the keys saved last time.
  async restore() { if (this.list.length) await this.save(this.list); }
  close() { clearTimeout(this.timer); this.inbox.close(); this.outbox.close(); }
}
