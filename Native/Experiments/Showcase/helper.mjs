// SPDX-License-Identifier: GPL-3.0-or-later
const get = (path, extra = {}) => fetch(path, { credentials: 'omit', cache: 'no-store', redirect: 'error', ...extra });
export const report = async (name, detail) => {
  const query = detail ? '?detail=' + encodeURIComponent(String(detail).slice(0, 120)) : '';
  try { return (await get('/status/' + name + query)).ok; } catch { return false; }
};
export const page = async (action, id, extra) => {
  try { return (await get(`/page/${action}?id=${id}`, extra)).ok; } catch { return false; }
};
// The lights at the top of the keyboard that must be on or blink, among 1, S, M and G. The others go off.
export const shine = async (on, blink = []) => { try { return (await get('/lights?on=' + on.join('') + (blink.length ? '&blink=' + blink.join('') : ''))).ok; } catch { return false; } };
// null when the helper is gone.
export const state = async () => { try { const r = await get('/state'); return r.ok ? await r.json() : null; } catch { return null; } };
// Answers at the next change, or after 15 s. Unlike timers, this is not slowed down in a hidden window.
export const change = async () => { try { const r = await get('/state/next'); return r.ok ? await r.json() : null; } catch { return null; } };
// The macros made in Razer's own MACRO tab, and when Razer last sent them. null when unknown.
export const razerMacros = async () => {
  try { const r = await get('/razer-macros'), found = r.ok ? await r.json() : null; return found?.stamp && Array.isArray(found.macros) ? found : null; } catch { return null; }
};
// Razer destroys a hidden window after two minutes, unless its name ends with _mw and it asks to stay.
const SERVICE = 'policy=7,tab_visible=0,browser_visible=0,canHibernate=0';
export const openHelper = (extra = '') => window.open(location.origin + '/helper' + extra, 'chromax_542_mw', SERVICE);
// Called by the showcase: reopens the helper window if it is gone.
let asked = 0;
export const revive = s => {
  if (!s || s.stopping || s.helper || Date.now() - asked < 30000) return false;
  asked = Date.now(); openHelper('?attach'); return true;
};
export const pause = ms => new Promise(r => setTimeout(r, ms));
