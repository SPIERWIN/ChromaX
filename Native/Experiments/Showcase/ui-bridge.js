// SPDX-License-Identifier: GPL-3.0-or-later
// Runs before the official page. That page only sees this harmless stand-in, never the real Razer engine.
(() => {
  const answer = ({ action = '' } = {}) => {
    if (/^(getInstalled|keyboardLayout)/i.test(action)) return '';
    if (/^get\w+StorageItem$/.test(action)) return '[]';
    if (/^get\w+StorageKeys$/.test(action)) return [];
    // The page hides itself unless its own tab has the focus.
    if (action === 'getFocusTab') return window.name;
    if (action === 'getWindowStatus') return { isVisible: true, isMinimized: false };
    return action === 'getNetworkStatus' || action.startsWith('register') || action.startsWith('set');
  };
  // The RGB helper keeps its own profile under this name, on the same address. The page must neither show it nor touch it.
  const HIDDEN = 'synapse_542', storage = Storage.prototype, { getItem, setItem, removeItem } = storage;
  storage.getItem = function (key) { return key === HIDDEN ? null : getItem.call(this, key); };
  storage.setItem = function (key, value) { if (key !== HIDDEN) setItem.call(this, key, value); };
  storage.removeItem = function (key) { if (key !== HIDDEN) removeItem.call(this, key); };
  storage.clear = () => {};
  addEventListener('storage', e => { if (e.key === HIDDEN) e.stopImmediatePropagation(); }, true);
  // The page asks Windows for a program: replaced by a panel of ours. Its macro window is the MACRO tab of Synapse, or our own editor when that tab does not open.
  const panels = () => import('/panels.mjs');
  const { open } = window;
  let notice = () => {};
  const macroTab = async () => {
    const found = await import('/macro-tab.mjs').then(m => m.openMacroTab(window.apiElectron, open.bind(window))).catch(() => false);
    if (found) return notice("Crée ta macro dans l'onglet MACRO, puis reviens ici : elle arrive dans la liste au bout d'une dizaine de secondes.", true);
    notice("L'onglet MACRO de Synapse ne s'est pas ouvert. Voici l'éditeur ChromaX.", false);
    (await panels()).editMacros();
  };
  window.open = (url, ...rest) => /^\/synapse\/macro\//.test(url) ? (macroTab(), null) : open.call(window, url, ...rest);
  const quiet = async () => undefined;
  window.chromaxElectron = new Proxy({}, {
    get: (_, name) => name === 'then' ? undefined : name === 'response' ? () => () => {} : name === 'doElectronAction' ? async a => a?.action === 'showFileOpenDialog' ? { filePaths: await (await panels()).pickApp() } : answer(a)
      : name === 'doRzDeviceAction' ? async () => [] : typeof name === 'string' ? quiet : undefined,
  });
  localStorage.setItem('currentLanguage', 'fr');
  // A warning about the Windows login screen, meaningless here, would cover the page after each change.
  localStorage.setItem('windowsLoginWarningHide', 'true');
  // The page reads the character typed; the engine needs the physical position, which differs on AZERTY.
  const position = { Semicolon: 186, Equal: 187, Comma: 188, Minus: 189, Period: 190, Slash: 191, Backquote: 192, BracketLeft: 219, Backslash: 220, BracketRight: 221, Quote: 222 };
  const physical = code => /^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : /^Digit\d$/.test(code) ? code.charCodeAt(5) : position[code];
  for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
    const code = physical(e.code);
    if (code) Object.defineProperty(e, 'keyCode', { value: code });
  }, true);

  const id = crypto.randomUUID(), tell = (action, more) => fetch(`/page/${action}?id=${id}`, more).catch(() => {});
  tell('open');
  addEventListener('pagehide', () => tell('close', { keepalive: true }));

  // While the page waits for a key, every key writes its own letter again. Otherwise B and N could not be swapped.
  const middleware = new BroadcastChannel('usb_5426_542__mw');
  let recording = false, end;
  const record = on => { clearTimeout(end); if (on !== recording) { recording = on; middleware.postMessage({ chromaxRecording: on }); } };
  addEventListener('pointerdown', e => record(!!e.target.closest?.('.keyboard_listen,.key-record-item')), true);
  addEventListener('keyup', () => { clearTimeout(end); if (recording) end = setTimeout(() => record(false), 800); }, true);
  addEventListener('blur', () => record(false));
  addEventListener('pagehide', () => record(false));

  addEventListener('DOMContentLoaded', () => {
    const box = document.createElement('div'); box.id = 'chromax-notice'; box.setAttribute('role', 'status'); document.body.append(box);
    let timer;
    const show = (text, good, stay) => { box.textContent = text; box.className = good ? 'good' : 'bad'; clearTimeout(timer); if (!stay) timer = setTimeout(() => { box.className = ''; }, 6000); };
    notice = show;
    let ours = false; // Macros made with the ChromaX editor.
    new BroadcastChannel('usb_5426_542__ui').addEventListener('message', ({ data }) => {
      if (data?.chromax) show(data.chromax.text, data.chromax.good);
      if (typeof data?.chromaxOwnMacros === 'boolean') { ours = data.chromaxOwnMacros; rename(); }
    });
    const helper = new BroadcastChannel('chromax-542');
    helper.onmessage = async ({ data }) => { if (data?.panel === 'lights') return void card.then(c => c.show());
      if (data?.go) { await tell('close'); location.replace(data.go + '?place=tab'); } };
    const other = document.createElement('button'); other.textContent = 'Passer à la vitrine ChromaX';
    other.addEventListener('click', () => helper.postMessage({ choose: 'simple' }));
    // The frame of the lights at the top of the keyboard.
    let lights;
    const card = import('/lights-card.mjs').then(c => { lights = c; c.place(); return c; });
    if (new URLSearchParams(location.search).get('panel') === 'lights') card.then(c => c.show()); // Asked by ChromaX.
    const tools = document.createElement('div'); tools.id = 'chromax-tools'; tools.append(other); document.body.append(tools);
    // What has another name on a Mac, and what does not exist there (null: hidden).
    const names = {
      'RACCOURCIS WINDOWS': 'RACCOURCIS MAC', 'Désactiver la touche Windows': 'Désactiver la touche Cmd', 'Désactiver Alt + Tab': 'Désactiver Cmd + Tab', 'Désactiver Alt + F4': 'Désactiver Cmd + Q',
      'Lancer le bloc-notes': 'Lancer TextEdit', 'Lancer l’outil Capture d’écran': "Capture d'écran", 'Lancer le gestionnaire des tâches': "Lancer le Moniteur d'activité", 'Ouvrir le menu Paramètres de l’utilitaire système': 'Ouvrir les Réglages Système',
      'Ouvrez l’Explorateur de fichiers': 'Ouvrir le Finder', 'Zoom Avant Windows': 'Zoom avant', 'Zoom Arrière Windows': 'Zoom arrière', 'Appliquer en jeu uniquement': null, 'Programme': 'Application', 'Lancer MSPaint': null, 'Lancez Windows Copilot.': null,
      'Lancer le répertoire de l’utilisateur': null, 'Changer d’application': null, 'Ce PC': null, 'Augmenter la luminosité de l’écran': null, 'Diminuer la luminosité de l’écran': null, 'Zoom Avant Office': null, 'Zoom Arrière Office': null,
    };
    // The macros already made with our editor stay within reach, under Razer's link.
    const ownMacros = text => {
      const list = text.closest('[style*="underline"]')?.parentElement, link = list?.querySelector('.chromax-own-macros');
      if (!list || !!link === ours) return;
      if (link) return link.remove();
      const button = document.createElement('button'); button.type = 'button'; button.className = 'chromax-own-macros'; button.textContent = 'Modifier les macros ChromaX';
      button.addEventListener('click', () => panels().then(p => p.editMacros()));
      list.append(button);
    };
    const rename = () => {
      for (const area of document.querySelectorAll('.body-widgets,.keymap-component')) {
        const walk = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        for (let n; (n = walk.nextNode());) {
          const name = n.data.trim();
          if (name === 'Configurer les macros') ownMacros(n.parentElement);
          if (!Object.hasOwn(names, name)) continue;
          if (names[name]) n.data = names[name];
          else n.parentElement.closest('.check-item,.radio-item,.option')?.classList.add('chromax-off');
        }
      }
    };
    let planned;
    new MutationObserver(() => { planned ??= requestAnimationFrame(() => { planned = undefined; rename(); lights?.place(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    // Synapse only shows the icon of a tab when the page holds it, as Razer's own Mac pages do.
    const icon = document.querySelector('link[rel~="icon"]');
    if (icon) fetch(icon.href).then(r => r.ok ? r.blob() : Promise.reject()).then(blob => {
      const reader = new FileReader(); reader.onload = () => { icon.href = reader.result; }; reader.readAsDataURL(blob);
    }).catch(() => {});
    let lost = 0;
    const watch = setInterval(async () => {
      if (document.title !== 'Ornata Chroma') document.title = 'Ornata Chroma';
      const state = await fetch('/state').then(r => r.json()).catch(() => null);
      import('/helper.mjs').then(h => h.revive(state));
      lost = state && !state.stopping ? 0 : lost + 1;
      if (lost >= 3) { clearInterval(watch); show('Le Helper ChromaX est arrêté. Les touches ne peuvent plus être changées ici.', false, true); }
    }, 1500);
  });
})();
