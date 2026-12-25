// SPDX-License-Identifier: GPL-3.0-or-later
// No browser: deterministic DOM double for the generated inline renderer.
// Bridge closure is actually delivered to the renderer; other paint states are
// invoked directly to test the presentation hook, not claimed as host replies.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const input=JSON.parse(readFileSync(0,'utf8'));
function makeDOM(html,code){
 assert.equal(html.split('<script>')[1].split('</script>')[0],code);
 const elements=new Map(),all=[],calls=[];
 class E{
   constructor(tag,doc){Object.assign(this,{localName:tag,ownerDocument:doc,children:[],attrs:{},dataset:{},listeners:{},disabled:false,hidden:false,_text:''});}
   set textContent(v){this._text=String(v);this.children=[];}
   get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
   setAttribute(k,v){this.attrs[k]=String(v);}
   append(...nodes){this.children.push(...nodes);}
   replaceChildren(...nodes){this.children=[...nodes];this._text='';}
   addEventListener(k,v){this.listeners[k]=v;}
 }
 const create=tag=>{const e=new E(tag,doc);all.push(e);return e;};
 const doc={getElementById:id=>elements.get(id)||null,createElement:create,createElementNS:(_,tag)=>create(tag),
  querySelectorAll:tag=>all.filter(e=>e.localName===tag)};
 for(const m of html.split('<script>')[0].matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi)){
  const [tag,name,id]=m;assert.ok(!elements.has(id));const e=create(name);
  e.disabled=/\bdisabled\b/.test(tag);e.hidden=/\bhidden\b/.test(tag);elements.set(id,e);
 }
 const postMessage=async raw=>{calls.push(JSON.parse(raw));throw Error('CLOSED');};
 const context=vm.createContext({document:doc,window:{webkit:{messageHandlers:{chromaxFixture:{postMessage}}}},setTimeout,clearTimeout});
 vm.runInContext(code,context);
 return {elements,calls,get:doc.getElementById,run:expr=>vm.runInContext(expr,context)};
}
const a=makeDOM(input.baseHTML,input.base),b=makeDOM(input.finalHTML,input.final);
const getDiag=()=>b.get('multidevice-diagnostics').textContent;
const compare=()=>{
 for(const [id,x] of a.elements){
  const y=b.get(id);assert.ok(y,id);
  assert.equal(y.disabled,x.disabled,id);assert.equal(y.hidden,x.hidden,id);
  if(x.localName==='button'||id==='canvas')assert.equal(y.textContent,x.textContent,id);
  if(id==='canvas')assert.equal(y.children.length,x.children.length);
 }
 assert.deepEqual(a.calls,b.calls);
};
for(let i=0;i<100;i++){
 if(a.get('status-panel').dataset.state==='disconnected'&&b.get('status-panel').dataset.state==='disconnected')break;
 await new Promise(r=>setTimeout(r,10));
}
assert.equal(a.get('status-panel').dataset.state,'disconnected');
assert.equal(b.get('status-panel').dataset.state,'disconnected');
assert.equal(a.calls.length,1);compare();assert.match(getDiag(),/Aucun modèle déclaré/);
for(const state of ['native','ready','waiting','absent','capabilities','profile','timeout','version','error','disconnected']){
 for(const side of [a,b])side.run('paintState('+JSON.stringify(state)+', null)');
 compare();
 const content=getDiag();assert.match(content,/Aucune action réelle autorisée/);
 if(state==='native'||state==='ready'){
  assert.match(content,/Produit 1200 — USB F123:0001/);assert.match(content,/Produit 1201 — USB F123:0002/);
  assert.match(content,/Témoin seulement/);assert.match(content,/Fixture synthétique seulement/);
 }else{
  assert.match(content,/Aucun modèle déclaré/);
  assert.doesNotMatch(content,/Produit 120[01]/);
 }
}
assert.equal(b.calls.length,1);
assert.ok([...b.elements.values()].every(x=>!b.get('multidevice-diagnostics').children.includes(x)||x.localName!=='button'));
const diagnostic=b.get('multidevice-diagnostics');
const traverse=e=>[e,...e.children.flatMap(traverse)];
assert.ok(traverse(diagnostic).every(e=>e.localName!=='button'&&Object.keys(e.listeners).length===0));
// Presentation failure must not interrupt the original paint or expose stale diagnostics.
for(const side of [a,b])side.run("paintState('native', null)");
assert.match(getDiag(),/Produit 1200/);
const saved=diagnostic.replaceChildren;
diagnostic.replaceChildren=()=>{throw Error('TEST_DOM_FAILURE');};
for(const side of [a,b])side.run("paintState('waiting', null)");
compare();assert.equal(diagnostic.hidden,true);
diagnostic.replaceChildren=saved;
for(const side of [a,b])side.run("paintState('disconnected', null)");
compare();assert.equal(diagnostic.hidden,false);assert.doesNotMatch(getDiag(),/Produit 1200/);
console.log('PASS: exact companion DOM double, 10 paint states, closure, purge, no extra bridge message or changed controls');
