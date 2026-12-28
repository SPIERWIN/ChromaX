// SPDX-License-Identifier: GPL-3.0-or-later
const get = (path, extra = {}) => fetch(path, { credentials: 'omit', cache: 'no-store', redirect: 'error', ...extra });
export const report = async (name, detail) => {
  const query = detail ? '?detail=' + encodeURIComponent(String(detail).slice(0, 120)) : '';
  try { return (await get('/status/' + name + query)).ok; } catch { return false; }
};
export const page = async (action, id, extra) => {
  try { return (await get(`/page/${action}?id=${id}`, extra)).ok; } catch { return false; }
};
// null when the helper is gone.
export const state = async () => { try { const r = await get('/state'); return r.ok ? await r.json() : null; } catch { return null; } };
export const pause = ms => new Promise(r => setTimeout(r, ms));
