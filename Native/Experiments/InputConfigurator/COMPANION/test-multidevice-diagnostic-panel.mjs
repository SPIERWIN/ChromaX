// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {paintMultiDeviceDiagnostics, VERSION} from './multidevice-diagnostic-panel.mjs';

// Original synthetic reports using the exact compatibility-report v1 shape.
// No current catalogue, hardware, or application state is asserted.
const deps={
 usb_identity:[],lighting_reference:['usb_identity'],lighting_adapter:['lighting_reference'],
 studio_rgb:['lighting_adapter'],dashboard_games:['usb_identity'],ui_reference:['usb_identity'],
 layout_verified:['usb_identity'],host_contract:['ui_reference'],chromax_view:['host_contract'],
 native_view:['host_contract','usb_identity'],appengine_from_chromax:['chromax_view'],
 appengine_from_native:['native_view'],input_observation:['usb_identity','layout_verified'],
 macro_selection:['native_view','appengine_from_native'],chromax_assignment:['chromax_view','input_observation'],
 native_assignment:['macro_selection','layout_verified'],chromax_persistence:['chromax_assignment'],
 native_persistence:['native_assignment'],
};
const digest='a'.repeat(64);
const facts=(role,state)=>[{role,state,receipt:digest}];
function report(id=542,usb='021E',options={}){
 const c=Object.create(null);
 for(const [key,requires] of Object.entries(deps)){
  const reported_receipts=options.receipts?.[key]??[];
  const missing_prerequisites=requires.filter(k=>c[k].state!=='receipt-current');
  const target=reported_receipts.find(x=>x.role==='target');
  const state=target?(target.state==='current'?(missing_prerequisites.length?'receipt-incomplete':'receipt-current'):target.state):
   (reported_receipts.some(x=>x.role==='witness')?'reference-only':reported_receipts.length?'synthetic':'not-attested');
  c[key]={state,requires:[...requires],missing_prerequisites,reported_receipts};
 }
 return {version:VERSION,identity:{product_id:id,usb_vid:options.vid??'1532',usb_pid:usb},
  registry_status:options.unknown?null:options.status??'candidate',
  route:options.route??'candidate-windows-reference-review',
  catalogue:options.unknown?null:{mac:options.mac??'unlisted',mac_ref:options.mac==='unknown'||options.mac==='refused'?null:digest,
   windows:options.windows??'public-reference',windows_ref:options.windows&&options.windows!=='public-reference'?null:digest},
  capabilities:c,missing_capability_receipts:Object.keys(c).filter(k=>c[k].state!=='receipt-current'),
  evidence_authenticated:false,authority:{download:false,install:false,hardware_access:false,native_admission:false,configuration_write:false}};
}
function dom(){
 const doc={createElement(tag){return {tag,textContent:'',children:[],append(...children){this.children.push(...children)}}}};
 return {ownerDocument:doc,children:[],replaceChildren(...children){this.children=children}};
}
const flat=n=>[n.textContent??'',...(n.children??[]).flatMap(flat)];
const tags=n=>[n.tag,...(n.children??[]).flatMap(tags)];
const text=c=>flat(c).join('\n');
const output=(rows,c=dom())=>{const ok=paintMultiDeviceDiagnostics(c,JSON.stringify(rows));return {ok,c,text:text(c)};};
function rejected(mutator){
 const c=dom();assert.equal(output([report()],c).ok,true);
 const r=report();mutator(r);
 const result=output([r],c);assert.equal(result.ok,false);
 assert.match(result.text,/Rapport invalide/);
 assert.doesNotMatch(result.text,/Produit 542/); // stale result must disappear
}
test('three distinct identities and no control/action',()=>{
 const a=report(542,'021E',{status:'local-verified',receipts:{studio_rgb:facts('target','historical')}});
 const b=report(1200,'9A01',{vid:'1234',mac:'listed',windows:'refused',route:'native-reference-only',receipts:{chromax_view:facts('witness','current')}});
 const c=report(1201,'9A02',{vid:'1234',windows:'unknown',route:'candidate-reference-missing',receipts:{usb_identity:facts('fixture','synthetic')}});
 const r=output([a,b,c]);assert.ok(r.ok);
 assert.match(r.text,/Produit 542 — USB 1532:021E/);
 assert.match(r.text,/Produit 1200 — USB 1234:9A01/);
 assert.match(r.text,/Produit 1201 — USB 1234:9A02/);
 assert.match(r.text,/Aucun périphérique branché ni accès matériel authentifié/);
 assert.match(r.text,/Référence Mac déclarée compatible/);
 assert.match(r.text,/Témoin seulement \(pas la cible\)/);
 assert.match(r.text,/Fixture synthétique seulement \(pas du matériel\)/);
 assert.equal((r.text.match(/Reçu historique déclaré/g)||[]).length,1);
 assert.doesNotMatch(r.text,new RegExp(digest));
 assert.ok(tags(r.c).every(t=>t===undefined||['section','h2','h3','p','dl','dt','dd'].includes(t)));
});
test('unknown registry and conflicting identity are not admitted',()=>{
 for(const route of ['registry-candidate-required','identity-conflict']){
  const r=output([report(1202,'9A03',{unknown:true,route})]);assert.ok(r.ok);assert.match(r.text,/Identité non qualifiée/);
  assert.doesNotMatch(r.text,/Reçu courant déclaré/);
 }
});
test('refused and unknown catalogue stop without Windows promotion',()=>{
 for(const [mac,route] of [['refused','mac-access-refused'],['unknown','catalogue-review-needed']]){
  const r=output([report(542,'021E',{mac,route})]);assert.ok(r.ok);assert.doesNotMatch(r.text,/Candidat : examiner la référence Windows/);
 }
});
test('unfulfilled dependency and declared refused state remain distinct',()=>{
 const r=output([report(542,'021E',{receipts:{native_assignment:facts('target','current'),macro_selection:facts('target','refused')}})]);
 assert.ok(r.ok);assert.match(r.text,/Reçu courant déclaré, prérequis incomplets/);assert.match(r.text,/Prérequis manquants : Sélection Macro, Disposition physique/);
 assert.match(r.text,/Refus déclaré/);
});
test('all declared receipts never imply authentic physical authority',()=>{
 const r=output([report(542,'021E',{receipts:Object.fromEntries(Object.keys(deps).map(k=>[k,facts('target','current')]))})]);
 assert.ok(r.ok);assert.match(r.text,/Aucun manquant selon ce rapport ; authenticité et autorité toujours non établies/);
 assert.match(r.text,/Aucune action réelle autorisée/);
});
test('empty report replaces prior output',()=>{
 const c=dom();output([report()],c);assert.ok(output([],c).ok);assert.match(text(c),/Aucun modèle déclaré/);assert.doesNotMatch(text(c),/Produit 542/);
});
test('malformed input, noncanonical JSON and duplicate keys rejected',()=>{
 const c=dom();for(const x of [{},null,'[','[ ]','[{"a":1,"a":2}]','x'.repeat(1048577)]){
  assert.equal(paintMultiDeviceDiagnostics(c,x),false);assert.match(text(c),/Rapport invalide/);
 }
});
test('duplicate product or USB identity refused',()=>{
 assert.equal(output([report(),report(542,'BEEF')]).ok,false);
 assert.equal(output([report(),report(999,'021E')]).ok,false);
});
test('wrong version',()=>rejected(r=>r.version='v2'));
test('serial and arbitrary markup fields rejected before display',()=>rejected(r=>{r.identity.serial='<script>danger</script>'}));
test('invalid USB ID',()=>rejected(r=>r.identity.usb_vid='0x1532'));
test('unauthenticated field cannot be promoted',()=>rejected(r=>r.evidence_authenticated=true));
for(const k of ['download','install','hardware_access','native_admission','configuration_write'])
 test('authority '+k+' must remain false',()=>rejected(r=>r.authority[k]=true));
test('false native route with wrong catalogue',()=>rejected(r=>r.route='native-reference-only'));
test('unqualified registry may not smuggle receipts',()=>rejected(r=>{r.route='registry-candidate-required';r.registry_status=null;r.catalogue=null;r.capabilities.usb_identity.reported_receipts=facts('target','current');r.capabilities.usb_identity.state='receipt-current';r.missing_capability_receipts=r.missing_capability_receipts.filter(x=>x!=='usb_identity');}));
test('fixture cannot claim current receipt',()=>rejected(r=>{r.capabilities.usb_identity.reported_receipts=facts('fixture','current');r.capabilities.usb_identity.state='receipt-current';}));
test('missing dependencies and arbitrary extra capability rejected',()=>{rejected(r=>r.capabilities.native_assignment.requires=[]);rejected(r=>r.capabilities.admin={});});
test('receipt role unknown',()=>rejected(r=>r.capabilities.usb_identity.reported_receipts=facts('admin','current')));
test('missing receipt list cannot lie',()=>rejected(r=>r.missing_capability_receipts=[]));
test('invalid container fails without mutation',()=>assert.equal(paintMultiDeviceDiagnostics(null,'[]'),false));
