import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {measurementTemplate,validateMeasurementDraft,normalizeMeasurementDraft,exportMeasurementJSON} from './measurements.mjs';
import {validateGeometry} from '../geometry.mjs';
const fixture=()=>JSON.parse(readFileSync(new URL('fixture-measurement.json',import.meta.url),'utf8'));
// Test the logic of declared manual provenance using invented, in-memory numbers only.
const fakeDeclaration=()=>{const v=fixture();v.scope='original-manual-unverified';v.provenance={method:'direct-ruler',attestations:{originalMeasurements:true,authorizedDevice:true,noVendorData:true,noPrivateIdentifiers:true}};v.keys.forEach(k=>{k.source='manual-observation-unverified';});return v;};
const refusal=(name,edit,pattern,make=fixture)=>test(name,()=>{const value=make();edit(value);assert.throws(()=>validateMeasurementDraft(value),pattern);});

test('blank template requests input and never validates without declaration',()=>{
 const t=measurementTemplate(3);assert.equal(t.keys.length,3);assert.equal(t.referencePitchMm,null);assert.equal(t.provenance.attestations.originalMeasurements,false);assert.equal(t.coverage,'partial');assert.throws(()=>validateMeasurementDraft(t),/source method/);assert.throws(()=>measurementTemplate(0));assert.throws(()=>measurementTemplate(257));
});
test('synthetic fixture retains false physical measurement declaration',()=>{
 const raw=fixture(),before=JSON.stringify(raw);const v=validateMeasurementDraft(raw);assert.equal(v.scope,'synthetic-fixture');assert.equal(v.provenance.attestations.originalMeasurements,false);assert.equal(v.coverage,'partial');assert.equal(JSON.stringify(raw),before);v.keys[0].rect.x=99;assert.equal(JSON.stringify(raw),before);
});
test('normalization generates REVIEW DRAFT not an admitted geometry-v1 fixture',()=>{
 const normalized=normalizeMeasurementDraft(fixture());assert.equal(normalized.schema,'geometry-v1-measurement-draft');assert.equal(normalized.units,'key-unit');assert.equal(normalized.canvas.width,4.2);assert.equal(normalized.keys.find(k=>k.id==='local-key-demo-two').rect.x,1.336);assert.throws(()=>validateGeometry(normalized));
});
test('manual declaration path only unit-tested in memory, remains unverified',()=>{
 const v=validateMeasurementDraft(fakeDeclaration()),normalized=normalizeMeasurementDraft(v);assert.equal(normalized.scope,'original-manual-unverified');assert.equal(normalized.coverage,'partial');assert.equal(normalized.keys[0].source,'manual-observation-unverified');assert.throws(()=>validateGeometry(normalized));
});
test('output deterministic independent of source key order',()=>{
 const a=fixture(),b=fixture();b.keys.reverse();b.canvas={height:b.canvas.height,width:b.canvas.width};assert.equal(exportMeasurementJSON(a),exportMeasurementJSON(b));assert.equal(exportMeasurementJSON(a,{normalize:true}),exportMeasurementJSON(b,{normalize:true}));
});
test('normalization preserves exact shared boundary',()=>{
 const a=fixture();a.referencePitchMm=19.05;a.keys[1].rect.x=11;const normalized=normalizeMeasurementDraft(a);const r1=normalized.keys.find(k=>k.id==='local-key-demo-one').rect,r2=normalized.keys.find(k=>k.id==='local-key-demo-two').rect;assert.equal(Math.round((r1.x+r1.width)*1000),Math.round(r2.x*1000));
});
test('normalized geometry rejects collapsed dimensions and excessive canvas',()=>{
 const a=fixture();a.referencePitchMm=100;a.keys[0].rect.width=0.01;assert.throws(()=>normalizeMeasurementDraft(a),/collapsed/);
 const b=fixture();b.referencePitchMm=0.01;assert.throws(()=>normalizeMeasurementDraft(b),/bounds/);
});
refusal('wrong scope',v=>v.scope='official-model',/scope/);
refusal('claim of complete coverage refused',v=>v.coverage='complete',/coverage/);
refusal('manufacturer method refused',v=>v.provenance.method='manufacturer-supplied',/source method/);
refusal('pretending fixture is physical source refused',v=>v.provenance.attestations.originalMeasurements=true,/inconsistent/);
refusal('actual declarations cannot omit authorized-device flag',v=>v.provenance.attestations.authorizedDevice=false,/declarations/,fakeDeclaration);
refusal('unknown source rights cannot be silently assumed',v=>v.provenance.attestations.noVendorData=false,/declarations/,fakeDeclaration);
refusal('identifier privacy declaration required',v=>v.provenance.attestations.noPrivateIdentifiers=false,/declarations/,fakeDeclaration);
refusal('provenance is not permission to embed private names',v=>v.provenance.author='Example Name',/unknown/);
refusal('model id forbidden',v=>v.productId=542,/unknown/);
refusal('serial field forbidden',v=>v.serial='example',/unknown/);
refusal('mapping fields forbidden',v=>v.keys[0].usage=42,/unknown/);
refusal('LED field forbidden',v=>v.keys[0].led=0,/unknown/);
refusal('profile forbidden',v=>v.profile={},/unknown/);
refusal('fixture cannot declare hardware capability',v=>v.apply=true,/unknown/);
refusal('key source inconsistent',v=>v.keys[0].source='manual-observation-unverified',/inconsistent/);
refusal('duplicate identifier',v=>v.keys[1].id=v.keys[0].id,/duplicate/);
refusal('arbitrary or unsafe id refused',v=>v.keys[0].id='keyboard-real-device',/id/);
refusal('invalid category',v=>v.keys[0].category='manufacturer-specific',/category/);
refusal('label controls refused',v=>v.keys[0].label='a\u202Eb',/label/);
refusal('precision over hundredths refused',v=>v.keys[0].rect.x=0.001,/precision/);
refusal('negative coordinate',v=>v.keys[0].rect.y=-1,/range/);
refusal('zero dimensions rejected',v=>v.keys[0].rect.width=0,/range/);
refusal('nonfinite coordinates rejected',v=>v.keys[0].rect.width=NaN,/range/);
refusal('outside canvas',v=>v.keys[0].rect.width=100,/outside/);
refusal('overlap',v=>v.keys[1].rect.x=2,/overlap/);
refusal('sparse key array',v=>delete v.keys[0],/dense/);
refusal('unknown own prototype',v=>Object.setPrototypeOf(v.keys[0],{source:'synthetic-fixture'}),/plain/);
refusal('getter is rejected without invoking it',v=>Object.defineProperty(v.keys[0],'label',{get(){throw Error('must not invoke');},enumerable:true}),/data fields/);

test('CLI template and deterministic validation use only source-local synthetic fixture',()=>{
 const cli=fileURLToPath(new URL('collect.mjs',import.meta.url)),file=fileURLToPath(new URL('fixture-measurement.json',import.meta.url));
 const t=spawnSync(process.execPath,[cli,'template','5'],{encoding:'utf8'});assert.equal(t.status,0);assert.equal(JSON.parse(t.stdout).keys.length,5);
 const invalid=spawnSync(process.execPath,[cli,'template','0'],{encoding:'utf8'});assert.equal(invalid.status,2);assert.equal(invalid.stdout,'');
 for(const [command,opt] of [['validate',{}],['normalize',{normalize:true}]]){const r=spawnSync(process.execPath,[cli,command,file],{encoding:'utf8'});assert.equal(r.status,0);assert.equal(r.stdout,exportMeasurementJSON(fixture(),opt));assert.equal(r.stderr,'');}
});
