// Original synthetic geometry only: no hardware, data source, native integration or I/O.
const CATEGORIES = new Set(['primary', 'function', 'modifier', 'navigation', 'numpad']);
const IDENTIFIER = /^[a-z][a-z0-9-]{0,47}$/;
const forbiddenLabelCharacters = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;
const fail = reason => { throw new TypeError(`geometry-v1: ${reason}`); };

function exactObject(value, fields, context){
  if (value === null || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail(`${context} must be a plain object`);
  const keys=Reflect.ownKeys(value);
  if(keys.length!==fields.length || !fields.every(k=>Object.hasOwn(value,k)) || keys.some(k=>!fields.includes(k))) fail(`${context} unexpected or missing field`);
  for(const key of fields){const d=Object.getOwnPropertyDescriptor(value,key);if(!d || !Object.hasOwn(d,'value') || !d.enumerable)fail(`${context} must contain data fields`);}
  return value;
}
function coordinate(value, context, {positive=false}={}){
  if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>100||positive&&!(value>0)) fail(`${context} out of range`);
  const normalized=Number(value.toFixed(3));
  if(Math.abs(value-normalized)>1e-10||positive&&normalized===0)fail(`${context} requires precision of at most 0.001 units`);
  return normalized===0?0:normalized;
}
function labelText(value){
  if(typeof value!=='string'||value.length<1||value.length>60||value!==value.trim()||value!==value.normalize('NFC')||forbiddenLabelCharacters.test(value))fail('invalid label');
  return value;
}
function overlap(a,b){
  // Convert the normalized thousandths to integers to avoid floating-point edge cases.
  const toInt=n=>Math.round(n*1000);
  const A={x:toInt(a.x),y:toInt(a.y),w:toInt(a.width),h:toInt(a.height)};
  const B={x:toInt(b.x),y:toInt(b.y),w:toInt(b.width),h:toInt(b.height)};
  return A.x < B.x+B.w && B.x < A.x+A.w && A.y < B.y+B.h && B.y < A.y+A.h;
}
function within(rect,canvas){
  const i=n=>Math.round(n*1000);
  return i(rect.x)+i(rect.width)<=i(canvas.width)&&i(rect.y)+i(rect.height)<=i(canvas.height);
}

/** Validate anew and return an independent canonical copy. Fixture scope is intentionally mandatory. */
export function validateGeometry(value){
  const root=exactObject(value,['schema','scope','units','canvas','keys'],'document');
  if(root.schema!=='geometry-v1'||root.scope!=='synthetic-fixture'||root.units!=='key-unit')fail('only synthetic fixture geometry in key units is supported');
  const c=exactObject(root.canvas,['width','height'],'canvas');
  const canvas={width:coordinate(c.width,'canvas width',{positive:true}),height:coordinate(c.height,'canvas height',{positive:true})};
  if(!Array.isArray(root.keys)||root.keys.length<1||root.keys.length>256||Reflect.ownKeys(root.keys).length!==root.keys.length+1)fail('keys must be a dense array of 1–256 entries');
  const ids=new Set(),keys=[];
  for(let i=0;i<root.keys.length;i++){
    const descriptor=Object.getOwnPropertyDescriptor(root.keys,String(i));
    if(!descriptor||!Object.hasOwn(descriptor,'value')||!descriptor.enumerable)fail('keys must be an ordinary dense data array');
    const k=exactObject(descriptor.value,['id','label','category','rect','source'],'key');
    if(typeof k.id!=='string'||!IDENTIFIER.test(k.id)||ids.has(k.id))fail('invalid or duplicate key id');
    if(typeof k.category!=='string'||!CATEGORIES.has(k.category))fail('invalid category');
    if(k.source!=='synthetic-fixture')fail('only synthetic source accepted');
    const r=exactObject(k.rect,['x','y','width','height'],'rect');
    const rect={x:coordinate(r.x,'x'),y:coordinate(r.y,'y'),width:coordinate(r.width,'width',{positive:true}),height:coordinate(r.height,'height',{positive:true})};
    if(!within(rect,canvas))fail('rectangle outside canvas');
    if(keys.some(other=>overlap(rect,other.rect)))fail('overlapping key rectangles');
    keys.push({id:k.id,label:labelText(k.label),category:k.category,rect,source:'synthetic-fixture'});ids.add(k.id);
  }
  keys.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return {schema:'geometry-v1',scope:'synthetic-fixture',units:'key-unit',canvas,keys};
}

/** Stable canonical JSON: key order, normalized number precision, trailing newline. */
export function exportGeometryJSON(value){return `${JSON.stringify(validateGeometry(value),null,2)}\n`;}
const xml=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const fmt=v=>String(Number(v.toFixed(3)));
/** Standalone inert SVG. No embedded assets, scripts, external references or device claims. */
export function exportGeometrySVG(value){
  const {canvas,keys}=validateGeometry(value); const scale=100;
  const lines=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(canvas.width*scale)} ${fmt(canvas.height*scale)}" role="img" aria-label="Synthetic geometry fixture, no real device">`,
    '<title>Synthetic geometry fixture — no real device or mapping</title>'];
  for(const key of keys){
    const {x,y,width,height}=key.rect;
    lines.push(`<g data-key-id="${xml(key.id)}"><rect x="${fmt(x*scale)}" y="${fmt(y*scale)}" width="${fmt(width*scale)}" height="${fmt(height*scale)}" rx="${fmt(Math.min(width,height)*scale/10)}" fill="#24343c" stroke="#78a6b0" stroke-width="1"/><text x="${fmt((x+width/2)*scale)}" y="${fmt((y+height/2)*scale)}" text-anchor="middle" dominant-baseline="central" font-size="${fmt(Math.min(20,width*scale/Math.max(3,Array.from(key.label).length),height*scale/3))}" font-family="sans-serif" fill="#ffffff">${xml(key.label)}</text></g>`);
  }
  lines.push('</svg>');return `${lines.join('\n')}\n`;
}
