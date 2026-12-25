import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {iso105Template,iso105Coverage} from './iso105.mjs';
import {validateMeasurementDraft,normalizeMeasurementDraft} from './measurements.mjs';
import {validateGeometry} from '../geometry.mjs';
// All test coordinates and labels here are invented for logic checks, never physical claims.
function syntheticSubset(ids){
 const v=iso105Template();v.scope='synthetic-fixture';v.provenance={method:'synthetic-demo',attestations:{originalMeasurements:false,authorizedDevice:false,noVendorData:true,noPrivateIdentifiers:true}};
 v.canvas={width:200,height:200};v.referencePitchMm=9;
 v.keys=ids.map((id,i)=>({id,label:`Demo ${i+1}`,category:'primary',rect:{x:(i%20)*10,y:Math.floor(i/20)*10,width:5,height:5},source:'synthetic-fixture'}));return v;
}

test('exactly 105 unique local neutral positions, completely unmeasured',()=>{
 const t=iso105Template();assert.equal(t.keys.length,105);assert.equal(new Set(t.keys.map(k=>k.id)).size,105);
 assert.equal(t.scope,'original-manual-unverified');assert.equal(t.referencePitchMm,null);assert.deepEqual(t.canvas,{width:null,height:null});assert.equal(t.coverage,'partial');
 assert.ok(Object.values(t.provenance.attestations).every(x=>x===false));assert.equal(t.provenance.method,null);
 for(const k of t.keys){assert.match(k.id,/^local-key-[a-z-]+-\d\d$/);assert.equal(k.label,null);assert.equal(k.category,null);assert.deepEqual(k.rect,{x:null,y:null,width:null,height:null});assert.equal(k.source,'manual-observation-unverified');assert.deepEqual(Object.keys(k),['id','label','category','rect','source']);}
 assert.throws(()=>validateMeasurementDraft(t),/source method/);assert.throws(()=>validateGeometry(t));
});
test('conventional counting groups sum to 105, no physical coverage claim',()=>{
 const c=iso105Coverage();assert.equal(c.plannedPositions,105);assert.equal(c.submittedRows,0);assert.equal(c.unsubmittedRows,105);assert.equal(c.physicalVerification,'not-verified');assert.equal(c.coverage,'partial');
 assert.deepEqual(c.groups.map(g=>g.planned),[13,3,14,14,13,13,8,6,4,17]);
 assert.deepEqual(Object.fromEntries(c.clusters.map(g=>[g.cluster,g.planned])),{function:13,system:3,main:62,navigation:10,numpad:17});
 assert.deepEqual(c.unsubmittedIds,iso105Template().keys.map(k=>k.id));
});
test('each rendering creates a fresh independent template',()=>{const t=iso105Template();t.keys[0].label='changed';assert.equal(iso105Template().keys[0].label,null);assert.equal(JSON.stringify(iso105Template()),JSON.stringify(iso105Template()));});
test('subset reports recorded rows, never measured/verified status',()=>{
 const v=syntheticSubset(['local-key-main-number-01','local-key-main-number-03','local-key-nav-arrows-04']);const c=iso105Coverage(v);
 assert.equal(c.draftScope,'synthetic-fixture');assert.equal(c.submittedRows,3);assert.equal(c.unsubmittedRows,102);assert.equal(c.groups.find(x=>x.group==='main-number').submitted,2);assert.equal(c.groups.find(x=>x.group==='nav-arrows').submitted,1);assert.equal(c.physicalVerification,'not-verified');
 assert.deepEqual(iso105Coverage({...v,keys:v.keys.slice().reverse()}),c);
 assert.throws(()=>validateGeometry(normalizeMeasurementDraft(v)));
});
test('all 105 hypothetical fixture rows are still NOT physical coverage',()=>{
 const ids=iso105Template().keys.map(k=>k.id);const c=iso105Coverage(syntheticSubset(ids));assert.equal(c.submittedRows,105);assert.equal(c.unsubmittedRows,0);assert.equal(c.coverage,'partial');assert.equal(c.physicalVerification,'not-verified');assert.equal(c.draftScope,'synthetic-fixture');
});
test('template coverage refuses foreign positions, duplicates, partial placeholders and hardware fields',()=>{
 assert.throws(()=>iso105Coverage(syntheticSubset(['local-key-outside-01'])),/not in neutral/);
 assert.throws(()=>iso105Coverage(syntheticSubset(['local-key-main-number-01','local-key-main-number-01'])),/duplicate/);
 assert.throws(()=>iso105Coverage(iso105Template()),/source method/);
 const v=syntheticSubset(['local-key-main-number-01']);v.keys[0].led=0;assert.throws(()=>iso105Coverage(v),/unknown/);
});
test('CLI template/plan are deterministic and print only declared neutral information',()=>{
 const cli=fileURLToPath(new URL('collect-iso105.mjs',import.meta.url));
 for(const [command,value] of [['template',iso105Template()],['plan',iso105Coverage()]]){const r=spawnSync(process.execPath,[cli,command],{encoding:'utf8'});assert.equal(r.status,0);assert.equal(r.stderr,'');assert.equal(r.stdout,`${JSON.stringify(value,null,2)}\n`);}
 const r=spawnSync(process.execPath,[cli,'coverage'],{encoding:'utf8'});assert.equal(r.status,2);assert.equal(r.stdout,'');
});
