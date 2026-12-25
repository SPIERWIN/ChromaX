// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {session,dom,script,until} from './harness.mjs';
const host=process.env.CX_STARTUP_TEST_HOST;
const {startupFromView,decodeResponse}=await import(host+'/startup.mjs');

test('original runner: cold, fictitious profile, purge and fresh process',async t=>{
 const s=session(t);let r=await s.send('view');
 assert.equal(r.startup.reason,'NATIVE_ADAPTER_UNAVAILABLE');
 const action=async(type,extra={})=>r=await s.send('action',{type,expectedViewRevision:r.view.viewRevision,...extra});
 await action('route',{route:'community-mock'});assert.equal(r.startup.reason,'SELECTION_REQUIRED');
 await action('select',{deviceRef:'fixture-ornata-542'});assert.equal(r.startup.reason,'INITIALIZATION_REQUIRED');
 await action('domain.initialize');assert.equal(r.startup.reason,'LOCAL_FIXTURE_AVAILABLE');
 assert.equal(r.view.realApplyAvailable,false);assert.equal(r.view.realRollbackAvailable,false);
 const stable=structuredClone(r.view.local);
 for(const type of ['mapping.apply','macro.apply','text.apply','profile.apply','rollback']){
   await action(type);assert.equal(r.reason,'INVALID_MESSAGE');assert.deepEqual(r.view.local,stable);
 }
 const active=structuredClone(r.view);
 assert.equal(active.known.length,7);
 assert.ok(active.known.every(k=>k.status==='synthetic-arbitrary-association'));
 assert.deepEqual(active.known.map(k=>k.usage),[4,7,21,22,23,26,44]);
 const mutations=[
   ['other model',v=>v.common.state.snapshot.items[0].model.productId=647,'CONTEXT_MISMATCH'],
   ['null item',v=>v.common.state.snapshot.items=[null],'CONTEXT_MISMATCH'],
   ['capabilities missing',v=>delete v.common.observed.capabilities,'CAPABILITIES_UNKNOWN'],
   ['capability unavailable',v=>v.common.observed.capabilities['profile.read']='unavailable','CAPABILITIES_UNAVAILABLE'],
   ['profile missing',v=>v.local.document.profiles=[],'PROFILE_MISSING'],
   ['native proof invented',v=>v.local.nativeEffect=true,'INVALID_PROFILE_PROOF'],
   ['read only',v=>v.readOnly=true,'BACKEND_NOT_WRITABLE'],
   ['stopped',v=>v.lifecycle='stopped','BACKEND_NOT_RUNNING'],
 ];
 for(const [label,change,reason] of mutations)await t.test(label,()=>{
   const v=structuredClone(active);change(v);assert.equal(startupFromView(v).reason,reason);
   assert.equal(startupFromView(v).canEdit,false);
 });
 assert.throws(()=>decodeResponse(JSON.stringify({...r,version:2}),r.id),/UNSUPPORTED_VERSION/);
 assert.throws(()=>decodeResponse(JSON.stringify(r),r.id+1),/INVALID_RESPONSE/);
 assert.equal((await s.close()).view.purge,'purged');assert.equal(s.inspect().document.revision,0);
 const reopen=session(t,s.root);let again=await reopen.send('view');
 assert.equal(again.view.local,null);assert.equal(again.view.common.state.selected,null);
 assert.equal(again.view.canUndo,false);
 for(const [type,extra] of [['route',{route:'community-mock'}],['select',{deviceRef:'fixture-ornata-542'}],['domain.initialize',{}]])
   again=await reopen.send('action',{type,expectedViewRevision:again.view.viewRevision,...extra});
 assert.equal(again.view.local.document.revision,0);assert.equal(again.view.canUndo,false);
 assert.equal((await reopen.close()).view.purge,'purged');
});

test('original bridge: explicit refusal re-reads once; CLOSED clears synthetic canvas',async t=>{
 const s=session(t);let rejectNext=false,closed=false,calls=0;
 const page=dom(script(),raw=>{calls++;s.setSerial(JSON.parse(raw).id);
   if(rejectNext){rejectNext=false;return Promise.reject(Error('INVALID_MESSAGE'));}
   if(closed)return Promise.reject(Error('CLOSED'));return s.raw(raw);
 });
 await until(()=>page.read('cached!==null&&!busy'));
 page.get('open-local').click();await until(()=>page.read('startup.phase==="available"&&!busy'));
 assert.equal(page.get('canvas').children.length,105);
 const titles=page.get('canvas').children.flatMap(g=>g.children).filter(e=>e.textContent.includes('fixture'));
 assert.equal(titles.filter(e=>e.textContent.includes('association arbitraire')).length,7);
 assert.equal(titles.filter(e=>e.textContent.includes('sans association')).length,98);
 const before=page.read('JSON.stringify(cached.local)'),count=calls;
 rejectNext=true;await page.read('dispatch({type:"mapping.apply",expectedViewRevision:cached.viewRevision})');
 assert.equal(calls-count,2);assert.equal(page.read('broken'),false);
 assert.equal(page.read('JSON.stringify(cached.local)'),before);
 closed=true;await page.read('dispatch({type:"refresh-local",expectedViewRevision:cached.viewRevision})');
 assert.equal(page.read('cached'),null);assert.equal(page.get('canvas').children.length,0);
 assert.equal(page.get('status-panel').dataset.state,'disconnected');
 const stopped=calls;page.get('open-local').click();assert.equal(calls,stopped);
 await s.close();
});

