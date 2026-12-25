// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {session,dom,script,until} from './harness.mjs';
const obs=r=>r.view.keyObservation;
function neutral(r){assert.equal(obs(r).fixtureCell,null);assert.equal(obs(r).physicalPosition,null);
 assert.equal(obs(r).physicalIdentityVerified,false);assert.equal(obs(r).nativeEffect,false);
 assert.equal(obs(r).evidence,'fixture-only');}
async function fixtureSession(t){
 const s=session(t);let r=await s.send('view');
 const view=()=>r;
 const action=async(type,extra={})=>r=await s.send('action',{type,expectedViewRevision:r.view.viewRevision,...extra});
 const command=async(command,extra={})=>{
  const id=r.id+1;s.setSerial(id);
  return r=JSON.parse(await s.raw(JSON.stringify({version:1,id,operation:'observation',command,...extra})));
 };
 const ready=async()=>{
   await action('route',{route:'community-mock'});await action('select',{deviceRef:'fixture-ornata-542'});
   await action('domain.initialize');assert.equal(r.startup.reason,'LOCAL_FIXTURE_AVAILABLE');
 };
 return {s,view,action,command,ready};
}
test('Node owns explicit fixed observation demo; no native effect or profile mutation',async t=>{
 const x=await fixtureSession(t);
 assert.equal(obs(x.view()).canArm,false);neutral(x.view());
 assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_NOT_AVAILABLE');
 await x.ready();assert.equal(obs(x.view()).canArm,true);
 const stable=structuredClone(x.view().view.local);
 assert.equal((await x.command('advance-demo')).reason,'OBSERVATION_NOT_ARMED');
 assert.equal((await x.command('arm-demo',{identity:{vendorId:5426,productId:542}})).reason,'INVALID_MESSAGE');
 assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_ARMED');
 assert.equal(obs(x.view()).state,'awaiting-press');neutral(x.view());
 assert.equal((await x.command('advance-demo',{usage:7,text:'x'})).reason,'INVALID_MESSAGE');
 assert.equal(obs(x.view()).state,'awaiting-press');
 assert.equal((await x.command('advance-demo')).reason,'OBSERVATION_FIXTURE_STEP');
 assert.equal(obs(x.view()).fixtureCell,'synthetic-cell-1');
 assert.equal(obs(x.view()).physicalPosition,null);assert.equal(obs(x.view()).physicalIdentityVerified,false);
 assert.equal((await x.command('advance-demo')).reason,'OBSERVATION_FIXTURE_STEP');
 assert.equal(obs(x.view()).state,'trial-complete');neutral(x.view());
 assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_REACTIVATION_REFUSED');
 assert.deepEqual(x.view().view.local,stable);
 assert.equal((await x.action('mapping.apply')).reason,'INVALID_MESSAGE');
 assert.deepEqual(x.view().view.local,stable);
 assert.equal((await x.s.close()).view.purge,'purged');
});
test('cancel clears the projection and prevents reactivation',async t=>{
 const x=await fixtureSession(t);await x.ready();await x.command('arm-demo');await x.command('advance-demo');
 assert.equal(obs(x.view()).fixtureCell,'synthetic-cell-1');
 assert.equal((await x.command('cancel')).reason,'OBSERVATION_CANCELLED');
 assert.equal(obs(x.view()).state,'closed');neutral(x.view());
 assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_REACTIVATION_REFUSED');
 assert.equal((await x.command('advance-demo')).reason,'OBSERVATION_REACTIVATION_REFUSED');
 neutral(await x.s.send('view'));neutral(await x.s.close());
});
test('native route or deselection closes the observation and cannot reopen it',async t=>{
 for(const type of ['route','deselect']){
  const x=await fixtureSession(t);await x.ready();await x.command('arm-demo');await x.command('advance-demo');
  await x.action(type,type==='route'?{route:'appengine-unavailable'}:{});
  assert.equal(obs(x.view()).state,'closed');neutral(x.view());
  if(type==='route')assert.equal(x.view().startup.reason,'NATIVE_ADAPTER_UNAVAILABLE');
  await x.ready();assert.equal(obs(x.view()).canArm,false);
  assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_REACTIVATION_REFUSED');
  neutral(await x.s.close());
 }
});
test('close purges even while synthetic cell active; new process never auto-arms',async t=>{
 const x=await fixtureSession(t);await x.ready();await x.command('arm-demo');await x.command('advance-demo');
 assert.equal(obs(x.view()).fixtureCell,'synthetic-cell-1');
 const closed=await x.s.close();assert.equal(obs(closed).state,'closed');neutral(closed);
 assert.equal(closed.view.purge,'purged');assert.equal(x.s.inspect().document.revision,0);
 const next=session(t,x.s.root);const r=await next.send('view');
 assert.equal(obs(r).state,'idle');assert.equal(obs(r).canArm,false);neutral(r);
 assert.equal(r.view.local,null);neutral(await next.close());
});
test('existing renderer receives read-only projection, does not start an observation',async t=>{
 const s=session(t);const page=dom(script(),raw=>{s.setSerial(JSON.parse(raw).id);return s.raw(raw);});
 await until(()=>page.read('cached!==null&&!busy'));
 assert.equal(page.read('cached.keyObservation.state'),'idle');assert.equal(page.read('cached.keyObservation.canArm'),false);
 page.get('open-local').click();await until(()=>page.read('startup.phase==="available"&&!busy'));
 assert.equal(page.read('cached.keyObservation.state'),'idle');assert.equal(page.read('cached.keyObservation.canArm'),true);
 assert.equal(page.read('cached.keyObservation.physicalIdentityVerified'),false);
 assert.equal(page.get('canvas').children.length,105);
 neutral(await s.close());
});

