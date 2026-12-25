// SPDX-License-Identifier: GPL-3.0-or-later
// Original Node-hosted preflight adapter. No browser bridge or device access; only the unified temporary fixture.
import {makeController} from './integration.mjs';
import {KNOWN_USAGES,DOMAIN} from '../domain/domain.mjs';
import {dispatchJson} from '../contract/contract.mjs';
import {createMiddleware,MIDDLEWARE} from '../unified/middleware.mjs';
import {ROUTES} from './selector.mjs';
const MACRO_TEMPLATES=Object.freeze({one:Object.freeze([{kind:'press',usage:4},{kind:'delay',ms:10},{kind:'release',usage:4}]),two:Object.freeze([{kind:'press',usage:21},{kind:'release',usage:21},{kind:'delay',ms:50},{kind:'press',usage:22},{kind:'release',usage:22}])});
const TEXT_TEMPLATES=Object.freeze({symbols:'@ # € ø',sample:'Exemple ChromaX'});
const safeTemplate=(x,table)=>typeof x==='string'&&Object.hasOwn(table,x);
function nextId(prefix,existing){for(let i=1;i<=999;i++){const id=`fixture-${prefix}-${i}`;if(!existing.includes(id))return id;}throw Error('fixture-id-exhausted');}
function exactGeometry(known){
 if(!Array.isArray(known)||known.length!==KNOWN_USAGES.length||new Set(known.map(x=>x.id)).size!==known.length||new Set(known.map(x=>x.usage)).size!==known.length||!KNOWN_USAGES.every(u=>known.some(k=>k.usage===u))||known.some(k=>typeof k.id!=='string'||typeof k.sourceAlias!=='string'||k.status!=='synthetic-arbitrary-association'))throw Error('unqualified-geometry-reference');
 return Object.freeze(known.map(x=>Object.freeze({...x})));
}
const allowedDomainErrors=new Set(['NO_CHANGE','STALE_REVISION','INVALID_COMMAND','INVALID_PROFILE','INVALID_MACRO','INVALID_TEXT','INVALID_ASSIGNMENT','UNKNOWN_PROFILE','MISSING_ACTION','ACTION_IN_USE','NOT_FOUND','SELECTED_PROFILE','DUPLICATE_ID','DUPLICATE_ASSIGNMENT','CONFLICT','STORAGE_READ_FAILED','STORAGE_VERIFY_FAILED','STORAGE_WRITE_FAILED','STORAGE_INVALID','INVALID_DOMAIN','UNSUPPORTED_COMMAND','REVISION_EXHAUSTED','UNDO_NOT_OWNED','UNDO_CONFLICT','REPLACEMENT_REVIEW_REQUIRED','RECONCILIATION_REQUIRED']);
export function makeShowcase(reference, runtimeFactory=createMiddleware){
 const known=exactGeometry(reference);let runtime=null,sourceId=null,viewRevision=0,commonProposalRaw=null,bridgeDraft=null,fault=null,lastPurge='not-needed',lastLifecycle='cold',closed=false,readOnlyReason=null,backendBlocked=false,reconciliationReport=null,ownedUndo=null,observedStamp=null;
 // Before explicit start, common v1 is static; it must not allocate a runtime.
 // A native request always hits the static refusal sentinel, never a host bridge.
 const dispatch=raw=>{
   const req=JSON.parse(raw);const result=runtime&&req.route===ROUTES.COMMUNITY?runtime.commonRequest(raw):dispatchJson(raw);
   if(req.route===ROUTES.COMMUNITY&&req.operation==='mapping.propose'&&result.outcome==='ok'&&result.authority==='fixture-only'&&result.nativeEffect===false&&result.result?.willWrite===false)commonProposalRaw=raw;
   return result;
 };
 const common=makeController(dispatch);
 function canConfigure(){const v=common.view();return !closed&&!fault&&v.state.snapshot.route===ROUTES.COMMUNITY&&!!v.state.selected&&!!v.observed&&v.observed.authority==='fixture-only';}
 function checkedStatus(s,expected){if(!s||s.middleware!==MIDDLEWARE||s.lifecycle!==expected||s.fixtureOnly!==true||s.nativeEffect!==false||s.realApplied!==false||s.native?.route!==ROUTES.NATIVE||s.native?.adapter!=='unavailable'||s.native?.eligibility!=='not-attested'||s.common?.baseRevision!==0)throw Error('runtime-status-invalid');return s;}
 function discard(){
   sourceId=null;bridgeDraft=null;commonProposalRaw=null;ownedUndo=null;observedStamp=null;readOnlyReason=null;backendBlocked=false;reconciliationReport=null;
   if(!runtime)return true;
   const current=runtime;runtime=null;
   try{const stopped=checkedStatus(current.stop(),'stopped');lastLifecycle='stopped';lastPurge=stopped.purge;if(lastPurge!=='purged')throw Error('purge-not-proven');return true;}
   catch{lastLifecycle='failed';lastPurge='failed';fault='PURGE_FAILED';return false;}
 }
 function latch(reason){if(readOnlyReason===null){readOnlyReason=reason;viewRevision++;}bridgeDraft=null;ownedUndo=null;}
 function checkReconciliation(status){const rec=status.domain?.reconciliation;if(!rec||typeof rec.blocked!=='boolean'||rec.nativeEffect!==false||rec.realApplied!==false){latch('STATUS_UNVERIFIED');return;}backendBlocked=rec.blocked;if(rec.blocked)latch(typeof rec.reason==='string'?rec.reason:'RECONCILIATION_REQUIRED');}
 function observeRevision(d){const stamp=`${d.revision}:${d.selectedProfileId}`;if(observedStamp!==null&&observedStamp!==stamp){viewRevision++;bridgeDraft=null;}observedStamp=stamp;}
 function read(){
   if(!runtime||!canConfigure())return null;
   try{
     const result=runtime.readDomain(),status=checkedStatus(runtime.status(),'running');checkReconciliation(status);
     if(!result||result.authority!=='fixture-local-intent'||result.nativeEffect!==false||result.realApplied!==false||result.document.contract!==DOMAIN||result.document.fixtureOnly!==true||status.domain.summary?.revision!==result.document.revision||status.domain.summary?.selectedProfileId!==result.document.selectedProfileId)throw Error('domain-proof-invalid');
     observeRevision(result.document);return result;
   }catch(e){try{checkReconciliation(checkedStatus(runtime.status(),'running'));}catch{}latch(e?.code??'READ_UNCERTAIN');throw e;}
 }
 function localProof(r){return !!r&&r.authority==='fixture-local-intent'&&r.nativeEffect===false&&r.realApplied===false&&r.document?.contract===DOMAIN&&r.document.fixtureOnly===true;}
 function noteWriteFailure(e){const code=e?.code;if(!allowedDomainErrors.has(code)||['STORAGE_WRITE_FAILED','STORAGE_VERIFY_FAILED','STORAGE_READ_FAILED','STORAGE_INVALID','RECONCILIATION_REQUIRED'].includes(code))latch(code??'WRITE_OUTCOME_UNKNOWN');try{checkReconciliation(checkedStatus(runtime.status(),'running'));}catch{latch('STATUS_UNVERIFIED');}}
 function editOwned(cmd){
   // Only this closure retains the exact receipt object; never expose or serialize it.
   ownedUndo=null;
   try{const edited=runtime.editOwnedDomain(JSON.stringify(cmd));if(!localProof(edited)||!edited.undoReceipt||typeof edited.undoReceipt!=='object'||edited.document.revision!==cmd.expectedRevision+1){latch('WRITE_OUTCOME_UNKNOWN');throw Error('owned-ack-unverified');}ownedUndo={receipt:edited.undoReceipt,revision:edited.document.revision,profileId:edited.document.selectedProfileId};bridgeDraft=null;return edited;}
   catch(e){noteWriteFailure(e);throw e;}
 }
 function view(){let local=null,error=false;try{local=read();}catch{error=true;}const document=local?.document??null,profile=document?.profiles.find(p=>p.profileId===document.selectedProfileId)??null,v=common.view(),writable=!!local&&!error&&!readOnlyReason;return Object.freeze({viewRevision,common:v,canInitialize:canConfigure()&&runtime===null,local,profile,source:known.find(k=>k.id===sourceId)??null,known,domainError:error||!!fault,realApplyAvailable:false,realRollbackAvailable:false,lifecycle:runtime?'running':lastLifecycle,purge:runtime?'pending':lastPurge,fault,readOnly:!!readOnlyReason,reconciliationReason:readOnlyReason,reconciliationReport,canReconcile:!!runtime&&backendBlocked,canUndo:writable&&!!ownedUndo&&ownedUndo.revision===document.revision&&ownedUndo.profileId===document.selectedProfileId,bridgeDraft:bridgeDraft?Object.freeze({authority:'fixture-local-draft',willWrite:false,baseRevision:bridgeDraft.commonBaseRevision,domainRevision:bridgeDraft.expectedDomainRevision}):null,canPrepare:writable&&!!v.draft&&!!commonProposalRaw&&!bridgeDraft,canConfirm:writable&&!!bridgeDraft&&bridgeDraft.expectedDomainRevision===document.revision});}
 const done=(ok,reason)=>{const v=view();if(ok&&v.readOnly&&['LOCAL_INTENT_SAVED','LOCAL_UNDO_ONLY','BRIDGE_PREPARED_NO_WRITE'].includes(reason))return {ok:false,reason:'RECONCILIATION_REQUIRED',view:v};return {ok,reason,view:v};};
 function action(a){
  if(closed)return done(false,'VIEW_CLOSED');
  // Reobserve the real local revision before accepting a callback. A third-party edit invalidates old UI events.
  if(runtime&&canConfigure())try{read();}catch{}
  if(!a||!Number.isSafeInteger(a.expectedViewRevision)||a.expectedViewRevision!==viewRevision)return done(false,'STALE_VIEW');
  if(['route','select','deselect','refresh-local','proposal-demo'].includes(a.type)){
    const before=common.view();const payload={type:a.type,expectedRev:before.state.snapshot.rev};if(a.type==='route')payload.route=a.route;if(a.type==='select')payload.deviceRef=a.deviceRef;
    if(fault&&!['route','deselect','refresh-local'].includes(a.type))return done(false,fault);
    if(readOnlyReason&&a.type==='proposal-demo')return done(false,'RECONCILIATION_REQUIRED');
    // Stop before a transition that invalidates the selection; no stale runtime
    // may participate in the next discovery. A purge failure is latched, not retried.
    const invalidates=(a.type==='route'&&[ROUTES.NATIVE,ROUTES.COMMUNITY].includes(a.route)&&a.route!==before.state.snapshot.route)||a.type==='refresh-local'||(a.type==='deselect'&&!!before.state.selected);
    const stopped=invalidates?discard():true;
    const result=common.action(payload);const after=common.view();
    let purged=stopped;if(!invalidates&&(!after.state.selected&&before.state.selected))purged=discard();
    if(before.state!==after.state||before.draft!==after.draft||before.discovery!==after.discovery||before.observed!==after.observed||!purged)viewRevision++;
    if(!purged||fault)return done(false,fault??'PURGE_FAILED');return done(result.ok,result.reason);
  }
  if(a.type==='domain.initialize'){
    if(!canConfigure()||runtime!==null)return done(false,fault??'LOCAL_DOMAIN_UNAVAILABLE');
    let candidate=null;
    try{candidate=runtimeFactory();checkedStatus(candidate.status(),'cold');const started=checkedStatus(candidate.start(),'running');if(started.domain.storage!=='private-temporary-durable-fixture'||started.durableFixture?.retainedTemporary!==true||started.durableFixture?.undoSurvivesStop!==false||!Number.isSafeInteger(started.domain.summary?.revision)||started.domain.summary.revision<0||typeof started.domain.summary.selectedProfileId!=='string')throw Error('fixture');runtime=candidate;if(!read())throw Error('fixture');lastLifecycle='running';lastPurge='pending';viewRevision++;return done(true,'LOCAL_INITIALIZED');}
    catch{runtime=null;lastLifecycle='failed';fault='START_FAILED';if(candidate)try{const stopped=checkedStatus(candidate.stop(),'stopped');lastPurge=stopped.purge;}catch{lastPurge='failed';fault='PURGE_FAILED';}viewRevision++;return done(false,fault);}
  }
  if(a.type==='document.import-local-intent')return done(false,'REPLACEMENT_REVIEW_REQUIRED');
  if(a.type==='domain.reconcile'){
    if(!runtime||!backendBlocked)return done(false,'NO_RECONCILIATION_PENDING');
    try{const r=runtime.reconcileDomainRead();if(!r||r.blocked!==true||r.nativeEffect!==false||r.realApplied!==false||!['candidate-present','previous-present','divergent','unreadable','external-reset'].includes(r.comparison)||!(r.observedRevision===null||Number.isSafeInteger(r.observedRevision)&&r.observedRevision>=0))throw Error('invalid-reconciliation');reconciliationReport=Object.freeze({comparison:r.comparison,observedRevision:r.observedRevision});viewRevision++;return done(true,'RECONCILIATION_READ_ONLY');}catch{return done(false,'RECONCILIATION_READ_REFUSED');}
  }
  if(a.type==='domain.undo'){
    if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');
    if(!runtime||!ownedUndo)return done(false,'UNDO_NOT_OWNED');
    const prior=ownedUndo;let d;try{d=read().document;}catch{return done(false,'LOCAL_DOMAIN_UNAVAILABLE');}
    if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');
    if(viewRevision!==a.expectedViewRevision)return done(false,'STALE_VIEW');
    if(prior.revision!==d.revision||prior.profileId!==d.selectedProfileId){ownedUndo=null;viewRevision++;return done(false,'UNDO_STALE');}
    ownedUndo=null;bridgeDraft=null;
    try{const r=runtime.undoOwnedDomain(prior.receipt);if(!localProof(r)||r.document.revision!==prior.revision+1){latch('WRITE_OUTCOME_UNKNOWN');throw Error('undo-ack-unverified');}viewRevision++;return done(true,'LOCAL_UNDO_ONLY');}catch(e){noteWriteFailure(e);viewRevision++;return done(false,allowedDomainErrors.has(e?.code)?e.code:'LOCAL_EDIT_REFUSED');}
  }
  if(a.type==='bridge.prepare'){
    if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');
    if(!canConfigure()||!runtime||!commonProposalRaw||!common.view().draft||bridgeDraft)return done(false,'BRIDGE_UNAVAILABLE');
    try{const current=read(),rev=current.document.revision;if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');if(viewRevision!==a.expectedViewRevision)return done(false,'STALE_VIEW');const prepared=runtime.prepareDomainDraft(commonProposalRaw,rev),again=read();
      if(!prepared||prepared.authority!=='fixture-local-draft'||prepared.nativeEffect!==false||prepared.realApplied!==false||prepared.willWrite!==false||prepared.commonBaseRevision!==rev||prepared.expectedDomainRevision!==rev||again.document.revision!==rev||prepared.localCommand?.operation!=='assignment.put'||prepared.localCommand.expectedRevision!==rev||prepared.localCommand.profileId!==current.document.selectedProfileId)throw Error('draft-proof-invalid');
      bridgeDraft=JSON.parse(JSON.stringify(prepared));viewRevision++;return done(true,'BRIDGE_PREPARED_NO_WRITE');
    }catch(e){return done(false,['COMMON_BASE_STALE','DOMAIN_REVISION_MISMATCH','PROFILE_MISMATCH','COMMON_REFUSED'].includes(e?.code)?e.code:'BRIDGE_REFUSED');}
  }
  if(a.type==='bridge.confirm'){
    if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');
    if(!canConfigure()||!runtime||!bridgeDraft)return done(false,'BRIDGE_UNAVAILABLE');
    try{const current=read();if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');if(viewRevision!==a.expectedViewRevision)return done(false,'STALE_VIEW');if(current.document.revision!==bridgeDraft.expectedDomainRevision||current.document.selectedProfileId!==bridgeDraft.localCommand.profileId)return done(false,'BRIDGE_STALE');editOwned(bridgeDraft.localCommand);bridgeDraft=null;viewRevision++;return done(true,'LOCAL_INTENT_SAVED');}
    catch(e){bridgeDraft=null;viewRevision++;return done(false,allowedDomainErrors.has(e?.code)?e.code:'LOCAL_EDIT_REFUSED');}
  }
  if(['apply','rollback','mapping.apply','macro.apply','profile.apply','text.apply','hid','send'].includes(a.type))return done(false,'MUTATION_DISABLED');
  if(!canConfigure()||runtime===null)return done(false,'LOCAL_DOMAIN_UNAVAILABLE');
  let result;try{result=read();}catch{return done(false,'LOCAL_DOMAIN_UNAVAILABLE');}
  if(viewRevision!==a.expectedViewRevision)return done(false,'STALE_VIEW');
  const d=result.document,p=d.profiles.find(p=>p.profileId===d.selectedProfileId);
  if(a.type==='source.select'){
    if(!known.some(k=>k.id===a.id))return done(false,'UNKNOWN_PHYSICAL_POSITION');
    if(sourceId!==a.id){sourceId=a.id;viewRevision++;}return done(true,'LOCAL_SOURCE_SELECTED');
  }
  if(readOnlyReason)return done(false,'RECONCILIATION_REQUIRED');
  const source=known.find(k=>k.id===sourceId);
  let cmd;const local=(operation,fields={})=>({operation,expectedRevision:d.revision,profileId:p.profileId,...fields});
  try{
   switch(a.type){
    case 'profile.create':cmd=local('profile.create',{profileId:nextId('profile',d.profiles.map(x=>x.profileId))});break;
    case 'profile.clone':cmd=local('profile.clone',{targetProfileId:nextId('profile',d.profiles.map(x=>x.profileId))});break;
    case 'profile.select':cmd=local('profile.select',{profileId:a.profileId});break;
    case 'profile.delete':cmd=local('profile.delete',{profileId:a.profileId});break;
    case 'macro.define':{
      if(!safeTemplate(a.template,MACRO_TEMPLATES)||a.macroId!==undefined&&!p.macros.some(m=>m.macroId===a.macroId))return done(false,'UNKNOWN_FIXTURE_TEMPLATE');
      const macroId=a.macroId??nextId('macro',p.macros.map(m=>m.macroId));cmd=local('macro.put',{macro:{macroId,steps:MACRO_TEMPLATES[a.template]}});break;
    }
    case 'macro.delete':cmd=local('macro.delete',{macroId:a.macroId});break;
    case 'text.define':{
      if(!safeTemplate(a.template,TEXT_TEMPLATES)||a.textId!==undefined&&!p.texts.some(t=>t.textId===a.textId))return done(false,'UNKNOWN_FIXTURE_TEMPLATE');
      const textId=a.textId??nextId('text',p.texts.map(t=>t.textId));cmd=local('text.put',{text:{textId,origin:'explicit-fixture-input',value:TEXT_TEMPLATES[a.template]}});break;
    }
    case 'text.delete':cmd=local('text.delete',{textId:a.textId});break;
    case 'assignment.key':case 'assignment.macro':case 'assignment.text':{
      if(!source)return done(false,'UNKNOWN_PHYSICAL_POSITION');
      const act=a.type==='assignment.key'?{kind:'key-to-key',destinationUsage:a.destinationUsage}:a.type==='assignment.macro'?{kind:'macro-binding',macroId:a.macroId}:{kind:'text-binding',textId:a.textId};
      cmd=local('assignment.put',{assignment:{sourceUsage:source.usage,layer:'normal',action:act}});break;
    }
    case 'assignment.inherit':if(!source)return done(false,'UNKNOWN_PHYSICAL_POSITION');cmd=local('assignment.inherit',{sourceUsage:source.usage});break;
    case 'profile.clear-overrides':cmd=local('profile.clear-overrides');break;
    default:return done(false,'UNSUPPORTED_LOCAL_ACTION');
   }
   editOwned(cmd);bridgeDraft=null;viewRevision++;return done(true,'LOCAL_INTENT_SAVED');
  }catch(e){return done(false,allowedDomainErrors.has(e?.code)?e.code:'LOCAL_EDIT_REFUSED');}
 }
 return Object.freeze({view,action,close(){if(closed)return !fault;const ok=discard();closed=true;const v=common.view();if(v.state.selected)common.action({type:'deselect',expectedRev:v.state.snapshot.rev});viewRevision++;return ok;},templates:Object.freeze({macro:Object.freeze(Object.keys(MACRO_TEMPLATES)),text:TEXT_TEMPLATES})});
}
