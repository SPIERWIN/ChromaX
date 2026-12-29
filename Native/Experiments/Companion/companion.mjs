// SPDX-License-Identifier: GPL-3.0-or-later
import { revive } from './helper.mjs';
import { RazerTab, PLAIN, TAB } from './razer-tab.mjs';
import { CHANNEL, GROUPS, PAGES, STORE, chosen, health, plugged, search, showcases } from './model.mjs';
document.title = 'ChromaX'; // The Razer window only shows a title that changes after loading.
const $ = id => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo');
let allowed = new URLSearchParams(location.search).get('demo') !== 'voyants'; // Demo only.
const get = path => fetch(path, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
const node = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pair = (tag, strong, span, cls) => { const e = node(tag, '', cls); e.append(node('strong', strong), node('span', span)); return e; };
// A tick when all is well, a question mark when something needs attention or is not known.
const MARKS = { ok: 'ok', wait: 'wait', todo: 'ask', bad: 'ask', unknown: 'ask' };
const mark = state => {
  const [svg, use] = ['svg', 'use'].map(t => document.createElementNS('http://www.w3.org/2000/svg', t));
  svg.setAttribute('class', 'mark'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#mark-' + MARKS[state]);
  svg.append(use); return svg;
};
const within = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(Error('délai dépassé')), ms))]);

async function helperState() {
  if (demo) return { colors: 'ready', mode: 'windows', helper: true, lightsAccess: allowed ? 'granted' : 'denied' };
  try { const r = await get('/state'); return r.ok ? await r.json() : null; } catch { return null; }
}
async function engineDevices() {
  if (demo) return [{ vendorId: 5426, productId: 542, deviceContainerId: 'demo' }];
  try { const list = await within(window.apiElectron.doRzDeviceAction({ action: 'usb.getDevices' }), 8000); return Array.isArray(list) ? list : null; } catch { return null; }
}
// Razer's own pages give their tab icon as embedded data, after loading.
if (!demo) get('/icon.svg').then(r => r.text()).then(svg => { document.querySelector('link[rel~=icon]').href = 'data:image/svg+xml;base64,' + btoa(svg); }).catch(() => {});
get('/version.json').then(r => r.json()).then(v => { $('version').textContent = ' ' + v.version; }).catch(() => {});
const catalog = (await (await get('/catalog.json')).json()).keyboards;
let sample = null; // Demo only: the real choice lives in localStorage, written by the showcase helper.
const stored = () => { try { return demo ? sample : localStorage.getItem(STORE); } catch { return null; } };
let group = 'ported', here = new Set(), current = null;

