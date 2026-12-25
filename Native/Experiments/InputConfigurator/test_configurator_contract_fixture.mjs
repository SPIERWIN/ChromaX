// SPDX-License-Identifier: GPL-2.0-or-later
import assert from 'node:assert/strict';
import {createFixture,propose,validateFixtureResult,rollbackFixture} from './configurator_contract_fixture.mjs';
const identity={fixtureOnly:true,vendorId:5426,productId:542,serialPresent:true};
const profile={id:'fixture-profile',revision:0,mappings:[]};
const initial=createFixture(identity,profile);
assert.equal(initial.state,'snapshot-loaded');
assert.deepEqual(initial.snapshot,profile);
const change={profileId:profile.id,revision:0,mapping:{layer:'normal',sourceUsage:0x1e,destinationUsage:0x1f}};
const pending=propose(initial,change);
assert.equal(pending.state,'change-proposed');
assert.deepEqual(pending.snapshot,profile);
const feedback={fixtureOnly:true,profileId:profile.id,revision:0,sourceUsage:0x1e,destinationUsage:0x1f,observedExpected:true,integratedKeyboardUnchanged:true,rgbUnaffected:true};
const outcome=validateFixtureResult(pending,feedback);
assert.equal(outcome.state,'fixture-verified');
assert.equal(outcome.lastFeedback,'synthetic only');
assert.deepEqual(rollbackFixture(outcome).snapshot,profile);
assert.equal(rollbackFixture(outcome).state,'snapshot-loaded');
for(const [key,value] of [['fixtureOnly',false],['profileId','other'],['revision',1],['sourceUsage',0x1f],['destinationUsage',0x20],['observedExpected',false],['integratedKeyboardUnchanged',false],['rgbUnaffected',false]]) {
 const failed=validateFixtureResult(pending,{...feedback,[key]:value});
 assert.equal(failed.state,'fixture-rejected');assert.deepEqual(rollbackFixture(failed).snapshot,profile);
}
for(const bad of [{...identity,productId:647},{...identity,serialPresent:false},{...identity,fixtureOnly:false},{...identity,serialNumber:'fixture-no-secret'}])assert.throws(()=>createFixture(bad,profile));
for(const bad of [{...change,revision:1},{...change,profileId:'fixture-other'},
 {...change,mapping:{...change.mapping,layer:'fn'}},
 {...change,mapping:{...change.mapping,destinationUsage:0xe1}},
 {...change,mapping:{...change.mapping,destinationUsage:0x1e}},
 {...change,mapping:{...change.mapping,character:'@'}}])assert.throws(()=>propose(initial,bad));
assert.throws(()=>propose(initial,{...change,account:'fixture-extra'}));
assert.equal(validateFixtureResult(pending,{...feedback,serialNumber:'fixture-extra'}).state,'fixture-rejected');

// A profile can already contain overrides. Compare the pair for this source
// in this profile, not just the two usages in the proposed change.
const binding=(sourceUsage,destinationUsage)=>({layer:'normal',sourceUsage,destinationUsage});
const loaded={id:'fixture-profile-1',revision:8,mappings:[binding(7,21),binding(4,22)]};
const baseline=structuredClone(loaded);
const session=createFixture(identity,loaded);
const edit=(from,to)=>({profileId:loaded.id,revision:8,mapping:binding(from,to)});
assert.throws(()=>propose(session,edit(4,22)),/no-op/);
assert.equal(session.pending,null);
assert.equal(session.state,'snapshot-loaded');
assert.deepEqual(session.snapshot,baseline);

// Replacing a different override and proposing for a previously absent source
// are both meaningful even when another key already has that destination.
for(const [from,to] of [[4,21],[23,22]]){
 const draft=propose(session,edit(from,to));
 assert.equal(draft.state,'change-proposed');
 assert.deepEqual(draft.pending,binding(from,to));
 const observed={...feedback,profileId:loaded.id,revision:8,sourceUsage:from,destinationUsage:to};
 const verified=validateFixtureResult(draft,observed);
 const refused=validateFixtureResult(draft,{...observed,fixtureOnly:false});
 assert.equal(verified.state,'fixture-verified');
 assert.equal(refused.state,'fixture-rejected');
 for(const result of [verified,refused]){
  const restored=rollbackFixture(result);
  assert.deepEqual(restored.snapshot,baseline);
  assert.equal(restored.pending,null);
 }
}
// A different synthetic profile at the same revision has its own overrides.
const other={...loaded,id:'fixture-profile-2',mappings:[binding(7,21)]};
assert.throws(()=>propose(session,{...edit(4,22),profileId:other.id}),/stale profile/);
const separate=propose(createFixture(identity,other),{...edit(4,22),profileId:other.id});
assert.deepEqual(rollbackFixture(separate).snapshot,other);
for(const productId of [647,688])assert.throws(()=>createFixture({...identity,productId},loaded),/542 identity/);
assert.deepEqual(loaded,baseline);
console.log('PASS : fixture lifecycle, unchanged override refused, populated profile retained, synthetic verification only.');
