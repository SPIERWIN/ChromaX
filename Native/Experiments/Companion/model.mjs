// SPDX-License-Identifier: GPL-3.0-or-later
// What the companion says, computed from plain data so it can be tested without a page.
export const VENDOR = 5426, ORNATA = 542;
export const GROUPS = {
  native: { label: 'Compatibles Mac', row: 'Pris en charge par Razer', meaning: "Razer les prend en charge dans Synapse pour Mac, sans ChromaX." },
  ported: { label: 'Avec ChromaX', row: 'Porté par ChromaX', meaning: "Razer ne les gère pas sur Mac. ChromaX les fait fonctionner." },
  candidate: { label: 'À porter', row: 'Fiche Windows disponible', meaning: "Razer publie leur fiche pour Windows, pas pour Mac. Ils sont candidats à un portage, aucun n'a encore été essayé." },
  unlisted: { label: 'Sans fiche', row: 'Aucune fiche Synapse 4', meaning: "Aucune fiche Synapse 4 trouvée, même pour Windows. Un portage partirait de zéro." },
};
// The engine lists every USB interface; a keyboard is one container.
export function plugged(devices, catalog) {
  const known = new Map(catalog.map(k => [k.id, k])), found = new Map();
  for (const d of Array.isArray(devices) ? devices : []) {
    if (d?.vendorId !== VENDOR || !Number.isInteger(d.productId)) continue;
    const entry = known.get(d.productId);
    found.set(`${d.productId}/${d.deviceContainerId ?? ''}`, { id: d.productId, name: entry?.name ?? `Appareil Razer ${d.productId}`, group: entry?.group ?? null });
  }
  return [...found.values()];
}
// devices is null when the page cannot ask the Razer engine; helper is null when it does not answer.
// Names of the two kinds of lights, kept here because they are easily confused.
export const NAMES = { colors: 'LED Chroma', lights: "Voyants d'état" };
// The lights at the top of the keyboard. access: what macOS answers for « ChromaX LED »; problem: why the last command failed.
function lights({ lightsAccess: access, lights: problem }) {
  if (access === 'missing' || problem === 'missing') return ['bad', 'Programme absent'];
  if (access === 'denied' || access === 'unknown' || problem === 'no-permission') return ['todo', 'À autoriser dans macOS'];
  if (problem === 'busy') return ['wait', 'En attente de macOS'];
  if (problem) return ['bad', problem === 'no-light' ? 'Introuvables' : 'Commande refusée'];
  return access === 'granted' ? ['ok', 'Autorisés'] : ['unknown', 'Non vérifiés'];
}
export function health(helper, devices, catalog) {
  const engine = devices !== null, ornata = engine && plugged(devices, catalog).some(k => k.id === ORNATA);
  const colors = { ready: ['ok', 'Actives'], starting: ['wait', 'Démarrage en cours'], paused: ['unknown', 'En pause pendant cet essai'], failed: ['bad', 'Démarrage échoué'] }[helper?.colors] ?? ['unknown', 'Non vérifiées'];
  const chain = [
    ['Moteur Razer', ...(engine ? ['ok', 'Connecté'] : ['bad', 'Injoignable'])],
    ['Helper ChromaX', ...(!helper ? ['bad', 'Ne répond pas'] : helper.helper ? ['ok', 'En service'] : ['wait', 'Redémarrage en cours'])],
    ['Ornata Chroma', ...(!engine ? ['unknown', 'Non vérifiée'] : ornata ? ['ok', 'Reconnue'] : ['bad', 'Non trouvée'])],
    [NAMES.colors, ...colors],
    // Absent from helpers that do not drive them.
    ...(helper && 'lightsAccess' in helper ? [[NAMES.lights, ...lights(helper)]] : []),
  ].map(([name, state, text]) => ({ name, state, text }));
  let title = 'Ton Ornata est connectée', advice = '';
  if (!engine) [title, advice] = ['Synapse ne répond pas', 'Quitte complètement Razer, puis ouvre Synapse en premier.'];
  else if (!helper) [title, advice] = ["Le Helper ChromaX ne répond pas", 'Relance le Helper, puis vérifie à nouveau.'];
  else if (!helper.helper) [title, advice] = ['Connexion en cours', 'Le Helper ChromaX rouvre sa liaison avec le clavier.'];
  else if (!ornata) [title, advice] = ["L'Ornata n'est pas détectée", 'Vérifie son câble USB, puis vérifie à nouveau.'];
  else if (helper.colors === 'failed') [title, advice] = ["Les LED Chroma n'ont pas démarré", 'Quitte complètement Razer, puis ouvre Synapse en premier.'];
  else if (helper.colors === 'starting') [title, advice] = ['Connexion en cours', 'Le démarrage peut prendre une minute.'];
  else if (helper.colors !== 'ready') advice = "L'état des LED Chroma n'est pas connu pour l'instant.";
  const last = chain.at(-1), allow = last.state === 'todo' && chain.slice(0, -1).every(c => c.state === 'ok');
  if (!advice && allow) advice = 'Tout fonctionne, sauf les voyants Ver. Num, S, M et G : macOS attend ton accord.';
  else if (!advice && last.name === NAMES.lights && last.text === 'Programme absent') advice = "Relance l'installation de ChromaX pour retrouver les voyants Ver. Num, S, M et G.";
  return { title, advice, chain, allow, roles: last.name === NAMES.lights && last.state === 'ok' };
}
// Names, addresses and storage key belong to the showcase helper (Native/Experiments/Showcase).
export const STORE = 'chromax-542-showcase', CHANNEL = 'chromax-542';
export const PAGES = { windows: '/synapse/products/542/ui/', simple: '/showcase.html' };
export const showcases = helper => ({ windows: ['windows', 'simple'], simple: ['simple'] })[helper?.mode] ?? [];
export const chosen = (available, stored) => available.includes('windows') && stored !== 'simple' ? 'windows' : available.length ? 'simple' : null;
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const search = (catalog, group, text) => catalog.filter(k => k.group === group && plain(k.name).includes(plain(text.trim())));
