import assert from 'node:assert/strict'
import fs from 'node:fs'
import {validate} from './product.mjs'
const origin=process.argv[2],cat='/synapse/dashboard/',mw='/synapse/products/542/mw/'
const get=async p=>{const r=await fetch(origin+p,{redirect:'error'});assert.equal(r.status,200);return r}
for(const [name,n] of [['Available',1],['Unavailable',0],['inDevelopment',0]]){
 const p=cat+name+'Devices.json',d=await(await get(p+'?d=1')).json()
 assert.equal(d.filter(x=>x.productId===542).length,n)
 assert.deepEqual(d.filter(x=>x.productId!==542),JSON.parse(fs.readFileSync('public'+p)).filter(x=>x.productId!==542))
}
assert.match(await(await get(mw+'index.html?containerId=fixture&serialNumber=test')).text(),/product.mjs/)
assert.match((await get(mw+'product.mjs')).headers.get('content-type'),/javascript/)
const m=await(await get(mw+'model.json')).json()
assert.deepEqual(validate(m),{positions:111,nativeReady:false})
assert.throws(()=>validate({...m,productId:647}))
assert.equal((await fetch(origin+mw+'missing.js')).status,404)
console.log('PASS local catalogue delta, routes, JS, model, wrong PID, missing asset. No native initialization.')
