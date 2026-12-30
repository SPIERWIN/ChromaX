// Offline check of the start of the module, with a fake engine: first start, known profile, no serial number, damaged profile.
import assert from 'node:assert/strict'
import {inspectHid} from './hid.mjs'
const usb={vendorId:5426,productId:542,deviceContainerId:'fixture'}
const SERIAL='XX1234567890'
async function start({profile,serial=SERIAL}={}){
 const store=new Map(profile===undefined?[]:[['synapse_542',profile]]),control=new AbortController(),results=[],published=[];let asked
 const define=(name,value)=>Object.defineProperty(globalThis,name,{value,configurable:true})
 define('localStorage',{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)})
 define('navigator',{locks:{request:async(_,__,f)=>f()}});define('window',{name:'x_mw'})
 define('fetch',async url=>{results.push(url.replace(/^\.\/(result-)?|\.txt$/g,''));if(url.includes('driver-initialized'))setTimeout(()=>control.abort());return {ok:true}})
 const answer=()=>{const [tx,size,cmd]=asked??[0,2,129],b=new Array(90).fill(0);b[0]=2;b[1]=tx;b[5]=size;b[7]=cmd
  b.splice(8,size,...(cmd===130?[...serial].map(c=>c.charCodeAt()).concat(new Array(22).fill(0)).slice(0,22):cmd===134?[4,0,0]:cmd===129?[1,0]:[0,0]))
  b[88]=b.slice(2,88).reduce((x,y)=>x^y,0);return b}
 const api={doRzDeviceAction:async({action,payload})=>{
   if(action==='hid.getDevices')return [{...usb,interface:2,path:'p'}]
   if(action==='hid.sendFeatureReportMutex'){asked=[payload.dataSend[1],payload.dataSend[5],payload.dataSend[7]];return 91}
   if(action==='hid.getFeatureReport')return answer()
   return {result:true}},
  doElectronAction:async({action,payload})=>{
   if(action==='setWindowStorageItem'){published.push(JSON.parse(payload.value));return}
   if(action==='getWindowStorageItem')return payload.key==='initializedDevices'?[{value:{542:{}}}]:published.slice(-1).map(value=>({value}))}}
 const state=await inspectHid(api,usb,control.signal)
 return {state,results,published,stored:store.get('synapse_542')}
}
const known=JSON.stringify({vendorId:5426,productId:542,category:'KEYBOARD',schemaVersion:12,profiles:[{guid:'a',name:'A'},{guid:'b',name:'B'}],activeProfile:'b'})
const [first,existing,silent,damaged]=await Promise.resolve().then(async()=>[await start(),await start({profile:known}),await start({serial:''}),await start({profile:'{"productId":542}'})])
assert.equal(JSON.parse(first.stored).profiles.length,1);assert.equal(first.published.at(-1).setupStatus,'ready');assert.equal(first.published.at(-1).serialNumber,SERIAL)
assert.equal(existing.stored,known);assert.equal(existing.published.at(-1).activeProfile,'b');assert.equal(existing.published.at(-1).profiles.length,2)
assert.equal(silent.published.at(-1).setupStatus,'ready');assert.equal(silent.published.at(-1).serialNumber,'');assert(silent.results.includes('identity-without-serial'))
assert.equal(damaged.stored,'{"productId":542}');assert.equal(damaged.published.length,0);assert(damaged.results.includes('profile-refused'))
console.log('PASS offline: first start, known profile kept, no serial number, damaged profile refused. No hardware calls.')
