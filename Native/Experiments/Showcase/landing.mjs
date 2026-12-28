// SPDX-License-Identifier: GPL-3.0-or-later
// First page opened by AppEngine: opens the showcase, then stays as a safety net.
import { Engine } from './engine.mjs';
import { report, state, pause } from './helper.mjs';
const text = message => { document.querySelector('p').textContent = message; };
// Counts openings rather than looking for an open page: it may already be closed again.
const opened = async (before, seconds) => {
  for (let end = Date.now() + seconds * 1000; Date.now() < end; await pause(300)) if ((await state())?.openings > before) return true;
  return false;
};
export async function show(open = window.open.bind(window)) {
  const url = new URL('/showcase.html', location.origin).href;
  const before = (await state())?.openings ?? 0;
  open(url + '?place=tab', 'chromax_ornata_542', 'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1');
  if (await opened(before, 15)) { await report('tab-opened'); return 'tab'; }
  await report('tab-refused');
  open(url + '?place=window', 'chromax_ornata_542_window', 'policy=0,width=1240,height=800,minimum_width=900,minimum_height=600');
  if (await opened(before, 15)) { await report('window-opened'); return 'window'; }
  await report('window-refused');
  return 'none';
}
export async function guard(engine, every = 1000) {
  for (let lost = 0; ;) {
    const s = await state();
    lost = s ? 0 : lost + 1;
    if (lost >= 5 || s?.stopping || (s?.mapping && !s.page)) {
      const found = await engine.keyboard();
      if (found.device && (lost || s.mapping)) await engine.undo(found.device);
      if (lost || s.stopping) return;
    }
    await pause(every);
  }
}
if (typeof window !== 'undefined' && location.pathname === '/') {
  const engine = new Engine(window.apiElectron, report);
  if ((await engine.keyboard()).state === 'no-api') { await report('no-api'); text("Cette page doit être ouverte par le Helper ChromaX, dans le moteur de Razer."); }
  else {
    await report('host-ready');
    // Watching starts before the showcase can change anything.
    const watching = guard(engine);
    const place = await show();
    text(place === 'none' ? "La vitrine n'a pas pu s'ouvrir. Le Terminal indique l'étape en cause."
      : 'Vitrine ouverte. Garde cette fenêtre ouverte : elle remet le clavier en état si la vitrine se ferme.');
    await watching;
    text('Vitrine arrêtée. Tu peux fermer cette fenêtre.');
  }
}
