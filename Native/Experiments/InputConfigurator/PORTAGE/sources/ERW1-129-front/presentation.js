// SPDX-License-Identifier: GPL-3.0-or-later
// Controls outside the product view remain usable while the backend is cold.
const states = {
  native: ['Référence Mac', 'Configurateur natif indisponible', 'La référence de catalogue ne donne pas accès à un configurateur Synapse. Choisissez la fixture pour explorer les profils locaux.'],
  absent: ['Aucune fixture', 'Aucun clavier dans le banc', 'Aucun modèle à sélectionner dans ce contexte.'],
  waiting: ['En attente', 'En attente du configurateur', 'Le nom du clavier peut être connu avant que son configurateur soit disponible.'],
  profile: ['Profil en attente', 'Profil local indisponible', 'Le moteur n’a pas confirmé le profil à afficher.'],
  capabilities: ['Capacités en attente', 'Capacités locales non confirmées', 'Les capacités nécessaires au configurateur ne sont pas confirmées.'],
  ready: ['Disponible', 'Personnalisation locale disponible', 'Le moteur ChromaX a ouvert le profil fictif. Les modifications restent dans ce banc.'],
  error: ['Erreur', 'État du configurateur non vérifié', 'La réponse du banc ne permet pas d’afficher les touches.'],
  timeout: ['Délai dépassé', 'Le banc n’a pas répondu à temps', 'Rouvrez la vitrine pour demander un nouvel état.'],
  version: ['Version incompatible', 'Version du banc non reconnue', 'Le configurateur demande une version compatible du banc ChromaX.'],
  disconnected: ['Déconnecté', 'Connexion au banc interrompue', 'Fermez et rouvrez la vitrine pour retrouver la fixture.'],
};

function paintState(state, view) {
  const ready = state === 'ready', item = view?.common?.state?.snapshot?.items?.[0];
  if (!ready) {
    $('workspace').hidden = $('product-tabs').hidden = $('editor').hidden = $('canvas-block').hidden = true;
    $('canvas').replaceChildren();
    $('active-profile').textContent = '';
    $('diagnostic').hidden = $('initialize').hidden = true;
  }
  const [badge,title,detail] = states[state];
  $('status-panel').dataset.state = state;
  $('badge').textContent = badge;
  $('title').textContent = title;
  $('detail').textContent = detail;
  $('fixture-name').textContent = !broken && state !== 'native' && typeof item?.label === 'string' && item.label.trim()
    ? item.label : 'Aucun nom de fixture confirmé';
  $('scope-caps').textContent = ready ? 'Capacités matérielles non confirmées · intentions locales uniquement'
                                     : 'Capacités matérielles non confirmées';
}

function render() {
  const state = availability(startup, cached), ready = state === 'ready';
  const common = cached?.common, snapshot = common?.state?.snapshot, item = snapshot?.items?.[0];
  if (ready) {
    renderConfigurator();
    $('product-tabs').hidden = false;
  } else {
    const bind = (id, enabled, type, fields = {}) => {
      const button = $(id);
      button.disabled = !enabled || broken;
      button.onclick = button.disabled ? null : () => dispatch({type, expectedViewRevision:cached.viewRevision, ...fields});
    };
    bind('select', state === 'waiting' && common?.canSelect && item, 'select', {deviceRef:item?.deviceRef});
    bind('deselect', !!common?.state?.selected, 'deselect');
    bind('refresh', !!snapshot, 'refresh-local');
    bind('initialize', state === 'waiting' && cached?.canInitialize, 'domain.initialize');
    $('native').setAttribute('aria-pressed', String(state === 'native'));
    $('community').setAttribute('aria-pressed', String(snapshot?.route === ROUTES.COMMUNITY));
    $('select').textContent = state === 'native' ? 'Sélection native indisponible' : 'Sélectionner la fixture';
    $('contract-state').textContent = state === 'native' ? 'NATIVE_ADAPTER_UNAVAILABLE' : '';
    $('selected').textContent = '';
  }
  paintState(state, cached);
  $('initialize').hidden = !(state === 'waiting' && cached?.canInitialize);
  $('diagnostic').hidden = !ready;
  $('native').disabled = $('community').disabled = broken;
  $('open-local').disabled = broken || !cached || !['native','waiting','ready'].includes(state);
}
