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
  const quiet = async () => undefined;
  window.chromaxElectron = new Proxy({}, {
    get: (_, name) => name === 'then' ? undefined : name === 'response' ? () => () => {} : name === 'doElectronAction' ? async a => answer(a)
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

  addEventListener('DOMContentLoaded', () => {
    const box = document.createElement('div'); box.id = 'chromax-notice'; box.setAttribute('role', 'status'); document.body.append(box);
    let timer;
    const show = (text, good, stay) => { box.textContent = text; box.className = good ? 'good' : 'bad'; clearTimeout(timer); if (!stay) timer = setTimeout(() => { box.className = ''; }, 6000); };
    new BroadcastChannel('usb_5426_542__ui').addEventListener('message', ({ data }) => { if (data?.chromax) show(data.chromax.text, data.chromax.good); });
    const helper = new BroadcastChannel('chromax-542');
    helper.onmessage = async ({ data }) => { if (data?.go) { await tell('close'); location.replace(data.go + '?place=tab'); } };
    const other = document.createElement('button'); other.id = 'chromax-other'; other.textContent = 'Passer à la vitrine ChromaX';
    other.addEventListener('click', () => helper.postMessage({ choose: 'simple' }));
    document.body.append(other);
    let lost = 0;
    const watch = setInterval(async () => {
      const state = await fetch('/state').then(r => r.json()).catch(() => null);
      lost = state && !state.stopping ? 0 : lost + 1;
      if (lost >= 3) { clearInterval(watch); show('Le Helper ChromaX est arrêté. Les touches ne peuvent plus être changées ici.', false, true); }
    }, 1500);
  });
})();
