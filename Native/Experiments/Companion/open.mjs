// SPDX-License-Identifier: GPL-3.0-or-later
// In the lasting helper window: once the colours are ready, opens ChromaX as a tab of Synapse. If the tab is
// refused, ChromaX opens the way Synapse opens Chroma: own window, own app_name.
export const TAB = 'attachToWindow=synapse,policy=3,tab_visible=1,canHibernate=0';
export const WINDOW = 'policy=5,tab_visible=0,app_name=chromax,width=1280,height=720,minimum_width=600,minimum_height=500,title=ChromaX,canHibernate=0';
export async function start({ channel, open, report, state, pause, seconds = 15 }) {
  // Never change() here: it tells the server that the showcase helper is alive, and landing.mjs, in this same page, would then leave the keys alone.
  let s = await state();
  while (s && !s.stopping && s.colors !== 'ready') { await pause(500); s = await state(); }
  if (!s || s.stopping) return;
  let opened = false;
  channel.onmessage = ({ data }) => { if (data?.companion === 'ready') opened = true; };
  const answered = async () => { for (const end = Date.now() + seconds * 1000; Date.now() < end && !opened; await pause(200)); return opened; };
  open('/companion.html', 'chromax', TAB);
  if (await answered()) return report('companion-tab');
  await report('companion-tab-refused');
  open('/companion.html', 'chromax_window', WINDOW);
  return report(await answered() ? 'companion-opened' : 'companion-refused');
}
// Closing the window of Synapse closes all its tabs. Opened again, Synapse brings back its own ones, but does not know ChromaX.
// Returns what to call at each change of the list of windows. A ChromaX closed by itself stays closed.
export function comeBack({ api, open, report, pause, wait = 3000 }) {
  let away = false, busy = false;
  const names = async () => {
    try { const list = await api.getWindowServiceClients(); return new Set((typeof list === 'string' ? JSON.parse(list) : list).map(w => w?.windowName)); } catch { return null; }
  };
  return async change => {
    if (change?.action === 'create' && change.windowName === 'synapse') away = true;
    if (busy) return;
    busy = true;
    try {
      let now = await names();
      if (now && !now.has('synapse')) away = true;
      if (!away || !now?.has('synapse')) return;
      await pause(wait); // Its own tabs first.
      now = await names();
      if (!now?.has('synapse')) return;
      away = false;
      if (now.has('chromax') || now.has('chromax_window')) return;
      open('/companion.html', 'chromax', TAB);
      await report('companion-back');
    } finally { busy = false; }
  };
}
// The showcase reopens this window without #open: ChromaX is then already there.
if (typeof window !== 'undefined') {
  const tools = { ...await import('/helper.mjs'), api: window.apiElectron, open: window.open.bind(window) };
  const back = comeBack(tools);
  addEventListener('chromax-window', e => back(e.detail)); // Said by landing.mjs, in this same page.
  if (location.hash === '#open') await start({ ...tools, channel: new BroadcastChannel('chromax-542') });
}
