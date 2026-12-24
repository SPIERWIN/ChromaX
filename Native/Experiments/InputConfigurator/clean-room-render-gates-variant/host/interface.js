// SPDX-License-Identifier: GPL-2.0-or-later
// Deliberate widget clicks and changes only. No physical key capture.
(() => {
  'use strict';
  const fixture = makeFixture(), host = createHost(fixture);
  const $ = id => document.getElementById(id);
  const keys = new Map(fixture.keys.map(k => [k.id, k]));
  const source = $('source'), destination = $('destination');
  const board = $('keyboard');
  const {width, height} = fixture.canvas;
  board.setAttribute('viewBox', `0 0 ${width * 100} ${height * 100}`);

  function svg(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function drawKey(key, enabled, mapped) {
    const {id, label, secondary, category} = key;
    const x = key.x * 100, y = key.y * 100, w = key.w * 100, h = key.h * 100;
    const selectable = enabled && key.eligible;
    const state = selectable ? 'eligible' : 'locked';
    const group = svg('g', {
      class: `key ${category} ${state}${id === source.value ? ' selected' : ''}${mapped ? ' mapped' : ''}`
    });
    if (key.shape === 'iso-enter') {
      // The lower row ends 0.25 units further right than the upper row.
      group.append(svg('path', {d: `M${x+4} ${y+4} H${x+w-4} V${y+h-4} H${x+29} V${y+96} H${x+4} Z`}));
    } else {
      group.append(svg('rect', {x:x+4, y:y+4, width:w-8, height:h-8, rx:9}));
    }
    function legend(text, cy) {
      group.append(svg('text', {
        x: x + w/2 + (key.shape === 'iso-enter' ? 12.5 : 0), y: cy, 'text-anchor':'middle', 'dominant-baseline':'central',
        'font-size': Math.min(28, (w-12) / (text.length * .65))
      }, text));
    }
    if (secondary) {
      const digit = /^[0-9]$/.test(label);
      legend(digit ? label : secondary, y+30);
      legend(digit ? secondary : label, y+70);
    } else {
      legend(label, y+h/2);
    }
    if (selectable) group.addEventListener('click', () => {
      source.value = id;
      render();
    });
    board.append(group);
  }

  function option(value, label) {
    const node = document.createElement('option');
    node.value = value;
    node.textContent = label;
    return node;
  }

  function render(message = '') {
    const enabled = host.readView().proposalEnabled;
    const draft = enabled ? host.readDraft() : null;
    const proposals = draft?.proposals ?? [];
    const selected = keys.get(source.value);
    const mapped = new Set(proposals.map(p => p.from));
    board.replaceChildren();
    destination.replaceChildren(option('', 'Choisir une touche'));
    for (const key of fixture.keys) {
      drawKey(key, enabled, mapped.has(key.id));
      if (enabled && key.eligible && key !== selected) destination.append(option(key.id, key.label));
    }
    $('selected').textContent = selected ? 'Touche sélectionnée · ' + selected.label : 'Aucune touche sélectionnée';
    destination.disabled = !enabled || !selected || mapped.has(selected.id);
    $('propose').disabled = true;
    $('revision').textContent = draft ? '· révision ' + draft.revision : '· indisponible';
    $('proposal-list').replaceChildren();
    for (const {from, to} of proposals) {
      const item = document.createElement('li');
      item.textContent = keys.get(from).label + ' → ' + keys.get(to).label;
      $('proposal-list').append(item);
    }
    $('empty').hidden = proposals.length > 0;
    $('undo').disabled = $('reset').disabled = !proposals.length;
    $('status').classList.toggle('error', false);
    $('status').textContent = message || (mapped.has(source.value) ? 'Cette source figure déjà dans le brouillon.' : '');
  }

  function changeScenario() {
    const mode = $('fixture-mode').value;
    const config = mode === 'proposal' ? host.fixtureConfiguration()
      : mode === 'no-capability' ? host.fixtureConfiguration('unavailable-fixture') : null;
    const view = host.openVitrine(host.fixtureContext(), config);
    $('capability').textContent = view.proposalEnabled
      ? 'Sélectionnez une lettre ou un chiffre sur le clavier ou dans la liste Source.'
      : view.profileRef ? 'Lecture seule. Ce profil fictif ne permet aucune proposition.'
        : 'Lecture seule. Choisissez « Profil et propositions fictifs » pour essayer une affectation.';
    source.replaceChildren(option('', 'Choisir une touche'));
    source.disabled = !view.proposalEnabled;
    if (view.proposalEnabled) {
      for (const key of fixture.keys) if (key.eligible) source.append(option(key.id, key.label));
    }
    render();
  }

  function action(id, perform, message) {
    $(id).addEventListener('click', () => {
      try {
        perform();
        render(message);
      } catch (error) {
        $('status').classList.toggle('error', true);
        $('status').textContent = error.message;
      }
    });
  }
  $('fixture-mode').addEventListener('change', changeScenario);
  source.addEventListener('change', () => render());
  destination.addEventListener('change', () => {
    $('propose').disabled = destination.disabled || !destination.value;
  });
  action('propose', () => host.propose(source.value, destination.value), 'Proposition ajoutée à la simulation.');
  action('undo', host.undo, 'Dernière proposition annulée.');
  action('reset', host.reset, 'Brouillon effacé.');
  changeScenario();
})();
