// SPDX-License-Identifier: GPL-3.0-or-later
// Strict DOM double and recorded PR12 fixture replies. Not a browser or WKWebView test.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const [base,candidate,replies]=process.argv.slice(2);
const rows=JSON.parse(readFileSync(replies,'utf8'));
assert.equal(rows.length,6);
assert.ok(rows.every(x=>x.response.startup.evidence==='fixture-only'));
function makeDOM(htmlPath,rendererPath) {
 const html=readFileSync(htmlPath,'utf8');
 const code=readFileSync(rendererPath,'utf8');
 assert.equal(html.split('<script>')[1].split('</script>')[0],code);
 class E {
  constructor(localName,doc){Object.assign(this,{localName,ownerDocument:doc,children:[],attrs:{},dataset:{},listeners:{},disabled:false,hidden:false,_text:''});}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
  setAttribute(k,v){this.attrs[k]=String(v);}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=[...nodes];this._text='';}
  addEventListener(k,v){this.listeners[k]=v;}
  click(){if(!this.disabled){this.onclick?.();this.listeners.click?.();}}
 }
 const elements=new Map(), all=[];
 const doc={getElementById:id=>elements.get(id)||null,createElement:tag=>create(tag),createElementNS:(_,tag)=>create(tag),querySelectorAll:tag=>all.filter(x=>x.localName===tag)};
 const create=tag=>{const e=new E(tag,doc);all.push(e);return e;};
 for(const m of html.split('<script>')[0].matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi)){
  const [tag,name,id]=m;assert.ok(!elements.has(id));
  const element=create(name);element.disabled=/\bdisabled\b/.test(tag);element.hidden=/\bhidden\b/.test(tag);
  elements.set(id,element);
 }
 let cursor=0,forceClosed=false; const calls=[];
 const postMessage=async raw=>{
  const request=JSON.parse(raw);calls.push(request);
  if(forceClosed)throw Error('CLOSED');
  const row=rows[cursor++];assert.ok(row);assert.deepEqual(request,row.request);
  return JSON.stringify(row.response);
 };
 const context=vm.createContext({document:doc,window:{webkit:{messageHandlers:{chromaxFixture:{postMessage}}}},setTimeout,clearTimeout});
 vm.runInContext(code,context);
 return {elements,get:doc.getElementById,calls,forceClosed(){forceClosed=true},read:expr=>vm.runInContext(expr,context)};
}
async function until(predicate){for(let i=0;i<500;i++){if(predicate())return;await new Promise(r=>setTimeout(r,10))}throw Error('DOM timeout');}
function compareControls(a,b){
 for(const [id,left] of a.elements){
  const right=b.get(id);assert.ok(right,id);
  assert.equal(right.disabled,left.disabled,id);assert.equal(right.hidden,left.hidden,id);
  if(left.localName==='button')assert.equal(right.textContent,left.textContent,id);
 }
}
function summary(d){return d.get('companion-overview').children[0].children.filter(x=>x.localName==='dd').map(x=>x.textContent);}
test('exact base and companion: same control gates, fixture sequence, no extra messages',async()=>{
 const a=makeDOM(base+'/Harness.html',base+'/renderer.js'), b=makeDOM(candidate+'/Harness.html',candidate+'/renderer.js');
 const both=async state=>{await until(()=>a.get('status-panel').dataset.state===state&&b.get('status-panel').dataset.state===state&&!a.read('busy')&&!b.read('busy'));compareControls(a,b);assert.deepEqual(a.calls,b.calls);};
 await both('native');
 assert.equal(summary(b).length,4); assert.match(summary(b)[0],/état courant non observé/);assert.match(summary(b)[1],/non raccordées/);assert.match(summary(b)[2],/Configurateur natif indisponible/);
 a.get('open-local').click();b.get('open-local').click();await both('ready');
 assert.equal(a.get('canvas').children.length,105);assert.equal(b.get('canvas').children.length,105);assert.match(summary(b)[2],/aucune affectation physique/);assert.match(summary(b)[3],/non attestées/);
 for(const d of [a,b])d.get('canvas').children.find(x=>x.attrs['data-position']==='synthetic-cell-1').click();
 await both('ready');assert.match(b.get('event').textContent,/aucune frappe observée/);
 a.get('deselect').click();b.get('deselect').click();await both('waiting');
 assert.equal(b.get('canvas').children.length,0);assert.match(summary(b)[2],/En attente/);
 a.forceClosed();b.forceClosed();a.get('native').click();b.get('native').click();await both('disconnected');
 assert.equal(b.get('canvas').children.length,0);assert.match(summary(b)[2],/interrompue/);
 assert.equal(a.calls.length,7);assert.equal(b.calls.length,7);
});
