// SPDX-License-Identifier: GPL-3.0-or-later
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const helper = fileURLToPath(new URL('./repository.py', import.meta.url));

function call(command, args) {
  // Node permission mode injects NODE_OPTIONS even into an explicit env.
  // Clear that Node-only variable before Python; keep Node's own permissions.
  const child = spawnSync('/usr/bin/env', ['-i',
    'PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
    'LC_ALL=C', 'PYTHONDONTWRITEBYTECODE=1', 'python3', '-I', '-B', helper, command], {
    input: JSON.stringify(args), encoding: 'utf8', maxBuffer: 2 * 1024 * 1024,
    env: {PATH:'/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin', LC_ALL:'C', PYTHONDONTWRITEBYTECODE:'1'},
  });
  if (child.status !== 0 || child.error) throw Error('fixture-helper-unavailable');
  const reply = JSON.parse(child.stdout);
  if (reply.error) throw Error('fixture-' + reply.error);
  return reply.value;
}

// Conserver le reçu {expected, target} AVANT publish ; aucun rejeu automatique.
// Le témoin accompagne l'intention de l'appelant depuis sa lecture initiale.
export function openFixture(root) {
  return Object.freeze({
    create: () => call('create', {root}),
    read: () => call('read', {root}),
    prepare: (expected, document) => call('prepare', {expected, document}),
    publish({expected, target, document}) {
      try { return call('publish', {root, expected, target, document}); }
      catch { return 'reconcile'; } // une réponse manquante ne prouve pas un échec
    },
    reconcile({expected, target}) {
      try { return call('reconcile', {root, expected, target}); }
      catch { return 'unknown'; }
    },
  });
}
