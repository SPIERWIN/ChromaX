// SPDX-License-Identifier: GPL-3.0-or-later
// First page opened by AppEngine: opens the showcase, then stays as a safety net.
import { Engine } from './engine.mjs';
import { Middleware } from './middleware.mjs';
import { report, state, pause } from './helper.mjs';
const WINDOWS_PAGE = '/synapse/products/542/ui/';
const text = message => { document.querySelector('p').textContent = message; };
// Counts openings rather than looking for an open page: it may already be closed again.
const opened = async (before, seconds) => {
  for (let end = Date.now() + seconds * 1000; Date.now() < end; await pause(300)) if ((await state())?.openings > before) return true;
  return false;
};
export async function show(page = '/showcase.html', open = window.open.bind(window)) {
  const url = new URL(page, location.origin).href;
  const before = (await state())?.openings ?? 0;
  open(url + '?place=tab', 'chromax_ornata_542', 'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1');
  if (await opened(before, 15)) {
    // Synapse may replace the page a few seconds after opening it.
    await pause(8000);
    const kept = !!(await state())?.page;
    await report(kept ? 'tab-opened' : 'tab-lost');
    return kept ? 'tab' : 'none';
  }
  await report('tab-refused');
  open(url + '?place=window', 'chromax_ornata_542_window', 'policy=0,width=1240,height=800,minimum_width=900,minimum_height=600');
  if (await opened(before, 15)) { await report('window-opened'); return 'window'; }
  await report('window-refused');
  return 'none';
}
// keep(): true while the keys must stay changed when the showcase is closed.
export async function guard(engine, keep = () => false, every = 1000) {
  for (let lost = 0; ;) {
    const s = await state();
    lost = s ? 0 : lost + 1;
    if (lost >= 5 || s?.stopping || (!keep() && s?.mapping && !s.page)) {
      const found = await engine.keyboard();
      if (found.device && (lost || s.mapping)) await engine.undo(found.device);
      if (lost || s.stopping) return;
    }
    await pause(every);
  }
}
const STORE = 'chromax-542-showcase';
// Two showcases, one at a time: Razer's Windows page, or the ChromaX one. The choice is remembered.
export class Choice {
  constructor(engine, available, { storage = localStorage, makeMiddleware = (e, d) => new Middleware(e, d), go = () => {} } = {}) {
    Object.assign(this, { engine, available, storage, makeMiddleware, go, middleware: null, queue: Promise.resolve() });
    this.name = available && storage.getItem(STORE) !== 'simple' ? 'windows' : 'simple';
  }
  get page() { return this.name === 'windows' ? WINDOWS_PAGE : '/showcase.html'; }
  async enter(device) {
    if (this.name !== 'windows') return;
    this.middleware = this.makeMiddleware(this.engine, device);
    await this.middleware.restore();
  }
  change(name, device) {
    const run = this.queue.then(async () => {
      if (!['windows', 'simple'].includes(name) || name === this.name || (name === 'windows' && !this.available)) return false;
      // The keys go back to normal first: each showcase then applies its own.
      if (!(await this.engine.undo(device)).ok) return false;
      this.middleware?.close(); this.middleware = null;
      this.name = name; this.storage.setItem(STORE, name);
      await this.enter(device);
      this.go(this.page);
      return true;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}
async function main() {
  const engine = new Engine(window.apiElectron, report);
  if ((await engine.keyboard()).state === 'no-api') { await report('no-api'); return text("Cette page doit être ouverte par le Helper ChromaX, dans le moteur de Razer."); }
  await report('host-ready');
  const tab = new BroadcastChannel('chromax-542');
  const choice = new Choice(engine, (await state())?.mode === 'windows', { go: page => tab.postMessage({ go: page }) });
  // Watching starts before the showcase can change anything.
  const watching = guard(engine, () => choice.name === 'windows');
  let found;
  while (!(found = await engine.keyboard()).device) {
    text("Ornata introuvable. Branche-la, elle sera détectée toute seule.");
    await pause(2000);
  }
  const missing = await engine.missingPermissions();
  await report('keyboard-found', missing.length ? 'autorisations manquantes: ' + missing.join(', ') : undefined);
  const buttons = [...document.querySelectorAll('button')];
  const refresh = () => {
    document.querySelector('nav').hidden = !choice.available;
    for (const b of buttons) b.setAttribute('aria-pressed', b.value === choice.name);
  };
  const change = async name => { await choice.change(name, found.device); refresh(); };
  for (const b of buttons) b.addEventListener('click', () => change(b.value));
  tab.onmessage = ({ data }) => { if (data?.choose) change(data.choose); };
  await choice.enter(found.device);
  const place = await show(choice.page);
  refresh();
  text(place === 'none' ? "La vitrine n'a pas pu s'ouvrir. Le Terminal indique l'étape en cause."
    : 'Vitrine ouverte. Garde cette fenêtre ouverte : elle relie la vitrine au clavier.');
  await watching;
  document.querySelector('nav').hidden = true;
  text('Vitrine arrêtée. Tu peux fermer cette fenêtre.');
}
// The companion (../Companion) reuses Choice and guard from its own first page.
if (typeof window !== 'undefined' && location.pathname === '/' && !('companion' in document.documentElement.dataset)) main();
