// SPDX-License-Identifier: GPL-3.0-or-later
// Macro recorded on the fly with Hypershift + F9, by the recorder of Razer's engine.
// There is a single recorder for all of Razer: the MACRO tab uses it too, and nothing stops it when a page disappears.
// Never writes a recorded key anywhere but in the macro: it may be part of a password.
import { HID } from './convert.mjs';
const MODE = 'kOTFM', TAB_MODE = 'kSoftware', MARK = 'chromax-542-recording';
export const MOST_KEYS = 1000;
// macOS numbers its keys differently from USB. In the order of the USB ones, from the first of each line.
const CODES = [
  [4, [0, 11, 8, 2, 14, 3, 5, 4, 34, 38, 40, 37, 46, 45, 31, 35, 12, 15, 1, 17, 32, 9, 13, 7, 16, 6, 18, 19, 20, 21, 23, 22, 26, 28, 25, 29, 36, 53, 51, 48, 49, 27, 24, 33, 30, 42]],
  [51, [41, 39, 50, 43, 47, 44, 57, 122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111, 105, 107, 113, 114, 115, 116, 117, 119, 121, 124, 123, 125, 126]],
  [83, [71, 75, 67, 78, 69, 76, 83, 84, 85, 86, 87, 88, 89, 91, 92, 82, 65, 10, 110]],
  [224, [59, 56, 58, 55, 62, 60, 61, 54]],
];
export const NAMES = new Map([...HID].reverse().map(([name, id]) => [id, name]));
export const USB = new Map(CODES.flatMap(([first, codes]) => codes.map((code, i) => [code, first + i])));
// What the engine recorded, as steps of a macro. Its delays are in microseconds. The mouse is left out.
export function steps(items) {
  const events = [], held = new Set();
  let gap = 0;
  for (const { action, keycode, time } of items) {
    if (events.length && time > 0) gap += time / 1000;
    const id = USB.get(Number(keycode)), down = action === 'keydown';
    // A held key repeats, and the first release may belong to a key pressed before.
    if (!id || (!down && action !== 'keyup') || held.has(id) === down) continue;
    if (Math.round(gap) >= 1) events.push({ ms: Math.round(gap) });
    gap = 0;
    if (down) held.add(id); else held.delete(id);
    events.push({ key: NAMES.get(id), down });
  }
  return events;
}
export class Recorder {
  constructor(engine, storage, patience = 500) { Object.assign(this, { engine, storage, patience, on: false, items: [] }); }
  async ask(action) {
    try { return await Promise.race([this.engine.api.doMappingEngineAction({ action }), new Promise(r => setTimeout(r, 8000))]); } catch { return undefined; }
  }
  hear() {
    if (this.heard) return;
    this.heard = true;
    const { api } = this.engine;
    api.response('macroitem', e => {
      if (!this.on || this.items.length >= MOST_KEYS) return;
      let list; try { list = typeof e?.macroItem === 'string' ? JSON.parse(e.macroItem) : e?.macroItem; } catch { return; }
      this.items.push(...[list].flat().filter(i => i && typeof i === 'object'));
      if ([list].flat().some(i => i?.action === 'keydown')) this.onKey?.();
    });
    api.response('macrorecordingstopped', () => { if (this.ending) this.ending(); else if (this.on) this.onLost?.(); });
  }
  // null once started, else why not: 'busy' while the MACRO tab records.
  async start() {
    if (typeof this.engine.api?.response !== 'function') return 'no-events';
    const now = await this.ask('hasMacroRecordingStarted');
    if ([true, 1].includes(now?.result)) return 'busy';
    if (![false, 0].includes(now?.result)) return 'unknown';
    this.hear(); this.items = []; this.on = true;
    // Written down first: the next helper stops what a lost page left behind.
    this.storage.setItem(MARK, '1');
    let result = await this.engine.call('registerMacroRecorderEvent');
    if (result.ok) result = await this.engine.call('startMacroRecording', { mode: MODE });
    if (result.ok) return null;
    await this.stop();
    return result.reason || 'refused';
  }
  // Stops our own recording only, and gives its steps.
  async stop() {
    if (!this.on) return [];
    const over = new Promise(r => { this.ending = r; });
    const now = await this.ask('getMacroRecordingMode');
    if (now?.mode !== TAB_MODE && (await this.engine.call('stopMacroRecording')).ok) await Promise.race([over, new Promise(r => setTimeout(r, this.patience))]);
    await this.engine.call('unregisterMacroRecorderEvent');
    this.on = false; this.ending = null; this.storage.setItem(MARK, '');
    const made = steps(this.items); this.items = [];
    return made;
  }
  async recover() { if (this.storage.getItem(MARK)) { this.on = true; await this.stop(); } }
}
