// SPDX-License-Identifier: GPL-3.0-or-later
// Optional presentation adapter. Does not touch existing controls or authority.
import {companionSummary} from './companion-summary.mjs';
const LABELS=Object.freeze({
  studio:'Chroma Studio — éclairage',
  'key-observation':'Observation des touches',
  assignment:'Configuration des touches ChromaX',
  'synapse-native':'Intégration Synapse',
});
const DETAILS=Object.freeze({
  'current-not-observed':'Éclairage validé historiquement sur un Mac de référence ; état courant non observé.',
  'not-connected':'Frappes physiques non raccordées ; uniquement une future séance de diagnostic explicite.',
  'fixture-editing':'Profil fictif disponible ; intentions locales seulement, aucune affectation physique.',
  'native-route-unavailable':'Configurateur natif indisponible dans le banc ; choisir la fixture.',
  'fixture-waiting':'En attente du banc fictif.',
  'fixture-absent':'Aucune fixture dans ce contexte.',
  'fixture-capabilities-unavailable':'Capacités du banc non confirmées.',
  'fixture-profile-unavailable':'Profil fictif indisponible.',
  'fixture-timeout':'Délai du banc dépassé.',
  'fixture-disconnected':'Connexion au banc interrompue.',
  'fixture-incompatible':'Version du banc incompatible.',
  'fixture-unavailable':'État du banc non vérifié.',
  'not-attested':'Vitrine admise par Synapse et réponse réelle App Engine non attestées.',
});
export function paintCompanionOverview(container, verifiedAvailability) {
  if (!container || !container.ownerDocument ||
      typeof container.ownerDocument.createElement !== 'function' ||
      typeof container.replaceChildren !== 'function') return false;
  const doc=container.ownerDocument;
  const rows=companionSummary(verifiedAvailability);
  const list=doc.createElement('dl');
  for (const row of rows) {
    const title=doc.createElement('dt'), detail=doc.createElement('dd');
    title.textContent=LABELS[row.lane];
    detail.textContent=DETAILS[row.status];
    list.append(title,detail);
  }
  container.replaceChildren(list);
  return true;
}
