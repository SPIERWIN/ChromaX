// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the MACRO tab of Synapse, the way Razer's own keyboard pages do. Nothing is read from it.
export const NAME = 'macro', PAGE = 'https://apps-mac.razer.com/synapse/macro/';
const pause = ms => new Promise(r => setTimeout(r, ms));
// Resolves to true once the tab exists.
export async function openMacroTab(api, open = (...a) => window.open(...a), wait = pause) {
  if (typeof api?.getWindowServiceClients !== 'function' || typeof api.activateWindowServiceClient !== 'function') return false;
  const there = async () => {
    try { const list = await api.getWindowServiceClients(); return (typeof list === 'string' ? JSON.parse(list) : list).some(w => w?.windowName === NAME); } catch { return false; }
  };
  const front = async () => { try { await api.activateWindowServiceClient(NAME); return true; } catch { return false; } };
  if (await there()) return front();
  open(PAGE, NAME, 'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1');
  for (let i = 0; i < 20; i++) { await wait(250); if (await there()) return front(); }
  return false;
}
