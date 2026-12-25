// SPDX-License-Identifier: GPL-3.0-or-later
// Node child is real; DOM and WebKit delivery are doubles. Every child is reaped.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {readFileSync,mkdtempSync,readdirSync,rmdirSync,realpathSync} from 'node:fs';
import vm from 'node:vm';
const host=process.env.CX_STARTUP_TEST_HOST;
const childEnv=extra=>({PATH:'/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',LC_ALL:'C',PYTHONDONTWRITEBYTECODE:'1',...extra});
const forms=p=>[p,'/private'+p];
function entry(root,command){
 const code=realpathSync(host+'/package');
 const r=spawnSync(process.execPath,['--permission','--allow-child-process','--allow-fs-read='+code,
   ...forms(root).flatMap(p=>['--allow-fs-read='+p,'--allow-fs-write='+p]),code+'/entry.mjs',command,root],
   {env:childEnv(),encoding:'utf8',timeout:10000});
 assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
}
export const script=()=>readFileSync(host+'/renderer.js','utf8');
export function fixture(t){
 const root=mkdtempSync('/tmp/cx079-cxpack-');entry(root,'provision');
 t.after(()=>{
   const observed=entry(root,'inspect');
   const r=spawnSync('python3',['-I','-B',host+'/dispose-fixture.py','confirm-dispose',root,observed.mark],{env:childEnv(),encoding:'utf8',timeout:10000});
   assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/DURABLE_TEMPORARY_FIXTURE_DISPOSED/);
 });
 return root;
}
export function session(t,root){
 // Register child cleanup BEFORE root disposal (node:test runs hooks in order).
 const temp=mkdtempSync('/tmp/chromax-portage-engine-');
 let child,exit,pending=[],stderr='',serial=0;
 t.after(async()=>{
   if(child && child.exitCode===null && child.signalCode===null)child.stdin.end();
   if(exit)assert.equal((await exit).code,0,stderr);
   assert.deepEqual(readdirSync(temp),[]);rmdirSync(temp);
 });
 root??=fixture(t);
 child=spawn(process.execPath,['--permission','--allow-child-process',
   '--allow-fs-read='+realpathSync(host+'/../..'),
   ...[...forms(root),...forms(temp)].flatMap(p=>['--allow-fs-read='+p,'--allow-fs-write='+p]),realpathSync(host+'/host/runner.mjs')],
   {env:childEnv({TMPDIR:temp,CHROMAX_DURABLE_ROOT:root}),stdio:['pipe','pipe','pipe']});
 exit=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>{
   for(const p of pending.splice(0)){clearTimeout(p.timer);p.reject(Error('RUNNER_EXIT '+stderr));}
   resolve({code,signal});});});
 child.stderr.on('data',d=>{stderr+=d;});
 createInterface({input:child.stdout}).on('line',line=>{const p=pending.shift();if(p){clearTimeout(p.timer);p.resolve(line);}});
 const raw=text=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{child.stdin.end();reject(Error('RUNNER_TIMEOUT '+stderr));},10000);
   pending.push({resolve,reject,timer});child.stdin.write(text+'\n');
 });
 const send=async(operation,action)=>JSON.parse(await raw(JSON.stringify({version:1,id:++serial,operation,...(action?{action}:{})})));
 const close=async()=>{const r=await send('close');assert.equal(r.ok,true);assert.ok(['purged','not-needed'].includes(r.view.purge));child.stdin.end();assert.equal((await exit).code,0,stderr);assert.deepEqual(readdirSync(temp),[]);return r;};
 return {send,raw,close,root,setSerial:n=>{serial=n;},inspect:()=>entry(root,'inspect')};
}
class Element {
 constructor(){this.children=[];this.attrs={};this.dataset={};this.listeners={};this.textContent='';this.disabled=false;this.hidden=false;}
 setAttribute(k,v){this.attrs[k]=v;}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=[...items];}
 addEventListener(k,f){this.listeners[k]=f;}
 click(){if(!this.disabled){this.onclick?.();this.listeners.click?.();}}
}
export const until=async f=>{for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('DOM_TIMEOUT');};
export function dom(code,postMessage,timers={setTimeout,clearTimeout}){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const document={getElementById:get,createElement:()=>new Element(),createElementNS:(_ns,localName)=>Object.assign(new Element(),{localName}),querySelectorAll:()=>[...elements.values()]};
 const context=vm.createContext({document,window:{webkit:{messageHandlers:{chromaxFixture:{postMessage}}}},...timers});
 vm.runInContext(code,context);
 return {get,context,read:expression=>vm.runInContext(expression,context)};
}
