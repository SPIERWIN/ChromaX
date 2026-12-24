// Original manual geometry measurement intake only. Not a real-device registration or mapping.
const METHOD=new Set(['direct-ruler','direct-caliper','owned-overhead-photo']);
const CATEGORY=new Set(['primary','function','modifier','navigation','numpad']);
const ATTESTATIONS=['originalMeasurements','authorizedDevice','noVendorData','noPrivateIdentifiers'];
const rootFields=['schema','scope','units','coverage','provenance','referencePitchMm','canvas','keys'];
const fail=reason=>{throw new TypeError(`measurement draft: ${reason}`);};
function exact(value,fields,context){
 if(value===null||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))fail(`${context} must be a plain object`);
 const keys=Reflect.ownKeys(value);
 if(keys.length!==fields.length||!fields.every(k=>Object.hasOwn(value,k))||keys.some(k=>!fields.includes(k)))fail(`${context} has missing or unknown fields`);
 for(const field of fields){const d=Object.getOwnPropertyDescriptor(value,field);if(!d||!Object.hasOwn(d,'value')||!d.enumerable)fail(`${context} must have data fields`);}
 return value;
}
function mm(value,name,positive=false,limit=2000){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>limit||positive&&!(value>0))fail(`${name} out of range`);
 const n=Number(value.toFixed(2));
 if(Math.abs(value-n)>1e-10||positive&&n===0)fail(`${name} requires precision up to 0.01 mm`);
 return n===0?0:n;
}
const text=s=>typeof s==='string'&&s.length>=1&&s.length<=60&&s===s.trim()&&s===s.normalize('NFC')&&!/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(s);
function collision(a,b){return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;}
const sorted=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
function asInt(rect,scale){return Object.fromEntries(['x','y','width','height'].map(k=>[k,Math.round(rect[k]*scale)]));}
function ensureRect(rect,canvas,scale,others){
 const r=asInt(rect,scale),c={width:Math.round(canvas.width*scale),height:Math.round(canvas.height*scale)};
 if(r.width<=0||r.height<=0||r.x<0||r.y<0||r.x+r.width>c.width||r.y+r.height>c.height)fail('rectangle outside canvas or dimensions collapsed');
 if(others.some(other=>collision(r,asInt(other.rect,scale))))fail('overlapping rectangles');
}
function dense(keys){
 if(!Array.isArray(keys)||keys.length<1||keys.length>256||Reflect.ownKeys(keys).length!==keys.length+1)fail('keys must be a dense array of 1–256 entries');
 return Array.from({length:keys.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(keys,String(i));if(!d||!Object.hasOwn(d,'value')||!d.enumerable)fail('keys must be a dense data array');return d.value;
 });
}

/** An intentionally incomplete fill-in document. Never treated as valid or complete. */
export function measurementTemplate(count=1){
 if(!Number.isInteger(count)||count<1||count>256)fail('template row count must be 1–256');
 return {schema:'geometry-v1-measurement-draft',scope:'original-manual-unverified',units:'mm',coverage:'partial',
  provenance:{method:null,attestations:{originalMeasurements:false,authorizedDevice:false,noVendorData:false,noPrivateIdentifiers:false}},
  referencePitchMm:null,canvas:{width:null,height:null},keys:Array.from({length:count},(_,i)=>({id:`local-key-${String(i+1).padStart(3,'0')}`,label:null,category:null,rect:{x:null,y:null,width:null,height:null},source:'manual-observation-unverified'}))};
}

/** Checks format and contributor's declarations; does not verify physical provenance. */
export function validateMeasurementDraft(value){
 const root=exact(value,rootFields,'document');
 if(root.schema!=='geometry-v1-measurement-draft'||!['original-manual-unverified','synthetic-fixture'].includes(root.scope)||root.units!=='mm'||root.coverage!=='partial')fail('wrong schema, scope, units or coverage');
 const synthetic=root.scope==='synthetic-fixture';
 const p=exact(root.provenance,['method','attestations'],'provenance');
 if(synthetic?p.method!=='synthetic-demo':!METHOD.has(p.method))fail('select a declared source method');
 const a=exact(p.attestations,ATTESTATIONS,'attestations');
 const expected=synthetic?[false,false,true,true]:[true,true,true,true];
 if(!ATTESTATIONS.every((k,i)=>a[k]===expected[i]))fail('required provenance declarations missing or inconsistent with scope');
 const referencePitchMm=mm(root.referencePitchMm,'measured reference pitch',true,100);
 const c=exact(root.canvas,['width','height'],'canvas');
 const canvas={width:mm(c.width,'canvas width',true),height:mm(c.height,'canvas height',true)};
 const keys=[],ids=new Set();
 for(const input of dense(root.keys)){
  const k=exact(input,['id','label','category','rect','source'],'key');
  if(typeof k.id!=='string'||!/^local-key-[a-z0-9][a-z0-9-]{0,40}$/.test(k.id)||ids.has(k.id))fail('invalid or duplicate local id');
  if(!text(k.label)||!CATEGORY.has(k.category))fail('invalid label or category');
  const source=synthetic?'synthetic-fixture':'manual-observation-unverified';
  if(k.source!==source)fail('inconsistent source per key');
  const r=exact(k.rect,['x','y','width','height'],'rect');
  const rect={x:mm(r.x,'x'),y:mm(r.y,'y'),width:mm(r.width,'width',true),height:mm(r.height,'height',true)};
  ensureRect(rect,canvas,100,keys);keys.push({id:k.id,label:k.label,category:k.category,rect,source});ids.add(k.id);
 }
 keys.sort(sorted);
 return {schema:'geometry-v1-measurement-draft',scope:root.scope,units:'mm',coverage:'partial',provenance:{method:p.method,attestations:Object.fromEntries(ATTESTATIONS.map(k=>[k,a[k]]))},referencePitchMm,canvas,keys};
}

/** Normalized review output only, deliberately rejected by geometry-v1 fixture validator. */
export function normalizeMeasurementDraft(value){
 const v=validateMeasurementDraft(value),pitch=v.referencePitchMm;
 // Round endpoints, not widths separately, preserving adjacent rectangles at shared boundaries.
 const endpoint=n=>Math.round(n/pitch*1000), number=n=>n/1000;
 const canvas={width:number(endpoint(v.canvas.width)),height:number(endpoint(v.canvas.height))};
 if(canvas.width<=0||canvas.height<=0||canvas.width>100||canvas.height>100)fail('normalized canvas out of geometry-v1 bounds');
 const keys=[];
 for(const k of v.keys){const {x,y,width,height}=asInt(k.rect,100);
  const l=endpoint(x/100),t=endpoint(y/100),r=endpoint((x+width)/100),b=endpoint((y+height)/100);
  const rect={x:number(l),y:number(t),width:number(r-l),height:number(b-t)};
  ensureRect(rect,canvas,1000,keys);keys.push({id:k.id,label:k.label,category:k.category,rect,source:k.source});
 }
 return {...v,units:'key-unit',canvas,keys};
}
export function exportMeasurementJSON(value,{normalize=false}={}){return `${JSON.stringify(normalize?normalizeMeasurementDraft(value):validateMeasurementDraft(value),null,2)}\n`;}
