// SPDX-License-Identifier: GPL-2.0-or-later
// Original, synthetic-only planner. No external API or system/keyboard access.
import {validateGeometry} from '../geometry-v1/geometry.mjs';
function createPlannerCore(){
 'use strict';
 const FROZEN_CAPABILITIES=Object.freeze({
  schema:'capabilities-v1',scope:'synthetic-fixture',preview:'proven',
  nativeRead:'unknown',nativeApply:'unknown',nativeRegistration:'unknown',
  applyEnabled:false,registrationEnabled:false
 });
 const own=(object,keys)=>{if(object===null||typeof object!=='object'||Array.isArray(object)||![Object.prototype,null].includes(Object.getPrototypeOf(object)))return false;const fields=keys.split(',');return Reflect.ownKeys(object).length===fields.length&&fields.every(k=>{const d=Object.getOwnPropertyDescriptor(object,k);return !!d&&d.enumerable&&Object.hasOwn(d,'value');});};
 const check=(condition,message)=>{if(!condition)throw Error(message);};
 const safeId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(x);
 const fixtureRef=x=>typeof x==='string'&&/^fixture-[a-z0-9_-]{1,39}$/.test(x);
 // Allow ordinary letter/digit usages only; no critical controls, modifiers, Fn or macros.
 const ordinaryUsage=x=>Number.isSafeInteger(x)&&x>=0x04&&x<=0x27;
 const clone=x=>JSON.parse(JSON.stringify(x));
 function fixture(geometry,bindings){
  geometry=validateGeometry(geometry);
  check(geometry.keys.length<=128,'Fixture de démonstration trop grande');
  check(Array.isArray(bindings)&&bindings.length>=2&&bindings.length<=36&&bindings.every(b=>own(b,'keyId,usage')&&geometry.keys.some(k=>k.id===b.keyId&&k.category==='primary')&&ordinaryUsage(b.usage)),'Usages de simulation invalides');
  check(new Set(bindings.map(b=>b.keyId)).size===bindings.length&&new Set(bindings.map(b=>b.usage)).size===bindings.length,'Usages ou positions dupliqués');
  return {geometry:clone(geometry),bindings:clone(bindings),capabilities:FROZEN_CAPABILITIES};
 }
 function createState(spec){
  return {spec:fixture(spec.geometry,spec.bindings),fixtureOnly:true,profileRef:'fixture-plan-542',revision:0,proposals:[],checked:false};
 }
 function validateDraft(spec,draft,expectedRevision){
  check(own(draft,'schema,fixtureOnly,profileRef,revision,productId,proposals')&&draft.schema==='draft-v1'&&draft.fixtureOnly===true&&draft.productId===542&&fixtureRef(draft.profileRef)&&draft.profileRef==='fixture-plan-542','Brouillon synthétique requis');
  check(Number.isSafeInteger(draft.revision)&&draft.revision>=0&&draft.revision===expectedRevision,'Révision périmée');
  check(Array.isArray(draft.proposals)&&draft.proposals.length>0&&draft.proposals.length<=Math.min(36,spec.bindings.length),'Nombre de propositions invalide');
  const used=new Set();
  for(const p of draft.proposals){
   check(own(p,'layer,sourceId,sourceUsage,destinationUsage')&&p.layer==='normal'&&safeId(p.sourceId)&&ordinaryUsage(p.sourceUsage)&&ordinaryUsage(p.destinationUsage)&&p.sourceUsage!==p.destinationUsage,'Proposition non prise en charge');
   check(spec.bindings.some(b=>b.keyId===p.sourceId&&b.usage===p.sourceUsage)&&spec.bindings.some(b=>b.usage===p.destinationUsage),'Usage non déclaré dans la fixture');
   check(!used.has(p.sourceUsage),'Source déjà proposée'); used.add(p.sourceUsage);
  }
  return clone(draft);
 }
 function draftOf(state){return {schema:'draft-v1',fixtureOnly:true,profileRef:state.profileRef,revision:state.revision,productId:542,proposals:clone(state.proposals)};}
 function propose(state,sourceId,destinationUsage){
  check(state.fixtureOnly===true,'Etat de simulation requis');
  const binding=state.spec.bindings.find(b=>b.keyId===sourceId);
  check(binding&&ordinaryUsage(destinationUsage),'Choisir une source et un usage fictifs');
  const next={...state,revision:state.revision+1,proposals:[...state.proposals,{layer:'normal',sourceId,sourceUsage:binding.usage,destinationUsage}],checked:false};
  validateDraft(next.spec,draftOf(next),next.revision);return next;
 }
 function validate(state){
  validateDraft(state.spec,draftOf(state),state.revision);return {...state,checked:true};
 }
 function undo(state){
  if(!state.proposals.length)return state;
  return {...state,revision:state.revision+1,proposals:state.proposals.slice(0,-1),checked:false};
 }
 function reset(state){
  if(!state.proposals.length)return state;
  return {...state,revision:state.revision+1,proposals:[],checked:false};
 }
 function exportDraft(state){
  check(state.checked===true,'Valider le brouillon de simulation avant export');
  return JSON.stringify(validateDraft(state.spec,draftOf(state),state.revision),null,2);
 }
 function nativeApply(){throw Error('Application native bloquée : point d’intégration autorisé inconnu');}
 return Object.freeze({fixture,createState,validateDraft,draftOf,propose,validate,undo,reset,exportDraft,nativeApply,capabilities:FROZEN_CAPABILITIES});
}
export const planner=createPlannerCore();
