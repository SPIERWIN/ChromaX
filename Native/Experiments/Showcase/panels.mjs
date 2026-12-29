// SPDX-License-Identifier: GPL-3.0-or-later
// Panels shown over the official page: choosing an application, recording macros, and the lights at the top.
import { FIXED, LIGHTS, ROLES, SCROLL_KEY, USUAL, WORDS } from './lights.mjs';
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
function panel(title) {
  const box = make('dialog', { className: 'chromax-panel' }, make('h2', { textContent: title }));
  box.setAttribute('aria-label', title);
  // The page must not react to what is typed here, nor close its own menu at a click.
  for (const type of ['keydown', 'keyup', 'keypress', 'pointerdown', 'mousedown', 'mouseup', 'click']) box.addEventListener(type, e => e.stopPropagation());
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  return box;
}
// Resolves to a list of one path, or to an empty list.
export function pickApp() {
  return new Promise(async done => {
    const box = panel('Choisir une application'), list = make('div', { className: 'list' }), search = make('input', { type: 'search', placeholder: 'Rechercher' });
    search.setAttribute('aria-label', 'Rechercher une application');
    box.append(make('div', { className: 'row' }, search), list, make('div', { className: 'row' }, make('button', { textContent: 'Annuler', onclick: () => box.close() })));
    let chosen = [];
    box.addEventListener('close', () => done(chosen));
    box.showModal();
    const apps = await fetch('/apps').then(r => r.json()).catch(() => []);
    const show = () => {
      const found = apps.filter(p => p.toLowerCase().includes(search.value.toLowerCase()));
      list.replaceChildren(...found.map(path => make('button', { textContent: path.split('/').pop().slice(0, -4), title: path, onclick: () => { chosen = [path]; box.close(); } })));
      if (!found.length) list.textContent = 'Aucune application trouvée.';
    };
    search.oninput = show; show(); search.focus();
  });
}

const NAMES = { Semicolon: 'SEMICOLON', Equal: 'EQUAL', Comma: 'COMMA', Minus: 'HYPEN', Period: 'PERIOD', Slash: 'SLASH', Backquote: 'TILDE', BracketLeft: 'OPEN_SQUARE_BRACKET', BracketRight: 'CLOSE_SQUARE_BRACKET',
  Backslash: 'BACKSLASH', Quote: 'APOSTROPHE', IntlBackslash: 'NON_US_BACKSLASH', Enter: 'ENTER', Escape: 'ESC', Backspace: 'BACKSPACE', Tab: 'TAB', Space: 'SPACEBAR', CapsLock: 'CAPS_LOCK', Insert: 'INSERT', Home: 'HOME',
  PageUp: 'PAGE_UP', PageDown: 'PAGE_DOWN', Delete: 'DELETE', End: 'END', ArrowRight: 'RIGHT_ARROW', ArrowLeft: 'LEFT_ARROW', ArrowDown: 'DOWN_ARROW', ArrowUp: 'UP_ARROW', NumpadDivide: 'NUMPAD_SLASH', NumpadMultiply: 'NUMPAD_ASTERISK',
  NumpadSubtract: 'NUMPAD_DASH', NumpadAdd: 'NUMPAD_PLUS', NumpadEnter: 'NUMPAD_ENTER', NumpadDecimal: 'NUMPAD_PERIOD', ControlLeft: 'LEFT_CTRL', ShiftLeft: 'LEFT_SHIFT', AltLeft: 'LEFT_ALT', MetaLeft: 'LEFT_GUI',
  ControlRight: 'RIGHT_CTRL', ShiftRight: 'RIGHT_SHIFT', AltRight: 'RIGHT_ALT', MetaRight: 'RIGHT_GUI' };
