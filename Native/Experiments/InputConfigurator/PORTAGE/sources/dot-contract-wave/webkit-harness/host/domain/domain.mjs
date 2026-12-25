// SPDX-License-Identifier: GPL-3.0-or-later
// Original ChromaX fixture domain. No Razer/Apple/USB/input/IPC/network API.
// This module cannot apply, execute or restore a physical mapping.
export const DOMAIN='chromax.domain.fixture.v1';
export const MODEL=Object.freeze({vendorId:5426,productId:542,layoutId:4});
export const KNOWN_USAGES=Object.freeze([4,7,21,22,23,26,44]);
const MAX=32768, MAX_PROFILES=8, MAX_DEFS=8, MAX_STEPS=16, MAX_TEXT_SCALARS=64;
const exact=(x,fields)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===fields.length&&fields.every(f=>Object.hasOwn(x,f));
const req=(ok,code='INVALID_DOMAIN')=>{if(!ok)throw new DomainError(code);};
export class DomainError extends Error{constructor(code){super(code);this.code=code;}}
const revisionOK=x=>Number.isSafeInteger(x)&&x>=0;
const usage=x=>KNOWN_USAGES.includes(x);
const id=(x,type)=>typeof x==='string'&&new RegExp(`^fixture-${type}-[1-9][0-9]{0,2}(?![\\s\\S])`).test(x);
const unique=(arr,field)=>new Set(arr.map(x=>x[field])).size===arr.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const compact=x=>JSON.stringify(canonical(x));
// Bounded JSON, duplicate keys refused even when escaped to the same spelling.
function decode(raw){
  req(typeof raw==='string'&&raw.length<=MAX,'INVALID_JSON');let parsed;
  try{parsed=JSON.parse(raw);}catch{throw new DomainError('INVALID_JSON');}
  const stack=[];let i=0;
  while(i<raw.length){const c=raw[i];if(c==='"'){
    const start=i++;while(i<raw.length){if(raw[i]==='\\'){i+=2;continue;}if(raw[i++]==='"')break;}
    let j=i;while(j<raw.length&&/\s/.test(raw[j]))j++;
    if(raw[j]===':'&&stack.at(-1)?.type==='{'){const k=JSON.parse(raw.slice(start,i)),seen=stack.at(-1).keys;req(!seen.has(k),'INVALID_JSON');seen.add(k);}
  }else if(c==='{'||c==='['){stack.push({type:c,keys:new Set()});i++;}else if(c==='}'||c===']'){stack.pop();i++;}else i++;}
  return parsed;
}
function validText(t){
  // Authored declaration in a fixture, not captured text. Reject controls,
  // format chars (including bidi), invalid UTF-16, line separators; no normalization silently.
  return typeof t==='string'&&[...t].length>=1&&[...t].length<=MAX_TEXT_SCALARS&&t===t.normalize('NFC')&&
    !/\p{Cc}|\p{Cf}|\p{Cs}|\p{Zl}|\p{Zp}/u.test(t);
}
function validateMacro(m){
  req(exact(m,['macroId','steps'])&&id(m.macroId,'macro')&&Array.isArray(m.steps)&&m.steps.length>=2&&m.steps.length<=MAX_STEPS,'INVALID_MACRO');
  let total=0, events=0;const pressed=new Set();
  for(const s of m.steps){
    if(exact(s,['kind','ms'])&&s.kind==='delay'){
      req(Number.isSafeInteger(s.ms)&&s.ms>=0&&s.ms<=1000,'INVALID_MACRO');total+=s.ms;req(total<=5000,'INVALID_MACRO');
    }else if(exact(s,['kind','usage'])&&usage(s.usage)){
      if(s.kind==='press'){req(!pressed.has(s.usage),'INVALID_MACRO');pressed.add(s.usage);}
      else if(s.kind==='release'){req(pressed.has(s.usage),'INVALID_MACRO');pressed.delete(s.usage);}
      else throw new DomainError('INVALID_MACRO');
      events++;
    }else throw new DomainError('INVALID_MACRO');
  }
  req(events>=2&&pressed.size===0,'INVALID_MACRO');return m;
}
function validateText(t){req(exact(t,['textId','origin','value'])&&id(t.textId,'text')&&t.origin==='explicit-fixture-input'&&validText(t.value),'INVALID_TEXT');return t;}
function validateAssignment(a,p){
  req(exact(a,['sourceUsage','layer','action'])&&usage(a.sourceUsage)&&a.layer==='normal','INVALID_ASSIGNMENT');const k=a.action;
  if(exact(k,['kind','destinationUsage'])&&k.kind==='key-to-key')req(usage(k.destinationUsage)&&k.destinationUsage!==a.sourceUsage,'INVALID_ASSIGNMENT');
  else if(exact(k,['kind','macroId'])&&k.kind==='macro-binding')req(id(k.macroId,'macro')&&p.macros.some(m=>m.macroId===k.macroId),'MISSING_ACTION');
  else if(exact(k,['kind','textId'])&&k.kind==='text-binding')req(id(k.textId,'text')&&p.texts.some(t=>t.textId===k.textId),'MISSING_ACTION');
  else throw new DomainError('INVALID_ASSIGNMENT');
  return a;
}
export function validateDocument(raw){
  const d=decode(raw);req(exact(d,['contract','schemaVersion','fixtureOnly','model','revision','selectedProfileId','profiles'])&&d.contract===DOMAIN&&d.schemaVersion===1&&d.fixtureOnly===true&&revisionOK(d.revision),'INVALID_DOMAIN');
  req(exact(d.model,['vendorId','productId','layoutId'])&&d.model.vendorId===MODEL.vendorId&&d.model.productId===MODEL.productId&&d.model.layoutId===MODEL.layoutId,'MODEL_MISMATCH');
  req(Array.isArray(d.profiles)&&d.profiles.length>=1&&d.profiles.length<=MAX_PROFILES&&d.profiles.every(p=>exact(p,['profileId','assignments','macros','texts'])&&id(p.profileId,'profile'))&&unique(d.profiles,'profileId')&&id(d.selectedProfileId,'profile')&&d.profiles.some(p=>p.profileId===d.selectedProfileId),'INVALID_PROFILE');
  for(const p of d.profiles){
    req(Array.isArray(p.macros)&&p.macros.length<=MAX_DEFS&&Array.isArray(p.texts)&&p.texts.length<=MAX_DEFS&&Array.isArray(p.assignments)&&p.assignments.length<=KNOWN_USAGES.length,'INVALID_PROFILE');
    p.macros.forEach(validateMacro);p.texts.forEach(validateText);req(unique(p.macros,'macroId')&&unique(p.texts,'textId'),'DUPLICATE_ID');
    p.assignments.forEach(a=>validateAssignment(a,p));req(unique(p.assignments,'sourceUsage'),'DUPLICATE_ASSIGNMENT');
    p.assignments.sort((a,b)=>a.sourceUsage-b.sourceUsage);
    p.macros.sort((a,b)=>a.macroId<b.macroId?-1:a.macroId>b.macroId?1:0);
    p.texts.sort((a,b)=>a.textId<b.textId?-1:a.textId>b.textId?1:0);
  }
  d.profiles.sort((a,b)=>a.profileId<b.profileId?-1:a.profileId>b.profileId?1:0);
  return clone(d);
}
const blank=profileId=>({profileId,assignments:[],macros:[],texts:[]});
export function initialFixture(){return {contract:DOMAIN,schemaVersion:1,fixtureOnly:true,model:{...MODEL},revision:0,selectedProfileId:'fixture-profile-1',profiles:[blank('fixture-profile-1')]};}
const findProfile=(d,i)=>{const p=d.profiles.find(p=>p.profileId===i);req(!!p,'UNKNOWN_PROFILE');return p;};
const expected=(c,d)=>req(revisionOK(c.expectedRevision)&&c.expectedRevision===d.revision,'STALE_REVISION');
function put(array,field,item){const index=array.findIndex(x=>x[field]===item[field]);if(index===-1)array.push(item);else array[index]=item;}
function remove(array,field,value){const index=array.findIndex(x=>x[field]===value);req(index!==-1,'NOT_FOUND');array.splice(index,1);}
function replaceIntent(d,c){
  req(c&&typeof c==='object'&&!Array.isArray(c),'INVALID_COMMAND');expected(c,d);
  const fields=['operation','expectedRevision'];
  const shape=(...extra)=>req(exact(c,[...fields,...extra]),'INVALID_COMMAND');
  function local(...extra){shape('profileId',...extra);return findProfile(d,c.profileId);}
  switch(c.operation){
    case 'profile.create':shape('profileId');req(id(c.profileId,'profile')&&!d.profiles.some(p=>p.profileId===c.profileId),'INVALID_PROFILE');d.profiles.push(blank(c.profileId));break;
    case 'profile.clone':{shape('profileId','targetProfileId');req(id(c.targetProfileId,'profile')&&!d.profiles.some(p=>p.profileId===c.targetProfileId),'INVALID_PROFILE');d.profiles.push({...clone(findProfile(d,c.profileId)),profileId:c.targetProfileId});break;}
    case 'profile.select':shape('profileId');findProfile(d,c.profileId);d.selectedProfileId=c.profileId;break;
    case 'profile.delete':shape('profileId');req(c.profileId!==d.selectedProfileId&&d.profiles.length>1,'SELECTED_PROFILE');remove(d.profiles,'profileId',c.profileId);break;
    case 'macro.put':{const p=local('macro');validateMacro(c.macro);put(p.macros,'macroId',clone(c.macro));break;}
    case 'macro.delete':{const p=local('macroId');req(id(c.macroId,'macro'),'INVALID_MACRO');req(!p.assignments.some(a=>a.action.kind==='macro-binding'&&a.action.macroId===c.macroId),'ACTION_IN_USE');remove(p.macros,'macroId',c.macroId);break;}
    case 'text.put':{const p=local('text');validateText(c.text);put(p.texts,'textId',clone(c.text));break;}
    case 'text.delete':{const p=local('textId');req(id(c.textId,'text'),'INVALID_TEXT');req(!p.assignments.some(a=>a.action.kind==='text-binding'&&a.action.textId===c.textId),'ACTION_IN_USE');remove(p.texts,'textId',c.textId);break;}
    case 'assignment.put':{const p=local('assignment');validateAssignment(c.assignment,p);put(p.assignments,'sourceUsage',clone(c.assignment));break;}
    case 'assignment.inherit':{const p=local('sourceUsage');req(usage(c.sourceUsage),'INVALID_ASSIGNMENT');remove(p.assignments,'sourceUsage',c.sourceUsage);break;}
    case 'profile.clear-overrides':{const p=local();p.assignments=[];break;}
    case 'document.import-local-intent':{shape('snapshot','reviewedCurrent','confirmReplace');req(c.confirmReplace===true&&c.reviewedCurrent===compact(d),'REPLACEMENT_REVIEW_REQUIRED');const imported=validateDocument(c.snapshot);d.profiles=imported.profiles;d.selectedProfileId=imported.selectedProfileId;break;}
    default:throw new DomainError('UNSUPPORTED_COMMAND');
  }
}
// Stateless functional model: current and command are untrusted JSON bytes.
export function nextDocument(currentRaw,commandRaw){
  const before=validateDocument(currentRaw),d=clone(before),c=decode(commandRaw);
  replaceIntent(d,c);const checked=validateDocument(compact(d));req(compact(checked)!==compact(before),'NO_CHANGE');req(checked.revision<Number.MAX_SAFE_INTEGER,'REVISION_EXHAUSTED');checked.revision++;
  return validateDocument(compact(checked));
}
function validSlot(slot){req(slot&&typeof slot.read==='function'&&typeof slot.replaceIfCurrent==='function','INVALID_SLOT');}
function readSlot(slot){let raw;try{raw=slot.read();}catch{throw new DomainError('STORAGE_READ_FAILED');}req(raw===null||typeof raw==='string','STORAGE_READ_FAILED');if(raw!==null){try{validateDocument(raw);}catch{throw new DomainError('STORAGE_INVALID');}}return raw;}
// Shared in-process fence for facades using the exact same injected slot object.
// Not a durable generation or cross-process lock.
const slotFences=new WeakMap();
function fenceFor(slot){let f=slotFences.get(slot);if(!f){f={blocked:null,last:null};slotFences.set(slot,f);}return f;}
function observe(f,raw){
  if(raw===null){if(f.last!==null)f.blocked??={reason:'EXTERNAL_RESET',before:f.last,after:null};return;}
  const rev=validateDocument(raw).revision;
  if(f.last!==null){const lastRev=validateDocument(f.last).revision;if(rev<lastRev||(rev===lastRev&&raw!==f.last))f.blocked??={reason:'EXTERNAL_RESET',before:f.last,after:null};}
  if(!f.blocked)f.last=raw;
}
function writeSlot(slot,f,expectedRaw,next){let ok;
  const ambiguous=code=>{f.blocked={reason:code,before:expectedRaw,after:next};throw new DomainError(code);};
  try{ok=slot.replaceIfCurrent(expectedRaw,next);}catch{ambiguous('STORAGE_WRITE_FAILED');}
  if(typeof ok!=='boolean')ambiguous('STORAGE_WRITE_FAILED');
  if(!ok)throw new DomainError('CONFLICT');
  let after;try{after=readSlot(slot);}catch{ambiguous('STORAGE_VERIFY_FAILED');}if(after!==next)ambiguous('STORAGE_VERIFY_FAILED');
  f.last=next;
}
function wrap(d){return {authority:'fixture-local-intent',nativeEffect:false,realApplied:false,document:clone(d)};}
export function openDomain(slot){
  validSlot(slot);const f=fenceFor(slot);let own=null;
  function get(){const raw=readSlot(slot);observe(f,raw);return raw;}
  function writable(){req(!f.blocked,'RECONCILIATION_REQUIRED');}
  function edit(commandRaw,owned){writable();const old=get();writable();req(old!==null,'NOT_INITIALIZED');const d=nextDocument(old,commandRaw),next=compact(d);own=null;writeSlot(slot,f,old,next);const r=wrap(d);if(owned){const receipt=Object.freeze({});own={receipt,before:old,after:next};return {...r,undoReceipt:receipt};}return r;}
  return Object.freeze({
    read(){const raw=get();return raw===null?null:wrap(validateDocument(raw));},
    initialize(){writable();const raw=get();writable();req(raw===null,'ALREADY_INITIALIZED');const d=initialFixture();writeSlot(slot,f,null,compact(d));return wrap(d);},
    exportLocalIntent(){const raw=get();req(raw!==null,'NOT_INITIALIZED');return compact(validateDocument(raw));},
    edit(commandRaw){return edit(commandRaw,false);},
    editOwned(commandRaw){return edit(commandRaw,true);},
    undoOwned(receipt){writable();req(own&&own.receipt===receipt,'UNDO_NOT_OWNED');const attempt=own;own=null;const old=get();writable();req(old===attempt.after,'UNDO_CONFLICT');const d=validateDocument(attempt.before),now=validateDocument(old);req(now.revision<Number.MAX_SAFE_INTEGER,'REVISION_EXHAUSTED');d.revision=now.revision+1;const next=compact(d);writeSlot(slot,f,old,next);return wrap(d);},
    reconciliationStatus(){return {blocked:!!f.blocked,reason:f.blocked?.reason??null,nativeEffect:false,realApplied:false};},
    reconcileRead(){req(!!f.blocked,'NO_RECONCILIATION_PENDING');let observed;try{observed=readSlot(slot);}catch{return {blocked:true,comparison:'unreadable',observedRevision:null,nativeEffect:false,realApplied:false};}const b=f.blocked;return {blocked:true,comparison:b.reason==='EXTERNAL_RESET'?'external-reset':observed===b.after?'candidate-present':observed===b.before?'previous-present':'divergent',observedRevision:observed===null?null:validateDocument(observed).revision,nativeEffect:false,realApplied:false};}
  });
}
