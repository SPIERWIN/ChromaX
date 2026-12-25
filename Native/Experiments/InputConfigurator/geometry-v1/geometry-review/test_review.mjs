// SPDX-License-Identifier: GPL-2.0-or-later
// All coordinates and all contributor declarations used BELOW are invented tests only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {iso105Template} from '../manual-measurement/iso105.mjs';
import {validateGeometry} from '../geometry.mjs';
import {generateReview,reviewJSON,assertInstallationUnavailable} from './review.mjs';
// Fake manual declarations are deliberate adversarial test input, NOT evidence or contributor data.
function invented(scope='original-manual-unverified'){
 const x=iso105Template();x.scope=scope;x.referencePitchMm=10;x.canvas={width:150,height:70};
 const synthetic=scope==='synthetic-fixture';x.provenance={method:synthetic?'synthetic-demo':'direct-ruler',attestations:{originalMeasurements:!synthetic,authorizedDevice:!synthetic,noVendorData:true,noPrivateIdentifiers:true}};
 x.keys.forEach((k,i)=>{k.label='invented fixture label';k.category='primary';k.rect={x:(i%15)*10,y:Math.floor(i/15)*10,width:8,height:8};k.source=synthetic?'synthetic-fixture':'manual-observation-unverified';});return x;
}
const rejects=(mutate,pattern)=>{const x=invented();mutate(x);assert.throws(()=>generateReview(x),pattern);};
const cli=fileURLToPath(new URL('./collect-review.mjs',import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
function withTemp(fn){const p=mkdtempSync(join(tmpdir(),'cx016-invented-fixture-'));try{fn(p);}finally{rmSync(p,{recursive:true,force:true});}}

test('all 105 expected neutral IDs, no label or external identity, review never installable',()=>{
 const x=invented(),r=generateReview(x);assert.equal(r.positions.length,105);assert.deepEqual(r.positions.map(k=>k.id),iso105Template().keys.map(k=>k.id));
 assert.equal(r.installEligible,false);assert.equal(r.manifestEligible,false);assert.equal(r.mappingEligible,false);assert.equal(r.physicalVerification,'not-verified');assert.equal(r.externalProvenanceVerification,'not-verified');
 assert.equal(r.positions[0].rect.width,0.8);assert.ok(r.positions.every(k=>Object.keys(k).sort().join(',')==='id,rect'));
 assert.doesNotMatch(JSON.stringify(r),/invented fixture label|\"(?:HID|LED|productId|profile|serial|mapping)\"/i);
 assert.notEqual(r.schema,'geometry-v1');assert.throws(()=>validateGeometry(r));
});
test('blank template refused; partial submission refused independent of draft coverage field',()=>{
 assert.throws(()=>generateReview(iso105Template()));rejects(x=>x.keys.pop(),/all 105/);
 rejects(x=>x.coverage='complete',/scope, units or coverage/);
});
test('foreign and duplicate positions refused',()=>{
 rejects(x=>x.keys[0].id='local-key-foreign',/not in neutral/);rejects(x=>x.keys[1].id=x.keys[0].id,/duplicate/);
});
test('synthetic input refused, provenance and source declarations cannot be missing',()=>{
 assert.throws(()=>generateReview(invented('synthetic-fixture')),/synthetic input/);
 rejects(x=>x.provenance.attestations.originalMeasurements=false,/declarations/);rejects(x=>x.provenance.method=null,/source method/);rejects(x=>x.keys[0].source='synthetic-fixture',/source/);
});
test('geometry-invalid cases and extra fields rejected',()=>{
 rejects(x=>x.keys[1].rect={...x.keys[0].rect},/overlap/);rejects(x=>x.keys[0].rect.width=1000,/outside/);rejects(x=>x.keys[0].rect.width=0,/range/);rejects(x=>x.keys[0].hid=4,/unknown fields/);rejects(x=>x.serial='test-only',/unknown fields/);
});
test('determinism, source mutation cannot alter output, exact order independent of submission',()=>{
 const x=invented(),a=reviewJSON(x);x.keys.reverse();assert.equal(reviewJSON(x),a);const r=generateReview(x);x.keys[0].rect.x=100;assert.notEqual(r.positions[0].rect.x,100);assert.ok(a.endsWith('\n'));
});
test('install API and command refuse even on invented complete manual claims, no output',()=>{
 assert.throws(()=>assertInstallationUnavailable(),/installation unavailable/);
 withTemp(dir=>{const p=join(dir,'invented-manual-declarations.json');writeFileSync(p,JSON.stringify(invented()));for(const target of [p,join(dir,'nonexistent')]){const result=run('install',target);assert.equal(result.status,2);assert.equal(result.stdout,'');assert.match(result.stderr,/installation unavailable/);}});
});
test('CLI review entry point accepts only complete contributor-declared format, deterministic review stdout',()=>{
 withTemp(dir=>{const p=join(dir,'invented-manual-declarations.json');writeFileSync(p,JSON.stringify(invented()));const a=run('review',p),b=run('review',p);assert.equal(a.status,0);assert.equal(a.stderr,'');assert.equal(a.stdout,b.stdout);assert.equal(a.stdout,reviewJSON(invented()));assert.equal(JSON.parse(a.stdout).installEligible,false);});
});
test('CLI rejects sample synthetic, partial, missing, malformed, symlink, oversized; no fragments leaked',()=>{
 withTemp(dir=>{const p=join(dir,'invented.json'),link=join(dir,'link.json');
 const partial=invented();partial.keys.pop();for(const payload of [JSON.stringify(invented('synthetic-fixture')),JSON.stringify(partial),'INVALID private-test-fragment', ' '.repeat(256*1024+1)]){writeFileSync(p,payload);const r=run('review',p);assert.equal(r.status,2);assert.equal(r.stdout,'');assert.doesNotMatch(r.stderr,/private-test-fragment|cx016-invented-fixture/);}
 writeFileSync(p,JSON.stringify(invented()));symlinkSync(p,link);assert.equal(run('review',link).status,2);assert.equal(run('review',join(dir,'nonexistent')).status,2);});
});

test('CLI template and plan are neutral, blank template cannot produce a review',()=>{
 const t=run('template'),p=run('plan');assert.equal(t.status,0);assert.equal(p.status,0);assert.deepEqual(JSON.parse(t.stdout),iso105Template());assert.equal(JSON.parse(p.stdout).submittedRows,0);
 withTemp(dir=>{const f=join(dir,'blank-invented-template.json');writeFileSync(f,t.stdout);const r=run('review',f);assert.equal(r.status,2);assert.equal(r.stdout,'');});
});
