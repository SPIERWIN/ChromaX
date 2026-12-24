// SPDX-License-Identifier: GPL-2.0-or-later
import {makeFixture,createHost} from './fixture.mjs';
const MODES = new Set(['no-profile','no-capability','proposal']);
const errors = new Set(['unsupported_op','invalid_args','unavailable','stale_revision']);
const eligible = new Set(makeFixture().keys.filter(k=>k.eligible).map(k=>k.id));
const exact = (x,fields) => x!==null && typeof x==='object' && !Array.isArray(x)
 && Object.keys(x).length===fields.length && fields.every(k=>Object.hasOwn(x,k));
const nat = n=>Number.isSafeInteger(n)&&n>=0;
const idValid=n=>nat(n)&&n>0;
const fail=()=>{throw Error('invalid_message');};
// Strict bounded JSON syntax / duplicate-member detector; decoded keys compared.
// Parsing only, no evaluation and no transfer objects.
function strictJSON(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>16384) fail();
 let i=0;
 const ws=()=>{while(/[\t\n\r ]/.test(raw[i]??''))i++;};
 function string(){if(raw[i]!=='"')fail();const start=i++;while(i<raw.length){const c=raw[i++];if(c==='"')return JSON.parse(raw.slice(start,i));if(c==='\\')i++;}fail();}
 function value(depth=0){
  if(depth>16)fail();ws();const c=raw[i];
  if(c==='{'){i++;const o=Object.create(null),keys=new Set();ws();if(raw[i]==='}'){i++;return o;}
   for(;;){ws();const k=string();if(keys.has(k))fail();keys.add(k);ws();if(raw[i++]!==':')fail();o[k]=value(depth+1);ws();const sep=raw[i++];if(sep==='}')return o;if(sep!==',')fail();}}
  if(c==='['){i++;const a=[];ws();if(raw[i]===']'){i++;return a;}for(;;){a.push(value(depth+1));ws();const sep=raw[i++];if(sep===']')return a;if(sep!==',')fail();}}
  if(c==='"')return string();
  const token=raw.slice(i).match(/^(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/)?.[0];
  if(!token)fail();i+=token.length;const n=JSON.parse(token);if(typeof n==='number'&&!Number.isFinite(n))fail();return n;
 }
 const result=value();ws();if(i!==raw.length)fail();return result;
}
function requestEnvelope(raw){
 const q=strictJSON(raw);
 if(!exact(q,['v','id','op','args'])||q.v!==1||!idValid(q.id)||typeof q.op!=='string')fail();
 return q;
}
function snapshotValid(s,mode){
 if(!exact(s,['identity','geometry','profile','canPropose','canApply','revision','draft'])
 ||s.identity!=='chromax-community-fixture'||s.geometry!=='host-fixture-iso105-v1'||s.canApply!==false
 ||s.profile!==(mode==='no-profile'?null:'fixture-profile')||s.canPropose!==(mode==='proposal')
 ||!nat(s.revision)||!Array.isArray(s.draft)||s.draft.length>eligible.size||(!s.canPropose&&(s.draft.length||s.revision!==0)))return false;
 const seen=new Set();
 return s.draft.every(p=>exact(p,['from','to'])&&eligible.has(p.from)&&eligible.has(p.to)&&p.from!==p.to&&!seen.has(p.from)&&!!seen.add(p.from));
}
function makeBackend(port,mode,fixture=makeFixture(),onFatal=()=>{}){
 if(!MODES.has(mode))throw Error('mode');
 const host=createHost(fixture);
 const cfg=mode==='proposal'?host.fixtureConfiguration():mode==='no-capability'?host.fixtureConfiguration('unavailable-fixture'):null;
 host.openVitrine(host.fixtureContext(),cfg);
 let next=1,closed=false;
 const close=()=>{if(!closed){closed=true;host.closeVitrine();port.close();}};
 const fatal=()=>{close();onFatal();};
 const state=()=>{const v=host.readView(),d=v.proposalEnabled?host.readDraft():null;return {
 identity:'chromax-community-fixture',geometry:'host-fixture-iso105-v1',profile:v.profileRef?'fixture-profile':null,
 canPropose:v.proposalEnabled,canApply:false,revision:d?.revision??0,draft:d?.proposals??[]};};
 port.onmessage=event=>{
  if(closed)return;
  try{
   if(event.ports?.length){for(const p of event.ports)p.close();fail();}
   const q=requestEnvelope(event.data);
   if(q.id!==next)fail();next++;
   const refuse=error=>port.postMessage(JSON.stringify({v:1,id:q.id,error}));
   const ok=()=>port.postMessage(JSON.stringify({v:1,id:q.id,state:state()}));
   if(!['view','propose','undo'].includes(q.op))return refuse('unsupported_op');
   if(q.op==='view')return exact(q.args,[])?ok():refuse('invalid_args');
   if(!exact(q.args,q.op==='propose'?['revision','from','to']:['revision'])||!nat(q.args.revision)
    ||(q.op==='propose'&&(typeof q.args.from!=='string'||typeof q.args.to!=='string')))return refuse('invalid_args');
   const s=state();if(!s.canPropose)return refuse('unavailable');
   if(q.args.revision!==s.revision)return refuse('stale_revision');
   if(q.op==='propose'){
     if(!eligible.has(q.args.from)||!eligible.has(q.args.to)||q.args.from===q.args.to||s.draft.some(p=>p.from===q.args.from))return refuse('invalid_args');
     host.propose(q.args.from,q.args.to);
   }else host.undo();
   return ok();
  }catch{fatal();}
 };
 port.onmessageerror=fatal;port.start();
 return {close};
}
function makeClient(port,mode,{onFatal=()=>{},timeoutMs=2000}={}){
 let next=1,pending=null,closed=false,last=null;
 function close(reason='closed'){
  if(closed)return;closed=true;port.close();if(pending){clearTimeout(pending.timer);pending.reject(Error(reason));pending=null;}
 }
 function fatal(reason){close(reason);onFatal(reason);}
 port.onmessage=e=>{
  if(closed)return;
  try{
   if(e.ports?.length){for(const p of e.ports)p.close();fail();}
   if(!pending)fail();
   const r=strictJSON(e.data);
   if(r.v!==1||r.id!==pending.id)fail();
   if(!(exact(r,['v','id','error'])&&errors.has(r.error))&&!(exact(r,['v','id','state'])&&snapshotValid(r.state,mode)))fail();
   if(r.state){
    const p=pending,s=r.state;
    const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x.from===b[i].from&&x.to===b[i].to);
    if(p.op==='view'){
      if(!last&&(s.revision!==0||s.draft.length))fail();
      if(last&&(s.revision<last.revision||(s.revision===last.revision&&!eq(s.draft,last.draft))))fail();
    }else{
      if(!last||!last.canPropose||p.args?.revision!==last.revision)fail();
      if(p.op==='propose'){
        if(s.revision!==last.revision+1||!eq(s.draft,[...last.draft,{from:p.args.from,to:p.args.to}]))fail();
      }else if(p.op==='undo'){
        if(s.revision!==last.revision+(last.draft.length?1:0)||!eq(s.draft,last.draft.slice(0,-1)))fail();
      }else fail();
    }
    last=JSON.parse(JSON.stringify(s));
   }
   const p=pending;pending=null;clearTimeout(p.timer);p.resolve(r);
  }catch{fatal('invalid_response');}
 };
 port.onmessageerror=()=>fatal('invalid_response');port.start();
 function request(op,args){
  if(closed||pending)return Promise.reject(Error(closed?'closed':'busy'));
  return new Promise((resolve,reject)=>{
    const id=next;let raw,parsed;
    try{raw=JSON.stringify({v:1,id,op,args});parsed=requestEnvelope(raw);}catch{reject(Error('invalid_request'));return;}
    next++;pending={id,op:parsed.op,args:parsed.args,resolve,reject,timer:setTimeout(()=>fatal('expired'),timeoutMs)};
    try{port.postMessage(raw);}catch{fatal('send_failed');}
  });
 }
 return Object.freeze({request,close});
}
function createSession(mode,{channelFactory=()=>new MessageChannel(),onFatal=()=>{},timeoutMs=2000,fixture=makeFixture()}={}){
 if(!MODES.has(mode))throw Error('mode');
 const channel=channelFactory();let client,backend,closed=false;
 const close=()=>{if(closed)return;closed=true;client?.close();backend?.close();channel.port1.close();channel.port2.close();};
 const fatal=reason=>{if(closed)return;close();onFatal(reason);};
 try{backend=makeBackend(channel.port2,mode,fixture,()=>fatal('invalid_request'));client=makeClient(channel.port1,mode,{onFatal:fatal,timeoutMs});}
 catch(e){close();throw e;}
 return Object.freeze({request:client.request,close});
}
export {strictJSON,makeBackend,makeClient,createSession};
