// SPDX-License-Identifier: GPL-2.0-or-later
// Independent exhaustive synthetic fixture regression; no native or hardware access.
import assert from 'node:assert/strict';
import {createFixture,propose,rollbackFixture,validateFixtureResult} from './configurator_contract_fixture.mjs';
const allowed = Array.from({length:0x38-0x04+1},(_,i)=>i+0x04).filter(n=>![0x28,0x29,0x2a,0x2b,0x2c].includes(n));
const binding=(sourceUsage,destinationUsage)=>({layer:'normal',sourceUsage,destinationUsage});
const identity={fixtureOnly:true,vendorId:5426,productId:542,serialPresent:true};
const profiles=[
 {id:'fixture-empty',revision:3,mappings:[]},
 {id:'fixture-populated',revision:3,mappings:[binding(4,22),binding(7,21),binding(23,22)]},
];
let denied=0,accepted=0;
for(const profile of profiles){
 const baseline=structuredClone(profile);
 const f=createFixture(identity,profile);
 for(const from of allowed) for(const to of allowed) {
  const change={profileId:profile.id,revision:profile.revision,mapping:binding(from,to)};
  const noOp=from===to||profile.mappings.some(m=>m.sourceUsage===from&&m.destinationUsage===to);
  if(noOp){assert.throws(()=>propose(f,change),/no-op/);denied++;continue;}
  const draft=propose(f,change);
  assert.deepEqual(draft.snapshot,baseline);
  assert.deepEqual(draft.pending,change.mapping);
  const proof={fixtureOnly:true,profileId:profile.id,revision:profile.revision,sourceUsage:from,destinationUsage:to,observedExpected:true,integratedKeyboardUnchanged:true,rgbUnaffected:true};
  const verified=validateFixtureResult(draft,proof);
  assert.equal(verified.state,'fixture-verified');
  assert.equal(verified.lastFeedback,'synthetic only');
  for(const candidate of [draft,verified,validateFixtureResult(draft,{...proof,fixtureOnly:false})]){
   assert.deepEqual(rollbackFixture(candidate).snapshot,baseline);
   assert.equal(rollbackFixture(candidate).pending,null);
  }
  accepted++;
 }
 assert.deepEqual(f.snapshot,baseline);assert.equal(f.pending,null);assert.deepEqual(profile,baseline);
}
console.log(JSON.stringify({pairs:accepted+denied,accepted,denied,profiles:profiles.length,fixtureOnly:true}));