test('fixture cell selection and reset show only synthetic associations',async t=>{
 const s=session(t);
 const page=dom(script(),raw=>{s.setSerial(JSON.parse(raw).id);return s.raw(raw);});
 const get=page.get, idle=()=>page.read('!busy');
 const open=async()=>{
   get('open-local').click();
   await until(()=>idle() && get('status-panel').dataset.state==='ready');
 };
 const prompt='Choisir une des sept associations arbitraires, ici ou sur le canvas.';
 const cell=n=>get('canvas').children.find(g=>g.attrs['data-position']==='synthetic-cell-'+n);
 const tooltip=n=>cell(n).children.find(e=>e.localName==='title').textContent;
 const expectUnselected=()=>{
   assert.equal(get('source-label').textContent,prompt);
   assert.equal(get('event').textContent,'Runtime temporaire fictif démarré et relu.');
   assert.ok(get('source-list').children.every(b=>b.attrs['aria-pressed']==='false'));
 };
 await until(()=>idle() && get('status-panel').dataset.state==='native');
 await open();
 expectUnselected();
 const usages=[4,7,21,22,23,26,44];
 for(let n=1;n<=105;n++){
   const suffix=n<=usages.length?'association arbitraire '+usages[n-1]+', fixture uniquement':'sans association dans cette fixture';
   assert.equal(tooltip(n),'Cell '+n+' — '+suffix);
 }
 cell(1).click();
 await until(idle);
 assert.equal(get('source-list').children[0].attrs['aria-pressed'],'true');
 assert.equal(get('source-label').textContent,'Position synthetic-cell-1 — alias Cell 1, usage arbitraire 4 (fixture uniquement).');
 assert.equal(get('event').textContent,'Position fictive sélectionnée, aucune frappe observée.');
 // Scope the negative check to association labels; catalogue and engine history are separate.
 for(const id of ['source-list','destination-list','source-label','event','canvas']){
   const check=e=>{assert.doesNotMatch(e.textContent,/historiqu|de référence/i);e.children.forEach(check);};
   check(get(id));
 }
 get('deselect').click();
 await until(idle);
 assert.equal(get('event').textContent,'Sélection et intentions effacées.');
 assert.equal(get('canvas').children.length,0);
 await open();
 expectUnselected();
 await s.close();
});

test('late response after timeout stays discarded by original bridge',async()=>{
 let release;
 const page=dom(script(),()=>new Promise(resolve=>{release=resolve;}),
   {setTimeout:(fn,ms)=>setTimeout(fn,ms===6000?10:ms),clearTimeout});
 await until(()=>page.read('broken'));release('{}');
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.equal(page.read('startup.reason'),'RESPONSE_TIMEOUT');
 assert.equal(page.read('cached'),null);assert.equal(page.get('canvas').children.length,0);
});

test('assembled Swift retains pinned close barrier (static, not WKWebView)',()=>{
 const swift=readFileSync(host+'/main.swift','utf8');
 assert.match(swift,/func windowWillClose/);
 assert.match(swift,/closingWindow === window else\{return\}\s+terminating=true\s+\}/);
 assert.match(swift,/!self.terminating,self.session === s/);
 assert.match(swift,/replyHandler\(nil,"CLOSED"\);return/);
 assert.match(swift,/if finishRequested\{return .terminateLater\};finishRequested=true/);
});

test('children discard fictitious secrets and NODE_OPTIONS even if parent is poisoned',async t=>{
 const names=['NODE_OPTIONS','PORTAGE_FAKE_SECRET','GITHUB_TOKEN','AWS_SECRET_ACCESS_KEY'];
 const saved=names.map(n=>process.env[n]);
 // No file exists at this path: inheriting the option makes a Node child fail.
 process.env.NODE_OPTIONS='--require=/nonexistent-portage-preload.cjs';
 for(const name of names.slice(1))process.env[name]='fictitious-sentinel-only';
 try{
   const s=session(t);
   assert.equal((await s.send('view')).ok,true);
   // Also exercise the repository directly from the poisoned parent.
   const {openFixture}=await import(host+'/package/Native/Experiments/InputConfigurator/durable-fixture-108/adapter.mjs');
   assert.equal(openFixture(s.root).read().document,'');
   await s.close();
 }finally{
   names.forEach((name,i)=>{if(saved[i]===undefined)delete process.env[name];else process.env[name]=saved[i];});
 }
});