function showLibrary() {
  $('filters').replaceChildren(...Object.entries(GROUPS).map(([id, g]) => {
    const b = node('button', g.label); b.dataset.group = id; b.setAttribute('aria-pressed', String(id === group));
    b.append(node('b', String(catalog.filter(k => k.group === id).length)));
    return b;
  }));
  $('meaning').textContent = GROUPS[group].meaning;
  const rows = search(catalog, group, $('search').value).map(k => {
    const li = node('li'); li.append(node('div', k.name), ...(here.has(k.id) ? [node('span', 'Branché', 'here')] : []));
    return li;
  });
  $('keyboards').replaceChildren(...(rows.length ? rows : [node('li', 'Aucun clavier de ce nom dans cette liste.')]));
}
function showShowcase() {
  const available = showcases(current), choice = chosen(available, stored());
  for (const input of $('showcase').querySelectorAll('input')) { input.checked = input.value === choice; input.disabled = available.length < 2; }
  $('open').disabled = !choice;
  $('open-note').textContent = !current ? 'Indisponible tant que le Helper ne répond pas.'
    : !choice ? "Les vitrines ne sont pas encore reliées à ChromaX."
    : available.length < 2 ? "La vitrine Portage n'est pas disponible pour l'instant." : '';
}
let shown = '', checking = false, changing = false;
async function check() {
  if (checking) return;
  checking = true;
  const [helper, devices] = await Promise.all([helperState(), engineDevices()]);
  checking = false;
  const list = plugged(devices, catalog), h = health(helper, devices, catalog);
  // Redrawn only when something changed, so that a regular check disturbs neither reading nor the keyboard focus.
  const now = JSON.stringify([h, list, showcases(helper), stored()]);
  current = helper;
  if (!demo && devices) revive(helper);
  if (now === shown) return;
  shown = now;
  $('health-title').textContent = h.title; $('advice').textContent = h.advice;
  $('chain').replaceChildren(...h.chain.map(c => { const li = pair('li', c.name, c.text, c.state); li.prepend(mark(c.state)); return li; }));
  // The panel that sets their role is in the Portage showcase only.
  if (h.roles && chosen(showcases(helper), stored()) === 'windows') { const b = node('button', 'Choisir leur rôle'); b.dataset.roles = ''; $('chain').lastElementChild.append(b); }
  $('guide').hidden = !h.allow; $('setting-note').textContent = '';
  $('plugged').replaceChildren(...(list.length ? list.map(k => pair('li', k.name, k.group ? GROUPS[k.group].row : 'Reconnu par Razer, absent de la liste ChromaX'))
    : [node('li', devices ? 'Aucun appareil Razer branché.' : 'Liste indisponible tant que Synapse ne répond pas.')]));
  const ids = new Set(list.map(k => k.id));
  if (!$('keyboards').childElementCount || ids.size !== here.size || [...ids].some(id => !here.has(id))) { here = ids; showLibrary(); }
  if (!changing) showShowcase();
}
$('demo').hidden = !demo;
$('refresh').addEventListener('click', async e => { e.target.disabled = true; await check(); e.target.disabled = false; });
$('search').addEventListener('input', showLibrary);
$('filters').addEventListener('click', e => {
  const id = e.target.closest('button')?.dataset.group; if (!id) return;
  group = id; showLibrary(); $('filters').querySelector(`[data-group=${id}]`).focus();
});
$('showcase').addEventListener('change', async e => {
  const name = e.target.value;
  if (demo) sample = name;
  else {
    // The showcase helper puts the keys back to normal before it writes the new choice, so wait for it.
    changing = true;
    for (const input of $('showcase').querySelectorAll('input')) input.disabled = true;
    $('open').disabled = true; $('open-note').textContent = 'Changement de vitrine…';
    const channel = new BroadcastChannel(CHANNEL); channel.postMessage({ choose: name });
    for (let end = Date.now() + 20000; Date.now() < end && chosen(showcases(current), stored()) !== name;) await new Promise(r => setTimeout(r, 200));
    channel.close(); changing = false;
  }
  showShowcase();
  if (chosen(showcases(current), stored()) !== name) $('open-note').textContent = "La vitrine n'a pas changé. Réessaie dans quelques secondes.";
});
async function openShowcase(extra = '') {
  if (demo) { $('open-note').textContent = "Dans Synapse, la vitrine s'ouvrirait ici en onglet."; return; }
  $('open').disabled = true;
  // Takes the place of the "403 Forbidden" tab that Synapse opens for the Ornata, when there is one.
  const ornata = (await engineDevices())?.find(d => d.vendorId === 5426 && d.productId === 542);
  const name = ornata?.deviceContainerId ? await new RazerTab(window.apiElectron, ornata).free() : PLAIN;
  window.open(PAGES[chosen(showcases(current), stored())] + '?place=tab' + extra, name, TAB + ',shouldFocus=1');
  $('open').disabled = false;
}
$('open').addEventListener('click', () => openShowcase());
$('chain').addEventListener('click', e => { if ('roles' in e.target.dataset) openShowcase('&panel=lights'); });
$('setting').addEventListener('click', async () => {
  if (demo) { allowed = true; return check(); }
  const opened = await get('/lights/settings').then(r => r.ok, () => false);
  $('setting-note').textContent = opened ? "Réglages Système est ouvert. Si « ChromaX LED » n'est pas dans la liste, attends quelques secondes."
    : 'Ouvre Réglages Système, Confidentialité et sécurité, puis Surveillance des entrées.';
});
await check();
if (!demo) {
  new BroadcastChannel(CHANNEL).postMessage({ companion: 'ready' }); // Tells the first page that this window exists.
  setInterval(check, 5000);
}