test('four renderer readiness mismatches refuse before arm and purge when active',async t=>{
 const x=await fixtureSession(t);await x.ready();
 const view=structuredClone(x.view().view), host=process.env.CX_STARTUP_TEST_HOST;
 const {createKeyObservationHost}=await import(host+'/host/observation-host.mjs');
 const {startupFromView}=await import(host+'/startup.mjs');
 const {availability}=await import(host+'/../../ERW1-129-front/availability.mjs');
 const mutations=[
  ['local PID',v=>v.local.document.model.productId=647],
  ['local layout',v=>v.local.document.model.layoutId=5],
  ['local schema',v=>v.local.document.schemaVersion=2],
  ['unavailable canvas',v=>v.common.state.snapshot.items[0].capabilities.canvas='unavailable'],
 ];
 for(const [name,change] of mutations)await t.test(name,()=>{
  const bad=structuredClone(view);change(bad);
  // These exact adversaries pass startupFromView, but the original readiness
  // predicate rejects them. The Node host must agree with the latter.
  assert.equal(startupFromView(bad).phase,'available');
  assert.equal(availability(startupFromView(bad),bad),'error');
  const a=createKeyObservationHost();
  assert.equal(a.project(bad).canArm,false);
  assert.equal(a.command('arm-demo',bad).reason,'OBSERVATION_NOT_AVAILABLE');
  assert.equal(a.project(bad).fixtureCell,null);
  assert.equal(a.command('arm-demo',view).reason,'OBSERVATION_ARMED');
  assert.equal(a.command('advance-demo',view).ok,true);
  assert.equal(a.project(view).fixtureCell,'synthetic-cell-1');
  const stop=a.project(bad);
  assert.equal(stop.state,'closed');assert.equal(stop.fixtureCell,null);
  assert.equal(stop.physicalPosition,null);assert.equal(stop.nativeEffect,false);
  assert.equal(stop.canAdvance,false);assert.equal(stop.canArm,false);
  assert.equal(a.command('advance-demo',view).reason,'OBSERVATION_REACTIVATION_REFUSED');
  assert.equal(a.command('arm-demo',view).reason,'OBSERVATION_REACTIVATION_REFUSED');
 });
 neutral(await x.s.close());
});
test('a real fixture document revision change with same selected profile invalidates observation',async t=>{
 const x=await fixtureSession(t);await x.ready();
 const before=x.view().view.local.document;
 await x.command('arm-demo');await x.command('advance-demo');
 assert.equal(obs(x.view()).fixtureCell,'synthetic-cell-1');
 // Local, inert macro template only. No real input, assignment or native action.
 const edited=await x.action('macro.define',{template:'one'});
 assert.equal(edited.ok,true);assert.equal(edited.reason,'LOCAL_INTENT_SAVED');
 const after=edited.view.local.document;
 assert.equal(after.selectedProfileId,before.selectedProfileId);
 assert.equal(after.revision,before.revision+1);
 assert.equal(edited.startup.reason,'LOCAL_FIXTURE_AVAILABLE');
 assert.equal(obs(edited).state,'closed');neutral(edited);
 assert.equal((await x.command('arm-demo')).reason,'OBSERVATION_REACTIVATION_REFUSED');
 assert.deepEqual(x.view().view.local.document,after);
 neutral(await x.s.close());
});
