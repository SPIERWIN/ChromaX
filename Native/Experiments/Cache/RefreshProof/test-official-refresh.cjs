/* Read-only harness: load pinned public Razer source locally and provide only
   synthetic cache, request, and localStorage fixtures. No Razer process,
   account data, official origin storage, network or HID access. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2];
const crypto=require('node:crypto');
assert(root,'Pass the path to the bootstrapped public resource bank');
const pinned={"background-manager/assets/index-3e0174bc.js": "def3c0d7750f0011f6ace90e17e86288150afb8a87e1ee9fc732ec0b91903e8c", "background-manager/service-worker-message.js": "c035531324ce1f68175dc889e5969f655f7ce0e9013d41594e290c08509c760c", "synapse/dashboard/AvailableDevices.json": "a4191e9ca7be45f1dbdc384959d3cdb02c452a6dedd288e542fd4332b9375639", "synapse/dashboard/UnavailableDevices.json": "74fb3c1be578aca6198e577aabd8502ce51999bfd20c23448c29f52166fecb79"};
const rd=p=>{const bytes=fs.readFileSync(path.join(root,p));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),pinned[p], 'Resource version mismatch: '+p);return bytes.toString('utf8');};
const catalogs=['AvailableDevices','UnavailableDevices'].map(n=>JSON.parse(rd('synapse/dashboard/'+n+'.json')));
const [available,unavailable]=catalogs;
const pid=542, entry={productId:pid,commercialName:'Ornata Chroma'};
const manager=rd('background-manager/assets/index-3e0174bc.js');
const worker=rd('background-manager/service-worker-message.js');
const source=manager.slice(manager.indexOf('getLatestDeviceData=async()=>'),manager.indexOf(';getManifest=async'));
assert(source.includes('localStorage.getItem("aioDevices")'));
const base='https://fixture.invalid/synapse/dashboard/AvailableDevices.json';
const cacheContents=new Map([[base,{data:[...available,entry]}]]);
function canonical(u){const r=new URL(u);r.search='';return r.href;}
const cache={
  keys:async u=>[...cacheContents.keys()].filter(k=>canonical(k)===canonical(u)).map(url=>({url})),
  delete:async u=>cacheContents.delete(String(u)),
  put:async(u,r)=>cacheContents.set(String(u),r)
};
let response={ok:true,status:200,data:available};
const context=vm.createContext({URL,Date,JSON,console:{log(){},warn(){},debug(){}},self:{addEventListener(){}},caches:{open:async()=>cache},fetch:async()=>response});
vm.runInContext(worker,context);
const refresh=()=>vm.runInContext('actions.updateURL({cacheName:"DeviceDataJson",urlList:[url]})',context);
context.url=base;
(async()=>{
  await refresh();
  assert(!cacheContents.get(base).data.some(x=>x.productId===pid));
  console.log('PASS official updateURL: success replaces cached catalogue and removes cached-only 542');
  cacheContents.set(base,{data:[...available,entry]});
  response={ok:false,status:403};
  await refresh();
  assert(cacheContents.get(base).data.some(x=>x.productId===pid));
  console.log('PASS official updateURL: failed fetch preserves previous cached value');
  const keys=['available','windows10','windows8','synapse2','xboxHeadset','xboxController','inDevelopment','unavailable'];
  let rows=[available,[],[],[],[],[],[],unavailable],local=[entry];
  const ctx=vm.createContext({Date,JSON,Promise,console:{log(){}},qe:Object.fromEntries(keys.map((k,i)=>[k,String(i)])),yE:async url=>structuredClone(rows[Number(url.split('?')[0])]),localStorage:{getItem:k=>k==='aioDevices'?JSON.stringify(local):null},wE:(p,l)=>l.some(x=>x.productId===p)});
  const obj=vm.runInContext('(new class { '+source+';emit(){} })',ctx);
  await obj.getLatestDeviceData();
  assert.equal(obj.available.filter(x=>x.productId===pid).length,1);assert(!obj.unavailable.some(x=>x.productId===pid));
  await obj.getLatestDeviceData();assert.equal(obj.available.filter(x=>x.productId===pid).length,1);
  console.log('PASS manager: unchanged official refresh + local list => one 542, absent from unavailable');
  rows[0]=[...available,entry];await obj.getLatestDeviceData();assert.equal(obj.available.filter(x=>x.productId===pid).length,1);
  console.log('PASS manager: future official support deduplicated against local 542');
  rows[0]=available;rows[6]=[entry];await obj.getLatestDeviceData();assert(!obj.available.some(x=>x.productId===pid));
  console.log('PASS manager: inDevelopment entry excludes 542 from available');
  rows[6]=[];local=[];await obj.getLatestDeviceData();assert(!obj.available.some(x=>x.productId===pid));
  console.log('PASS manager: if local list is cleared, 542 disappears');
})().catch(e=>{console.error(e);process.exitCode=1;});
