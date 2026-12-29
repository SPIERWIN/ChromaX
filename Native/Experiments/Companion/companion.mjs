// SPDX-License-Identifier: GPL-3.0-or-later
import { GROUPS, health, plugged, search } from './model.mjs';
const $ = id => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo');
const get = path => fetch(path, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
const node = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pair = (tag, strong, span, cls) => { const e = node(tag, '', cls); e.append(node('strong', strong), node('span', span)); return e; };
const within = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(Error('délai dépassé')), ms))]);

async function helperState() {
  if (demo) return { colors: 'ready', choice: 'portage', showcases: ['portage', 'maison'] };
  try { const r = await get('/state'); return r.ok ? await r.json() : null; } catch { return null; }
}
async function engineDevices() {
  if (demo) return [{ vendorId: 5426, productId: 542, deviceContainerId: 'demo' }];
  try { const list = await within(window.apiElectron.doRzDeviceAction({ action: 'usb.getDevices' }), 8000); return Array.isArray(list) ? list : null; } catch { return null; }
}
const catalog = (await (await get('/catalog.json')).json()).keyboards;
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
  const available = current?.showcases ?? [], choice = current?.choice;
  for (const input of $('showcase').querySelectorAll('input')) { input.checked = input.value === choice; input.disabled = !current; }
  $('open').disabled = !available.includes(choice);
  $('open-note').textContent = !current ? 'Le choix revient quand le Helper répond.'
    : available.includes(choice) ? '' : "Choix gardé. Cette vitrine n'est pas encore reliée à ChromaX.";
}
async function check() {
  $('refresh').disabled = true;
  const [helper, devices] = await Promise.all([helperState(), engineDevices()]);
  if (demo && current && helper) helper.choice = current.choice;
  current = helper;
  const h = health(helper, devices, catalog), list = plugged(devices, catalog);
  $('health-title').textContent = h.title; $('advice').textContent = h.advice;
  $('chain').replaceChildren(...h.chain.map(c => pair('li', c.name, c.text, c.state)));
  here = new Set(list.map(k => k.id));
  $('plugged').replaceChildren(...(list.length ? list.map(k => pair('li', k.name, k.group ? GROUPS[k.group].row : 'Reconnu par Razer, absent de la liste ChromaX'))
    : [node('li', devices ? 'Aucun appareil Razer branché.' : 'Liste indisponible tant que Synapse ne répond pas.')]));
  showShowcase(); showLibrary();
  $('refresh').disabled = false;
}
$('demo').hidden = !demo;
$('refresh').addEventListener('click', check);
$('search').addEventListener('input', showLibrary);
$('filters').addEventListener('click', e => {
  const id = e.target.closest('button')?.dataset.group; if (!id) return;
  group = id; showLibrary(); $('filters').querySelector(`[data-group=${id}]`).focus();
});
$('showcase').addEventListener('change', async e => {
  const choice = e.target.value;
  let saved = demo;
  if (!demo) try { saved = (await get('/choice/' + choice)).ok; } catch {}
  if (saved) current = { ...current, choice };
  showShowcase();
  if (!saved) $('open-note').textContent = "Le choix n'a pas été enregistré : le Helper ne répond pas.";
});
$('open').addEventListener('click', () => {
  if (demo) { $('open-note').textContent = "Dans Synapse, la vitrine s'ouvrirait ici en onglet."; return; }
  // Same options as the tab confirmed in Synapse on 2026-12-29 (Wiki/14).
  window.open(`/showcase/${current.choice}`, 'chromax_ornata_542', 'attachToWindow=synapse,policy=3,tab_visible=1,shouldFocus=1');
});
await check();
