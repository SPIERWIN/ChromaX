// SPDX-License-Identifier: GPL-3.0-or-later
// ChromaX-owned, synthetic-only protocol. NOT a Razer/AppEngine API.
export const CONTRACT = 'chromax.common.v1';
export const SCHEMA_VERSION = 1;
export const ROUTES = Object.freeze(['community-mock', 'appengine-unavailable']);
export const OPERATIONS = Object.freeze([
  'discovery','identity','state.read','mapping.read','mapping.propose','mapping.apply',
  'macro.read','macro.propose','macro.apply','profile.read','profile.propose','profile.apply','rollback'
]);
const READ = ['discovery','identity','state.read','mapping.read','macro.read','profile.read'];
const PROPOSE = ['mapping.propose','macro.propose','profile.propose'];
const MUTATE = ['mapping.apply','macro.apply','profile.apply','rollback'];
const DEVICE = 'fixture-ornata-542';
const PROFILE = 'fixture-profile-1';
const ALT_PROFILE = 'fixture-profile-2';
const MACRO = 'fixture-macro-1';
const REVISION = 0;
// Selected fixture vocabulary, solely to bound mock plans. No physical correspondence or observation.
const USAGES = Object.freeze([0x04,0x07,0x15,0x16,0x17,0x1a,0x2c]);
const requestIdOK = x => typeof x === 'string' && /^req-[0-9]{1,6}(?![\s\S])/.test(x);
const exact = (x, fields) => !!x && typeof x==='object' && !Array.isArray(x) &&
  Object.getPrototypeOf(x)===Object.prototype && Object.keys(x).length===fields.length && fields.every(f=>Object.hasOwn(x,f));
