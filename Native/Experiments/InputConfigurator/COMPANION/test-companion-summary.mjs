// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {companionSummary} from './companion-summary.mjs';
const expected = {
  ready:'fixture-editing',native:'native-route-unavailable',waiting:'fixture-waiting',
  absent:'fixture-absent',capabilities:'fixture-capabilities-unavailable',
  profile:'fixture-profile-unavailable',timeout:'fixture-timeout',
  disconnected:'fixture-disconnected',version:'fixture-incompatible',error:'fixture-unavailable'
};
for(const [input,state] of Object.entries(expected)) test('lane separation: '+input,()=>{
  const rows=companionSummary(input);
  assert.deepEqual(rows.map(r=>r.lane),['studio','key-observation','assignment','synapse-native']);
  assert.equal(rows[0].status,'current-not-observed');
  assert.equal(rows[0].evidence,'historical-verified-reference-mac');
  assert.equal(rows[1].status,'not-connected');
  assert.equal(rows[2].status,state);
  assert.equal(rows[2].evidence,'fixture-only');
  assert.equal(rows[3].status,'not-attested');
  assert.ok(Object.isFrozen(rows));
  assert.ok(rows.every(Object.isFrozen));
});
for(const input of [null,undefined,false,{},'__proto__','constructor','toString','READY','real','native-ready']) {
  test('unrecognized state fails closed: '+String(input),()=>{
    assert.equal(companionSummary(input)[2].status,'fixture-unavailable');
  });
}
