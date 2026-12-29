// SPDX-License-Identifier: GPL-3.0-or-later
// First page loaded by the Razer engine, which destroys it after two minutes. It opens the lasting helper window of
// the showcase, without a showcase, then ChromaX as a tab of Synapse. If the tab is refused, ChromaX opens the way
// Synapse opens Chroma: own window, own app_name.
export const TAB = 'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1,canHibernate=0';
export const WINDOW = 'policy=5,tab_visible=0,app_name=chromax,width=1280,height=720,minimum_width=600,minimum_height=500,title=ChromaX,shouldFocus=1,canHibernate=0';
export async function start({ api, channel, open, openHelper, report, state, pause, text, seconds = 15 }) {
  if (typeof api?.doMappingEngineAction !== 'function') { await report('no-api'); return text('Cette page doit être ouverte par le Helper ChromaX, dans le moteur de Razer.'); }
  await report('host-ready');
  const until = async check => { for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(200)) if (await check()) return true; return false; };
  openHelper('?attach');
  await report(await until(async () => (await state())?.helper) ? 'helper-open' : 'helper-refused');
  let opened = false;
  channel.onmessage = ({ data }) => { if (data?.companion === 'ready') opened = true; };
  open('/companion.html', 'chromax', TAB);
  if (await until(() => opened)) await report('companion-tab');
  else {
    await report('companion-tab-refused');
    open('/companion.html', 'chromax_window', WINDOW);
    await report(await until(() => opened) ? 'companion-opened' : 'companion-refused');
  }
  text(opened ? 'ChromaX est ouvert. Tu peux fermer cette fenêtre.' : "ChromaX n'a pas pu s'ouvrir. Le Terminal indique l'étape en cause.");
}
if (typeof window !== 'undefined')
  await start({ ...await import('/helper.mjs'), api: window.apiElectron, channel: new BroadcastChannel('chromax-542'),
    open: window.open.bind(window), text: message => { document.querySelector('p').textContent = message; } });