const inSet=(x,set)=>set.includes(x);
const isUsage=x=>inSet(x,USAGES);
const capabilityTable = ()=>Object.fromEntries(OPERATIONS.map(op=>[op, MUTATE.includes(op)?'unavailable':'simulation-only']));
function device() {return {deviceRef:DEVICE, model:{vendorId:5426,productId:542,kind:'keyboard'},state:'simulated',capabilities:capabilityTable(),evidence:'fixture-only'};}
function snapshot(){return {deviceRef:DEVICE,profileId:PROFILE,revision:REVISION,mappings:[],macroBindings:[],evidence:'fixture-only'};}
function envelope(req,outcome,error,result=null){return {
  schemaVersion:SCHEMA_VERSION,
  requestId:requestIdOK(req?.requestId)?req.requestId:null,
  route:inSet(req?.route,ROUTES)?req.route:null,
  operation:inSet(req?.operation,OPERATIONS)?req.operation:null,
  outcome, authority:outcome==='ok'?'fixture-only':'none', nativeEffect:false, result, error
};}
function validPayload(op,p) {
  if(op==='discovery')return exact(p,[]);
  if(READ.includes(op))return exact(p,['deviceRef']) && p.deviceRef===DEVICE;
  if(MUTATE.includes(op))return exact(p,['deviceRef']) && p.deviceRef===DEVICE;
  const base=['deviceRef','profileId','revision'];
  if(!p||p.deviceRef!==DEVICE||p.profileId!==PROFILE||!Number.isSafeInteger(p.revision)||p.revision<0)return false;
  if(op==='mapping.propose')return exact(p,[...base,'sourceUsage','destinationUsage','layer']) && p.layer==='normal' && isUsage(p.sourceUsage) && isUsage(p.destinationUsage) && p.sourceUsage!==p.destinationUsage;
  if(op==='macro.propose')return exact(p,[...base,'sourceUsage','macroRef','layer']) && p.layer==='normal' && isUsage(p.sourceUsage) && p.macroRef===MACRO;
  if(op==='profile.propose')return exact(p,[...base,'targetProfileId']) && p.targetProfileId===ALT_PROFILE; // inactive fixture slot, no switch
  return false;
}
function plan(op,p){
  const base={deviceRef:DEVICE,profileId:PROFILE,baseRevision:REVISION,mode:'draft-only',willWrite:false};
  if(op==='mapping.propose')return {...base,change:{kind:'key-to-key',sourceUsage:p.sourceUsage,destinationUsage:p.destinationUsage,layer:'normal'}};
  if(op==='macro.propose')return {...base,change:{kind:'macro-binding',sourceUsage:p.sourceUsage,macroRef:MACRO,layer:'normal'}};
  if(op==='profile.propose')return {...base,change:{kind:'select-profile',targetProfileId:ALT_PROFILE}};
  throw Error('internal fixture invariant');
}
function dispatchParsed(req){
  const refuse=code=>envelope(req,'refused',code);
  const ok=value=>envelope(req,'ok',null,value);
  if(!exact(req,['schemaVersion','requestId','route','operation','payload']))return refuse('INVALID_ENVELOPE');
  if(req.schemaVersion!==SCHEMA_VERSION)return refuse('UNSUPPORTED_VERSION');
  if(!requestIdOK(req.requestId)||!inSet(req.route,ROUTES)||!inSet(req.operation,OPERATIONS))return refuse('INVALID_ENVELOPE');
  // Native route is a refusal sentinel, precisely NOT an endpoint or adapter.
  // Do not invoke/inspect/connect anything when unqualified, including discovery.
  if(req.route==='appengine-unavailable')return refuse('NATIVE_ADAPTER_UNAVAILABLE');
  if(!validPayload(req.operation,req.payload))return refuse('INVALID_PAYLOAD');
  if(MUTATE.includes(req.operation))return refuse('MUTATION_DISABLED');
  if(PROPOSE.includes(req.operation)&&req.payload.revision!==REVISION)return refuse('STALE_REVISION');
  switch(req.operation){
    case 'discovery':return ok({devices:[device()]});
    case 'identity':return ok(device());
    case 'state.read':return ok({deviceRef:DEVICE,profileId:PROFILE,revision:REVISION,state:'simulated',nativeMapping:'not-attested',nativeMacroSelector:'not-attested',rgb:'not-observed',evidence:'fixture-only'});
    case 'mapping.read':return ok(snapshot());
    case 'macro.read':return ok({deviceRef:DEVICE,profileId:PROFILE,revision:REVISION,macros:[{macroRef:MACRO,kind:'fixture-sequence',stepCount:2}],bindings:[],evidence:'fixture-only'});
    case 'profile.read':return ok({deviceRef:DEVICE,activeProfileId:PROFILE,revision:REVISION,profiles:[{profileId:PROFILE},{profileId:ALT_PROFILE}],evidence:'fixture-only'});
    case 'mapping.propose':case 'macro.propose':case 'profile.propose':return ok(plan(req.operation,req.payload));
    default:return refuse('INVALID_ENVELOPE');
  }
}
// Wire entry point: only JSON text, explicit max bound, no arbitrary objects/getters.
// This parser intentionally refuses duplicate keys (incl escaped-equivalent names).
// JSON.parse first validates syntax. Scan syntax without ever exposing field values.
function noDuplicateKeys(text){
  const stack=[];let i=0;
  while(i<text.length){
    const c=text[i];
    if(c==='"'){
      const start=i++; while(i<text.length){if(text[i]==='\\'){i+=2;continue;}if(text[i++]==='"')break;}
      let j=i;while(j<text.length&&/\s/.test(text[j]))j++;
      if(text[j]===':' && stack.at(-1)?.type==='{') {const k=JSON.parse(text.slice(start,i));const seen=stack.at(-1).keys;if(seen.has(k))return false;seen.add(k);}
    }else if(c==='{'||c==='['){stack.push({type:c,keys:new Set()});i++;}else if(c==='}'||c===']'){stack.pop();i++;}else{i++;}
  }return true;
}
export function dispatchJson(raw){
  if(typeof raw!=='string'||raw.length>4096)return envelope(null,'refused','INVALID_JSON');
  let parsed;try{parsed=JSON.parse(raw);if(!noDuplicateKeys(raw))return envelope(null,'refused','INVALID_JSON');}catch{return envelope(null,'refused','INVALID_JSON');}
  return dispatchParsed(parsed);
}
