// SPDX-License-Identifier: GPL-3.0-or-later
// Synapse opens a tab of its own for each keyboard. For the Ornata it leads to a page that Razer never
// published for the Mac ("403 Forbidden"). The showcase takes its place, under the same name: Synapse then
// finds the tab already open, and a click on the Ornata in Synapse brings the showcase forward.
export const PLAIN = 'chromax_ornata_542';
export const TAB = 'attachToWindow=synapse,policy=3,tab_visible=1,canHibernate=0';
const pause = ms => new Promise(r => setTimeout(r, ms));
const LIMIT = 5;
export class RazerTab {
  constructor(api, device, { origin = location.origin, wait = pause } = {}) {
    this.api = api; this.origin = origin; this.wait = wait; this.left = LIMIT; this.busy = false;
    this.name = `usb_5426_542_${device.deviceContainerId}_ui`;
  }
  async find() {
    try {
      const list = await this.api.getWindowServiceClients();
      return (typeof list === 'string' ? JSON.parse(list) : list).find(w => w?.windowName === this.name) ?? null;
    } catch { return null; }
  }
  // True only for Razer's missing page: anything else is left alone.
  foreign(w) { return typeof w?.url === 'string' && !w.url.startsWith(this.origin) && w.url.includes('/synapse/products/542/ui'); }
  // Closes Razer's missing page. Returns the name that the showcase may use.
  async free() {
    if (typeof this.api?.getWindowServiceClients !== 'function') return PLAIN;
    if (!this.foreign(await this.find())) return this.name;
    try { await this.api.doElectronAction({ action: 'closeWindow', windowName: this.name }); } catch { return PLAIN; }
    for (let i = 0; i < 10; i++) { await this.wait(300); if (!this.foreign(await this.find())) return this.name; }
    return PLAIN;
  }
  // Calls replace(name) each time Synapse opens its missing page again.
  watch(replace) {
    const check = async () => {
      if (this.busy || !this.left) return;
      this.busy = true;
      try {
        if (!this.foreign(await this.find())) return;
        this.left--;
        const name = await this.free();
        if (name === this.name) await replace(name);
      } finally { this.busy = false; }
    };
    try {
      this.api.doElectronAction({ action: 'registerWindowListChange' });
      this.api.response('window-list-change', e => { if (e?.action === 'create' && e.windowName === this.name) this.wait(1000).then(check); });
    } catch { return; }
    return check();
  }
}
