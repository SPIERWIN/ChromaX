// SPDX-License-Identifier: GPL-2.0-or-later
// Original neutral planning, not a measured keyboard or functional mapping.
const groups=[['function-top',13],['system-top',3],['main-number',14],['main-upper',14],['main-home',13],['main-lower',13],['main-bottom',8],['nav-grid',6],['nav-arrows',4],['numpad',17]];
export const ids=Object.freeze(groups.flatMap(([g,n])=>Array.from({length:n},(_,i)=>'local-key-'+g+'-'+String(i+1).padStart(2,'0'))));
const allowed=new Set(ids);
const maxCoord=500000; // 0.01 mm grid; 5 m maximum; exact safe JS integer arithmetic.
const categories=new Set(['primary','function','modifier','navigation','numpad']);
const methods=new Set(['direct-ruler','direct-caliper','owned-overhead-photo']);
const assert=(ok,msg)=>{if(!ok)throw new TypeError(msg)};
const object=(o,fields)=>{const a=fields.split(',');return o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o))&&Reflect.ownKeys(o).length===a.length&&a.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return !!d&&d.enumerable&&Object.hasOwn(d,'value')})};
const dense=(a,n)=>Array.isArray(a)&&a.length<=n&&Reflect.ownKeys(a).length===a.length+1&&Array.from({length:a.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(a,String(i));return !!d&&d.enumerable&&Object.hasOwn(d,'value')}).every(Boolean);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const labelOk=s=>typeof s==='string'&&s.length>=1&&s.length<=60&&s===s.normalize('NFC')&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(s);
const attestFields='originalMeasurements,deviceMeasureAuthorized,noVendorData,noPrivateIdentifiers';
const attest=(yes)=>Object.fromEntries(attestFields.split(',').map(k=>[k,yes]));
export function template(){
 return {schema:'iso105-contour-draft-v1',scope:'original-manual-unverified',physicalVerification:'not-verified',coverage:'partial',installationEnabled:false,unit:'0.01-mm',referencePitch:null,canvas:{width:null,height:null},provenance:{method:null,attestations:attest(false)},keys:ids.map(id=>({id,label:null,category:null,vertices:null}))};
}
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const horiz=(a,b)=>a.y===b.y;
const within=(n,a,b)=>n>=Math.min(a,b)&&n<=Math.max(a,b);
function intersect(a,b,c,d){
 const ah=horiz(a,b),ch=horiz(c,d);
 if(ah&&ch)return a.y===c.y&&Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<=Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x));
 if(!ah&&!ch)return a.x===c.x&&Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<=Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y));
 if(!ah)return intersect(c,d,a,b);
 return within(c.x,a.x,b.x)&&within(a.y,c.y,d.y);
}
function contour(v,canvas){
 assert(dense(v,32)&&v.length>=4&&v.length%2===0,'vertices: 4–32 even distinct points required');
 for(const p of v)assert(object(p,'x,y')&&int(p.x,0,canvas.width)&&int(p.y,0,canvas.height),'point outside bounds or malformed');
 const seen=new Set(v.map(p=>p.x+','+p.y));assert(seen.size===v.length,'duplicate vertex (including repeated closure)');
 const n=v.length;
 let twiceArea=0;
 for(let i=0;i<n;i++){
  const a=v[i],b=v[(i+1)%n],c=v[(i+2)%n];
  assert(!same(a,b)&&(a.x===b.x)!==(a.y===b.y),'nonorthogonal or zero edge');
  assert(horiz(a,b)!==horiz(b,c),'consecutive collinear/backtracking edges');
  twiceArea+=a.x*b.y-b.x*a.y;
 }
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  if(j===i+1||(i===0&&j===n-1))continue;
  assert(!intersect(v[i],v[(i+1)%n],v[j],v[(j+1)%n]),'nonadjacent edges intersect or touch');
 }
 assert(Number.isSafeInteger(twiceArea)&&twiceArea>0,'positive clockwise area required in y-down coordinates');
 // Canonical starting vertex: smallest (y,x). Orientation is already fixed.
 const start=v.reduce((best,p,i)=>p.y<v[best].y||(p.y===v[best].y&&p.x<v[best].x)?i:best,0);
 const points=Array.from({length:n},(_,i)=>({...v[(start+i)%n]}));
 // Horizontal slabs: between consecutive y coordinates, polygon cross-section
 // is constant. Vertical edges only; use doubled midpoint y to remain exact.
 const ys=[...new Set(points.map(p=>p.y))].sort((a,b)=>a-b);
 const slabs=[];
 for(let i=0;i<ys.length-1;i++){
  const y0=ys[i],y1=ys[i+1],ym2=y0+y1;
  const xs=[];
  for(let j=0;j<n;j++){const a=points[j],b=points[(j+1)%n];
   if(a.x===b.x&&2*Math.min(a.y,b.y)<ym2&&ym2<2*Math.max(a.y,b.y))xs.push(a.x);
  }
  xs.sort((a,b)=>a-b);assert(xs.length%2===0,'invalid section parity');
  const spans=[];for(let j=0;j<xs.length;j+=2){assert(xs[j]<xs[j+1],'invalid section width');spans.push([xs[j],xs[j+1]])}
  slabs.push({y0,y1,spans});
 }
 return {points,twiceArea,slabs};
}
function positiveOverlap(a,b){
 for(const s of a)for(const t of b){
  if(Math.max(s.y0,t.y0)>=Math.min(s.y1,t.y1))continue;
  for(const [x0,x1] of s.spans)for(const [u0,u1] of t.spans)if(Math.max(x0,u0)<Math.min(x1,u1))return true;
 }
 return false;
}
export function validateDraft(d){
 assert(object(d,'schema,scope,physicalVerification,coverage,installationEnabled,unit,referencePitch,canvas,provenance,keys')&&d.schema==='iso105-contour-draft-v1'&&d.physicalVerification==='not-verified'&&d.coverage==='partial'&&d.installationEnabled===false&&d.unit==='0.01-mm','strict inert draft required');
 assert(object(d.canvas,'width,height')&&int(d.canvas.width,1,maxCoord)&&int(d.canvas.height,1,maxCoord)&&int(d.referencePitch,1,Math.min(d.canvas.width,maxCoord)),'canvas/pitch invalid');
 const p=d.provenance;assert(object(p,'method,attestations')&&object(p.attestations,attestFields),'provenance shape invalid');
 const values=attestFields.split(',').map(k=>p.attestations[k]);
 if(d.scope==='synthetic-fixture')assert(p.method==='synthetic-demo'&&values.every(x=>x===false),'synthetic provenance false declarations required');
 else assert(d.scope==='original-manual-unverified'&&methods.has(p.method)&&values.every(x=>x===true),'manual declarations required; not proof');
 assert(dense(d.keys,105)&&d.keys.length>0,'1–105 submitted rows required; omit unknowns');
 const found=new Set(),measured=[];
 for(const k of d.keys){
  assert(object(k,'id,label,category,vertices')&&allowed.has(k.id)&&!found.has(k.id)&&labelOk(k.label)&&categories.has(k.category),'invalid or duplicate neutral row');
  found.add(k.id);
  const c=contour(k.vertices,d.canvas);
  for(const prior of measured)assert(!positiveOverlap(prior.slabs,c.slabs),'positive surface overlap between keys');
  measured.push({id:k.id,label:k.label,category:k.category,vertices:c.points,slabs:c.slabs});
 }
 measured.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
 return {schema:d.schema,scope:d.scope,physicalVerification:'not-verified',coverage:'partial',installationEnabled:false,unit:d.unit,referencePitch:d.referencePitch,canvas:{width:d.canvas.width,height:d.canvas.height},provenance:{method:p.method,attestations:Object.fromEntries(attestFields.split(',').map(k=>[k,p.attestations[k]]))},keys:measured.map(({slabs,...k})=>k)};
}
export function coverage(d){const v=validateDraft(d);const submitted=new Set(v.keys.map(k=>k.id));return {schema:'iso105-contour-coverage-v1',scope:v.scope,physicalVerification:'not-verified',coverage:'partial',installationEnabled:false,plannedPositions:ids.length,submittedRows:submitted.size,unsubmittedIds:ids.filter(id=>!submitted.has(id))}}
