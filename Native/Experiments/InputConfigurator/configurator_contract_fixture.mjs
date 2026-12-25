// SPDX-License-Identifier: GPL-2.0-or-later
// Original, synthetic-only integration contract specification.
// No browser, Synapse, Razer runtime, USB, keyboard input, or file access.
// The event names/data below are ours; they are NOT proprietary API methods.
const MODEL=Object.freeze({vendorId:5426,productId:542,category:'KEYBOARD'});
const scope=Object.freeze({
  normal:'Ordinary keyboard usage; physical code and macOS character are distinct.',
  fn:'Layer capability not yet verified on Mac; read-only description.',
  onboardProfiles:'Not declared by 542 Windows reference.',
  analog:'Not applicable to the 542.'
});
const has=(x,k)=>Object.hasOwn(x,k);
const plainUsage=n=>Number.isSafeInteger(n)&&n>=0x04&&n<=0x38&&n!==0x28&&n!==0x29&&n!==0x2a&&n!==0x2b&&n!==0x2c;
const validMapping=m=>m&&Object.keys(m).sort().join(',')==='destinationUsage,layer,sourceUsage'&&m.layer==='normal'&&plainUsage(m.sourceUsage)&&plainUsage(m.destinationUsage);
const copy=x=>structuredClone(x);
function required(condition,message){if(!condition)throw Error(message);}
function validatedProfile(profile){
 required(profile&&Object.keys(profile).sort().join(',')==='id,mappings,revision'&&typeof profile.id==='string'&&profile.id.startsWith('fixture-')&&Number.isSafeInteger(profile.revision)&&profile.revision>=0,'synthetic profile required');
 required(Array.isArray(profile.mappings)&&profile.mappings.every(validMapping),'invalid mapping array');
 required(new Set(profile.mappings.map(m=>m.sourceUsage)).size===profile.mappings.length,'duplicate source');
 return copy(profile);
}
export function createFixture(identity, profile){
 required(identity&&Object.keys(identity).sort().join(',')==='fixtureOnly,productId,serialPresent,vendorId'&&identity.fixtureOnly===true&&identity.vendorId===MODEL.vendorId&&identity.productId===MODEL.productId&&identity.serialPresent===true,'synthetic 542 identity prerequisite');
 required(!has(identity,'serialNumber')&&!has(identity,'account')&&!has(identity,'deviceContainerId'),'private data not accepted');
 return {fixtureOnly:true,model:MODEL,scope,snapshot:validatedProfile(profile),state:'snapshot-loaded',pending:null,lastFeedback:null};
}
export function propose(f, change){
 required(f?.fixtureOnly&&f.state==='snapshot-loaded','fixture not ready for proposal');
 required(change&&Object.keys(change).sort().join(',')==='mapping,profileId,revision'&&change.profileId===f.snapshot.id&&change.revision===f.snapshot.revision,'stale profile');
 const mapping=change.mapping;
 required(validMapping(mapping),'unsupported mapping');
 required(mapping.sourceUsage!==mapping.destinationUsage,'no-op');
 // A missing override leaves the effective device default unknown.
 const previous=f.snapshot.mappings.find(m=>m.layer===mapping.layer&&m.sourceUsage===mapping.sourceUsage);
 required(previous?.destinationUsage!==mapping.destinationUsage,'no-op');
 return {...f,state:'change-proposed',pending:copy(mapping)};
}
export function validateFixtureResult(f, evidence){
 required(f?.fixtureOnly&&f.state==='change-proposed','no pending proposal');
 // An external observer would need physical proof in real deployment; this is
 // ONLY a simulated feedback record and cannot represent hardware success.
 if(!evidence||Object.keys(evidence).sort().join(',')!=='destinationUsage,fixtureOnly,integratedKeyboardUnchanged,observedExpected,profileId,revision,rgbUnaffected,sourceUsage'||evidence.fixtureOnly!==true||
    evidence.profileId!==f.snapshot.id||
    evidence.revision!==f.snapshot.revision||
    evidence.sourceUsage!==f.pending.sourceUsage||
    evidence.destinationUsage!==f.pending.destinationUsage||
    evidence.observedExpected!==true||
    evidence.integratedKeyboardUnchanged!==true||
    evidence.rgbUnaffected!==true){
    return {...f,state:'fixture-rejected',lastFeedback:'unconfirmed'};
 }
 return {...f,state:'fixture-verified',lastFeedback:'synthetic only'};
}
export function rollbackFixture(f){
 required(f?.fixtureOnly&&['fixture-verified','fixture-rejected','change-proposed'].includes(f.state),'no fixture to rollback');
 // No real mapping was applied. Return the original test snapshot, unchanged.
 return {...f,state:'snapshot-loaded',pending:null,lastFeedback:null};
}
