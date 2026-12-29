// SPDX-License-Identifier: GPL-3.0-or-later
// Loaded by the Razer engine. Opens ChromaX the way Synapse opens Chroma: own window (policy=5), own app_name.
export const WINDOW = 'policy=5,tab_visible=0,app_name=chromax,width=1280,height=720,minimum_width=600,minimum_height=500,title=ChromaX,shouldFocus=1';
export async function start(api, open, report, opened) {
  if (typeof api?.doRzDeviceAction !== 'function') { await report('no-api'); return 'no-api'; }
  await report('host-ready');
  open('/companion.html', 'chromax', WINDOW);
  const result = await opened() ? 'window-opened' : 'window-refused';
  await report(result);
  return result;
}
if (typeof window !== 'undefined') {
  const get = path => fetch(path, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
  const report = name => get('/status/' + name).catch(() => {});
  const opened = async () => {
    for (let end = Date.now() + 15000; Date.now() < end; await new Promise(r => setTimeout(r, 300)))
      try { if ((await (await get('/state')).json()).opened) return true; } catch {}
    return false;
  };
  const text = { 'no-api': 'Cette page doit être ouverte par le Helper ChromaX, dans le moteur de Razer.', 'window-refused': "ChromaX n'a pas pu s'ouvrir.", 'window-opened': 'ChromaX est ouvert. Tu peux fermer cette fenêtre.' };
  document.querySelector('p').textContent = text[await start(window.apiElectron, window.open.bind(window), report, opened)];
}
