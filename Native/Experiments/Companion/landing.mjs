// SPDX-License-Identifier: GPL-3.0-or-later
// First page loaded by the Razer engine. Opens ChromaX the way Synapse opens Chroma (own window, own app_name),
// then stays as the showcase helper: it alone changes the showcase and puts the keys back to normal.
export const WINDOW = 'policy=5,tab_visible=0,app_name=chromax,width=1280,height=720,minimum_width=600,minimum_height=500,title=ChromaX,shouldFocus=1';
export async function start({ engine, channel, open, report, state, pause, Choice, guard, text, seconds = 15 }) {
  if ((await engine.keyboard()).state === 'no-api') { await report('no-api'); text('Cette page doit être ouverte par le Helper ChromaX, dans le moteur de Razer.'); return; }
  await report('host-ready');
  const choice = new Choice(engine, (await state())?.mode === 'windows', { go: page => channel.postMessage({ go: page }) });
  // Watching starts before a showcase can change anything.
  const watching = guard(engine, () => choice.name === 'windows');
  let opened = false, device = null;
  channel.onmessage = ({ data }) => {
    if (data?.companion === 'ready') opened = true;
    if (data?.choose && device) choice.change(data.choose, device);
  };
  open('/companion.html', 'chromax', WINDOW);
  for (let left = seconds * 10; left > 0 && !opened; left--) await pause(100);
  await report(opened ? 'companion-opened' : 'companion-refused');
  text(opened ? 'ChromaX est ouvert. Garde cette fenêtre ouverte : elle relie la vitrine au clavier.' : "ChromaX n'a pas pu s'ouvrir. Le Terminal indique l'étape en cause.");
  let stopped = false;
  watching.then(() => { stopped = true; });
  // ChromaX itself says that the keyboard is missing; here it is only awaited.
  while (!stopped && !(device = (await engine.keyboard()).device ?? null)) await pause(2000);
  if (device) { await report('keyboard-found'); await choice.enter(device); }
  await watching;
  text('ChromaX est arrêté. Tu peux fermer cette fenêtre.');
}
if (typeof window !== 'undefined') {
  const [{ Engine }, { Choice, guard }, helper] = await Promise.all([import('/engine.mjs'), import('/landing.mjs'), import('/helper.mjs')]);
  await start({ ...helper, Choice, guard, engine: new Engine(window.apiElectron, helper.report), channel: new BroadcastChannel('chromax-542'),
    open: window.open.bind(window), text: message => { document.querySelector('p').textContent = message; } });
}
