// SPDX-License-Identifier: GPL-3.0-or-later
// Local, synthetic bridge between the pinned selector and canonical ChromaX contract v1.
// This is an in-process pure JSON dispatch, not any Razer transport.
import {dispatchJson,OPERATIONS} from './contract.mjs';
import {initialState,transition,ROUTES,FIXTURE} from './selector.mjs';
const DEVICE=FIXTURE.deviceRef;
const MUTATIONS=['mapping.apply','macro.apply','profile.apply','rollback'];
const CAPABILITIES=Object.freeze(Object.fromEntries(OPERATIONS.map(op=>[op,MUTATIONS.includes(op)?'unavailable':'simulation-only'])));
const EXPECTED_DEVICE=Object.freeze({deviceRef:DEVICE,model:FIXTURE.model,state:'simulated',capabilities:CAPABILITIES,evidence:'fixture-only'});
const EXPECTED_STATE=Object.freeze({deviceRef:DEVICE,profileId:'fixture-profile-1',revision:0,state:'simulated',nativeMapping:'not-attested',nativeMacroSelector:'not-attested',rgb:'not-observed',evidence:'fixture-only'});
const EXPECTED_DRAFT=Object.freeze({deviceRef:DEVICE,profileId:EXPECTED_STATE.profileId,baseRevision:0,mode:'draft-only',willWrite:false,change:Object.freeze({kind:'key-to-key',sourceUsage:4,destinationUsage:22,layer:'normal'})});
function isPlain(x){return x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;}
function equalExact(a,b){
  if(a===b)return true;
  if(Array.isArray(b))return Array.isArray(a)&&a.length===b.length&&b.every((v,i)=>equalExact(a[i],v));
  if(!isPlain(a)||!isPlain(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&equalExact(a[k],b[k]));
}
const allowedErrors=new Set(['INVALID_JSON','INVALID_ENVELOPE','UNSUPPORTED_VERSION','NATIVE_ADAPTER_UNAVAILABLE','INVALID_PAYLOAD','MUTATION_DISABLED','STALE_REVISION']);
const envelopeFields=['schemaVersion','requestId','route','operation','outcome','authority','nativeEffect','result','error'];
function validEnvelope(r,request){
 if(!isPlain(r)||Object.keys(r).length!==envelopeFields.length||!envelopeFields.every(k=>Object.hasOwn(r,k)))return false;
 if(r.schemaVersion!==1||r.requestId!==request.requestId||r.route!==request.route||r.operation!==request.operation||r.nativeEffect!==false)return false;
 if(r.outcome==='ok')return r.authority==='fixture-only'&&r.error===null&&r.result!==null;
 return r.outcome==='refused'&&r.authority==='none'&&r.result===null&&allowedErrors.has(r.error);
}
// Injected dispatcher exists only for deterministic tests; the HTML uses canonical dispatchJson.
export function makeController(dispatch=dispatchJson){
 let state=initialState(),serial=0,discovery='unverified',observed=null,draft=null;
 const route=()=>state.snapshot.route;
 function call(operation,payload){
   if(serial>=999999)return null;
   const request={schemaVersion:1,requestId:`req-${++serial}`,route:route(),operation,payload};
   try{const response=dispatch(JSON.stringify(request));return validEnvelope(response,request)?response:null;}catch{return null;}
 }
 function discover(){
   observed=null;draft=null;
   const result=call('discovery',{});
   if(route()===ROUTES.NATIVE){discovery=result?.outcome==='refused'&&result.error==='NATIVE_ADAPTER_UNAVAILABLE'?'native-refused':'contract-invalid';return;}
   discovery=result?.outcome==='ok'&&equalExact(result.result,{devices:[EXPECTED_DEVICE]})?'fixture-discovered':'contract-invalid';
 }
 function view(){return Object.freeze({state,discovery,observed,draft,canSelect:route()===ROUTES.COMMUNITY&&discovery==='fixture-discovered'&&!state.selected,canPropose:!!state.selected&&observed!==null&&draft===null,realApplyAvailable:false,realRollbackAvailable:false});}
 function outcome(ok,reason){return Object.freeze({ok,reason,view:view()});}
 function action(a){
   if(!a||!Number.isSafeInteger(a.expectedRev)||a.expectedRev!==state.snapshot.rev)return outcome(false,'stale-or-invalid-revision');
   if(a.type==='select'){
     if(route()!==ROUTES.COMMUNITY||discovery!=='fixture-discovered'||a.deviceRef!==DEVICE)return outcome(false,'device-not-selectable');
     if(state.selected)return outcome(true,'unchanged');
     const identity=call('identity',{deviceRef:DEVICE});
     if(identity?.outcome!=='ok'||!equalExact(identity.result,EXPECTED_DEVICE)){discovery='contract-invalid';observed=null;draft=null;return outcome(false,'identity-not-verified');}
     const read=call('state.read',{deviceRef:DEVICE});
     if(read?.outcome!=='ok'||!equalExact(read.result,EXPECTED_STATE)){discovery='contract-invalid';observed=null;draft=null;return outcome(false,'state-not-verified');}
     const local=transition(state,a);if(!local.ok)return outcome(false,local.reason);
     state=local.state;observed=Object.freeze({deviceRef:DEVICE,profileId:EXPECTED_STATE.profileId,revision:0,authority:'fixture-only',nativeMapping:'not-attested',nativeMacroSelector:'not-attested',rgb:'not-observed',capabilities:CAPABILITIES});
     return outcome(true,'simulation-selected-contract-verified');
   }
   if(a.type==='proposal-demo'){
     if(route()!==ROUTES.COMMUNITY||discovery!=='fixture-discovered'||!state.selected||observed===null||draft!==null)return outcome(false,'proposal-not-available');
     // Only one known illustrative fixture pair; no key events, configurable usages or system writes.
     const response=call('mapping.propose',{deviceRef:observed.deviceRef,profileId:observed.profileId,revision:observed.revision,sourceUsage:4,destinationUsage:22,layer:'normal'});
     if(response?.outcome!=='ok'||!equalExact(response.result,EXPECTED_DRAFT)){
       // Do not preserve a selection if the contract became inconsistent.
       state=transition(state,{type:'deselect',expectedRev:state.snapshot.rev}).state;discovery='contract-invalid';observed=null;draft=null;return outcome(false,'proposal-not-verified');
     }
     draft=EXPECTED_DRAFT;return outcome(true,'draft-only-no-write');
   }
   // The UI/client has no execution or rollback endpoint, regardless of descriptor.
   if(MUTATIONS.includes(a.type)||['apply','mapping','macro','profile','hid','send'].includes(a.type))return outcome(false,'mutation-disabled');
   const previous=state;
   const local=transition(state,a);if(!local.ok)return outcome(false,local.reason);
   state=local.state;
   if(state!==previous){
     if(a.type==='route'||a.type==='refresh-local')discover();
     else if(a.type==='deselect'){observed=null;draft=null;}
   }
   return outcome(true,local.reason);
 }
 discover();
 return Object.freeze({view,action});
}
