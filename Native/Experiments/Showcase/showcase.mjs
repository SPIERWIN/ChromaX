// SPDX-License-Identifier: GPL-3.0-or-later
import { KEYS, SIZE, SOURCES, TARGETS, keyOf } from './keyboard.mjs';
import { Engine } from './engine.mjs';
import { report, page, state, revive, pause } from './helper.mjs';
const $ = id => document.getElementById(id);
const id = crypto.randomUUID();
const engine = new Engine(window.apiElectron, report);
let device = null, source = null, active = null, busy = false, closed = false;
const say = (message, tone = '') => { $('status').textContent = message; $('status').className = tone; };
const name = usage => keyOf(usage).label;

function draw() {
  const svg = (tag, attributes, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
    return parent.appendChild(node);
  };
  const root = $('keyboard');
  root.setAttribute('viewBox', `-.05 -.05 ${SIZE.width + .1} ${SIZE.height + .1}`);
  for (const key of KEYS) {
    const free = SOURCES.has(key.usage);
    const g = svg('g', { class: free ? 'key free' : 'key', ...(free && { role: 'button', tabindex: 0, 'aria-label': `Touche ${key.label}`, 'data-usage': key.usage }) }, root);
    svg('rect', { x: key.x + .04, y: key.y + .04, width: key.w - .08, height: key.h - .08, rx: .1 }, g);
    svg('text', { x: key.x + key.w / 2, y: key.y + key.h / 2 }, g).textContent = key.label;
    if (!free) continue;
    const pick = () => { if (!busy && !closed) { source = key.usage; refresh(); } };
    g.addEventListener('click', pick);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  }
  for (const key of KEYS) if (TARGETS.has(key.usage)) $('target').add(new Option(key.label, key.usage));
  $('target').value = 5;
}
function refresh() {
  for (const g of document.querySelectorAll('.key.free')) {
    const usage = Number(g.dataset.usage);
    g.classList.toggle('chosen', usage === source);
    g.classList.toggle('changed', active !== null && (usage === active.source || (active.swap && usage === active.target)));
    g.setAttribute('aria-pressed', usage === source);
  }
  const usable = device && !busy && !closed;
  $('choice').textContent = source === null ? 'Clique sur la touche à changer.' : `Touche choisie : ${name(source)}`;
  $('target').disabled = !usable || source === null;
  const swappable = SOURCES.has(Number($('target').value));
  $('swap').disabled = !usable || source === null || !swappable;
  if (!swappable) $('swap').checked = false;
  $('apply').disabled = !usable || source === null || Number($('target').value) === source;
  $('undo').disabled = !usable || !active;
}
async function act(job) {
  busy = true; refresh();
  try { await job(); } catch (e) { say('Erreur inattendue : ' + e.message, 'bad'); } finally { busy = false; refresh(); }
}
const apply = () => act(async () => {
  const target = Number($('target').value), chosen = source, swap = $('swap').checked;
  say('Application en cours…');
  const result = await engine.apply(device, chosen, target, swap);
  if (result.ok) {
    active = { source: chosen, target, swap };
    say(`Changement envoyé : ${name(chosen)} doit écrire ${name(target)}${swap ? `, et ${name(target)} doit écrire ${name(chosen)}` : ''}. Vérifie dans la zone d'essai.`, 'ok');
    $('try').value = ''; $('try').focus();
    return;
  }
  if (result.step !== 'helper') active = null;
  const where = { helper: "Rien n'a changé", keyboard: "Le moteur refuse l'Ornata", mapping: 'Le moteur refuse ce changement' }[result.step];
  say(`${where} (${result.reason}). ${result.undone ? 'Le clavier est dans son état normal.' : 'Quitte Synapse pour remettre le clavier en état.'}`, 'bad');
});
const undo = () => act(async () => {
  const result = await engine.undo(device);
  if (result.ok) { active = null; say('Changement annulé, le clavier est dans son état normal.', 'ok'); }
  else say(`Annulation refusée (${result.reason}). Quitte Synapse pour remettre le clavier en état.`, 'bad');
});
async function heartbeat() {
  for (let lost = 0; ; await pause(1000)) {
    const s = await state();
    revive(s);
    lost = s ? 0 : lost + 1;
    if (!s?.stopping && lost < 5) continue;
    closed = true;
    const result = active ? await engine.undo(device) : { ok: true };
    if (result.ok) active = null;
    refresh();
    say(result.ok ? 'Le Helper est arrêté, le clavier est dans son état normal.' : 'Le Helper est arrêté. Quitte Synapse pour remettre le clavier en état.', result.ok ? '' : 'bad');
    return;
  }
}
async function start() {
  draw(); refresh();
  if (!await page('open', id)) { closed = true; say('La vitrine est déjà ouverte ailleurs, ou le Helper est arrêté.', 'bad'); return; }
  // The landing page undoes the mapping if this page goes away.
  addEventListener('pagehide', () => { page('close', id, { keepalive: true }); });
  $('apply').addEventListener('click', apply);
  $('undo').addEventListener('click', undo);
  $('target').addEventListener('change', refresh);
  heartbeat();
  // The helper window changes showcase, then says where to go.
  const helper = new BroadcastChannel('chromax-542');
  helper.onmessage = async ({ data }) => { if (data?.go) { await page('close', id); location.replace(data.go + '?place=tab'); } };
  $('other').addEventListener('click', () => helper.postMessage({ choose: 'windows' }));
  $('other').hidden = (await state())?.mode !== 'windows';
  const messages = {
    'no-api': 'Page ouverte hors du moteur de Razer : aucun changement possible.',
    'no-keyboard': "Ornata introuvable. Branche-la, elle sera détectée toute seule.",
    'several-keyboards': "Plusieurs Ornata sont branchées. N'en garde qu'une.",
  };
  while (!closed) {
    const found = await engine.keyboard();
    if (found.device) {
      device = found.device;
      const missing = await engine.missingPermissions();
      if (missing.length) say(`Clavier détecté. Autorise d'abord Razer dans Réglages Système, Confidentialité et sécurité : ${missing.join(', ')}.`, 'bad');
      else say('Clavier détecté.', 'ok');
      await report('keyboard-found', missing.length ? 'autorisations manquantes: ' + missing.join(', ') : undefined);
      return refresh();
    }
    say(messages[found.state], 'bad');
    if (found.state === 'no-api') return;
    await pause(2000);
  }
}
start();
