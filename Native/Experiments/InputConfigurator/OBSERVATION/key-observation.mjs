// SPDX-License-Identifier: GPL-3.0-or-later
// Independent synthetic diagnostic. No hardware, text, event listener on a
// keyboard, persistence, transport, native authority, or remapping.
import {addAbortListener} from 'node:events';
export const CONTRACT = 'chromax.key-observation.fixture.v2';
export const BASE = '4c5d2b0c287a3d2fd9f314218fe7eeeacbac72c7';

const fail = code => { throw Object.assign(new Error(code), {code}); };
const sources = new WeakMap();
const usedCycles = new WeakSet();
const scenarios = new Map([
  ['one-ornata', [{vendorId:0x1532, productId:542, fixtureQualified:true}]],
  ['other-product', [{vendorId:0x1532, productId:647, fixtureQualified:true}]],
  ['ambiguous', [{vendorId:0x1532, productId:542, fixtureQualified:true},
                 {vendorId:0x1532, productId:542, fixtureQualified:true}]],
  ['unqualified', [{vendorId:0x1532, productId:542, fixtureQualified:false}]],
]);
// PR12 fixture.mjs: seven ARBITRARY associations, never real layout evidence.
const synthetic = new Map([4,7,21,22,23,26,44].map((usage,i) =>
  [usage,`synthetic-cell-${i+1}`]));
const isAborted = Object.getOwnPropertyDescriptor(AbortSignal.prototype,'aborted').get;
function checkSignal(signal) {
  let aborted;
  try { aborted = isAborted.call(signal); } catch { fail('HOST_CYCLE_REQUIRED'); }
  if (aborted) fail('CLOSED');
}
function exactArm(arm) {
  if (!arm || Object.getPrototypeOf(arm)!==Object.prototype) return false;
  const keys=Reflect.ownKeys(arm);
  const expected={purpose:'explicit-diagnostic',scope:'fixture-only'};
  return keys.length===2 && Object.entries(expected).every(([k,v])=>{
    const d=Object.getOwnPropertyDescriptor(arm,k);
    return d && 'value' in d && d.value===v;
  });
}
export function makeFixtureIdentitySource(scenario) {
  if (!scenarios.has(scenario)) fail('INVALID_FIXTURE');
  const token=Object.freeze({});
  sources.set(token,scenarios.get(scenario));
  return token;
}
function readSample(raw) {
  if (typeof raw!=='string' || raw.length>80) fail('INVALID_SAMPLE');
  let a;
  try {a=JSON.parse(raw);} catch {fail('INVALID_SAMPLE');}
  if(!Array.isArray(a)||a.length!==3||a[0]!==7||
      !Number.isInteger(a[1])||a[1]<4||a[1]>231||typeof a[2]!=='boolean')
    fail('INVALID_SAMPLE');
  return {usage:a[1],down:a[2]};
}
const closingReasons=new Set(['disconnect','hidden','focus-lost','context-changed','host-closed']);
export function openFixtureObservation(source,arm,signal) {
  if(!exactArm(arm)) fail('DIAGNOSTIC_ARM_REQUIRED');
  checkSignal(signal);
  if(usedCycles.has(signal)) fail('CYCLE_USED');
  const inventory=sources.get(source);
  if(!sources.delete(source)) fail('FIXTURE_SOURCE_REQUIRED');
  if(inventory.length!==1) fail('IDENTITY_AMBIGUOUS');
  const d=inventory[0];
  if(d.vendorId!==0x1532||d.productId!==542) fail('WRONG_PRODUCT');
  if(!d.fixtureQualified) fail('IDENTITY_UNQUALIFIED');
  usedCycles.add(signal);
  let closed=false,state='idle',active=null,pending=null,reason=null,subscription=null;
  // Snapshot exposes current synthetic presentation ONLY, never the usage,
  // timing, serial, path, text, history, or actual physical position.
  function snapshot(){
    syncAbort();
    return Object.freeze({contract:CONTRACT,evidence:'fixture-only',
      nativeEffect:false,physicalIdentityVerified:false,physicalPosition:null,
      productId:542,state,fixtureCell:state==='synthetic-association'?
        synthetic.get(active):null,reason});
  }
  function check(){ syncAbort(); if(closed) fail('CLOSED'); }
  function reset(next='idle'){ active=null;pending=null;state=next; }
  function purge(why){
    if(closed)return;
    closed=true;reason=why;reset('closed');
    if(subscription){subscription[Symbol.dispose]();subscription=null;}
  }
  // Read the genuine host signal at every boundary; even a missing or
  // suppressed abort notification cannot preserve an active cell.
  function syncAbort(){ if(!closed&&isAborted.call(signal))purge('host-closed'); }
  function close(why='host-closed'){
    syncAbort();
    if(closed)return snapshot();
    if(!closingReasons.has(why))fail('INVALID_CLOSE_REASON');
    purge(why);
    return snapshot();
  }
  // Node's abort subscription is not suppressed by stopImmediatePropagation().
  // This is a lifecycle listener, not a keyboard/input listener.
  subscription=addAbortListener(signal,()=>purge('host-closed'));
  const control=Object.freeze({
    armTrial(){check();reset('awaiting-press');return snapshot();},
    cancelTrial(){check();reset();return snapshot();},
    invalidateContext:close,
    accept(token){
      check();
      if(!pending||token!==pending.token)fail('STALE_EVENT');
      const {sample}=pending;pending=null;
      if(state==='awaiting-press'){
        if(!sample.down)return snapshot();
        active=sample.usage;
        state=synthetic.has(active)?'synthetic-association':'unknown-association';
        return snapshot();
      }
      if(state==='synthetic-association'||state==='unknown-association'){
        if(sample.usage!==active){reset('ambiguous-sample');return snapshot();}
        if(!sample.down){reset('trial-complete');return snapshot();}
        return snapshot(); // same-key repeat: no history/count
      }
      fail('TRIAL_NOT_ARMED');
    },
  });
  const fixtureFeed=Object.freeze({
    mintSample(raw){
      check();
      if(!['awaiting-press','synthetic-association','unknown-association'].includes(state))
        fail('TRIAL_NOT_ARMED');
      // Losing an unconsumed event makes this one-key trial ambiguous.
      // Never overwrite it with a newer release or press.
      if(pending){reset('invalid-order');fail('UNCONSUMED_EVENT');}
      let sample;
      try {sample=readSample(raw);} catch(e){reset('invalid-sample');throw e;}
      const token=Object.freeze({});
      pending={token,sample}; // at most one in-flight sample; no overwriting
      return token;
    },
  });
  // A live renderer must receive only a read view, not these fixture capabilities.
  return Object.freeze({view:Object.freeze({snapshot}),control,fixtureFeed});
}