const LABELS = { ' ': 'Espace', Meta: 'Cmd', Control: 'Ctrl', Enter: 'Entrée', Escape: 'Échap', Backspace: 'Effacer', Shift: 'Maj', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
// Name of the physical key, as the middleware knows it.
export const keyName = code => {
  const plain = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2}))$/.exec(code), pad = /^Numpad(\d)$/.exec(code);
  const name = plain ? plain[1] ?? plain[2] ?? plain[3] : pad ? 'NUMPAD_' + pad[1] : Object.hasOwn(NAMES, code) ? NAMES[code] : null;
  return name && 'KEY_' + name;
};
export function editMacros() {
  if (document.querySelector('.chromax-macros')) return;
  const box = panel('Macros'), send = new BroadcastChannel('usb_5426_542__mw'), hear = new BroadcastChannel('usb_5426_542__ui');
  box.classList.add('chromax-macros');
  let macros = null, now = null, live = false, last = 0;
  const pick = make('select'), name = make('input', { maxLength: 60, placeholder: 'Nom de la macro' }), steps = make('div', { className: 'steps' });
  pick.setAttribute('aria-label', 'Macro à modifier'); name.setAttribute('aria-label', 'Nom de la macro'); steps.setAttribute('aria-label', 'Étapes de la macro');
  const button = (textContent, onclick, className = '') => make('button', { textContent, onclick, className, type: 'button' });
  const draw = () => {
    pick.replaceChildren(...macros.map(m => make('option', { value: m.guid, textContent: m.name, selected: m === now })));
    name.value = now?.name ?? ''; name.disabled = remove.disabled = !now || live;
    pick.disabled = add.disabled = save.disabled = live; start.disabled = !now; fast.disabled = live || !now?.events.length;
    start.textContent = live ? "Arrêter l'enregistrement" : 'Enregistrer des touches'; start.classList.toggle('live', live);
    steps.replaceChildren(...(now?.events ?? []).map(e => 'ms' in e ? make('span', { className: 'ms', textContent: `${e.ms} ms` }) : make('span', { textContent: `${e.label || e.key.slice(4)} ${e.down ? '↓' : '↑'}` })));
    if (!now?.events.length) steps.textContent = !now ? 'Crée une macro pour commencer.' : live ? 'Tape la suite de touches sur ton clavier.' : "Clique sur « Enregistrer des touches », puis tape la suite à rejouer.";
    steps.scrollTop = steps.scrollHeight;
  };
  const create = () => {
    let n = 1; while (macros.some(m => m.name === `Macro ${n}`)) n++;
    now = { guid: crypto.randomUUID(), name: `Macro ${n}`, events: [] }; macros.push(now); draw();
  };
  const record = on => {
    if (on === live) return;
    live = on; last = 0;
    if (on) now.events = [];
    // The keys write their own letter while a macro is recorded.
    send.postMessage({ chromaxRecording: on });
    draw(); start.blur();
  };
  const add = button('Nouvelle', create), start = button('', () => record(!live)), save = button('Sauvegarder', () => send.postMessage({ chromaxMacros: macros.filter(m => m.events.length) }), 'main');
  const remove = button('Supprimer', () => { macros = macros.filter(m => m !== now); now = macros[0] ?? null; draw(); });
  const fast = button('Accélérer (20 ms)', () => { for (const e of now.events) if ('ms' in e) e.ms = 20; draw(); });
  pick.onchange = () => { now = macros.find(m => m.guid === pick.value); draw(); };
  name.oninput = () => { now.name = name.value; pick.selectedOptions[0].textContent = name.value; };
  const typed = e => {
    if (!live) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const key = keyName(e.code), down = e.type === 'keydown';
    if (!key || e.repeat || now.events.length >= 1000) return;
    // A release without its press: the key was already held when the recording started.
    if (!down && now.events.findLast(x => x.key === key)?.down !== true) return;
    const time = performance.now();
    if (last) now.events.push({ ms: Math.max(1, Math.round(time - last)) });
    last = time;
    now.events.push({ key, down, label: LABELS[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key) });
    draw();
  };
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, typed, true);
  hear.onmessage = ({ data }) => {
    if (!Array.isArray(data?.chromaxMacros) || live) return;
    const guid = now?.guid; macros = data.chromaxMacros; now = macros.find(m => m.guid === guid) ?? macros[0] ?? null;
    if (now) draw(); else create();
  };
  box.addEventListener('cancel', e => { if (live) e.preventDefault(); });
  const blur = () => record(false);
  window.addEventListener('blur', blur);
  box.addEventListener('close', () => {
    record(false);
    window.removeEventListener('blur', blur);
    for (const type of ['keydown', 'keyup']) window.removeEventListener(type, typed, true);
    send.close(); hear.close();
  });
  box.append(make('p', { textContent: "Les macros de l'onglet MACRO de Synapse se modifient là-bas. Elles apparaissent ici, dans la liste de la touche, au bout d'une dizaine de secondes." }), make('div', { className: 'row' }, pick, add, remove), make('div', { className: 'row' }, name), make('div', { className: 'row' }, start, fast), steps,
    make('div', { className: 'row' }, save, button('Fermer', () => box.close())));
  box.showModal();
  send.postMessage({ chromaxMacros: 'list' });
}
const DARK = { 'no-permission': 'macOS attend ton accord pour ces voyants. Ouvre Réglages Système, Confidentialité et sécurité, Surveillance des entrées, puis active « ChromaX LED ».',
  'no-light': "Les voyants de l'Ornata sont introuvables.", failed: 'macOS a refusé la commande des voyants.', missing: 'Le programme « ChromaX LED » manque. Relance l’installation de ChromaX.' };
