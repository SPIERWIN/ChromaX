// SPDX-License-Identifier: GPL-2.0-or-later
// Validate fixed generated HTML and exercise deliberate simulated clicks in a fake DOM.
// This does not open a browser, launch an app or read physical keyboard events.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {buildHtml} from './build.mjs';
const html=readFileSync(new URL('Configurator-fixture.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]+)<\/script>/)?.[1];
const style=html.match(/<style>([\s\S]+)<\/style>/)?.[1];
assert.ok(script&&style);
assert.equal(html,buildHtml());
const hash=x=>createHash('sha256').update(x,'utf8').digest('base64');
assert.ok(html.includes(`script-src 'sha256-${hash(script)}'`));
assert.ok(html.includes(`style-src 'sha256-${hash(style)}'`));
assert.ok(html.includes("connect-src 'none'"));
assert.ok(html.includes("default-src 'none'"));
assert.match(html,/<button id="apply"[^>]+disabled/);
assert.doesNotMatch(html,/<(?:script|img|link)\b[^>]+(?:src|href)\s*=/i);
assert.doesNotMatch(script,/\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|requestDevice|hidutil|doMappingEngineAction|doRzDeviceAction)\s*\(/);
assert.doesNotMatch(script,/addEventListener\s*\(\s*['"](?:keydown|keyup|keypress|input)['"]/);
assert.doesNotMatch(script,/\b(?:localStorage|sessionStorage|clipboard|electron)\b/);
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.disabled=false;this.value='';this.textContent='';this.classList={toggle(){}};}
 replaceChildren(){this.children=[];this.value='';}
 append(child){this.children.push(child);}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(name,fn){assert.ok(['click','change'].includes(name));this.handlers[name]=fn;}
 dispatch(name){if(!this.disabled)this.handlers[name]?.();}
}
const ids=new Map();for(const m of html.matchAll(/\bid="([a-z-]+)"/g))ids.set(m[1],new Element('fixture-dom'));
const document={getElementById:id=>ids.get(id),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};
runInNewContext(script,{document},{timeout:2000,contextCodeGeneration:{strings:false,wasm:false}});
const get=id=>ids.get(id);
assert.equal(get('apply').disabled,true);
assert.equal(get('validate').disabled,true);
assert.equal(get('key-list').children.length,4);
assert.equal(get('key-list').children.filter(btn=>!btn.disabled).length,2);
const a=get('key-list').children.find(el=>el.textContent.startsWith('Demo A'));
a.dispatch('click');
assert.equal(get('destination').disabled,false);
get('destination').value='5';get('destination').dispatch('change');
assert.equal(get('propose').disabled,false);
get('propose').dispatch('click');
assert.equal(get('proposals').children.length,1);
get('validate').dispatch('click');
assert.equal(get('export').disabled,false);
get('export').dispatch('click');
const draft=JSON.parse(get('export-text').textContent);
assert.equal(draft.fixtureOnly,true);assert.equal(draft.proposals[0].sourceUsage,4);assert.equal(draft.proposals[0].destinationUsage,5);
get('undo').dispatch('click');assert.equal(get('proposals').children.length,0);assert.equal(get('export').disabled,true);
assert.equal(get('apply').disabled,true);
console.log('PASS deterministic static artifact, locked CSP, no external/native/input calls, synthetic UI selection/propose/validate/export/undo, Apply disabled');
