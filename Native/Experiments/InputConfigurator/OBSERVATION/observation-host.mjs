// SPDX-License-Identifier: GPL-3.0-or-later
// Trusted Node composition only. The renderer sees a projection, not capabilities.
// The only source of samples is this fixed, inert two-step fixture.
import {CONTRACT,makeFixtureIdentitySource,openFixtureObservation} from './key-observation.mjs';
import {startupFromView} from '../startup.mjs';
import {availability} from '../../../ERW1-129-front/availability.mjs';
const arm=Object.freeze({purpose:'explicit-diagnostic',scope:'fixture-only'});
const DEMO=Object.freeze(['[7,4,true]','[7,4,false]']);
const commands=new Set(['arm-demo','advance-demo','cancel']);
const outcome=(ok,reason)=>Object.freeze({ok,reason});
function context(view){
  const start=startupFromView(view);
  // Same pure predicate as the original renderer. No DOM/browser dependency,
  // and no second, incomplete copy of its product/layout/schema/canvas checks.
  if(availability(start,view)!=='ready')return null;
  // The immutable context is both the selected profile and document revision.
  // A legitimate local edit changes revision even when profile ID is unchanged.
  const doc=view.local.document;
  return JSON.stringify([doc.selectedProfileId,doc.revision]);
}
function neutral(state='idle',reason=null){
  return {contract:CONTRACT,evidence:'fixture-only',nativeEffect:false,
    physicalIdentityVerified:false,physicalPosition:null,productId:542,state,
    fixtureCell:null,reason};
}
export function createKeyObservationHost(){
  let current=null,controller=null,bound=null,step=0,terminal=false,closed=false;
  let final=neutral();
  function close(why='host-closed'){
    if(closed)return;
    closed=true;terminal=true;
    if(current)final=current.control.invalidateContext(why);
    else final=neutral('closed',why);
    controller?.abort();
    current=null;controller=null;bound=null;step=0;
  }
  function project(view){
    const ctx=context(view);
    if(current&&ctx!==bound)close('context-changed');
    const snapshot=current?current.view.snapshot():final;
    return Object.freeze({...snapshot,
      canArm:ctx!==null&&!terminal&&!current,
      canAdvance:ctx!==null&&!terminal&&!!current&&step<DEMO.length,
      canCancel:!closed});
  }
  function command(cmd,view){
    if(!commands.has(cmd))return outcome(false,'INVALID_MESSAGE');
    const before=project(view);
    if(cmd==='cancel'){close();return outcome(true,'OBSERVATION_CANCELLED');}
    if(terminal||closed)return outcome(false,'OBSERVATION_REACTIVATION_REFUSED');
    try{
      if(cmd==='arm-demo'){
        if(!before.canArm)return outcome(false,'OBSERVATION_NOT_AVAILABLE');
        controller=new AbortController();
        current=openFixtureObservation(makeFixtureIdentitySource('one-ornata'),arm,controller.signal);
        bound=context(view);current.control.armTrial();step=0;
        return outcome(true,'OBSERVATION_ARMED');
      }
      if(!before.canAdvance)return outcome(false,'OBSERVATION_NOT_ARMED');
      current.control.accept(current.fixtureFeed.mintSample(DEMO[step]));
      step++;
      if(step===DEMO.length)terminal=true;
      return outcome(true,'OBSERVATION_FIXTURE_STEP');
    }catch{close();return outcome(false,'OBSERVATION_FAILED');}
  }
  return Object.freeze({project,command,close});
}