export function editLights() {
  if (document.querySelector('.chromax-lights')) return;
  const box = panel(WORDS.title), send = new BroadcastChannel('usb_5426_542__mw'), hear = new BroadcastChannel('usb_5426_542__ui');
  box.classList.add('chromax-lights');
  const choice = (label, list) => {
    const select = make('select', { disabled: true }, ...Object.entries(list).map(([value, textContent]) => make('option', { value, textContent })));
    select.setAttribute('aria-label', label);
    return select;
  };
  const line = (mark, label, setting, now) => { const row = make('div', { className: 'light' }, mark, make('b', { textContent: label }), setting, now); box.append(row); return row; };
  const mark = text => { const e = make('span', { className: 'mark', textContent: text }); e.setAttribute('aria-hidden', 'true'); return e; };
  const roles = {}, marks = {}, nows = {};
  for (const [light, label] of Object.entries(LIGHTS)) {
    marks[light] = mark(light); nows[light] = make('span', { className: 'now' });
    const setting = FIXED[light] ? make('span', { className: 'fixed', textContent: ROLES[FIXED[light]] }) : roles[light] = choice(label, ROLES);
    line(marks[light], label, setting, nows[light]);
    if (light === '1') line(mark('A'), 'Verr. Maj', make('span', { className: 'fixed', textContent: 'Géré par macOS' }), '');
  }
  const key = choice('Touche Arrêt défil', SCROLL_KEY), only = make('input', { type: 'checkbox', disabled: true }), whose = make('span', { textContent: 'Seulement pour ce profil' });
  line('', 'Touche Arrêt défil', key, '').classList.add('key');
  const usual = make('button', { type: 'button', textContent: 'Remettre les rôles de départ', disabled: true });
  const all = [...Object.values(roles), key, only, usual], problem = make('p', { className: 'problem', hidden: true });
  let last, dark = true;
  const glow = () => {
    for (const light of Object.keys(LIGHTS)) {
      const on = !dark && !!last?.lit.includes(light);
      marks[light].classList.toggle('on', on); nows[light].textContent = dark || !last ? '' : on ? 'Allumé' : 'Éteint';
    }
  };
  hear.onmessage = ({ data }) => {
    if (!data?.chromaxLights?.roles) return;
    last = data.chromaxLights;
    for (const [light, select] of Object.entries(roles)) select.value = last.roles[light];
    key.value = last.key; only.checked = last.own; whose.textContent = `Seulement pour le profil « ${last.profile.name} »`;
    for (const e of all) e.disabled = false;
    glow();
  };
  const tell = more => send.postMessage({ chromaxLights: { guid: last.profile.guid, own: only.checked, ...more } });
  const save = () => tell({ roles: Object.fromEntries(Object.entries(roles).map(([l, s]) => [l, s.value])), key: key.value });
  for (const select of [...Object.values(roles), key]) select.onchange = save;
  // Unticked: the profile takes the shared roles again, and leaves them as they are.
  only.onchange = () => only.checked ? save() : tell({});
  usual.onclick = () => tell(USUAL);
  const look = async () => {
    const state = await fetch('/state').then(r => r.json()).catch(() => null), why = state?.lights;
    dark = !state || !!why; problem.hidden = !why; problem.textContent = DARK[why] ?? ''; glow();
  };
  const timer = setInterval(look, 2000); look();
  box.addEventListener('close', () => { clearInterval(timer); send.close(); hear.close(); });
  box.append(make('label', { className: 'row' }, only, whose), problem,
    make('div', { className: 'row' }, usual, make('button', { type: 'button', textContent: 'Fermer', onclick: () => box.close() })));
  box.showModal();
  send.postMessage({ chromaxLights: 'list' });
}
