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
// The showcase reopens this window without #open: ChromaX is then already there.
if (typeof window !== 'undefined' && location.hash === '#open')
  await start({ ...await import('/helper.mjs'), channel: new BroadcastChannel('chromax-542'), open: window.open.bind(window) });
