import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateGeometry,exportGeometryJSON,exportGeometrySVG} from './geometry.mjs';
const fixture=()=>JSON.parse(readFileSync(new URL('fixture.json',import.meta.url),'utf8'));
const refusal=(name,edit,pattern)=>test(name,()=>{const value=fixture();edit(value);assert.throws(()=>validateGeometry(value),pattern);});

test('original fixture validated and independent canonical copy',()=>{
 const input=fixture(),before=JSON.stringify(input);const v=validateGeometry(input);
 assert.equal(v.scope,'synthetic-fixture');assert.equal(v.keys.length,4);assert.deepEqual(v.keys.map(k=>k.id),['demo-mark','demo-top-a','demo-top-b','demo-wide']);
 v.keys[0].rect.x=99;assert.equal(JSON.stringify(input),before);
});
test('canonical JSON and SVG are independent of array/object field ordering',()=>{
 const a=fixture(),b=fixture();b.keys.reverse();b.canvas={height:b.canvas.height,width:b.canvas.width};
 b.keys=b.keys.map(k=>({source:k.source,rect:{height:k.rect.height,width:k.rect.width,y:k.rect.y,x:k.rect.x},category:k.category,label:k.label,id:k.id}));
 assert.equal(exportGeometryJSON(a),exportGeometryJSON(b));assert.equal(exportGeometrySVG(a),exportGeometrySVG(b));
 assert.equal(exportGeometryJSON(JSON.parse(exportGeometryJSON(a))),exportGeometryJSON(a));
});
test('SVG escapes text and remains inert, clearly marked fixture',()=>{
 const svg=exportGeometrySVG(fixture());assert.match(svg,/<title>Synthetic geometry fixture/);assert.match(svg,/&lt;&amp;&gt;/);
 assert.doesNotMatch(svg,/<script\b|\bon\w+=|\bhref=|<image\b|<foreignObject\b|<iframe\b/i);
 assert.equal((svg.match(/<rect\b/g)||[]).length,4);
 const a=fixture();a.keys[0].label='<script>alert(1)</script>';assert.doesNotMatch(exportGeometrySVG(a),/<script\b/i);
});
test('edge-touch rectangles and negative zero canonicalized',()=>{
 const a=fixture();a.keys[0].rect={x:-0,y:0,width:1,height:1};a.keys[1].rect={x:1,y:0,width:1,height:1};
 const v=validateGeometry(a);assert.equal(v.keys.find(k=>k.id==='demo-top-a').rect.x,0);assert.equal(Object.is(v.keys.find(k=>k.id==='demo-top-a').rect.x,-0),false);
});
refusal('wrong geometry schema',v=>v.schema='geometry-v2',/synthetic fixture/);
refusal('physical, historical or real data scope rejected',v=>v.scope='measured-device',/synthetic fixture/);
refusal('actual model metadata forbidden',v=>v.productId=542,/unexpected/);
refusal('no HID usage in geometry contract',v=>v.keys[0].hid={page:7,usage:4},/unexpected/);
refusal('no LED map in geometry contract',v=>v.keys[0].led=0,/unexpected/);
refusal('no synthetic capability override',v=>v.apply=true,/unexpected/);
refusal('source claim rejected',v=>v.keys[0].source='manufacturer',/source/);
refusal('missing key field',v=>delete v.keys[0].source,/missing/);
refusal('duplicate identifier',v=>v.keys[1].id=v.keys[0].id,/duplicate/);
refusal('unsafe identifier',v=>v.keys[0].id='a\" onclick="bad"',/identifier|id/);
refusal('unknown category',v=>v.keys[0].category='device-specific',/category/);
refusal('un-normalized label',v=>v.keys[0].label='e\u0301',/label/);
refusal('control or bidi label',v=>v.keys[0].label='x\u202Ey',/label/);
refusal('zero width',v=>v.keys[0].rect.width=0,/range/);
refusal('negative coordinate',v=>v.keys[0].rect.x=-1,/range/);
refusal('non-finite coordinate',v=>v.keys[0].rect.x=Infinity,/range/);
refusal('string coordinate',v=>v.keys[0].rect.x='0.125',/range/);
refusal('overprecise coordinate',v=>v.keys[0].rect.x=0.1251,/precision/);
refusal('outside canvas',v=>v.keys[0].rect.width=5,/outside/);
refusal('overlapping rectangles',v=>v.keys[1].rect.x=0.5,/overlapping/);
refusal('empty key list',v=>v.keys=[],/dense array/);
refusal('sparse key array',v=>delete v.keys[0],/dense array/);
refusal('accessor property rejected without invocation',v=>Object.defineProperty(v.keys[0],'label',{get(){throw Error('must not call getter')},enumerable:true}),/data fields/);
refusal('unknown prototype',v=>Object.setPrototypeOf(v.keys[0],{source:'synthetic-fixture'}),/plain object/);
refusal('own prototype key refused',v=>Object.defineProperty(v.keys[0],'__proto__',{value:{},enumerable:true}),/unexpected/);

test('CLI exports identical bytes and does not create outputs',()=>{
 const cli=fileURLToPath(new URL('export.mjs',import.meta.url)),input=fileURLToPath(new URL('fixture.json',import.meta.url));
 for(const [format,expected] of [['json',exportGeometryJSON(fixture())],['svg',exportGeometrySVG(fixture())]]){
  const r=spawnSync(process.execPath,[cli,format,input],{encoding:'utf8'});assert.equal(r.status,0);assert.equal(r.stdout,expected);assert.equal(r.stderr,'');
 }
 const misuse=spawnSync(process.execPath,[cli,'invalid',input],{encoding:'utf8'});assert.equal(misuse.status,2);assert.equal(misuse.stdout,'');
});
