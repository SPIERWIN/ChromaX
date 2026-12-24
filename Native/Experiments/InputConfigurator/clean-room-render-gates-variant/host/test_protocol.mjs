// SPDX-License-Identifier: GPL-2.0-or-later
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MessageChannel} from 'node:worker_threads';
import {makeFixture} from './fixture.mjs';
import {strictJSON,makeBackend,makeClient,createSession} from './protocol.mjs';
const request=(id,op,args={})=>JSON.stringify({v:1,id,op,args});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function raw(mode){const c=new MessageChannel();let fatal=0;const b=makeBackend(c.port2,mode,makeFixture(),()=>fatal++);return {
 send:s=>c.port1.postMessage(s),reply:s=>new Promise(resolve=>{c.port1.once('message',x=>resolve(JSON.parse(x)));c.port1.postMessage(s);}),
 transfer:(s,p)=>c.port1.postMessage(s,[p]),fatal:()=>fatal,close:()=>{b.close();c.port1.close();c.port2.close();}
 };}
const keys=makeFixture().keys.filter(k=>k.eligible).map(k=>k.id);
const [a,b,c]=keys;
function state(mode,revision=0,draft=[]){return {identity:'chromax-community-fixture',geometry:'host-fixture-iso105-v1',profile:mode==='no-profile'?null:'fixture-profile',canPropose:mode==='proposal',canApply:false,revision,draft};}
test('strict JSON duplicate including escaped key, nested duplicate, bounded UTF8, malformed grammar',()=>{
 for(const bad of ['{"a":1,"a":2}','{"a":1,"\\u0061":2}','{"b":{"a":1,"a":2}}','{"n":01}','[1,]','{"a":NaN}','{"a":1}x','"'+ 'é'.repeat(9000)+'"',{},'['.repeat(20)+'0'+']'.repeat(20)])assert.throws(()=>strictJSON(bad));
 assert.equal(strictJSON(' {"a":[1,true,null,{"b":"ok"}]} ').a[3].b,'ok');
});
for(const mode of ['no-profile','no-capability','proposal']){
 test(mode+' initial state, unsupported apply and unchanged view',async()=>{const r=raw(mode);try{
  assert.deepEqual((await r.reply(request(1,'view'))).state,state(mode));
  assert.equal((await r.reply(request(2,'apply'))).error,'unsupported_op');
  assert.equal((await r.reply(request(3,'view',{bad:true}))).error,'invalid_args');
  if(mode!=='proposal')assert.equal((await r.reply(request(4,'propose',{revision:0,from:a,to:b}))).error,'unavailable');
  assert.deepEqual((await r.reply(request(mode==='proposal'?4:5,'view'))).state,state(mode));
 }finally{r.close();}});}
test('accepted proposal, duplicate/unknown/self and stale revision atomic, undo twice',async()=>{const r=raw('proposal');try{
 assert.equal((await r.reply(request(1,'propose',{revision:0,from:a,to:b}))).state.revision,1);
 for(const [id,args,error] of [[2,{revision:1,from:a,to:c},'invalid_args'],[3,{revision:1,from:'bad',to:b},'invalid_args'],[4,{revision:1,from:c,to:c},'invalid_args'],[5,{revision:0,from:c,to:b},'stale_revision'],[6,{revision:1,from:c,to:b,extra:1},'invalid_args']])assert.equal((await r.reply(request(id,'propose',args))).error,error);
 assert.deepEqual((await r.reply(request(7,'view'))).state,state('proposal',1,[{from:a,to:b}]));
 assert.deepEqual((await r.reply(request(8,'undo',{revision:1}))).state,state('proposal',2));
 assert.deepEqual((await r.reply(request(9,'undo',{revision:2}))).state,state('proposal',2));
 }finally{r.close();}});
for(const [name,bad] of [['version',JSON.stringify({v:2,id:1,op:'view',args:{}})],['sequence',request(2,'view')],['duplicate key','{"v":1,"id":1,"id":1,"op":"view","args":{}}'],['object',{v:1,id:1,op:'view',args:{}}],['envelope extra','{"v":1,"id":1,"op":"view","args":{},"x":1}']]){
 test('fatal '+name,async()=>{const r=raw('proposal');try{r.send(bad);await delay(15);assert.equal(r.fatal(),1);}finally{r.close();}});
}
test('transfer ports rejected even with valid JSON',async()=>{const r=raw('proposal'),c=new MessageChannel();try{r.transfer(request(1,'view'),c.port2);await delay(15);assert.equal(r.fatal(),1);}finally{r.close();c.port1.close();c.port2.close();}});
test('sequence replay refused after accepted response',async()=>{const r=raw('proposal');try{await r.reply(request(1,'view'));r.send(request(1,'view'));await delay(15);assert.equal(r.fatal(),1);}finally{r.close();}});
test('client one in flight, scenario changes reset, prior closed session cannot request',async()=>{let s=createSession('proposal');try{
 const initial=s.request('view',{});await assert.rejects(s.request('view',{}),/busy/);assert.equal((await initial).state.revision,0);
 assert.equal((await s.request('propose',{revision:0,from:a,to:b})).state.revision,1);
 s.close();await assert.rejects(s.request('view',{}),/closed/);
 s=createSession('no-profile');assert.deepEqual(JSON.parse(JSON.stringify((await s.request('view',{})).state)),state('no-profile'));
 }finally{s.close();}});
test('expired client callback closes pending and ignores late old port',async()=>{const c=new MessageChannel();let fatal=0;const cl=makeClient(c.port1,'proposal',{timeoutMs:25,onFatal:()=>fatal++});try{
 await assert.rejects(cl.request('view',{}),/expired/);assert.equal(fatal,1);
 c.port2.postMessage(JSON.stringify({v:1,id:1,state:state('proposal')}));await delay(10);assert.equal(fatal,1);
 await assert.rejects(cl.request('view',{}),/closed/);
 }finally{cl.close();c.port2.close();}});
for(const [label,reply] of [['wrong id',{v:1,id:2,state:state('proposal')}],['native apply flag',{v:1,id:1,state:{...state('proposal'),canApply:true}}],['wrong geometry',{v:1,id:1,state:{...state('proposal'),geometry:'bad'}}],['wrong profile',{v:1,id:1,state:{...state('proposal'),profile:null}}],['initial nonzero revision',{v:1,id:1,state:state('proposal',1)}]]){
 test('client ignores incoherent '+label,async()=>{const c=new MessageChannel();let fatal=0;const cl=makeClient(c.port1,'proposal',{onFatal:()=>fatal++});try{
 c.port2.once('message',()=>c.port2.postMessage(JSON.stringify(reply)));
 await assert.rejects(cl.request('view',{}),/invalid_response/);assert.equal(fatal,1);
 }finally{cl.close();c.port2.close();}});
}
test('client rejects fabricated accepted mutation with incorrect revision or draft',async()=>{const c=new MessageChannel();const cl=makeClient(c.port1,'proposal');try{
 c.port2.once('message',()=>c.port2.postMessage(JSON.stringify({v:1,id:1,state:state('proposal')})));
 await cl.request('view',{});
 c.port2.once('message',()=>c.port2.postMessage(JSON.stringify({v:1,id:2,state:state('proposal',1,[{from:b,to:a}])})));
 await assert.rejects(cl.request('propose',{revision:0,from:a,to:b}),/invalid_response/);
 }finally{cl.close();c.port2.close();}});
test('fixture mismatch refuses opening',()=>{let f=makeFixture();f.keys.pop();assert.throws(()=>createSession('proposal',{fixture:f}),/Fixture originale exacte/);});
