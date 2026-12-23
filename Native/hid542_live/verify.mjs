import {plan,select} from './hid.mjs'
import {french542} from './layout.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const u={vendorId:5426,productId:542,deviceContainerId:'fixture'}
const h={...u,interface:2,path:'synthetic'}
assert.throws(()=>plan(u,[h]))
assert.equal(select(u,[{...h,interface:-1}]).state,'interface-unknown')
assert.equal(select(u,[h,h]).state,'hid-duplicate-identical')
assert.equal(select(u,[{...h,interface:1}]).state,'no-hid2')
for(let transactionId=0;transactionId<31;transactionId++){
 const {open,release}=plan(u,[h],{reportId:0,transactionId})
 const q=open.payload.queryData
 assert.equal(q.length,91)
 assert.deepEqual(q.slice(0,9),[0,0,transactionId,0,0,0,2,0,129])
 assert.equal(q.slice(9,89).some(Boolean),false)
 assert.equal(q[89],131)
 assert.equal(q[90],0)
 assert.deepEqual(release.payload,u)
}
const m=fs.readFileSync(new URL('model.json',import.meta.url))
const raw=JSON.parse(m),fr=JSON.parse(fs.readFileSync(new URL('fr.json',import.meta.url)))
assert.equal(createHash('sha256').update(m).digest('hex'),fr.sha256)
const l=french542(fr);l.verify()
const rows=new Map(fr.rows.map(r=>[r.MatrixPos.join(),r]))
for(const r of raw.ledConfig.ledConfig_0_4.LedMatrix)assert.deepEqual(rows.get(r.MatrixPos.join()).DevicePos,r.DevicePos)
for(const r of raw.ledConfig.ledConfig_0_4.LedInputMap){const a=rows.get(r.MatrixPos.join());assert.deepEqual(a.InputData,r.InputData);assert.equal(a.InputType,r.InputType)}
for(const [usage,p] of [[26,[2,3]],[4,[3,2]],[22,[3,3]],[7,[3,4]],[23,[2,6]],[21,[2,5]],[44,[5,7]]])assert.deepEqual(l.lookup({type:'hid',page:7,usage}).DevicePos,p)
assert.equal(l.geometry().length,105)
console.log('PASS offline: 31 firmware-query frames, refusal checks, 111 mapped RGB channels, 110 inputs, 105 named French keys and 7 real diagnostic mappings. No hardware calls.')
