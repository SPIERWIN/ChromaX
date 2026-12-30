// SPDX-License-Identifier: GPL-3.0-or-later
// « Voyants d'état », a frame of the official page beside gaming mode and Snap Tap: what each light shows now, and its role.
import { CAPS, FIXED, LIGHTS, ORDER, ROLES, SCROLL_KEY, USUAL, WORDS } from './lights.mjs';
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const ASK = 'macOS attend ton accord. Ouvre le réglage, puis active « ChromaX LED » dans la liste.';
const DARK = { busy: 'macOS refuse les voyants pour le moment. Nouvel essai automatique dans quelques secondes.', 'no-light': "Les voyants de l'Ornata sont introuvables.", failed: 'macOS a refusé la commande des voyants.', missing: 'Le programme « ChromaX LED » manque. Relance l’installation de ChromaX.' };
// Why the frame is not usable, or null. state: what the helper answers; lights: what the middleware last said.
export function trouble(state, lights) {
  if (!state) return { text: 'Le Helper ChromaX ne répond pas.' };
  if (!state.helper || state.stopping || (state.colors && state.colors !== 'ready')) return { text: 'ChromaX démarre. Cela peut prendre une minute.' };
  const access = state.lightsAccess;
  if (access === 'denied' || access === 'unknown' || state.lights === 'no-permission') return { text: ASK, ask: true };
  if (access === 'missing' || state.lights) return { text: DARK[state.lights] ?? DARK.missing };
  if (!lights) return { text: 'ChromaX attend le clavier.' };
  return lights.ready ? null : { text: 'Le moteur de Razer refuse les touches Ver. Num et Arrêt défil.' };
}
function build() {
  const send = new BroadcastChannel('usb_5426_542__mw'), hear = new BroadcastChannel('usb_5426_542__ui');
  const badge = make('span', { className: 'badge', textContent: 'Indisponible' }), why = make('p', { className: 'why' }), body = make('div', { className: 'lights' });
  const open = make('button', { type: 'button', textContent: 'Ouvrir le réglage', onclick: () => fetch('/lights/settings') });
  why.setAttribute('role', 'status');
  const choice = (label, list) => {
    const select = make('select', {}, ...Object.entries(list).map(([value, textContent]) => make('option', { value, textContent })));
    select.setAttribute('aria-label', label);
    return select;
  };
  const roles = {}, marks = {}, nows = {};
  for (const light of ORDER) {
    const label = LIGHTS[light] ?? CAPS.label;
    marks[light] = make('span', { className: 'mark mark-' + light, textContent: light }); marks[light].setAttribute('aria-hidden', 'true');
    nows[light] = make('span', { className: 'now' });
    const fixed = light === CAPS.light ? CAPS.role : ROLES[FIXED[light]];
    body.append(make('div', { className: 'light' }, marks[light], make('b', { textContent: label }), fixed ? make('span', { className: 'fixed', textContent: fixed }) : roles[light] = choice(label, ROLES), nows[light]));
  }
  const key = choice('Touche Arrêt défil', SCROLL_KEY), only = make('input', { type: 'checkbox' }), whose = make('span', { textContent: 'Seulement pour ce profil' });
  const macros = make('button', { type: 'button', textContent: 'Mes macros ChromaX', onclick: () => import('/panels.mjs').then(p => p.editMacros()) });
  const usual = make('button', { type: 'button', textContent: 'Remettre les rôles de départ' });
  body.append(make('div', { className: 'light key' }, make('b', { textContent: 'Touche Arrêt défil' }), key), make('p', { className: 'hint', textContent: WORDS.gaming }), make('div', { className: 'foot fly' }, make('p', { className: 'hint', textContent: WORDS.fly }), macros),
    make('div', { className: 'foot' }, make('label', {}, only, whose), usual));
  const frame = make('div', { className: 'widget' }, make('div', { className: 'titleRow' }, make('div', { className: 'title' }, WORDS.title, badge)), why, open, body);
  const card = make('div', { className: 'widget-col chromax-lights' }, make('div', { className: 'widget-container' }, frame));
  // The page must not react to what is typed here.
  for (const type of ['keydown', 'keyup', 'keypress']) card.addEventListener(type, e => e.stopPropagation());
  let last = null, state = null;
  const draw = () => {
    const wrong = trouble(state, last);
    badge.hidden = why.hidden = !wrong; open.hidden = !wrong?.ask;
    if (why.textContent !== (wrong?.text ?? '')) why.textContent = wrong?.text ?? '';
    frame.classList.toggle('off', !!wrong);
    for (const e of [...Object.values(roles), key, only, usual, macros]) e.disabled = !!wrong;
    for (const light of ORDER) {
      // null: Caps Lock could not be read.
      const on = wrong ? null : light === CAPS.light ? last.caps : last.lit.includes(light);
      marks[light].classList.toggle('on', !!on); nows[light].textContent = on === null ? '' : on ? 'Allumé' : 'Éteint';
    }
  };
  hear.onmessage = ({ data }) => {
    if (!data?.chromaxLights?.roles) return;
    last = data.chromaxLights;
    for (const [light, select] of Object.entries(roles)) select.value = last.roles[light];
    key.value = last.key; only.checked = last.own; whose.textContent = `Seulement pour le profil « ${last.profile.name} »`;
    draw();
  };
  const tell = more => send.postMessage({ chromaxLights: { guid: last.profile.guid, own: only.checked, ...more } });
  const save = () => tell({ roles: Object.fromEntries(Object.entries(roles).map(([l, s]) => [l, s.value])), key: key.value });
  for (const select of [...Object.values(roles), key]) select.onchange = save;
  // Unticked: the profile takes the shared roles again, and leaves them as they are.
  only.onchange = () => only.checked ? save() : tell({});
  usual.onclick = () => tell(USUAL);
  // The helper window may open after this page: asked again until it answers.
  const look = async () => { state = await fetch('/state').then(r => r.json()).catch(() => null); if (!last) send.postMessage({ chromaxLights: 'list' }); draw(); };
  setInterval(look, 2000); look(); draw();
  return card;
}
let card, wanted = false;
// Called at each change of the page, which may draw its frames again.
export function place() {
  const widgets = document.querySelector('.snap-tap-widget')?.closest('.body-widgets');
  if (!widgets) return;
  card ??= build();
  if (card.parentElement !== widgets) widgets.append(card);
  if (wanted) { wanted = false; show(); }
}
// Asked by ChromaX: brings the frame into view.
export function show() {
  if (!card?.isConnected) { wanted = true; return; }
  card.scrollIntoView({ block: 'center' }); card.classList.remove('seen'); void card.offsetWidth; card.classList.add('seen');
}
