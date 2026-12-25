// Temporary WebKit-harness transport, local stdio only, explicit finite message vocabulary.
import {createInterface} from 'node:readline';
import {readFileSync} from 'node:fs';
import {makeShowcase} from './vitrine/showcase-durable.fixture.mjs';
import {createProductObservationHost} from '../product-observation-host.mjs';
import {openFixture} from '../../../durable-fixture-108/adapter.mjs';
const refs=JSON.parse(readFileSync(new URL('./vitrine/known-positions.json',import.meta.url),'utf8')).known;
const durableRoot=process.env.CHROMAX_DURABLE_ROOT;
if(typeof durableRoot!=='string'||!/^\/tmp\/cx079-[a-zA-Z0-9_-]+$/.test(durableRoot))throw Error('TRUSTED_FIXTURE_ROOT_REQUIRED');
// Owner must pre-provision; no path is selected by a page or NDJSON request.
openFixture(durableRoot).read();
// Trusted composition only. Product receipts/observations are never serialized
// by send(), and no product method is added to the action vocabulary.
const product=createProductObservationHost(durableRoot);
const app=makeShowcase(refs,product.runtimeFactory);let ended=false,lastId=0;
const fields=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const idok=x=>Number.isSafeInteger(x)&&x>=1&&x<=999999;
const profile=x=>typeof x==='string'&&/^fixture-profile-[1-9][0-9]{0,2}$/.test(x);
const macro=x=>typeof x==='string'&&/^fixture-macro-[1-9][0-9]{0,2}$/.test(x);
const text=x=>typeof x==='string'&&/^fixture-text-[1-9][0-9]{0,2}$/.test(x);
const knownId=x=>refs.some(k=>k.id===x),usage=x=>refs.some(k=>k.usage===x);
function validAction(a){
 if(!a||typeof a.type!=='string'||!Number.isSafeInteger(a.expectedViewRevision)||a.expectedViewRevision<0)return false;
 const shape=(...extra)=>fields(a,['type','expectedViewRevision',...extra]);
 switch(a.type){
 case 'route':return shape('route')&&['appengine-unavailable','community-mock'].includes(a.route);
 case 'select':return shape('deviceRef')&&a.deviceRef==='fixture-ornata-542';
 case 'source.select':return shape('id')&&knownId(a.id);
 case 'profile.select':case 'profile.delete':return shape('profileId')&&profile(a.profileId);
 case 'macro.define':return ((shape('template')||(shape('template','macroId')&&macro(a.macroId)))&&['one','two'].includes(a.template));
 case 'text.define':return ((shape('template')||(shape('template','textId')&&text(a.textId)))&&['symbols','sample'].includes(a.template));
 case 'macro.delete':case 'assignment.macro':return shape('macroId')&&macro(a.macroId);
 case 'text.delete':case 'assignment.text':return shape('textId')&&text(a.textId);
 case 'assignment.key':return shape('destinationUsage')&&usage(a.destinationUsage);
 case 'deselect':case 'refresh-local':case 'proposal-demo':case 'domain.initialize':case 'domain.undo':case 'domain.reconcile':case 'bridge.prepare':case 'bridge.confirm':case 'profile.create':case 'profile.clone':case 'assignment.inherit':case 'profile.clear-overrides':return shape();
 default:return false;
 }
}
function noDuplicateKeys(raw){const stack=[];let i=0;while(i<raw.length){const c=raw[i];if(c==='"'){const start=i++;while(i<raw.length){if(raw[i]==='\\'){i+=2;continue;}if(raw[i++]==='"')break;}let j=i;while(j<raw.length&&/\s/.test(raw[j]))j++;if(raw[j]===':'&&stack.at(-1)?.type==='{'){const k=JSON.parse(raw.slice(start,i)),keys=stack.at(-1).keys;if(keys.has(k))return false;keys.add(k);}}else if(c==='{'||c==='['){stack.push({type:c,keys:new Set()});i++;}else if(c==='}'||c===']'){stack.pop();i++;}else i++;}return true;}
function send(obj){const view={...obj.view,purgeScope:'ephemeral-engine-only',durableFixtureRetained:true};process.stdout.write(JSON.stringify({...obj,view})+'\n');}
function refuse(id,reason='INVALID_MESSAGE'){send({version:1,id,ok:false,reason,view:app.view()});}
function close(id){if(ended)return;ended=true;let ok=false;try{ok=app.close();}catch{}const v=app.view();send({version:1,id,ok,reason:ok?'CLOSED':'PURGE_FAILED',view:v,closed:true});if(!ok)process.exitCode=1;rl.close();process.stdin.pause();}
function onLine(line){
 if(ended)return;if(typeof line!=='string'||Buffer.byteLength(line,'utf8')>4096){refuse(null);return;}
 let r;try{r=JSON.parse(line);if(!noDuplicateKeys(line)){refuse(null);return;}}catch{refuse(null);return;}
 const id=idok(r?.id)?r.id:null;if(id===null||id<=lastId||r.version!==1){refuse(id);return;}
 lastId=id;
 if(fields(r,['version','id','operation'])&&r.operation==='view'){send({version:1,id,ok:true,reason:'VIEW',view:app.view()});return;}
 if(fields(r,['version','id','operation'])&&r.operation==='close'){close(id);return;}
 if(!fields(r,['version','id','operation','action'])||r.operation!=='action'||!validAction(r.action)){refuse(id);return;}
 try{const result=app.action(r.action);send({version:1,id,ok:result.ok===true,reason:result.reason,view:result.view});}catch{refuse(id,'LOCAL_HARNESS_ERROR');}
}
const rl=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false});rl.on('line',onLine);rl.on('close',()=>{if(!ended){ended=true;try{if(!app.close())process.exitCode=1;}catch{process.exitCode=1;}}});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{if(!ended){ended=true;try{if(!app.close())process.exitCode=1;}catch{process.exitCode=1;}}rl.close();process.stdin.pause();});
