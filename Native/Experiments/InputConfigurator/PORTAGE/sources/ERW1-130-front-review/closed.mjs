// SPDX-License-Identifier: GPL-3.0-or-later
// Tests de la page uniquement. Le double du pont substitue CLOSED à une
// vraie réponse du runner. Cela ne qualifie pas la fermeture AppKit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dom, script, session, until } from './harness.mjs';

for (const phase of ['view', 'domain.initialize']) {
  test('CLOSED à la remise de ' + phase, async t => {
    const runner = session(t), calls = [];
    let answer;
    const deliver = Promise.withResolvers();
    const page = dom(script('Harness.html'), async raw => {
      const req = JSON.parse(raw);
      const op = req.action?.type ?? req.operation;
      calls.push(op);
      runner.setSerial(req.id);
      const response = await runner.raw(raw);
      if (op !== phase) return response;
      answer = JSON.parse(response);
      await deliver.promise;
      throw Error('CLOSED');
    });
    const controls = ['native', 'community', 'open-local', 'refresh', 'initialize'];
    controls.forEach(id => page.get(id));
    if (phase === 'domain.initialize') {
      await until(() => page.read('!busy && cached !== null'));
      page.get('open-local').click();
    }
    await until(() => answer !== undefined);
    assert.equal(answer.ok, true);
    assert.equal(answer.id, phase === 'view' ? 1 : 4);
    assert.equal(answer.startup.reason, phase === 'view' ? 'NATIVE_ADAPTER_UNAVAILABLE' : 'LOCAL_FIXTURE_AVAILABLE');
    assert.equal(page.read('busy'), true);
    deliver.resolve();
    await until(() => page.read('!busy && broken'));
    assert.equal(page.get('status-panel').dataset.state, 'disconnected');
    assert.equal(page.read('cached'), null);
    assert.equal(page.get('canvas').children.length, 0);
    assert.equal(page.get('editor').hidden, true);
    for (const id of controls) assert.equal(page.get(id).disabled, true, id);
    assert.deepEqual(calls, phase === 'view' ? ['view'] : ['view', 'route', 'select', 'domain.initialize']);
    await runner.close();
  });
}
